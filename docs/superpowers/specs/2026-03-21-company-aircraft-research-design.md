# Company Aircraft Research — Design Spec

**Date:** 2026-03-21
**Status:** Reviewed
**Author:** Claude + Sam

## Overview

After AI extracts employment history from a resume, automatically research each company to identify aircraft they work on. Populate these as "suggested" experience entries that the applicant can confirm or dismiss inline within their experience tables.

## Requirements

- **Data source:** Claude's training knowledge first, Firecrawl web search for low-confidence companies
- **Presentation:** Suggested entries appear inline in airframe/powerplant/avionics experience tables, visually flagged
- **Reviewer:** The applicant (user) confirms or dismisses suggestions
- **Timing:** Research happens during resume processing (single pass, after extraction)
- **Detail level:** Make + Model only (series left blank for user to fill)
- **Categorization:** AI determines airframe/powerplant/avionics based on company services and job title

## 1. Schema Changes

### Modified Tables

Add the following optional fields to `airframeExperience`, `powerplantExperience`, and `avionicsExperience`:

```typescript
isSuggested: v.optional(v.boolean()),           // true for AI-suggested entries
suggestedFromCompany: v.optional(v.string()),    // company that triggered this suggestion
suggestionStatus: v.optional(
  v.union(
    v.literal("pending"),
    v.literal("accepted"),
    v.literal("dismissed")
  )
),
```

- Existing entries have `isSuggested` as `undefined` (falsy) — no migration needed.
- `suggestionStatus` is only relevant when `isSuggested` is `true`.

### New Table: `companyResearch`

```typescript
companyResearch: defineTable({
  formId: v.id("workHistoryForms"),
  companyName: v.string(),
  researchSource: v.union(v.literal("claude"), v.literal("firecrawl")),
  rawResponse: v.optional(v.string()),  // Raw Claude JSON or Firecrawl markdown for debugging
  aircraftFound: v.array(v.object({
    make: v.string(),
    model: v.string(),
    category: v.union(
      v.literal("airframe"),
      v.literal("powerplant"),
      v.literal("avionics")
    ),
    confidence: v.union(
      v.literal("high"),
      v.literal("medium"),
      v.literal("low")
    ),
  })),
  researchedAt: v.number(),
  updatedAt: v.number(),
}).index("by_formId", ["formId"])
  .index("by_companyName", ["companyName"]),
```

### New Prompt Types in `aiPrompts`

Add two new valid values to the `promptType` union validator:
- `"company_research"` — prompt for the second Claude call
- `"company_enrichment"` — prompt for the third Claude call (Firecrawl results parsing)

## 2. Backend Processing Flow

All changes in `convex/processing.ts` and `convex/processingMutations.ts`.

### Integration Point

Research happens **after** form and entry creation (which requires the `formId`). The flow is two sequential mutations:

```
Existing: extract text → Claude extraction → create form + entries → done
New:      extract text → Claude extraction → create form + entries → research companies → Firecrawl enrichment → create suggestions → done
```

### Step 1 — Extract Resume Data (existing, ~10-50% progress)

No changes. Claude extracts structured JSON. `createWorkHistoryFromResume` mutation creates the form, employment entries, and experience entries as it does today. Returns `formId`.

### Step 2 — Research Companies via Claude (~55-65% progress)

New function: `researchCompanyAircraft(companies: {company: string, jobTitle: string}[])`

- Input: employment history extracted in Step 1
- Makes a single Claude call with all companies
- Uses admin-configurable prompt (type: `"company_research"`) or default
- Model: same as extraction (currently `claude-sonnet-4-20250514`), temperature: 0.1
- Returns: `{ companies: [{ companyName, confidence, aircraft: [{ make, model, category, reasoning }] }] }`

### Step 3 — Firecrawl Enrichment (~65-75% progress)

New function: `enrichLowConfidenceCompanies(companies: {companyName: string, jobTitle: string}[])`

- Triggered only for companies with `"low"` confidence or zero aircraft from Step 2
- Max 5 Firecrawl searches per resume
- Search query: `"[companyName] aviation MRO aircraft fleet maintenance capabilities"`
- Firecrawl integration: uses the Firecrawl search API via `FIRECRAWL_API_KEY` environment variable. Returns clean markdown. Endpoint: `https://api.firecrawl.dev/v1/search` with `{ query, limit: 3 }`. Response contains `data[].markdown` fields.
- Firecrawl markdown results fed into a Claude call with `"company_enrichment"` prompt
- Results merged with Step 2 results

### Step 4 — Store Research & Create Suggestions (~75-85% progress)

New mutation: `internal.processingMutations.createSuggestedExperience`

- Receives `formId` (from Step 1) and research results
- Saves `companyResearch` records (audit trail), with `rawResponse` set to the raw Claude JSON (for `"claude"` source) or raw Firecrawl markdown (for `"firecrawl"` source)
- Queries existing experience entries for this form to build deduplication set
- For each aircraft found:
  - Deduplicates: case-insensitive, trimmed comparison against existing entries using the correct prefixed field names per table:
    - `airframe` → compare against `aircraftMake` / `aircraftModel`
    - `powerplant` → compare against `powerplantMake` / `powerplantModel`
    - `avionics` → compare against `avionicsMake` / `avionicsModel`
  - Calculates `entryNumber`: queries current max `entryNumber` for this form in the target table, then increments sequentially for each new suggestion
  - Creates experience entry in appropriate table with:
    - Correct prefixed fields: e.g., `aircraftMake`/`aircraftModel` for airframe, `powerplantMake`/`powerplantModel` for powerplant, `avionicsMake`/`avionicsModel` for avionics
    - Series field left empty string: `aircraftSeries: ""` (etc.)
    - `isSuggested: true`
    - `suggestionStatus: "pending"`
    - `suggestedFromCompany: companyName`
    - `yearsExperience: 0`, `monthsExperience: 0`
    - Capability booleans default to `false`
    - `updatedAt: Date.now()`

