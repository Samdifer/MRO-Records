# Company Aircraft Research Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After AI resume extraction, research each employer to identify aircraft they work on and populate suggested experience entries that the applicant can confirm or dismiss.

**Architecture:** Extends the existing `processResume` action with two new phases: (1) a Claude call to research companies from the extracted employment history, (2) Firecrawl web enrichment for low-confidence companies. Results are stored as experience entries flagged `isSuggested: true` that appear inline in the form UI.

**Tech Stack:** Convex (backend), Anthropic Claude SDK (existing), Firecrawl API (new), React + shadcn/ui (frontend)

**Spec:** `docs/superpowers/specs/2026-03-21-company-aircraft-research-design.md`

---

## File Structure

### Backend (Convex)

| File | Action | Responsibility |
|------|--------|---------------|
| `convex/schema.ts` | Modify | Add suggestion fields to experience tables, new `companyResearch` table, extend `promptType` |
| `convex/processing.ts` | Modify | Add `researchCompanyAircraft()`, `enrichWithFirecrawl()`, integrate into `processResume()` |
| `convex/processingMutations.ts` | Modify | Add `createSuggestedExperience` internal mutation |
| `convex/processingQueries.ts` | Modify | Extend `getAiPrompt` to accept new prompt types |
| `convex/airframeExperience.ts` | Modify | Add suggestion fields to `create`/`update` args, add `confirmSuggestion`/`dismissSuggestion` mutations |
| `convex/powerplantExperience.ts` | Modify | Same as airframe |
| `convex/avionicsExperience.ts` | Modify | Same as airframe |
| `convex/adminMutations.ts` | Modify | Extend `upsertAiPrompt` to accept new prompt types |
| `convex/admin.ts` | Modify | Extend `updateAiPrompt` to accept new prompt types |

### Frontend (React)

| File | Action | Responsibility |
|------|--------|---------------|
| `client/src/pages/form-edit-page.tsx` | Modify | Add suggestion UI to `AircraftExperienceSection`, add confirm/dismiss handlers |

---

## Task 0: Schema Changes

**Files:**
- Modify: `convex/schema.ts:42` (promptType validator)
- Modify: `convex/schema.ts:150-216` (experience tables)
- Modify: `convex/schema.ts:306` (add companyResearch table before closing)

- [ ] **Step 1: Extend `promptType` validator**

In `convex/schema.ts:42`, change:
```typescript
export const promptType = v.union(v.literal("resume"), v.literal("training"));
```
to:
```typescript
export const promptType = v.union(
  v.literal("resume"),
  v.literal("training"),
  v.literal("company_research"),
  v.literal("company_enrichment")
);
```

- [ ] **Step 2: Add suggestion fields to `airframeExperience` table**

In `convex/schema.ts:150-171`, add these three fields before `updatedAt`:
```typescript
    isSuggested: v.optional(v.boolean()),
    suggestedFromCompany: v.optional(v.string()),
    suggestionStatus: v.optional(v.union(
      v.literal("pending"),
      v.literal("accepted"),
      v.literal("dismissed")
    )),
```

- [ ] **Step 3: Add same suggestion fields to `powerplantExperience` table**

In `convex/schema.ts:174-192`, add the same three fields before `updatedAt`.

- [ ] **Step 4: Add same suggestion fields to `avionicsExperience` table**

In `convex/schema.ts:195-216`, add the same three fields before `updatedAt`.

- [ ] **Step 5: Add `companyResearch` table**

After the `aiPrompts` table definition (line 306), before the closing `});`, add:
```typescript
  // Company research results (audit trail)
  companyResearch: defineTable({
    formId: v.id("workHistoryForms"),
    companyName: v.string(),
    researchSource: v.union(v.literal("claude"), v.literal("firecrawl")),
    rawResponse: v.optional(v.string()),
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
  })
    .index("by_formId", ["formId"])
    .index("by_companyName", ["companyName"]),
```

- [ ] **Step 6: Verify schema compiles**

Run: `cd "/Users/samuelsandifer/Sam Codebases/ElevateMRO" && npx convex dev --once`
Expected: Schema pushes successfully with no errors.

