# Elevate MRO Training Center

## Overview
Aviation maintenance work history management system with AI-powered document processing. Recreates the functionality of elevatemro.com using modern Material Design 3.

**Current Status:** Production Ready - Comprehensive work history form system complete
**Last Updated:** October 14, 2025

## Core Features
1. ✅ Authentication system (scrypt password hashing, role-based access)
2. ✅ Unified upload center with document type selection (Resume/Training)
3. ✅ **Tab-based form templates:**
   - **KA-310/TR-1005 Work History Form** with detailed sections:
     - Personal Information (A&P certificates, IA authorization, employee number, employment scope)
     - Employment History (8+ entries with company, position, dates, duration)
     - Airframe Experience (15 slots: aircraft make/model, years/months, training, maintenance types)
     - Powerplant Experience (15 slots: same detailed tracking)
     - Avionics Experience (15 slots: same detailed tracking)
   - **OJT Training Log** for Part 145 repair stations:
     - Citation aircraft models (CJ1, CJ2, CJ3, CJ4, M2, Latitude, Longitude, Sovereign, X, XLS)
     - Training date, task/procedure, trainer info, duration (decimal hours)
     - Skill levels: Observer, Assisted, Performed Under Supervision, Independent
     - Certification number, notes, sign-off status
4. ✅ Background processing worker for automatic document processing
5. ✅ Personal and team dashboards
6. ✅ Hierarchical training checklists
7. ✅ Admin panel with processing queue management
8. ✅ Object storage integration for documents
9. ✅ **Enhanced AI extraction** - detailed employment & aircraft experience data
10. ✅ **Auto-save system** - 300ms debounce with optimistic updates across all sections

## Architecture

