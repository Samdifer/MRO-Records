# Elevate MRO Training Center

## Overview
Elevate MRO Training Center is an aviation maintenance work history management system. It modernizes elevatemro.com by providing a platform for managing work history forms, supported by AI-powered document processing. The system streamlines tracking and verifying aviation maintenance experience using modern web technologies and Material Design 3.

## User Preferences
I want iterative development. Ask before making major changes. I prefer detailed explanations.

## System Architecture

### UI/UX Decisions
The frontend is built with React + Vite, utilizing Material Design 3. The design emphasizes clarity and professionalism, with a primary blue color and neutral grey for secondary actions. Roboto is the primary font. Navigation includes a header with dropdowns:
- **Home**: Link to homepage
- **Record Tools** (dropdown): Upload, Work History
- **Checklists** (dropdown): Maintenance P&P, Onboarding, Repair Station
- **Dashboards** (dropdown): Personal Dashboard, Team Dashboard
- **Admin** (dropdown, admin-only): Admin Panel, Checklist Management

The admin user management table includes quick-access buttons for each user: Onboarding Checklist, Edit, Reset Password, and Delete.

### Technical Implementations
- **Frontend:** React, Vite, Wouter
- **Backend:** Express.js, Passport.js
- **Database:** PostgreSQL (Neon)
- **Object Storage:** Replit Object Storage (GCS-backed)
- **AI Integration:** OpenAI GPT-4
- **Authentication:** Session-based with Passport.js local strategy, scrypt for password hashing, role-based access, and SendGrid email verification. Email domain restrictions apply. Password management includes user self-service, admin reset, and a "Forgot Password" flow with secure, expiring tokens. Admins can impersonate users for support, with strict data isolation.
- **Data Model:** PostgreSQL schema for users, email verifications, KA-310/TR-1005 forms, employment, and specialized experience tracking.
- **Background Processing:** A worker (`server/worker.ts`) handles document processing and verification cleanup.
- **Auto-save System:** Implemented with a 300ms debounce and optimistic updates.
- **Checkbox Interaction Fix:** Checkboxes in work history forms wrap inside labels (without htmlFor) to prevent focus-triggered page jumping while maintaining full click functionality on both checkbox and label text.
- **Document Processing:** Supports PDF, DOCX, DOC, RTF, and TXT formats with error handling.

### Feature Specifications
- **Unified Upload Center:** Supports resume and training document uploads with error handling. Features a Material Design 3 processing modal for resume uploads that provides real-time AI workflow visualization with polling updates every 2 seconds. The modal displays a circular progress indicator (180px diameter, 2px stroke) with a continuous sweeping animation (quarter-circle segment, 2-second cycle), step-by-step descriptions (Download → Extract Text → AI Analysis with GPT-4 → Validate Data → Create Form), and an "About 2 minutes" duration estimate. **Users can dismiss the modal at any time using the close button (X) without stopping the upload or processing**—background work continues independently, and upon completion, users are automatically redirected to the work history form. Progress states are decoupled from UI interactions. Backend polling endpoint: GET /api/processing/status/:documentType/:documentId.
- **Work History Forms:** Comprehensive KA-310/TR-1005 forms with personal, employment, and detailed experience sections. Includes a duration calculation system for airframe, powerplant, and avionics experience, with an "Aviation Experience Filter" for employment entries. Dates are normalized, and certain fields (job title, technician level, employee number, date of hire, base of operations) are admin-managed.
  
  **PDF Export:** Enhanced PDF generation with Material Design 3 styling:
  - **Employment History:** Displays ALL fields including location, operation category, full-time status, and aviation experience flag. Optimized layout fits 2 entries per page (~320px each) for efficient space utilization.
  - **Consolidated Aircraft Experience:** Single unified section combining all experience types (Airframe, Powerplant, Avionics) with type labels. Each entry shows: type identifier, entry number, make/model/series (gracefully handles missing make values), selected capabilities only (filters unchecked skills), duration (supports both manual and calculated values with proper year/month formatting), and employment references (displays linked employment entry numbers and company names). Optimized layout fits 2+ entries per page (~240px each).
- **Admin Panel:** User management, processing queue monitoring, and AI prompt management. Includes comprehensive user management for employee data and bulk user upload via CSV/XLSX.
- **AI Extraction:** Enhanced AI for detailed employment and aircraft experience data extraction.
  
  **Employment History Extraction Framework:** Structured guidance for capturing complete work history data including:
  - Employer name extraction (with parent company/division formatting, e.g., "Amentum / Buckley AFB")
  - Employment dates with strict formatting rules (YYYY-MM or YYYY-MM-DD, never fabricating missing precision)
  - Position titles with seniority indicators
  - Work location (city, state, facility/base details)
  - Operation category classification with detailed criteria (Part 145 Repair Station, Part 121 Air Carrier, Part 135 Air Carrier, General Aviation, Corporate Aviation, Military Aviation, Other)
  - Comprehensive responsibilities extraction (maintenance tasks, inspections, qualifications, supervisory duties)
  - Employment status detection (full-time vs part-time)
  - Automatic aviation relevance filtering (non-aviation jobs excluded)
  - Multiple worked examples demonstrating various resume formats and operation types
  
  **Aircraft Experience Extraction:** Comprehensive aircraft experience extraction with classification rules, intelligent capability detection based on keyword analysis (e.g., Sheet Metal Repair, Hot Section Inspection), and automatic employment mapping to pre-select employment periods for duration calculation.
- **Personal & Team Dashboards:** For tracking progress and analytics, built on a reusable architecture. Displays admin-managed employee information and features interactive chart visualizations (Equipment Experience Chart, Skills & Capabilities Chart) with Recharts and Framer Motion, providing instant updates and auto-refresh. The Team Dashboard includes an interactive Technician Experience Scatter Plot with color coding, zoom/pan functionality, intelligent label positioning, and drill-down capabilities.
- **Hierarchical Training Checklists:** Comprehensive system for managing training progress across three checklist types:
  - **Maintenance P&P Checklist** (/checklists): User self-attestation for policies and procedures
  - **Onboarding Checklist**: Accessible via Checklists dropdown menu (/onboarding for current user's own checklist) and Admin Panel user table (/onboarding/:userId for admins viewing specific users). Users can complete their own checklist items; admins have full editing capabilities.
  - **Repair Station Documentation Review** (/repair-station, /repair-station/:userId): Hybrid user self-completion and admin override capabilities
  
  Each checklist features multi-section structure, progress tracking, revision management, completion timestamps, and recurrent training date calculations (12 months from completion). Admin dashboard (/admin/checklists) displays completion percentages across all users with search/filter, sortable columns, and status badges.
  
  **CSV Bulk Management:** Admins can download CSV templates and upload bulk checklist content via the Checklist Management Dashboard. CSV format includes columns: Tab Name, Tab Order, Section Name, Section Order, Item Code, Item Content, Revision Number, Item Order. Upload validates row data, prevents formula injection, enforces 5MB size limit, and provides detailed error reporting with row numbers.
- **AI Prompt Management System:** Admins can customize AI prompts via a dedicated UI.

## External Dependencies
- **PostgreSQL (Neon):** Primary database.
- **Replit Object Storage (GCS-backed):** For storing user-uploaded documents.
- **OpenAI GPT-4:** Used for AI-powered document processing and data extraction.
- **SendGrid:** For automated email notifications (e.g., email verification).