# Elevate MRO Training Center

## Overview
Elevate MRO Training Center is an aviation maintenance work history management system. It aims to modernize elevatemro.com by providing a platform for managing work history forms, supported by AI-powered document processing. The system streamlines tracking and verifying aviation maintenance experience using modern web technologies and Material Design 3.

## User Preferences
I want iterative development. Ask before making major changes. I prefer detailed explanations.

## System Architecture

### UI/UX Decisions
The frontend is built with React + Vite, utilizing Material Design 3 for a modern and consistent user interface. The design emphasizes clarity, professionalism, with a primary blue color and neutral grey for secondary actions. Roboto is the primary font, with Roboto Mono for data and forms.

**Navigation:** Organized header navigation with dropdown menus for better usability:
- **Home** (standalone link)
- **Record Tools** (dropdown) - Upload, Work History
- **Checklists** (standalone link)
- **Dashboards** (dropdown) - Personal Dashboard, Team Dashboard (admin only)
- **Admin** (standalone link, admin only)
- Mobile navigation flattens all items into horizontal scroll for touch-friendly access

### Technical Implementations
- **Frontend:** React, Vite, Wouter (routing)
- **Backend:** Express.js, Passport.js (authentication)
- **Database:** PostgreSQL (Neon)
- **Object Storage:** Replit Object Storage (GCS-backed)
- **AI Integration:** OpenAI GPT-4
- **Authentication:** Session-based with Passport.js local strategy, scrypt for password hashing, role-based access (admin/user), and email verification via SendGrid.
- **Data Model:** PostgreSQL schema for users (with base of operations tracking), email verifications, KA-310/TR-1005 work history forms, employment entries, and specialized airframe, powerplant, and avionics experience tracking.
- **Background Processing:** A dedicated worker (`server/worker.ts`) handles document processing (text extraction, OpenAI calls) and verification cleanup.
- **Auto-save System:** Implemented with a 300ms debounce and optimistic updates across all form sections.
- **Document Processing:** Supports PDF (pdf-parse), DOCX (mammoth), legacy Word DOC (word-extractor), RTF (rtf-stream-parser), and TXT formats with comprehensive error handling.

### Feature Specifications
- **Authentication:** Email verification, scrypt hashing, role-based access, SendGrid for emails.
  - **Email Domain Restriction:** Registration limited to approved company email domains (@elevate-mro.com, @elevatejet.com, @eag.aero) to ensure only authorized personnel can create accounts.
  - **Password Management:** Comprehensive self-service and administrative password management system:
    - **User Self-Service:** Users can change their own passwords via "Password Management" option in user dropdown menu. Requires verification of current password before setting new password (minimum 8 characters). Graceful error handling for invalid password formats prevents server crashes.
    - **Admin Password Reset:** Administrators can reset any user's password through the User Management table. Opens dedicated reset dialog that sets new password without requiring knowledge of current password. All password changes use scrypt hashing for enterprise-grade security.
    - **Forgot Password Flow:** Complete self-service password reset via email-based token system. Users click "Forgot password?" link on login page, enter their email, and receive a SendGrid email with a secure reset link. Tokens are single-use, expire after 1 hour, and stored in passwordResetTokens database table. Reset page validates token, allows new password entry (8+ characters with confirmation), and updates password using scrypt hashing. Security: prevents email enumeration by always returning success message regardless of email existence.
    - **Improved Login Feedback:** Failed login attempts now display user-friendly "Incorrect username or password" message instead of generic "Unauthorized" error, improving security (prevents username enumeration) and user experience.
  - **Admin Impersonation:** Admins can view the system as any user for support purposes. Strict data isolation enforced: impersonating admins can ONLY access the impersonated user's resources (forms, employment entries, aircraft experience, uploads). Permission checks updated across 23+ endpoints to respect impersonation context while preserving full admin access when not impersonating.