- [ ] **Step 7: Commit**

```bash
git add convex/schema.ts
git commit -m "feat: add suggestion fields to experience tables and companyResearch table"
```

---

## Task 1: Extend Prompt Type Support in Admin & Queries

**Files:**
- Modify: `convex/processingQueries.ts:18-26` (getAiPrompt args)
- Modify: `convex/adminMutations.ts:138-166` (upsertAiPrompt args)
- Modify: `convex/admin.ts:160-177` (updateAiPrompt args)

- [ ] **Step 1: Update `getAiPrompt` query to accept new prompt types**

In `convex/processingQueries.ts:19`, change the args validator from:
```typescript
  args: { promptType: v.union(v.literal("resume"), v.literal("training")) },
```
to:
```typescript
  args: { promptType: v.union(v.literal("resume"), v.literal("training"), v.literal("company_research"), v.literal("company_enrichment")) },
```

- [ ] **Step 2: Update `upsertAiPrompt` mutation args**

In `convex/adminMutations.ts:140`, change:
```typescript
    promptType: v.union(v.literal("resume"), v.literal("training")),
```
to:
```typescript
    promptType: v.union(v.literal("resume"), v.literal("training"), v.literal("company_research"), v.literal("company_enrichment")),
```

- [ ] **Step 3: Update `updateAiPrompt` action args**

In `convex/admin.ts:163`, change:
```typescript
    promptType: v.union(v.literal("resume"), v.literal("training")),
```
to:
```typescript
    promptType: v.union(v.literal("resume"), v.literal("training"), v.literal("company_research"), v.literal("company_enrichment")),
```

- [ ] **Step 4: Verify compilation**

Run: `cd "/Users/samuelsandifer/Sam Codebases/ElevateMRO" && npm run check`
Expected: No type errors.

- [ ] **Step 5: Commit**

```bash
git add convex/processingQueries.ts convex/adminMutations.ts convex/admin.ts
git commit -m "feat: extend prompt type validators for company research prompts"
```

---

## Task 2: Add Experience Suggestion Mutations

**Files:**
- Modify: `convex/airframeExperience.ts:23-57` (create args), `convex/airframeExperience.ts:60-99` (update args)
- Modify: `convex/powerplantExperience.ts` (same pattern)
- Modify: `convex/avionicsExperience.ts` (same pattern)

- [ ] **Step 1: Add suggestion fields to `airframeExperience.create` args**

In `convex/airframeExperience.ts`, add to the `create` mutation args (after `calculatedDurationMonths`):
```typescript
    isSuggested: v.optional(v.boolean()),
    suggestedFromCompany: v.optional(v.string()),
    suggestionStatus: v.optional(v.union(v.literal("pending"), v.literal("accepted"), v.literal("dismissed"))),
```

- [ ] **Step 2: Add suggestion fields to `airframeExperience.update` args**

In `convex/airframeExperience.ts`, add the same three fields to the `update` mutation args.

- [ ] **Step 3: Add `confirmSuggestion` and `dismissSuggestion` mutations to `airframeExperience.ts`**

Append after the `remove` mutation:
```typescript
export const confirmSuggestion = mutation({
  args: { token: v.string(), id: v.id("airframeExperience") },
  handler: async (ctx, { token, id }) => {
    const { user, effectiveUser, isImpersonating } = await getEffectiveUser(ctx, token);
    const entry = await ctx.db.get(id);
    if (!entry) throw new ConvexError("Entry not found");
    const form = await ctx.db.get(entry.formId);
    if (!form) throw new ConvexError("Form not found");
    if (!canAccessForm(form, effectiveUser._id, user, isImpersonating)) {
      throw new ConvexError("Access denied");
    }
    await ctx.db.patch(id, {
      isSuggested: false,
      suggestionStatus: "accepted",
      updatedAt: Date.now(),
    });
    return await ctx.db.get(id);
  },
});

export const dismissSuggestion = mutation({
  args: { token: v.string(), id: v.id("airframeExperience") },
  handler: async (ctx, { token, id }) => {
    const { user, effectiveUser, isImpersonating } = await getEffectiveUser(ctx, token);
    const entry = await ctx.db.get(id);
    if (!entry) throw new ConvexError("Entry not found");
    const form = await ctx.db.get(entry.formId);
    if (!form) throw new ConvexError("Form not found");
    if (!canAccessForm(form, effectiveUser._id, user, isImpersonating)) {
      throw new ConvexError("Access denied");
    }
    await ctx.db.patch(id, {
      suggestionStatus: "dismissed",
      updatedAt: Date.now(),
    });
    return await ctx.db.get(id);
  },
});
```

