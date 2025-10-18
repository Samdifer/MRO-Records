# Elevate MRO Training Center

## Overview
Elevate MRO Training Center is an aviation maintenance work history management system. It aims to modernize elevatemro.com by providing a platform for managing work history forms, supported by AI-powered document processing. The system streamlines tracking and verifying aviation maintenance experience using modern web technologies and Material Design 3.

## User Preferences
I want iterative development. Ask before making major changes. I prefer detailed explanations.

## System Architecture

### UI/UX Decisions
The frontend is built with React + Vite, utilizing Material Design 3 for a modern and consistent user interface. The design emphasizes clarity, professionalism, with a primary blue color and neutral grey for secondary actions. Roboto is the primary font, with Roboto Mono for data and forms.

### Technical Implementations
- **Frontend:** React, Vite, Wouter (routing)
- **Backend:** Express.js, Passport.js (authentication)
- **Database:** PostgreSQL (Neon)
- **Object Storage:** Replit Object Storage (GCS-backed)
- **AI Integration:** OpenAI GPT-4
- **Authentication:** Session-based with Passport.js local strategy, scrypt for password hashing, role-based access (admin/user), and email verification via SendGrid.
- **Data Model:** PostgreSQL schema for users, email verifications, KA-310/TR-1005 work history forms, employment entries, and specialized airframe, powerplant, and avionics experience tracking.
- **Background Processing:** A dedicated worker (`server/worker.ts`) handles document processing (text extraction, OpenAI calls) and verification cleanup.
- **Auto-save System:** Implemented with a 300ms debounce and optimistic updates across all form sections.

### Feature Specifications
- **Authentication:** Email verification, scrypt hashing, role-based access, SendGrid for emails.
- **Unified Upload Center:** Supports resume and training document uploads (PDF, DOCX, TXT).
- **Work History Forms:** Comprehensive KA-310/TR-1005 forms with personal, employment, and detailed experience sections.
  - **Duration Calculation System:** Integrated duration calculator for airframe, powerplant, and avionics experience. Users can select employment periods or enter manual durations. Replaced legacy Years/Months Experience fields.
  - **Date Normalization:** All employment dates are automatically normalized to YYYY-MM-DD format. AI-extracted dates in YYYY-MM format are converted to YYYY-MM-01 (first day of month) to ensure proper display in HTML date inputs.
  - **Admin-Managed Employee Data:** Work history forms display job title, technician level, employee number, and date of hire as read-only fields managed exclusively by administrators.
- **Admin Panel:** User management, processing queue monitoring, and AI prompt management.
  - **Comprehensive User Management:** Administrators control employee data (job title, technician level, employee number, date of hire) through edit dialogs with validated dropdowns (12 job titles, 4 technician levels).
  - **Bulk User Upload:** Admins can upload CSV/XLSX spreadsheets to create multiple users at once. Downloadable template includes all required fields. System validates each row independently, creates valid users while reporting failures with detailed error messages.
- **AI Extraction:** Enhanced AI for detailed employment and aircraft experience data extraction from documents.
- **Personal & Team Dashboards:** For tracking progress and analytics.
  - **Employee Information Display:** Dashboard hero card displays admin-managed employee data (job title, technician level, employee number, hire date) replacing previous stats cards.
- **Hierarchical Training Checklists:** System for managing and tracking training progress.
- **AI Prompt Management System:** Admins can customize AI prompts for document processing via a dedicated UI.

## External Dependencies
- **PostgreSQL (Neon):** Primary database.
- **Replit Object Storage (GCS-backed):** For storing user-uploaded documents.
- **OpenAI GPT-4:** Used for AI-powered document processing and data extraction.
- **SendGrid:** For automated email notifications, particularly for user email verification.