- **Unified Upload Center:** Supports resume and training document uploads (PDF, DOCX, DOC, RTF, TXT) with comprehensive error handling and user-friendly validation dialogs.
- **Work History Forms:** Comprehensive KA-310/TR-1005 forms with personal, employment, and detailed experience sections.
  - **Duration Calculation System:** Integrated duration calculator for airframe, powerplant, and avionics experience. Users can select employment periods or enter manual durations. Replaced legacy Years/Months Experience fields.
  - **Date Normalization:** All employment dates are automatically normalized to YYYY-MM-DD format. AI-extracted dates in YYYY-MM format are converted to YYYY-MM-01 (first day of month) to ensure proper display in HTML date inputs.
  - **Admin-Managed Employee Data:** Work history forms display job title, technician level, employee number, date of hire, and base of operations as read-only fields managed exclusively by administrators.
  - **Base of Operations:** Users are assigned to airport-coded locations (SLC for Salt Lake City, BJC for Broomfield) tracked throughout the system. Designed to be expandable for additional airport codes.
- **Admin Panel:** User management, processing queue monitoring, and AI prompt management.
  - **Comprehensive User Management:** Administrators control employee data (job title, technician level, employee number, date of hire, base of operations) through edit dialogs with validated dropdowns (12 job titles, 4 technician levels, 2 base locations).
  - **Bulk User Upload:** Admins can upload CSV/XLSX spreadsheets to create multiple users at once. Downloadable template includes all required fields. System validates each row independently, creates valid users while reporting failures with detailed error messages.
- **AI Extraction:** Enhanced AI for detailed employment and aircraft experience data extraction from documents.
  - **Aircraft Experience Extraction:** Comprehensive prompt engineering ensures accurate extraction from employment responsibilities:
    - Step-by-step extraction instructions with concrete examples from real resumes
    - Clear classification rules: airframe (aircraft body), powerplant (engines), avionics (electronics)
    - Example handling: "Maintain C-26E Metroliner" → Extract as airframe {make: "Fairchild", model: "C-26E"}
    - Robust parsing: "Repairs on Q400, EMB170, and EMB190" → Extract 3 separate entries
    - Comprehensive scan: Aircraft mentioned in duties, responsibilities, and projects are all captured
    - Defensive validation: `safeParseInt()` converts empty strings/null to undefined, preventing database errors
    - Typical results: Extracts 5-7 aircraft entries per resume (previously 0 due to vague prompt)
  - **Intelligent Capability Detection:** AI automatically identifies and checks maintenance capability checkboxes based on resume content using keyword analysis:
    - **Airframe Capabilities:** Sheet Metal Repair (detects "sheet metal repair", "structural repair", "composite repair"), Engine Runs (detects "engine run-ups", "ground runs"), Taxi Operations (detects "taxi testing", "aircraft taxi")
    - **Powerplant Capabilities:** Hot Section Inspection (detects "HSI", "hot section inspection", "turbine inspection")
    - **Avionics Capabilities:** FAR 91 Checks (detects "FAR 91", "Part 91 checks"), RVSM (detects "RVSM certification"), Installer (detects "avionics installation"), Line Maintenance (detects "line maintenance", "flight line work")
    - **Common:** Factory Training detection across all categories (detects "factory training", "OEM training")
    - Conservative approach: Capabilities only checked when explicitly mentioned in resume text
    - Enhanced logging tracks which capabilities are detected for QA purposes
    - Backward compatible: Resumes without capability mentions default all checkboxes to false
  - **Automatic Employment Mapping:** AI intelligently pre-selects employment period checkboxes for duration calculation:
    - AI extracts `employmentReferences` for each aircraft experience, identifying which employers apply
    - Example: "worked on Boeing 737 at Delta Airlines" → system auto-selects Delta Airlines employment checkbox
    - Matching logic: exact company name match + fuzzy partial matching (e.g., "Delta" matches "Delta Airlines")
    - Handles multi-employer scenarios (same aircraft experience across multiple jobs)
    - Duration automatically calculated based on pre-selected employment periods
    - Enhanced logging: "Mapped [Aircraft] experience to X employment(s): [company names]"
    - Graceful degradation: if AI can't determine employment context, checkboxes remain unselected (user can manually select)
    - Backward compatible: existing functionality unchanged if employment references not provided