- [ ] **Step 4: Repeat Steps 1-3 for `powerplantExperience.ts`**

Same pattern but use `v.id("powerplantExperience")` for the mutation arg types.

- [ ] **Step 5: Repeat Steps 1-3 for `avionicsExperience.ts`**

Same pattern but use `v.id("avionicsExperience")` for the mutation arg types.

- [ ] **Step 6: Verify compilation**

Run: `cd "/Users/samuelsandifer/Sam Codebases/ElevateMRO" && npm run check`
Expected: No type errors.

- [ ] **Step 7: Commit**

```bash
git add convex/airframeExperience.ts convex/powerplantExperience.ts convex/avionicsExperience.ts
git commit -m "feat: add suggestion fields and confirm/dismiss mutations to experience tables"
```

---

## Task 3: Backend — Company Research Functions

**Files:**
- Modify: `convex/processing.ts:1-10` (imports)
- Modify: `convex/processing.ts:242-269` (after extractResumeData function)

- [ ] **Step 1: Add `researchCompanyAircraft` function**

After the `extractResumeData` function in `convex/processing.ts` (after line 269), add:

```typescript
// ===== Company Research =====

interface CompanyResearchResult {
  companyName: string;
  confidence: "high" | "medium" | "low";
  aircraft: Array<{
    make: string;
    model: string;
    category: "airframe" | "powerplant" | "avionics";
    reasoning: string;
  }>;
}

async function researchCompanyAircraft(
  companies: Array<{ company: string; jobTitle: string }>,
  customPrompt?: string
): Promise<CompanyResearchResult[]> {
  const defaultPrompt = `You are an aviation industry expert. Given the following employment history from an aircraft maintenance technician's resume, identify the aircraft (make and model) each company is known to work on.

For each company, consider:
- The company's known fleet, MRO capabilities, and service offerings
- The employee's job title to determine if their experience is airframe, powerplant, or avionics focused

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

Employment history:`;

  const prompt = customPrompt || defaultPrompt;
  const companiesText = companies
    .map((c) => `- ${c.company} (Role: ${c.jobTitle})`)
    .join("\n");

  const response = await getAnthropic().messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    system: prompt,
    messages: [
      { role: "user", content: companiesText },
      { role: "assistant", content: "{" },
    ],
    temperature: 0.1,
  });

  const content = response.content[0];
  if (content.type !== "text") throw new Error("No text response from Claude");

  const jsonStr = "{" + content.text;
  const result = JSON.parse(jsonStr);
  return result.companies || [];
}
```

- [ ] **Step 2: Add `enrichWithFirecrawl` function**

After `researchCompanyAircraft`, add:

```typescript
async function enrichWithFirecrawl(
  company: string,
  jobTitle: string,
  customPrompt?: string
): Promise<CompanyResearchResult | null> {
  const apiKey = process.env.FIRECRAWL_API_KEY;
  if (!apiKey) {
    console.warn("FIRECRAWL_API_KEY not set, skipping web enrichment");
    return null;
  }

  try {
    const searchResponse = await fetch("https://api.firecrawl.dev/v1/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        query: `${company} aviation MRO aircraft fleet maintenance capabilities`,
        limit: 3,
      }),
    });

    if (!searchResponse.ok) {
      console.error(`Firecrawl search failed: ${searchResponse.status}`);
      return null;
    }

    const searchData = await searchResponse.json();
    const markdownResults = (searchData.data || [])
      .map((r: any) => r.markdown || r.content || "")
      .filter(Boolean)
      .join("\n\n---\n\n");

    if (!markdownResults) return null;

    const defaultEnrichPrompt = `Given the following web research about an aviation company, extract the aircraft (make and model) this company is known to maintain, repair, or overhaul. Categorize each as airframe, powerplant, or avionics.

