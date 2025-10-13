# Design Guidelines: Elevate MRO Training Center

## Design Approach
**Selected System:** Material Design 3 (Material You)  
**Justification:** Aviation maintenance work history management requires clarity, hierarchy, and efficiency. Material Design's elevation system, structured components, and emphasis on data display makes it ideal for this utility-focused application with complex forms, dashboards, and document processing workflows.

## Core Design Principles
- **Data Clarity First:** Information hierarchy optimized for quick scanning and data entry
- **Progressive Disclosure:** Complex workflows revealed step-by-step to reduce cognitive load
- **Status Transparency:** Clear visual feedback for all processing states and user actions
- **Professional Trust:** Design conveys reliability and compliance-ready accuracy

## Color Palette

### Light Mode
- **Primary Blue:** 210 100% 45% (Aviation blue - trust and professionalism)
- **Primary Container:** 210 100% 95% (Light blue backgrounds for cards)
- **Secondary Grey:** 220 10% 50% (Neutral grey for secondary actions)
- **Surface:** 0 0% 98% (Off-white background)
- **Surface Container:** 0 0% 95% (Card/container background)
- **Error:** 0 72% 51% (Status indicators for failures)
- **Success:** 142 76% 36% (Completed/verified states)
- **Warning:** 38 92% 50% (Pending/review states)

### Dark Mode
- **Primary Blue:** 210 100% 70% (Lighter blue for dark backgrounds)
- **Primary Container:** 210 60% 20% (Dark blue containers)
- **Secondary Grey:** 220 10% 60% (Lighter grey for contrast)
- **Surface:** 220 15% 12% (Dark background)
- **Surface Container:** 220 12% 16% (Elevated dark containers)
- **Error:** 0 72% 60% (Adjusted for dark mode contrast)
- **Success:** 142 60% 50% (Adjusted green)
- **Warning:** 38 92% 60% (Adjusted amber)

### Status Color System
- **Draft (◯):** 220 10% 40% (Grey - unprocessed)
- **Submitted (✓):** 142 76% 36% (Green - completed)
- **Queued (⏳):** 38 92% 50% (Amber - waiting)
- **Processing (⚙):** 210 100% 45% (Blue - active)
- **Failed (✗):** 0 72% 51% (Red - error)

## Typography
- **Font Family:** Roboto (primary), Roboto Mono (data/forms)
- **Display Large:** 57px/64px, Regular (Page titles)
- **Headline Large:** 32px/40px, Regular (Section headers)
- **Headline Medium:** 28px/36px, Regular (Subsection headers)
- **Title Large:** 22px/28px, Medium (Card titles, form sections)
- **Body Large:** 16px/24px, Regular (Primary content)
- **Body Medium:** 14px/20px, Regular (Secondary content, form labels)
- **Label Large:** 14px/20px, Medium (Buttons, tabs)
- **Label Small:** 11px/16px, Medium (Captions, helper text)

## Layout System
**Spacing Units:** Use Tailwind spacing based on 4px base unit  
**Common Spacing:** p-3 (12px), p-4 (16px), p-6 (24px), p-8 (32px), gap-4, gap-6  
**Container Max Width:** max-w-7xl for dashboards, max-w-4xl for forms  
**Grid System:** 12-column responsive grid (grid-cols-1 md:grid-cols-2 lg:grid-cols-3)

### Page Structure
- **Navigation:** Fixed top app bar (64px height) with role-based menu items
- **Content Area:** py-6 px-4 md:px-6 lg:px-8 with max-width containers
- **Spacing Hierarchy:** 
  - Between major sections: space-y-8
  - Between cards/components: space-y-6
  - Within cards: space-y-4
  - Form fields: space-y-3

## Component Library

### Navigation
- **Top App Bar:** Material elevation-2, blue primary background, white text, includes user role badge
- **Navigation Drawer (Mobile):** Slide-in from left, overlay with scrim
- **Tab Navigation:** Material tabs for multi-step forms and dashboard views
- **Breadcrumbs:** For nested navigation (Admin > Users > Edit)

### Core UI Elements
- **Buttons:** 
  - Filled (primary actions): Blue background, white text, 40px height
  - Outlined (secondary): Blue border, transparent background
  - Text (tertiary): No border, blue text
  - All with Material ripple effect and elevation on hover
- **Cards:** elevation-1 default, elevation-3 on hover, rounded-lg, p-6
- **Chips:** Status indicators with icon + text, rounded-full, px-3 py-1
- **FAB (Upload):** Fixed bottom-right for primary upload action, blue background

### Forms
- **Text Fields:** Material outlined variant, 56px height, floating labels
- **Select/Dropdown:** Material outlined with dropdown icon
- **Checkboxes/Radio:** Material design with blue accent, 18px touch target
- **File Upload Zone:** Dashed border card with drag-drop, blue accent on hover
- **Document Type Toggle:** Material segmented button (Resume/Training Document)
- **Form Sections:** Collapsible accordions for long forms

### Data Display
- **Tables:** Sticky header, zebra striping (subtle grey), row hover states, sortable columns
- **Status Badges:** Rounded-full chips with icon + text + color coding
- **Progress Indicators:** 
  - Linear (document processing): Blue with percentage
  - Circular (loading states): Indeterminate spinner
  - Stepper (multi-step forms): Numbered steps with connecting lines
- **Charts (Plotly):** Blue primary color scheme, grey secondaries, responsive

### Overlays
- **Dialogs:** Material elevation-24, max-w-md, rounded-lg, with scrim overlay
- **Snackbars:** Bottom-center, 4-second duration, action button optional
- **Tooltips:** elevation-8, dark background, white text, 8px offset

### Document Management
- **Document Cards:** Thumbnail preview (left), metadata (center), actions (right)
- **Preview Modal:** Full-screen overlay with PDF/image viewer
- **Download Button:** Material icon button with tooltip

## Dashboard Layouts

### Personal Dashboard
- **Hero Stats Card:** Full-width, gradient blue background, key metrics (certifications, experience, completion %)
- **3-Column Grid (Desktop):** Recent forms | Training progress | Documents
- **Mobile:** Stacked single column

### Team Dashboard  
- **Analytics Grid:** 2x2 on desktop, stacked on mobile
- **Skills Matrix:** Interactive heatmap with Material tooltips
- **Charts:** Plotly with blue/grey palette, responsive containers

### Admin Panel
- **Split Layout:** Left sidebar (navigation tree) | Right content area (user tables, batch processing)
- **Batch Processing Queue:** Table with real-time status updates, filter chips

## Animations
Use sparingly and purposefully:
- **Page Transitions:** 200ms ease-in-out fade
- **Card Hover:** Elevation change (100ms)
- **Button Ripple:** Material standard ripple effect
- **Progress Indicators:** Smooth indeterminate animation
- **Status Changes:** 300ms color transition

## Accessibility
- **WCAG AA Compliance:** All color combinations meet 4.5:1 contrast ratio minimum
- **Keyboard Navigation:** Full support with visible focus indicators (2px blue outline)
- **Screen Readers:** Proper ARIA labels on all interactive elements, status announcements for processing
- **Focus Management:** Logical tab order, skip links for main content
- **Error States:** Red text + icon, clear error messages below fields

## Images
**Placement:** Minimal use - this is a utility application  
**Login Page:** Abstract aviation-themed illustration (blueprint/technical drawing style) on right side (50% width on desktop)  
**Empty States:** Simple line illustrations (no documents uploaded, no team members, etc.)  
**User Avatars:** Circular, 40px default, initials fallback with blue background  

No large hero images - focus on data density and functionality over visual marketing.