### Error Handling

- If company research fails (API error, timeout, malformed response), log the error and continue
- Form creation proceeds with resume-extracted data as it does today
- Research failure does NOT set processing status to "failed"
- Individual company failures are skipped; other companies still processed

### Progress Bar Updates

| Progress | Stage |
|----------|-------|
| 10% | Processing started |
| 30% | Text extracted from document |
| 50% | AI resume extraction complete |
| 60% | Form and entries created |
| 65% | Researching companies... |
| 75% | Company research complete |
| 80% | Web enrichment complete |
| 90% | Suggestions stored |
| 100% | Complete |

### Timeout Considerations

Convex actions have a 10-minute timeout. The added Claude calls + up to 5 Firecrawl calls extend processing time. If the total action approaches timeout, the research step should bail early (skip remaining Firecrawl calls) and complete with whatever results are available. The existing form + entries from Step 1 are already persisted, so a research timeout is non-destructive.

## 3. Frontend — Inline Suggested Experience UI

### Visual Treatment

Suggested entries (`isSuggested: true && suggestionStatus: "pending"`) in each experience table:

- **Background:** Subtle blue/purple tint (`bg-blue-50` / `bg-primary/5`)
- **Badge:** "Suggested" chip (small, muted) next to aircraft make/model
- **Subtitle:** "Based on your employment at [companyName]" in muted text
- **Actions:** Two icon buttons per row:
  - Confirm (checkmark icon) — sets `isSuggested: false`, `suggestionStatus: "accepted"`
  - Dismiss (X icon) — sets `suggestionStatus: "dismissed"`

### Layout

- Suggestions appear at the **bottom** of each experience table
- Grouped under a divider: "Suggested from Company Research"
- **Bulk actions:** "Confirm All" / "Dismiss All" buttons at the top of the suggestions group

### State Transitions

- **Pending** → visible with suggestion styling, confirm/dismiss buttons
- **Accepted** → becomes a normal editable experience entry (user can fill in series, duration, link employment, etc.)
- **Dismissed** → hidden from table. Optional "Show dismissed suggestions" toggle to reveal. Filtering is done client-side — the existing `listByForm` query returns all entries, and the UI filters by `suggestionStatus`

### Form Submission

- Only entries with `suggestionStatus: "accepted"` or `isSuggested: undefined/false` are included when generating the final KA-310/TR-1005 form
- Pending suggestions are excluded from submission (user must act on them or they're ignored)

### No Changes To

- Upload page or processing modal (research is transparent within existing processing)
- Processing modal text updates via existing progress tracking

## 4. AI Prompts

### Company Research Prompt (type: `"company_research"`)

Default:
```
You are an aviation industry expert. Given the following employment history
from an aircraft maintenance technician's resume, identify the aircraft
(make and model) each company is known to work on.

For each company, consider:
- The company's known fleet, MRO capabilities, and service offerings
- The employee's job title to determine if their experience is airframe,
  powerplant, or avionics focused

Return JSON: {
  "companies": [{
    "companyName": "string",
    "confidence": "high" | "medium" | "low",
    "aircraft": [{
      "make": "string",
      "model": "string",
      "category": "airframe" | "powerplant" | "avionics",
      "reasoning": "brief explanation"
    }]
  }]
}

Employment history:
```

### Company Enrichment Prompt (type: `"company_enrichment"`)

Default:
```
Given the following web research about an aviation company, extract the
aircraft (make and model) this company is known to maintain, repair, or
overhaul. Categorize each as airframe, powerplant, or avionics.

The employee's job title was: {jobTitle}

Return JSON: {
  "companyName": "string",
  "confidence": "high" | "medium" | "low",
  "aircraft": [{
    "make": "string",
    "model": "string",
    "category": "airframe" | "powerplant" | "avionics",
    "reasoning": "brief explanation"
  }]
}

Web research results:
```

### Admin Configurability

Both prompts are editable via the existing admin AI prompt management UI. The `promptType` validator in the schema is extended to include the two new types.

## 5. Cost Controls

- Firecrawl only called for `"low"` confidence companies or those with zero results
- Max 5 Firecrawl searches per resume processing run
- Claude calls use `temperature: 0.1` for deterministic output
- Company research uses the same `claude-sonnet-4-20250514` model as extraction

## 6. Files to Modify

### Backend
- `convex/schema.ts` — add fields to experience tables, add `companyResearch` table, extend `promptType` union
- `convex/processing.ts` — add `researchCompanyAircraft()`, `enrichLowConfidenceCompanies()`, integrate into `processResume()`
- `convex/processingMutations.ts` — add `createSuggestedExperience` internal mutation

### Frontend
- `client/src/pages/form-edit-page.tsx` — add suggestion UI to experience table sections
- Experience table components (airframe, powerplant, avionics sections within form-edit-page or their sub-components) — add suggestion rows with confirm/dismiss actions

### Experience CRUD
- `convex/airframeExperience.ts` — extend existing `update` mutation args to accept new suggestion fields; add `confirmSuggestion` and `dismissSuggestion` convenience mutations (thin wrappers around update)
- `convex/powerplantExperience.ts` — same
- `convex/avionicsExperience.ts` — same

Note: Bulk confirm/dismiss on the frontend will loop over individual mutation calls per entry. No dedicated bulk mutation needed — Convex handles concurrent mutations efficiently.

## 7. Out of Scope

- Company research caching across users (future enhancement)
- Admin review of suggestions
- Series-level aircraft detail
- FAA registry validation
- Editing suggestions before confirming (user confirms first, then edits)