The employee's job title was: ${jobTitle}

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

Web research results:`;

    const prompt = customPrompt
      ? customPrompt.replace("{jobTitle}", jobTitle)
      : defaultEnrichPrompt;

    const response = await getAnthropic().messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4096,
      system: prompt,
      messages: [
        { role: "user", content: markdownResults },
        { role: "assistant", content: "{" },
      ],
      temperature: 0.1,
    });

    const content = response.content[0];
    if (content.type !== "text") return null;

    const jsonStr = "{" + content.text;
    const result = JSON.parse(jsonStr);
    return {
      companyName: result.companyName || company,
      confidence: result.confidence || "medium",
      aircraft: result.aircraft || [],
    };
  } catch (error) {
    console.error(`Firecrawl enrichment failed for ${company}:`, error);
    return null;
  }
}
```

- [ ] **Step 3: Verify compilation**

Run: `cd "/Users/samuelsandifer/Sam Codebases/ElevateMRO" && npm run check`
Expected: No type errors.

- [ ] **Step 4: Commit**

```bash
git add convex/processing.ts
git commit -m "feat: add researchCompanyAircraft and enrichWithFirecrawl functions"
```

---

## Task 4: Backend — `createSuggestedExperience` Mutation

**Files:**
- Modify: `convex/processingMutations.ts` (add new internal mutation after `autoCompleteChecklistItems`)

- [ ] **Step 1: Add `createSuggestedExperience` internal mutation**

After the `autoCompleteChecklistItems` mutation in `convex/processingMutations.ts` (after line 183), add:

```typescript
export const createSuggestedExperience = internalMutation({
  args: {
    formId: v.id("workHistoryForms"),
    researchResults: v.array(v.object({
      companyName: v.string(),
      researchSource: v.union(v.literal("claude"), v.literal("firecrawl")),
      rawResponse: v.optional(v.string()),
      aircraft: v.array(v.object({
        make: v.string(),
        model: v.string(),
        category: v.union(v.literal("airframe"), v.literal("powerplant"), v.literal("avionics")),
        confidence: v.union(v.literal("high"), v.literal("medium"), v.literal("low")),
      })),
    })),
  },
  handler: async (ctx, { formId, researchResults }) => {
    const now = Date.now();

    // Get existing experience entries for deduplication
    const existingAirframe = await ctx.db
      .query("airframeExperience")
      .withIndex("by_formId", (q) => q.eq("formId", formId))
      .collect();
    const existingPowerplant = await ctx.db
      .query("powerplantExperience")
      .withIndex("by_formId", (q) => q.eq("formId", formId))
      .collect();
    const existingAvionics = await ctx.db
      .query("avionicsExperience")
      .withIndex("by_formId", (q) => q.eq("formId", formId))
      .collect();

    // Build dedup sets (lowercase make+model)
    const existingSet = new Set<string>();
    for (const e of existingAirframe) {
      existingSet.add(`airframe:${(e.aircraftMake || "").toLowerCase().trim()}:${(e.aircraftModel || "").toLowerCase().trim()}`);
    }
    for (const e of existingPowerplant) {
      existingSet.add(`powerplant:${(e.powerplantMake || "").toLowerCase().trim()}:${(e.powerplantModel || "").toLowerCase().trim()}`);
    }
    for (const e of existingAvionics) {
      existingSet.add(`avionics:${(e.avionicsMake || "").toLowerCase().trim()}:${(e.avionicsModel || "").toLowerCase().trim()}`);
    }

    // Track current max entry numbers
    let airframeMax = existingAirframe.reduce((max, e) => Math.max(max, e.entryNumber), 0);
    let powerplantMax = existingPowerplant.reduce((max, e) => Math.max(max, e.entryNumber), 0);
    let avionicsMax = existingAvionics.reduce((max, e) => Math.max(max, e.entryNumber), 0);

    for (const result of researchResults) {
      // Store company research audit record
      await ctx.db.insert("companyResearch", {
        formId,
        companyName: result.companyName,
        researchSource: result.researchSource,
        rawResponse: result.rawResponse,
        aircraftFound: result.aircraft,
        researchedAt: now,
        updatedAt: now,
      });

      // Create suggested experience entries
      for (const aircraft of result.aircraft) {
        const dedupKey = `${aircraft.category}:${aircraft.make.toLowerCase().trim()}:${aircraft.model.toLowerCase().trim()}`;
        if (existingSet.has(dedupKey)) continue;
        existingSet.add(dedupKey); // prevent duplicates across companies

        if (aircraft.category === "airframe") {
          airframeMax++;
          await ctx.db.insert("airframeExperience", {
            formId,
            entryNumber: airframeMax,
            aircraftMake: aircraft.make,
            aircraftModel: aircraft.model,
            aircraftSeries: "",
            yearsExperience: 0,
            monthsExperience: 0,
            sheetMetalRepair: false,
            engineRuns: false,
            taxi: false,
            hasFactoryTraining: false,
            isSuggested: true,
            suggestionStatus: "pending",
            suggestedFromCompany: result.companyName,
            updatedAt: now,
          });
        } else if (aircraft.category === "powerplant") {
          powerplantMax++;
          await ctx.db.insert("powerplantExperience", {
            formId,
            entryNumber: powerplantMax,
            powerplantMake: aircraft.make,
            powerplantModel: aircraft.model,
            powerplantSeries: "",
            yearsExperience: 0,
            monthsExperience: 0,
            hotSectionInspection: false,
            hasFactoryTraining: false,
            isSuggested: true,
            suggestionStatus: "pending",
            suggestedFromCompany: result.companyName,
            updatedAt: now,
          });
        } else if (aircraft.category === "avionics") {
          avionicsMax++;
          await ctx.db.insert("avionicsExperience", {
            formId,
            entryNumber: avionicsMax,
            avionicsMake: aircraft.make,
            avionicsModel: aircraft.model,
            avionicsSeries: "",
            yearsExperience: 0,
            monthsExperience: 0,
            far91Checks: false,
            rvsm: false,
            installer: false,
            lineMaintenance: false,
            hasFactoryTraining: false,
            isSuggested: true,
            suggestionStatus: "pending",
            suggestedFromCompany: result.companyName,
            updatedAt: now,
          });
        }
      }
    }
  },
});
```

- [ ] **Step 2: Verify compilation**

Run: `cd "/Users/samuelsandifer/Sam Codebases/ElevateMRO" && npm run check`
Expected: No type errors.

- [ ] **Step 3: Commit**

```bash
git add convex/processingMutations.ts
git commit -m "feat: add createSuggestedExperience internal mutation"
```

---

## Task 5: Backend — Integrate Research into `processResume`

**Files:**
- Modify: `convex/processing.ts:14-105` (processResume action handler)

- [ ] **Step 1: Add company research phase to `processResume`**

In `convex/processing.ts`, replace the section from line 67 (`// Create work history form with extracted data`) through line 95 (end of the else block) with:

```typescript
      // Create work history form with extracted data
      if (upload.userId) {
        const formId = await ctx.runMutation(
          internal.processingMutations.createWorkHistoryFromResume,
          {
            userId: upload.userId,
            extractionResult,
            uploadId,
          }
        );

        await ctx.runMutation(internal.uploads.updateResumeStatus, {
          uploadId,
          processingStatus: "processing",
          processingProgress: 60,
        });

        // ===== Company Research Phase =====
        try {
          const employmentHistory = extractionResult.employmentHistory;
          if (employmentHistory && Array.isArray(employmentHistory) && employmentHistory.length > 0) {
            const companies = employmentHistory.map((emp: any) => ({
              company: emp.company || "",
              jobTitle: emp.position || "",
            })).filter((c: any) => c.company);

            if (companies.length > 0) {
              // Step 2: Research via Claude
              await ctx.runMutation(internal.uploads.updateResumeStatus, {
                uploadId,
                processingStatus: "processing",
                processingProgress: 65,
              });

              const researchPrompt = await ctx.runQuery(
                internal.processingQueries.getAiPrompt,
                { promptType: "company_research" }
              );

              const claudeResults = await researchCompanyAircraft(
                companies,
                researchPrompt?.promptContent
              );

              await ctx.runMutation(internal.uploads.updateResumeStatus, {
                uploadId,
                processingStatus: "processing",
                processingProgress: 75,
              });

              // Step 3: Firecrawl enrichment for low-confidence companies
              const enrichmentPrompt = await ctx.runQuery(
                internal.processingQueries.getAiPrompt,
                { promptType: "company_enrichment" }
              );

              const lowConfidence = claudeResults.filter(
                (r) => r.confidence === "low" || r.aircraft.length === 0
              );
              const enrichedResults: CompanyResearchResult[] = [];
              let firecrawlCount = 0;
              const researchStartTime = Date.now();
              const MAX_RESEARCH_MS = 8 * 60 * 1000; // 8 minutes — bail before 10min Convex timeout

              for (const company of lowConfidence) {
                if (firecrawlCount >= 5) break; // Max 5 Firecrawl searches
                if (Date.now() - researchStartTime > MAX_RESEARCH_MS) {
                  console.warn("Company research approaching timeout, skipping remaining Firecrawl calls");
                  break;
                }
                const originalCompany = companies.find(
                  (c: any) => c.company.toLowerCase() === company.companyName.toLowerCase()
                );
                const enriched = await enrichWithFirecrawl(
                  company.companyName,
                  originalCompany?.jobTitle || "",
                  enrichmentPrompt?.promptContent
                );
                if (enriched) {
                  enrichedResults.push(enriched);
                }
                firecrawlCount++;
              }

              await ctx.runMutation(internal.uploads.updateResumeStatus, {
                uploadId,
                processingStatus: "processing",
                processingProgress: 80,
              });

              // Step 4: Build research results for storage
              const allResearchResults = [];

              // Add Claude results (for companies NOT enriched by Firecrawl)
              const enrichedCompanyNames = new Set(
                enrichedResults.map((r) => r.companyName.toLowerCase())
              );
              for (const r of claudeResults) {
                if (!enrichedCompanyNames.has(r.companyName.toLowerCase())) {
                  allResearchResults.push({
                    companyName: r.companyName,
                    researchSource: "claude" as const,
                    rawResponse: JSON.stringify(r),
                    aircraft: r.aircraft.map((a) => ({
                      make: a.make,
                      model: a.model,
                      category: a.category,
                      confidence: r.confidence,
                    })),
                  });
                }
              }

              // Add Firecrawl-enriched results
              for (const r of enrichedResults) {
                allResearchResults.push({
                  companyName: r.companyName,
                  researchSource: "firecrawl" as const,
                  rawResponse: JSON.stringify(r),
                  aircraft: r.aircraft.map((a) => ({
                    make: a.make,
                    model: a.model,
                    category: a.category,
                    confidence: r.confidence,
                  })),
                });
              }

              if (allResearchResults.length > 0) {
                await ctx.runMutation(
                  internal.processingMutations.createSuggestedExperience,
                  { formId, researchResults: allResearchResults }
                );
              }
            }
          }
        } catch (researchError: any) {
          // Research failure is non-fatal — log and continue
          console.error("Company research failed (non-fatal):", researchError);
        }

        await ctx.runMutation(internal.uploads.updateResumeStatus, {
          uploadId,
          processingStatus: "processing",
          processingProgress: 90,
        });

        await ctx.runMutation(internal.uploads.updateResumeStatus, {
          uploadId,
          processingStatus: "completed",
          processingProgress: 100,
          matchStatus: "exact",
          matchScore: 100,
          workHistoryFormId: formId,
          processedAt: Date.now(),
        });
      } else {
        await ctx.runMutation(internal.uploads.updateResumeStatus, {
          uploadId,
          processingStatus: "completed",
          processingProgress: 100,
          matchStatus: "no_match",
          processedAt: Date.now(),
        });
      }
```

