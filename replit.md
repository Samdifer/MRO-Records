# Elevate MRO Training Center

## Overview
Elevate MRO Training Center is an aviation maintenance work history management system. Its core purpose is to modernize the functionality of elevatemro.com by providing a comprehensive platform for managing work history forms, supported by AI-powered document processing. The system aims to streamline the process of tracking and verifying aviation maintenance experience, leveraging modern web technologies and Material Design 3 for a robust and intuitive user experience.

## User Preferences
I want iterative development. Ask before making major changes. I prefer detailed explanations.

## System Architecture

### UI/UX Decisions
The frontend is built with React + Vite, utilizing Material Design 3 for a modern and consistent user interface. The design system emphasizes clarity and professionalism, using a primary blue color for trust and a neutral grey for secondary actions. Roboto is the primary font, with Roboto Mono used for data and forms.

### Technical Implementations
- **Frontend:** React, Vite, Wouter (routing)
- **Backend:** Express.js, Passport.js (authentication)
- **Database:** PostgreSQL (Neon)
- **Object Storage:** Replit Object Storage (GCS-backed)
- **AI Integration:** OpenAI GPT-4
- **Authentication:** Session-based with Passport.js local strategy using scrypt for password hashing. Features role-based access (admin/user) and a robust email verification system with SendGrid integration for new registrations.
- **Data Model:** PostgreSQL schema includes tables for users, email verifications, comprehensive work history forms (KA-310/TR-1005), detailed employment entries, and specialized experience tracking for airframe, powerplant, and avionics.
- **Background Processing:** A dedicated worker (`server/worker.ts`) handles document processing (text extraction, OpenAI calls) and verification cleanup, running at regular intervals.
- **Auto-save System:** Implemented with a 300ms debounce and optimistic updates across all form sections.

### Feature Specifications
- **Authentication:** Email verification, scrypt hashing, role-based access (admin/user), SendGrid for emails.
- **Unified Upload Center:** Supports resume and training document uploads.
- **Work History Forms:** Comprehensive KA-310/TR-1005 forms with personal, employment, and detailed experience sections (airframe, powerplant, avionics).
- **Admin Panel:** Full user management (view, add, edit, delete), processing queue monitoring, fuzzy matches review, and settings.
- **AI Extraction:** Enhanced AI for detailed employment and aircraft experience data extraction from documents.
- **Personal & Team Dashboards:** For tracking progress and analytics.
- **Hierarchical Training Checklists:** System for managing and tracking training progress.

## External Dependencies
- **PostgreSQL (Neon):** Primary database for all application data.
- **Replit Object Storage (GCS-backed):** For storing user-uploaded documents (resumes, training materials).
- **OpenAI GPT-4:** Used for AI-powered document processing and data extraction.
- **SendGrid:** For sending automated email notifications, specifically for user email verification.

## Development Workflow

### Creating Test Users (Development Only)
For QA and integration testing, use the test user endpoint to create pre-verified users that bypass email verification:

**Endpoint:** `POST /api/register-test-user`

```bash
# Create regular test user
curl -X POST http://localhost:5000/api/register-test-user \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "Test User",
    "email": "test@example.com",
    "password": "testpass123"
  }'

# Create admin test user
curl -X POST http://localhost:5000/api/register-test-user \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "Test Admin",
    "email": "admin@test.local",
    "password": "adminpass123",
    "role": "admin"
  }'
```

**Key Features:**
- ✅ Only works in development (NODE_ENV !== 'production')
- ✅ Creates users with emailVerified: true
- ✅ No verification email sent
- ✅ Can login immediately without verification
- ✅ Supports optional role parameter (user/admin)
- ✅ Returns 403 error in production for safety

This endpoint is ideal for automated testing, QA workflows, and development scenarios where email verification would be cumbersome.

## Recent Updates

### Auto-Save Visual Flicker Fix (2025-10-16) ✨
- **UI Refinement:** Fixed visual flicker where text would momentarily disappear and reappear during auto-save
  - **Problem:** React Query's `invalidateQueries` was triggering refetches, causing brief display of old/empty values
  - **Solution:** Replaced `invalidateQueries` with `setQueryData` using server response as authoritative data source
  - **Implementation:** Updated all three mutation types (main form, employment entries, aircraft experience)
    - Parse JSON response in mutationFn: `const res = await apiRequest(...); return await res.json();`
    - Update cache with server response: `queryClient.setQueryData(queryKey, updatedData);`
  - **Benefits:** Text remains stable and visible during auto-save, no visual flicker, improved UX
  - **Testing:** E2E verified with rapid multi-field edits - all values persist correctly without data loss

### Personal Information Fields Complete Fix (2025-10-16) ✨
- **Critical Bug Fixed:** All 9 personal information fields now populate correctly from AI-extracted resume data
  - **Problem:** Fields (firstName, lastName, email, roleTitle, dateOfHire, A&P certificate, IA status, employment scope, additional duties) were blank after resume upload
  - **Root Cause:** `extractResumeData` in `server/openai.ts` was stripping out roleTitle, dateOfHire, additionalDuties when constructing validatedResult
  - **Solution:** Updated validatedResult to preserve all AI-extracted fields (lines 181-183 in openai.ts)
- **Worker Enhancement:** Added name splitting and fallback logic in `server/worker.ts`
  - Split fullName into firstName/lastName using space delimiter (handles most cases)
  - Populate ALL dedicated database columns from AI extraction
  - Fallback logic: If AI doesn't provide roleTitle/dateOfHire/additionalDuties, extract from employmentHistory[0]
    - roleTitle ← employmentHistory[0].position
    - dateOfHire ← employmentHistory[0].startDate  
    - additionalDuties ← employmentHistory[0].responsibilities (if contains keywords like "train", "mentor", "review")
