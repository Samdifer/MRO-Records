# Elevate MRO Training Center

## Overview
Aviation maintenance work history management system with AI-powered document processing. Recreates the functionality of elevatemro.com using modern Material Design 3.

**Current Status:** Production Ready - Comprehensive work history form system complete
**Last Updated:** October 14, 2025

## Core Features
1. ✅ **Authentication system** with email verification
   - Scrypt password hashing, role-based access (admin/user)
   - Email verification required for new user registrations
   - 6-digit verification codes with 15-minute expiration
   - SendGrid integration for automated verification emails
   - Admin-created users bypass email verification
2. ✅ Unified upload center with document type selection (Resume/Training)
3. ✅ **Comprehensive KA-310/TR-1005 work history forms** with detailed sections:
   - Personal Information (A&P certificates, IA authorization, employment scope)
   - Employment History (8+ entries with company, position, dates, duration)
   - Airframe Experience (15 slots: aircraft make/model, years/months, training, maintenance types)
   - Powerplant Experience (15 slots: same detailed tracking)
   - Avionics Experience (15 slots: same detailed tracking)
4. ✅ Background processing worker for automatic document processing
5. ✅ Personal and team dashboards
6. ✅ Hierarchical training checklists
7. ✅ **Admin panel with full user management**
   - View all system users with role badges
   - Add new users (name, email, password, role)
   - Edit existing users (update info, optional password change)
   - Delete users (with self-delete protection)
   - Processing queue monitoring
   - Tabbed interface (Users, Processing Queue, Fuzzy Matches, Settings)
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

### Authentication & Email Verification
- Strategy: Passport.js local strategy with scrypt (NOT bcrypt)
- Password format in DB: `hexhash.hexsalt`
- Session-based with role-based access (admin/user)
- **Email Verification System:**
  - New registrations require email verification before login
  - 6-digit verification codes generated and sent via SendGrid
  - Codes expire after 15 minutes
  - Users can resend verification codes
  - Admin-created users automatically verified (emailVerified: true)
  - Unverified users blocked from login
  - **Resume Verification**: Users who close browser can complete verification via:
    - "Need to verify your email?" link on login page
    - Amber alert with verification link shown on unverified login attempts
    - Direct access to /verify-email page anytime
- Admin role must be set via SQL UPDATE after registration

### Database Schema (PostgreSQL)
- **users:** id, username, password, fullName, email, role, emailVerified, verifiedAt
- **emailVerifications:** id, email, code (6-digit), expiresAt, createdAt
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
- **Document Processing:**
  - Interval: 10 seconds
  - Automatically picks up queued documents, extracts text, calls OpenAI, creates forms/updates checklists
- **Verification Cleanup:**
  - Interval: 10 minutes
  - Removes expired verification codes from database
- **Startup:** Auto-starts with server in `server/index.ts`

### Object Storage
- **Provider:** Replit Object Storage (GCS backend)
- **Buckets:** Private (.private) for user uploads, Public for assets
- **Integration:** `server/objectStorage.ts` handles presigned URLs and file operations

## API Endpoints

### Authentication & Email Verification
- `POST /api/register` - Register new user (creates unverified account, sends verification email)
- `POST /api/verify-email` - Verify email with 6-digit code
- `POST /api/resend-verification` - Resend verification code
- `POST /api/login` - Login (blocks unverified users)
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
- `GET /api/admin/users` - Get all users (passwords removed)
- `POST /api/admin/users` - Create new user (validates with Zod, hashes password, auto-verified)
- `PATCH /api/admin/users/:id` - Update user (hashes password if provided)
- `DELETE /api/admin/users/:id` - Delete user (prevents self-deletion)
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
2. Access Admin Panel via user dropdown or navigation menu
3. **Users Tab**: View all system users, add/edit/delete users with role management
4. **Processing Queue Tab**: Monitor document processing (auto-refreshes every 5s)
5. Manually trigger processing if needed
6. **Fuzzy Matches Tab**: Review fuzzy matches requiring manual resolution
7. **Settings Tab**: System-wide configuration (coming soon)
8. View team analytics on Team page

## Recent Changes
- **2025-10-14 (Latest):**
  - **Email Verification System** - Complete email verification flow for new user registrations
    - Database schema: Added emailVerifications table and emailVerified/verifiedAt fields to users
    - SendGrid integration: Automated verification emails with 6-digit codes (15-minute expiration)
    - API endpoints: POST /api/verify-email, POST /api/resend-verification
    - UI: Created /verify-email page with code input, resend functionality, and success states
    - Registration flow: Redirects to verification page, blocks unverified logins (NO auto-login)
    - Admin bypass: Admin-created users auto-verified (emailVerified: true)
    - Background worker: Cleans up expired verification codes every 10 minutes
    - **Resume Verification Feature**: Users can complete interrupted registrations
      - "Need to verify your email?" link on login page
      - Unverified login attempts show amber alert with verification link
      - Updated messaging on verify page for interrupted registrations
      - Security fix: Registration no longer auto-logs in unverified users
    - E2E Testing: Verified complete registration, verification, login, and resume flows
  - **Admin User Management** - Full CRUD operations for user accounts
    - View all users with role badges (Admin/User)
    - Add new users with password hashing (scrypt)
    - Edit users with optional password updates
    - Delete users with self-deletion protection
    - Admin-only API routes with proper middleware protection
    - Added "Admin Panel" link to user dropdown menu
  - **Security Enhancements:**
    - Exported hashPassword from auth.ts for reuse
    - POST /api/admin/users validates with Zod and hashes passwords
    - PATCH /api/admin/users/:id hashes password only if provided
    - All passwords properly hashed before storage
  - **Bug Fixes:**
    - Fixed AdminPage redirect to use useEffect (prevents React render violations)
    - AdminPage now always returns valid React element (no null returns)
- **2025-10-14 (Earlier):**
  - **Comprehensive Work History Forms** - Implemented complete KA-310/TR-1005 structure
  - **Database Schema Extended** - Added employment_entries, airframe/powerplant/avionics_experience tables
  - **Auto-Save System** - 300ms debounce with optimistic updates for all sections
  - **Enhanced AI Extraction** - Detailed employment history and aircraft experience parsing
  - **Bug Fixes** - Corrected apiRequest parameter order, removed PII logging
  - **E2E Testing** - Verified form creation, auto-save, persistence across all sections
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
3. Add analytics visualizations to team dashboard
4. Implement checklist item editing for admins
5. Add file type validation beyond PDF
6. Implement webhook notifications for processing completion
7. Add bulk user import/export functionality
8. Implement audit logging for admin actions