- [ ] **Step 2: Verify compilation**

Run: `cd "/Users/samuelsandifer/Sam Codebases/ElevateMRO" && npm run check`
Expected: No type errors.

- [ ] **Step 3: Commit**

```bash
git add convex/processing.ts
git commit -m "feat: integrate company research into processResume action"
```

---

## Task 6: Frontend — Suggestion UI in Experience Tables

**Files:**
- Modify: `client/src/pages/form-edit-page.tsx:53-107` (interfaces)
- Modify: `client/src/pages/form-edit-page.tsx:131-168` (AircraftExperienceSection component)

- [ ] **Step 1: Add suggestion fields to frontend interfaces**

In `client/src/pages/form-edit-page.tsx`, add to each experience interface (AirframeExperience at line 53, PowerplantExperience at line 72, AvionicsExperience at line 89):

```typescript
  isSuggested?: boolean | null;
  suggestedFromCompany?: string | null;
  suggestionStatus?: "pending" | "accepted" | "dismissed" | null;
```

- [ ] **Step 2: Add confirm/dismiss mutation hooks in `AircraftExperienceSection`**

Inside the `AircraftExperienceSection` component (around line 145, after the existing `useMutation` hooks), add:

```typescript
  const confirmSuggestionFn = useMutation(
    type === "airframe" ? api.airframeExperience.confirmSuggestion
    : type === "powerplant" ? api.powerplantExperience.confirmSuggestion
    : api.avionicsExperience.confirmSuggestion
  );
  const dismissSuggestionFn = useMutation(
    type === "airframe" ? api.airframeExperience.dismissSuggestion
    : type === "powerplant" ? api.powerplantExperience.dismissSuggestion
    : api.avionicsExperience.dismissSuggestion
  );
  const [showDismissed, setShowDismissed] = useState(false);
```

- [ ] **Step 3: Split entries into confirmed and suggested**

Inside the component, after the hooks, add filtering logic:

```typescript
  const confirmedEntries = entries.filter(
    (e) => !e.isSuggested || e.suggestionStatus === "accepted"
  );
  const pendingSuggestions = entries.filter(
    (e) => e.isSuggested && e.suggestionStatus === "pending"
  );
  const dismissedSuggestions = entries.filter(
    (e) => e.isSuggested && e.suggestionStatus === "dismissed"
  );
```

Update the existing table rendering to use `confirmedEntries` instead of `entries`.

- [ ] **Step 4: Add suggestion confirm/dismiss handlers**

```typescript
  const handleConfirmSuggestion = async (entryId: string) => {
    if (!token) return;
    try {
      await confirmSuggestionFn({ token, id: entryId as any });
      toast({ title: "Experience confirmed", description: "You can now edit the details." });
    } catch {
      toast({ title: "Error", description: "Failed to confirm suggestion", variant: "destructive" });
    }
  };

  const handleDismissSuggestion = async (entryId: string) => {
    if (!token) return;
    try {
      await dismissSuggestionFn({ token, id: entryId as any });
    } catch {
      toast({ title: "Error", description: "Failed to dismiss suggestion", variant: "destructive" });
    }
  };

  const handleConfirmAll = async () => {
    await Promise.all(
      pendingSuggestions.filter((e) => e._id).map((e) => handleConfirmSuggestion(e._id!))
    );
  };

  const handleDismissAll = async () => {
    await Promise.all(
      pendingSuggestions.filter((e) => e._id).map((e) => handleDismissSuggestion(e._id!))
    );
  };
```

- [ ] **Step 5: Add suggested entries UI section**

After the existing experience table rows (the `confirmedEntries` map), add:

```tsx
{/* Suggested Experience Section */}
{pendingSuggestions.length > 0 && (
  <div className="mt-6 space-y-3">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-blue-500" />
        <h4 className="text-sm font-medium text-muted-foreground">
          Suggested from Company Research
        </h4>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={handleConfirmAll}>
          <Check className="h-3 w-3 mr-1" /> Confirm All
        </Button>
        <Button variant="outline" size="sm" onClick={handleDismissAll}>
          <X className="h-3 w-3 mr-1" /> Dismiss All
        </Button>
      </div>
    </div>
    {pendingSuggestions.map((entry) => (
      <div
        key={entry._id}
        className="rounded-lg border border-blue-200 bg-blue-50/50 dark:bg-blue-950/20 p-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-medium">
                {entry[fields.make as keyof typeof entry] || "Unknown"}{" "}
                {entry[fields.model as keyof typeof entry] || ""}
              </span>
              <span className="text-xs bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300 px-2 py-0.5 rounded-full">
                Suggested
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Based on your employment at {entry.suggestedFromCompany}
            </p>
          </div>
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-green-600 hover:text-green-700 hover:bg-green-50"
              onClick={() => entry._id && handleConfirmSuggestion(entry._id)}
            >
              <Check className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
              onClick={() => entry._id && handleDismissSuggestion(entry._id)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    ))}
  </div>
)}

{/* Dismissed suggestions toggle */}
{dismissedSuggestions.length > 0 && (
  <button
    className="mt-2 text-xs text-muted-foreground hover:underline"
    onClick={() => setShowDismissed(!showDismissed)}
  >
    {showDismissed ? "Hide" : "Show"} {dismissedSuggestions.length} dismissed suggestion{dismissedSuggestions.length > 1 ? "s" : ""}
  </button>
)}
{showDismissed && dismissedSuggestions.map((entry) => (
  <div key={entry._id} className="rounded-lg border border-dashed border-muted p-3 opacity-50 mt-2">
    <span className="text-sm">
      {entry[fields.make as keyof typeof entry]} {entry[fields.model as keyof typeof entry]}
    </span>
    <span className="text-xs text-muted-foreground ml-2">(dismissed)</span>
  </div>
))}
```

- [ ] **Step 6: Add missing icon imports**

At the top of `form-edit-page.tsx`, ensure these icons are imported from `lucide-react`:
```typescript
import { Check, X, Sparkles } from "lucide-react";
```
(Check and X may already be imported — only add what's missing.)

- [ ] **Step 7: Verify compilation**

Run: `cd "/Users/samuelsandifer/Sam Codebases/ElevateMRO" && npm run check`
Expected: No type errors.

- [ ] **Step 8: Commit**

```bash
git add client/src/pages/form-edit-page.tsx
git commit -m "feat: add inline suggested experience UI with confirm/dismiss actions"
```

---

## Task 7: End-to-End Verification

- [ ] **Step 1: Start dev servers**

Run in separate terminals:
```bash
cd "/Users/samuelsandifer/Sam Codebases/ElevateMRO" && npm run dev
cd "/Users/samuelsandifer/Sam Codebases/ElevateMRO" && npx convex dev
```

Verify both start without errors.

- [ ] **Step 2: Verify schema deployed**

Check the Convex dashboard or terminal output confirms the new `companyResearch` table and updated experience table fields.

- [ ] **Step 3: Test resume upload flow**

Upload a test resume with known aviation companies (e.g., "Delta TechOps", "StandardAero"). Verify:
- Processing completes to 100%
- Form is created with employment entries
- Suggested experience entries appear in the experience tables
- `companyResearch` table has audit records

- [ ] **Step 4: Test confirm/dismiss UI**

On the form edit page:
- Verify suggested entries appear with blue styling and "Suggested" badge
- Click Confirm on one — verify it becomes a normal editable entry
- Click Dismiss on one — verify it disappears
- Test "Show dismissed suggestions" toggle
- Test "Confirm All" and "Dismiss All" bulk actions

- [ ] **Step 5: Test error resilience**

Temporarily set an invalid `FIRECRAWL_API_KEY` and upload a resume. Verify:
- Processing still completes
- Form is created normally
- Claude-only suggestions still appear (Firecrawl enrichment gracefully fails)

- [ ] **Step 6: Final commit**

```bash
git add -A
git commit -m "feat: company aircraft research — complete implementation"
```