### Tech Stack
- **Frontend:** React + Vite + Wouter routing + Material Design 3
- **Backend:** Express.js with Passport.js authentication
- **Database:** PostgreSQL (Neon)
- **Storage:** Replit Object Storage (GCS-backed)
- **AI:** OpenAI GPT-4 (user's API key)

### Authentication
- Strategy: Passport.js local strategy with scrypt (NOT bcrypt)
- Password format in DB: `hexhash.hexsalt`
- Session-based with role-based access (admin/user)
- Admin role must be set via SQL UPDATE after registration

### Database Schema (PostgreSQL)
- **users:** id, username, password, fullName, email, role
- **work_history_forms:** Comprehensive KA-310/TR-1005 form with personal info (A&P certificates, IA auth, employment scope), contact details, and metadata
- **employment_entries:** Work history records (company, position, operation category, work address, dates, duration, responsibilities, full-time status)
- **airframe_experience:** Aircraft experience tracking (make, model, years, months, training, maintenance types)
- **powerplant_experience:** Same detailed tracking for powerplant work
- **avionics_experience:** Same detailed tracking for avionics work
- **resume_uploads:** Resume files with processing status and matching
- **training_uploads:** Training docs with checklist mappings
- **processing_queue:** Background processing tasks
- **checklist_tabs/sections/items:** Hierarchical training checklist structure
- **checklist_completions:** User progress tracking

### Background Processing
- **Location:** `server/worker.ts`
- **Interval:** 10 seconds
- **Process:** Automatically picks up queued documents, extracts text, calls OpenAI, creates forms/updates checklists
- **Startup:** Auto-starts with server in `server/index.ts`

### Object Storage
- **Provider:** Replit Object Storage (GCS backend)
- **Buckets:** Private (.private) for user uploads, Public for assets
- **Integration:** `server/objectStorage.ts` handles presigned URLs and file operations

## API Endpoints

### Authentication
- `POST /api/register` - Register new user (default role: user)
- `POST /api/login` - Login
- `POST /api/logout` - Logout
- `GET /api/user` - Get current user

### Forms
- `GET /api/forms` - Get user's forms
- `GET /api/forms/:id` - Get specific form
- `POST /api/forms` - Create form
- `PATCH /api/forms/:id` - Update form (auto-save)
- `DELETE /api/forms/:id` - Delete form

### Employment Entries
- `GET /api/employment-entries/:formId` - Get all entries for form
- `POST /api/employment-entries` - Create new entry
- `PATCH /api/employment-entries/:id` - Update entry (auto-save)
- `DELETE /api/employment-entries/:id` - Delete entry

### Aircraft Experience
- `GET /api/airframe-experience/:formId` - Get airframe experience
- `POST /api/airframe-experience` - Create airframe entry
- `PATCH /api/airframe-experience/:id` - Update airframe entry (auto-save)
- `DELETE /api/airframe-experience/:id` - Delete airframe entry
- Similar endpoints for powerplant and avionics experience

### Uploads
- `POST /api/upload/presigned-url` - Get presigned URL for upload
- `POST /api/upload/complete` - Complete upload and queue processing

### Admin (requires admin role)
- `GET /api/processing-queue` - View processing queue
- `POST /api/process/:taskId` - Manually trigger processing

## Design System

### Material Design 3 Theme
- **Primary:** Blue (210 100% 45%) - Aviation trust and professionalism
- **Secondary:** Grey (220 10% 50%) - Neutral secondary actions
- **Status Colors:**
  - Draft: Grey (220 10% 40%)
  - Submitted: Green (142 76% 36%)
  - Queued: Amber (38 92% 50%)
  - Processing: Blue (210 100% 45%)
  - Failed: Red (0 72% 51%)

### Typography
- **Font:** Roboto (primary), Roboto Mono (data/forms)
- See `design_guidelines.md` for complete specifications

## Project Structure

```
client/src/
  ├── components/
  │   ├── ui/              # Shadcn components
  │   ├── app-header.tsx   # Main navigation
  │   ├── empty-state.tsx  # Empty state component
  │   └── status-badge.tsx # Status indicators
  ├── pages/
  │   ├── auth-page.tsx         # Login/Register
  │   ├── dashboard-page.tsx    # Personal dashboard
  │   ├── upload-page.tsx       # Unified upload center
  │   ├── forms-page.tsx        # Work history forms
  │   ├── checklists-page.tsx   # Training checklists
  │   ├── team-page.tsx         # Team analytics
  │   └── admin-page.tsx        # Admin panel
  └── hooks/
      └── use-auth.tsx     # Auth context hook

server/
  ├── auth.ts              # Passport.js setup
  ├── routes.ts            # API routes
  ├── storage.ts           # Database interface
  ├── worker.ts            # Background processor
  ├── openai.ts            # OpenAI integration
  ├── documentProcessor.ts # PDF extraction & matching
  └── objectStorage.ts     # GCS operations

shared/
  └── schema.ts            # Drizzle ORM schema

design_guidelines.md      # Complete design specifications
```

## Environment Variables
- `DATABASE_URL` - PostgreSQL connection
- `SESSION_SECRET` - Session encryption
- `OPENAI_API_KEY` - User's OpenAI key
- `DEFAULT_OBJECT_STORAGE_BUCKET_ID` - GCS bucket
- `PRIVATE_OBJECT_DIR` - Private uploads path
- `PUBLIC_OBJECT_SEARCH_PATHS` - Public assets path

## Development Workflow

### Running the Application
```bash
npm run dev
```
- Starts Express server on port 5000
- Background worker starts automatically
- Auto-refreshes on file changes

### Database Operations
```bash
npm run db:push         # Sync schema (safe)
npm run db:push --force # Force sync if needed
npm run db:studio       # View data in Drizzle Studio
```

### Testing
- E2E tests confirmed: auth flows, upload center, admin panel work correctly
- Manual processing available in admin panel for debugging
- Auto-processing runs every 10 seconds in background

## User Workflows

### Regular User
1. Register/Login
2. Upload resume → Auto-queued → Auto-processed → Form created
3. Upload training doc → Auto-queued → Auto-processed → Checklists updated
4. View dashboard for personal stats
5. Manage work history forms

### Admin User
1. Login as admin (role must be set via SQL)
2. View processing queue (auto-refreshes every 5s)
3. Monitor document processing status
4. Manually trigger processing if needed
5. Review fuzzy matches requiring manual resolution
6. View team analytics

## Recent Changes
- **2025-10-14:**
  - **Form Input Fix (CRITICAL)** - Resolved debounce failure causing typing issues. Root cause: mutation objects as useCallback dependencies caused function recreation on every render, breaking the 300ms debounce. Solution: Used useRef for timeouts and removed mutation dependencies from all debounced save functions
  - **OJT Training Log Tab** - Added second tab with Citation aircraft models (CJ1-4, M2, Latitude, etc.), skill levels (Observer/Assisted/Supervised/Independent), trainer info, duration tracking (numeric decimal), and auto-save
  - **Employee Number Field** - Added to Section 1 (Personal Information) of Work History Form with auto-save
  - **Comprehensive Work History Forms** - Implemented complete KA-310/TR-1005 structure
  - **Database Schema Extended** - Added employment_entries, airframe/powerplant/avionics_experience, ojt_training_entries tables
  - **Auto-Save System** - 300ms debounce with optimistic updates and race condition protection for all sections
  - **Enhanced AI Extraction** - Detailed employment history and aircraft experience parsing
  - **Bug Fixes** - Corrected apiRequest parameter order, removed PII logging, fixed numeric duration field validation, fixed form field input handling
  - **E2E Testing** - Verified form creation, auto-save, persistence, and fast typing across all sections including OJT and employee number
- **2025-10-13:** 
  - Fixed pdf-parse module import (dynamic import for CommonJS)
  - Implemented background processing worker
  - Connected admin panel to real processing queue API
  - Added manual processing trigger for admins
  - Completed E2E testing (auth, upload, admin features verified)

## Known Limitations
- Processing depends on external OpenAI API (requires valid key)
- Manual review needed for fuzzy name matches
- Single-threaded background worker (one task at a time)

## Next Steps (Future Enhancements)
1. Add integration tests for processing workflows
2. Refactor duplicate resume/training processing code into shared helpers
3. Implement user management UI (add/edit users in admin panel)
4. Add analytics visualizations to team dashboard
5. Implement checklist item editing for admins
6. Add file type validation beyond PDF
7. Implement webhook notifications for processing completion