- **Data Architecture:** Personal information stored in dedicated database columns (firstName, lastName, roleTitle, dateOfHire, etc.) instead of JSONB for better querying and indexing
- **Testing:** E2E verified - all fields populate from AI extraction with fallback safety net

### AI Prompt Date Format Fix (2025-10-16) ✨
- **Critical Date Format Update:** Fixed AI resume prompt to output dates in YYYY-MM-DD format
  - **Problem:** HTML date inputs require YYYY-MM-DD format but AI was outputting YYYY-MM, causing blank date fields in UI
  - **Solution:** Updated AI prompt to always output full dates (e.g., "March 2021" → "2021-03-01")
  - **Impact:** Employment dates now display correctly in work history forms
  - **Duration Calculation Fix:** Changed current employment to use empty string "" instead of "Present" to prevent NaN duration display
  - **Date Conversion Examples:** Added clear guidance for AI (month/year → first day of month, year only → Jan 1st)
- **Personal Information Fix:** Updated AI prompt to extract fullName as single field
  - **Problem:** Prompt asked for firstName/lastName but form expects fullName
  - **Solution:** AI now extracts fullName directly from resumes
  - **Impact:** Personal information displays correctly in work history forms
- **Testing:** E2E verified with resume upload - dates display correctly, duration calculates as "3 years, 9 months" (not NaN)

### Resume Processing Improvements (2025-10-16) ✨
- **PDF Buffer Conversion Fix:** Fixed PDF extraction failure by converting Buffer to Uint8Array before passing to pdf-parse library
  - Error resolved: "Please provide binary data as `Uint8Array`, rather than `Buffer`"
  - PDFs now extract text reliably using the correct data format
- **Fuzzy Matching Removed:** Disabled fuzzy name matching functionality per user request
  - Documents are now always applied to the currently logged-in user regardless of name in document
  - Removed `findMatchingUser()` logic and all name-based user association
  - Added validation to ensure `task.userId` exists (fails with clear error if missing)
  - Updated UI messaging: "Extracted data will be applied to your account regardless of the name in the document"
  - Removed `matchStatus` and `matchScore` from database updates
  - **Security:** Added check for authenticated uploads - rejects processing if no userId
- **Data Integrity:** Enhanced validation and error handling
  - Validates `personalInfo.fullName` exists before processing
  - Uses `|| undefined` for optional enum fields to prevent database validation errors
  - Case-insensitive aircraft type filtering for reliable experience data persistence
- **PII Security:** Removed all personally identifiable information from server logs
  - No raw resume text or personal names logged
  - Only aggregate counts and non-sensitive telemetry

### Multi-Format Document Upload & PDF Processing Fix (2025-10-15) ✨
- **Multiple File Type Support:** Resume and training document uploads now support:
  - PDF files (`.pdf`) - Using pdf-parse library (v3+)
  - Word documents (`.docx`) - Using mammoth library for text extraction
  - Plain text files (`.txt`) - Native text parsing
- **Legacy Format Handling:** .doc (legacy Word) files are explicitly rejected with clear error messaging directing users to convert to .docx or PDF
- **Smart MIME Type Detection:** 
  - Automatic file type detection based on MIME type
  - MIME type normalization handles parameterized variants (e.g., "application/pdf; charset=utf-8")
  - Unsupported file types receive clear error messages
- **Implementation Details:**
  - New `extractTextFromDocument()` function in `server/documentProcessor.ts` routes to appropriate parser
  - Worker updated to use smart extraction for both resume and training documents
  - Frontend clearly displays supported formats: "PDF, DOCX, and TXT files (max 10MB)"
- **PDF Extraction Fix:** Corrected pdf-parse library usage after troubleshooting:
  - Issue: pdf-parse v3 exports `PDFParse` as a class constructor, not a function
  - Solution: Use `new pdfModule.PDFParse(buffer)` then `await parser.parse()`
  - Error resolved: "PDFParse is not a function" and "Class constructor PDFParse cannot be invoked without 'new'"
  - Added comprehensive logging for debugging text extraction and AI processing
- **Benefits:** Users can now upload their resumes and training documents in multiple formats with reliable PDF processing

### Recent Updates (2025-10-14)

### AI Prompt Management System ✨ NEW
- **Admin-Customizable AI Prompts:** Admins can now customize the AI prompts used for resume and training document processing
- **Database Schema:** New `ai_prompts` table with `prompt_type` enum (resume/training), content storage, and audit fields
- **Admin UI:** Dedicated Settings tab in Admin Panel with:
  - Separate editors for Resume and Training prompts
  - Monospace textarea with syntax highlighting
  - Save/Reset functionality with persistence
  - Last updated timestamp display
  - Toast notifications for all actions
- **Dynamic Integration:** OpenAI extraction functions (`extractResumeData`, `mapTrainingDocument`) fetch prompts from database at runtime
- **Automatic Seeding:** Default prompts auto-seed on first server start
- **Global Application:** Prompt changes apply to all users and all future document processing
- **API Endpoints:**
  - `GET /api/admin/ai-prompts` - Fetch all prompts (admin only)
  - `PATCH /api/admin/ai-prompts/:type` - Update prompt by type (admin only)

### Test User Registration Endpoint
- Added `POST /api/register-test-user` for development-only pre-verified user creation
- Production-safe with automatic blocking via NODE_ENV check
- Supports role parameter for testing admin/user permissions
- E2E tested: regular users, admin users, immediate login capability

### Email Verification & Resume Verification
- Complete email verification system with 6-digit codes and 15-minute expiration
- SendGrid integration for automated verification emails
- Resume verification feature for interrupted registrations
- Security fix: Registration no longer auto-logs in users before verification
- Multiple access points: login page link, error alerts, direct page access