- **Personal & Team Dashboards:** For tracking progress and analytics.
  - **Reusable Dashboard Architecture:** Standardized pattern for building interactive, filterable dashboards documented in `DASHBOARD_ARCHITECTURE.md`. Team dashboard features Power BI-style filtering with base of operations toggle (SLC/BJC/ALL) that reactively updates all widgets. Pattern enables easy addition of new dashboard metrics following consistent API/frontend conventions.
  - **Employee Information Display:** Dashboard hero card displays admin-managed employee data (job title, technician level, employee number, hire date) replacing previous stats cards.
  - **Interactive Dashboard Charts:** Two animated, tabbed chart visualizations built with Recharts and Framer Motion:
    - **Equipment Experience Chart:** Shows Make/Series/Model breakdown for airframes, powerplants, and avionics with horizontal bar charts displaying years of experience. Three tabs allow switching between categories with smooth 300ms fade transitions. Clickable bars open detailed breakdown showing individual technician contributions.
    - **Skills & Capabilities Chart:** Aggregates checkbox states (Sheet Metal Repair, Hot Section Inspection, FAR 91 Checks, etc.) across all experience entries, displaying total years of experience for each skill. Data sorted by experience level with custom tooltips showing exact years and months.
    - Backend endpoints (`/api/dashboard/equipment-chart`, `/api/dashboard/skills-chart`) aggregate data from the user's active work history form, consolidating entries and converting months to years for display.
    - **Instant Updates:** Charts update immediately when aircraft experience data is modified (capabilities, make/model, employment selections). TanStack Query cache invalidation ensures dashboard reflects changes without page refresh. Aircraft experience mutations automatically invalidate both chart queries for seamless user experience.
    - **Auto-Refresh Behavior:** All dashboard queries configured with `refetchOnMount: 'always'` to ensure fresh data loads every time user navigates to the dashboard page, preventing stale cached data from displaying.
  - **Technician Experience Scatter Plot (Team Dashboard):** Interactive visualization showing relationship between total years of experience and total equipment entries (airframe + powerplant + avionics) for all technicians:
    - **Color Coding:** Data points colored by base location (BJC=blue, SLC=red, Unassigned=grey)
    - **Zoom & Pan:** Multiple interaction methods supported:
      - Pan navigation: Click-and-drag to move viewport around (regular drag without modifier)
      - Box zoom: Shift+click-and-drag to select region for detailed view with visual ReferenceArea feedback
      - Mouse wheel zoom: Scroll to zoom in/out centered on cursor position
      - Zoom buttons: In/out controls with 20% increments
      - Reset zoom: One-click return to default view
      - Bounds clamping: Prevents excessive zoom beyond data range (min 5%, max 300%)
      - Keyboard event tracking: Global shift key detection for seamless pan/zoom mode switching
    - **Intelligent Label Positioning:** Domain-aware collision detection prevents label overlap:
      - Dynamic thresholds: 8% of X range, 15% of Y range (adapts to zoom level)
      - Priority-based: High-value data points (more equipment entries) get labels shown first
      - Visibility updates: Labels appear/disappear as user zooms in/out for optimal readability
    - **Drill-Down:** Clicking any data point opens detailed technician dialog showing employment history and equipment experience
    - **Filter Integration:** Base location filters reset zoom automatically to show relevant data
    - Backend endpoint (`/api/team-dashboard/technician-scatter`) aggregates individual equipment experience entries across all categories
- **Hierarchical Training Checklists:** System for managing and tracking training progress.
- **AI Prompt Management System:** Admins can customize AI prompts for document processing via a dedicated UI.

## External Dependencies
- **PostgreSQL (Neon):** Primary database.
- **Replit Object Storage (GCS-backed):** For storing user-uploaded documents.
- **OpenAI GPT-4:** Used for AI-powered document processing and data extraction.
- **SendGrid:** For automated email notifications, particularly for user email verification.