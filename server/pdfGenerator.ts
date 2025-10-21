import PDFDocument from "pdfkit";
import type { 
  WorkHistoryForm, 
  EmploymentEntry,
  AirframeExperience,
  PowerplantExperience,
  AvionicsExperience 
} from "@shared/schema";

// Material Design 3 Color Palette (adapted for print)
const colors = {
  primary: "#1976D2",      // Blue
  onPrimary: "#FFFFFF",
  secondary: "#424242",    // Grey
  onSecondary: "#FFFFFF",
  surface: "#FFFFFF",
  onSurface: "#1C1B1F",
  onSurfaceVariant: "#49454F",
  outline: "#79747E",
  background: "#FDFCFF",
};

// Typography sizes
const typography = {
  displayLarge: 28,
  headlineLarge: 24,
  headlineMedium: 20,
  headlineSmall: 18,
  titleLarge: 16,
  titleMedium: 14,
  titleSmall: 12,
  bodyLarge: 14,
  bodyMedium: 12,
  bodySmall: 11,
  labelLarge: 12,
  labelMedium: 11,
  labelSmall: 10,
};

interface DashboardData {
  totalAviationMonths: number;
  totalAirframeMonths: number;
  totalPowerplantMonths: number;
  totalAvionicsMonths: number;
  airframeCount: number;
  powerplantCount: number;
  avionicsCount: number;
  employmentCount: number;
}

interface PDFGenerationData {
  form: WorkHistoryForm;
  employmentEntries: EmploymentEntry[];
  airframeExperience: AirframeExperience[];
  powerplantExperience: PowerplantExperience[];
  avionicsExperience: AvionicsExperience[];
  dashboard: DashboardData;
}

export function generateWorkHistoryPDF(data: PDFGenerationData): PDFKit.PDFDocument {
  const doc = new PDFDocument({
    size: "LETTER",
    margins: {
      top: 50,
      bottom: 50,
      left: 50,
      right: 50,
    },
    info: {
      Title: `Work History - ${data.form.firstName} ${data.form.lastName}`,
      Author: "Elevate MRO Training Center",
      Subject: "EMRO Work History and Experience Record",
    },
  });

  // Track current Y position
  let currentY = 50;

  // Header Section
  currentY = addHeader(doc, data.form, currentY);
  
  // Personal Dashboard Summary
  currentY = addDashboardSummary(doc, data.dashboard, currentY);
  
  // Personal Information
  currentY = addPersonalInformation(doc, data.form, currentY);
  
  // Employment Entries
  currentY = addEmploymentEntries(doc, data.employmentEntries, currentY);
  
  // Consolidated Aircraft Experience (all types together)
  currentY = addConsolidatedAircraftExperience(
    doc, 
    data.airframeExperience, 
    data.powerplantExperience, 
    data.avionicsExperience,
    data.employmentEntries,
    currentY
  );
  
  // Footer with generation info
  addFooter(doc);

  // Note: Do not call doc.end() here - let the caller pipe and finalize
  return doc;
}

function addHeader(doc: PDFKit.PDFDocument, form: WorkHistoryForm, startY: number): number {
  const pageWidth = doc.page.width - 100;
  
  // Company branding
  doc
    .fontSize(typography.displayLarge)
    .fillColor(colors.primary)
    .font("Helvetica-Bold")
    .text("Elevate MRO Training Center", 50, startY, { align: "center" });
  
  startY += 40;
  
  // Document title
  doc
    .fontSize(typography.headlineLarge)
    .fillColor(colors.onSurface)
    .font("Helvetica-Bold")
    .text("Work History and Experience Record", 50, startY, { align: "center" });
  
  startY += 35;
  
  // Metadata box
  doc
    .rect(50, startY, pageWidth, 80)
    .fillAndStroke(colors.surface, colors.outline);
  
  const metadataY = startY + 15;
  
  doc
    .fontSize(typography.labelLarge)
    .fillColor(colors.onSurfaceVariant)
    .font("Helvetica")
    .text("Employee:", 60, metadataY);
  
  doc
    .fontSize(typography.bodyLarge)
    .fillColor(colors.onSurface)
    .font("Helvetica-Bold")
    .text(`${form.firstName || ""} ${form.lastName || ""}`, 140, metadataY);
  
  doc
    .fontSize(typography.labelLarge)
    .fillColor(colors.onSurfaceVariant)
    .font("Helvetica")
    .text("Form Created:", 60, metadataY + 20);
  
  doc
    .fontSize(typography.bodyLarge)
    .fillColor(colors.onSurface)
    .font("Helvetica")
    .text(new Date(form.createdAt).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }), 140, metadataY + 20);
  
  doc
    .fontSize(typography.labelLarge)
    .fillColor(colors.onSurfaceVariant)
    .font("Helvetica")
    .text("Report Generated:", 60, metadataY + 40);
  
  doc
    .fontSize(typography.bodyLarge)
    .fillColor(colors.onSurface)
    .font("Helvetica")
    .text(new Date().toLocaleString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }), 140, metadataY + 40);
  
  return startY + 100;
}

function addDashboardSummary(doc: PDFKit.PDFDocument, dashboard: DashboardData, startY: number): number {
  checkPageSpace(doc, startY, 200);
  
  // Section header
  doc
    .fontSize(typography.headlineMedium)
    .fillColor(colors.primary)
    .font("Helvetica-Bold")
    .text("Experience Summary", 50, startY);
  
  startY += 30;
  
  // Stats grid
  const colWidth = (doc.page.width - 140) / 4;
  
  // Experience months row
  drawStatBox(doc, 50, startY, colWidth, "Total Aviation", `${dashboard.totalAviationMonths} months`);
  drawStatBox(doc, 50 + colWidth + 10, startY, colWidth, "Airframe", `${dashboard.totalAirframeMonths} months`);
  drawStatBox(doc, 50 + (colWidth + 10) * 2, startY, colWidth, "Powerplant", `${dashboard.totalPowerplantMonths} months`);
  drawStatBox(doc, 50 + (colWidth + 10) * 3, startY, colWidth, "Avionics", `${dashboard.totalAvionicsMonths} months`);
  
  startY += 85;
  
  // Equipment count row
  drawStatBox(doc, 50, startY, colWidth, "Employment", `${dashboard.employmentCount} entries`);
  drawStatBox(doc, 50 + colWidth + 10, startY, colWidth, "Airframe Eq.", `${dashboard.airframeCount} types`);
  drawStatBox(doc, 50 + (colWidth + 10) * 2, startY, colWidth, "Powerplant Eq.", `${dashboard.powerplantCount} types`);
  drawStatBox(doc, 50 + (colWidth + 10) * 3, startY, colWidth, "Avionics Eq.", `${dashboard.avionicsCount} types`);
  
  return startY + 100;
}

function drawStatBox(doc: PDFKit.PDFDocument, x: number, y: number, width: number, label: string, value: string) {
  // Box background
  doc
    .rect(x, y, width, 70)
    .fillAndStroke("#E8F4FD", colors.outline);
  
  // Label
  doc
    .fontSize(typography.labelMedium)
    .fillColor(colors.onSurfaceVariant)
    .font("Helvetica")
    .text(label, x + 10, y + 15, { width: width - 20, align: "center" });
  
  // Value
  doc
    .fontSize(typography.titleLarge)
    .fillColor(colors.primary)
    .font("Helvetica-Bold")
    .text(value, x + 10, y + 35, { width: width - 20, align: "center" });
}

function addPersonalInformation(doc: PDFKit.PDFDocument, form: WorkHistoryForm, startY: number): number {
  checkPageSpace(doc, startY, 250);
  
  // Section header
  doc
    .fontSize(typography.headlineMedium)
    .fillColor(colors.primary)
    .font("Helvetica-Bold")
    .text("Personal Information", 50, startY);
  
  startY += 35;
  
  const fields = [
    { label: "Name", value: `${form.firstName || ""} ${form.lastName || ""}` },
    { label: "Email", value: form.email || "N/A" },
    { label: "Role Title", value: form.roleTitle || "N/A" },
    { label: "Date of Hire", value: form.dateOfHire ? formatDate(form.dateOfHire) : "N/A" },
    { label: "A&P Certificate Number", value: form.apCertificateNumber || "N/A" },
    { label: "IA Status", value: form.iaStatus || "N/A" },
    { label: "Employment Scope", value: form.employmentScope || "N/A" },
    { label: "Additional Duties", value: form.additionalDuties || "N/A" },
  ];
  
  for (const field of fields) {
    startY = addField(doc, field.label, field.value, startY);
    startY += 25;
  }
  
  return startY + 20;
}

function addEmploymentEntries(doc: PDFKit.PDFDocument, entries: EmploymentEntry[], startY: number): number {
  checkPageSpace(doc, startY, 100);
  
  // Section header
  doc
    .fontSize(typography.headlineMedium)
    .fillColor(colors.primary)
    .font("Helvetica-Bold")
    .text("Employment History", 50, startY);
  
  startY += 35;
  
  if (entries.length === 0) {
    doc
      .fontSize(typography.bodyMedium)
      .fillColor(colors.onSurfaceVariant)
      .font("Helvetica")
      .text("No employment entries recorded", 50, startY);
    return startY + 30;
  }
  
  // Sort by entry number
  const sortedEntries = [...entries].sort((a, b) => a.entryNumber - b.entryNumber);
  
  for (const entry of sortedEntries) {
    // Check if we need space for 2 entries per page (each ~320px)
    const entryHeight = 320;
    startY = checkPageSpace(doc, startY, entryHeight);
    
    // Entry box - increased height to fit all information
    doc
      .rect(50, startY, doc.page.width - 100, entryHeight)
      .fillAndStroke(colors.surface, colors.outline);
    
    let entryY = startY + 12;
    
    // Entry number header
    doc
      .fontSize(typography.titleMedium)
      .fillColor(colors.primary)
      .font("Helvetica-Bold")
      .text(`Entry #${entry.entryNumber}`, 60, entryY);
    
    entryY += 22;
    
    // Company and position
    const company = entry.companyName || "N/A";
    const position = entry.positionTitle || "N/A";
    doc
      .fontSize(typography.bodyLarge)
      .fillColor(colors.onSurface)
      .font("Helvetica-Bold")
      .text(`${company} - ${position}`, 60, entryY, { width: doc.page.width - 120 });
    
    entryY += 20;
    
    // Dates
    const startDate = entry.startDate ? formatDate(entry.startDate) : "N/A";
    const endDate = entry.endDate ? formatDate(entry.endDate) : "Present";
    doc
      .fontSize(typography.bodyMedium)
      .fillColor(colors.onSurfaceVariant)
      .font("Helvetica")
      .text(`Dates: ${startDate} - ${endDate}`, 60, entryY);
    
    entryY += 18;
    
    // Work address (location)
    if (entry.workAddress) {
      doc
        .fontSize(typography.bodyMedium)
        .fillColor(colors.onSurfaceVariant)
        .font("Helvetica")
        .text(`Location: ${entry.workAddress}`, 60, entryY, { width: doc.page.width - 120 });
      entryY += 18;
    }
    
    // Operation category
    if (entry.operationCategory) {
      doc
        .fontSize(typography.bodyMedium)
        .fillColor(colors.onSurfaceVariant)
        .font("Helvetica")
        .text(`Operation Category: ${entry.operationCategory}`, 60, entryY);
      entryY += 18;
    }
    
    // Employment status flags
    const statusFlags = [];
    if (entry.isFullTime) statusFlags.push("Full-Time");
    if (entry.countAsAviationExperience) statusFlags.push("Counts as Aviation Experience");
    
    if (statusFlags.length > 0) {
      doc
        .fontSize(typography.bodySmall)
        .fillColor(colors.primary)
        .font("Helvetica")
        .text(statusFlags.join(" • "), 60, entryY);
      entryY += 18;
    }
    
    // Responsibilities - allow more space
    if (entry.responsibilities) {
      doc
        .fontSize(typography.labelSmall)
        .fillColor(colors.onSurfaceVariant)
        .font("Helvetica-Bold")
        .text("Responsibilities:", 60, entryY);
      
      entryY += 14;
      
      doc
        .fontSize(typography.bodySmall)
        .fillColor(colors.onSurface)
        .font("Helvetica")
        .text(entry.responsibilities, 60, entryY, { 
          width: doc.page.width - 120,
          height: 120,
          ellipsis: true 
        });
    }
    
    startY += entryHeight + 15;
  }
  
  return startY + 20;
}

function addConsolidatedAircraftExperience(
  doc: PDFKit.PDFDocument,
  airframeEntries: AirframeExperience[],
  powerplantEntries: PowerplantExperience[],
  avionicsEntries: AvionicsExperience[],
  employmentEntries: EmploymentEntry[],
  startY: number
): number {
  checkPageSpace(doc, startY, 100);
  
  // Section header
  doc
    .fontSize(typography.headlineMedium)
    .fillColor(colors.primary)
    .font("Helvetica-Bold")
    .text("Aircraft Experience", 50, startY);
  
  startY += 35;
  
  // Combine all experience entries with type labels
  interface CombinedEntry {
    type: "Airframe" | "Powerplant" | "Avionics";
    entryNumber: number;
    data: AirframeExperience | PowerplantExperience | AvionicsExperience;
  }
  
  const allEntries: CombinedEntry[] = [
    ...airframeEntries.map(e => ({ type: "Airframe" as const, entryNumber: e.entryNumber, data: e })),
    ...powerplantEntries.map(e => ({ type: "Powerplant" as const, entryNumber: e.entryNumber, data: e })),
    ...avionicsEntries.map(e => ({ type: "Avionics" as const, entryNumber: e.entryNumber, data: e })),
  ];
  
  if (allEntries.length === 0) {
    doc
      .fontSize(typography.bodyMedium)
      .fillColor(colors.onSurfaceVariant)
      .font("Helvetica")
      .text("No aircraft experience recorded", 50, startY);
    return startY + 30;
  }
  
  // Sort by type first, then entry number
  const sortedEntries = allEntries.sort((a, b) => {
    if (a.type !== b.type) {
      const order = { "Airframe": 1, "Powerplant": 2, "Avionics": 3 };
      return order[a.type] - order[b.type];
    }
    return a.entryNumber - b.entryNumber;
  });
  
  for (const { type, data: entry } of sortedEntries) {
    // Fit at least 2 entries per page (~320px each)
    const entryHeight = 240;
    startY = checkPageSpace(doc, startY, entryHeight);
    
    // Entry box
    doc
      .rect(50, startY, doc.page.width - 100, entryHeight)
      .fillAndStroke(colors.surface, colors.outline);
    
    let entryY = startY + 12;
    
    // Type and entry number header
    doc
      .fontSize(typography.titleMedium)
      .fillColor(colors.primary)
      .font("Helvetica-Bold")
      .text(`${type} - Entry #${entry.entryNumber}`, 60, entryY);
    
    entryY += 22;
    
    // Equipment info (make, model, series)
    const make = getEquipmentField(entry, "make") || "N/A";
    const model = getEquipmentField(entry, "model") || "N/A";
    const series = getEquipmentField(entry, "series") || "";
    
    doc
      .fontSize(typography.bodyLarge)
      .fillColor(colors.onSurface)
      .font("Helvetica-Bold")
      .text(`${make} ${model}${series ? " " + series : ""}`, 60, entryY, { width: doc.page.width - 120 });
    
    entryY += 22;
    
    // Selected capabilities/skills (only checked ones)
    const flags = getExperienceFlags(entry, type);
    if (flags.length > 0) {
      doc
        .fontSize(typography.labelSmall)
        .fillColor(colors.onSurfaceVariant)
        .font("Helvetica-Bold")
        .text("Capabilities:", 60, entryY);
      
      entryY += 14;
      
      doc
        .fontSize(typography.bodySmall)
        .fillColor(colors.onSurface)
        .font("Helvetica")
        .text(flags.join(" • "), 60, entryY, { width: doc.page.width - 120 });
      
      entryY += 18;
    }
    
    // Duration calculation
    let durationText = "0 months";
    let durationMonths = 0;
    
    if (entry.useManualDuration) {
      const years = entry.manualYears || 0;
      const months = entry.manualMonths || 0;
      durationMonths = years * 12 + months;
      if (years > 0 && months > 0) {
        durationText = `${years} year${years !== 1 ? 's' : ''}, ${months} month${months !== 1 ? 's' : ''}`;
      } else if (years > 0) {
        durationText = `${years} year${years !== 1 ? 's' : ''}`;
      } else {
        durationText = `${months} month${months !== 1 ? 's' : ''}`;
      }
    } else {
      const years = entry.yearsExperience || 0;
      const months = entry.monthsExperience || 0;
      durationMonths = years * 12 + months;
      if (years > 0 && months > 0) {
        durationText = `${years} year${years !== 1 ? 's' : ''}, ${months} month${months !== 1 ? 's' : ''}`;
      } else if (years > 0) {
        durationText = `${years} year${years !== 1 ? 's' : ''}`;
      } else {
        durationText = `${months} month${months !== 1 ? 's' : ''}`;
      }
    }
    
    doc
      .fontSize(typography.bodyMedium)
      .fillColor(colors.onSurfaceVariant)
      .font("Helvetica")
      .text(`Duration: ${durationText}`, 60, entryY);
    
    entryY += 18;
    
    // Employment entry references (location/time source)
    if (entry.selectedEmploymentIds && entry.selectedEmploymentIds.length > 0) {
      const selectedRefs = entry.selectedEmploymentIds
        .map(id => {
          const emp = employmentEntries.find(e => e.id === id);
          return emp ? `Entry #${emp.entryNumber} (${emp.companyName || 'N/A'})` : null;
        })
        .filter(Boolean);
      
      if (selectedRefs.length > 0) {
        doc
          .fontSize(typography.labelSmall)
          .fillColor(colors.onSurfaceVariant)
          .font("Helvetica-Bold")
          .text("Employment Reference:", 60, entryY);
        
        entryY += 14;
        
        doc
          .fontSize(typography.bodySmall)
          .fillColor(colors.onSurface)
          .font("Helvetica")
          .text(selectedRefs.join(", "), 60, entryY, { width: doc.page.width - 120 });
        
        entryY += 18;
      }
    }
    
    if (entry.includeCurrentEmployment) {
      doc
        .fontSize(typography.bodySmall)
        .fillColor(colors.onSurface)
        .font("Helvetica")
        .text("Includes current employment at Elevate MRO", 60, entryY);
    }
    
    startY += entryHeight + 15;
  }
  
  return startY + 20;
}

function getEquipmentField(entry: any, field: string): string | null {
  // Determine entry type by checking which field names exist (not their values)
  const fieldName = field.charAt(0).toUpperCase() + field.slice(1);
  
  // Check for airframe fields
  if (`aircraft${fieldName}` in entry) {
    return entry[`aircraft${fieldName}`] || null;
  }
  
  // Check for powerplant fields
  if (`powerplant${fieldName}` in entry) {
    return entry[`powerplant${fieldName}`] || null;
  }
  
  // Check for avionics fields
  if (`avionics${fieldName}` in entry) {
    return entry[`avionics${fieldName}`] || null;
  }
  
  return null;
}

function getExperienceFlags(entry: any, type: string): string[] {
  const flags: string[] = [];
  
  if (type === "Airframe") {
    if (entry.sheetMetalRepair) flags.push("Sheet Metal Repair");
    if (entry.engineRuns) flags.push("Engine Runs");
    if (entry.taxi) flags.push("Taxi");
    if (entry.hasFactoryTraining) flags.push("Factory Training");
  } else if (type === "Powerplant") {
    if (entry.hotSectionInspection) flags.push("Hot Section Inspection");
    if (entry.hasFactoryTraining) flags.push("Factory Training");
  } else if (type === "Avionics") {
    if (entry.far91Checks) flags.push("FAR 91.411/413");
    if (entry.rvsm) flags.push("RVSM");
    if (entry.installer) flags.push("Installer");
    if (entry.lineMaintenance) flags.push("Line Maintenance");
    if (entry.hasFactoryTraining) flags.push("Factory Training");
  }
  
  return flags;
}

function addField(doc: PDFKit.PDFDocument, label: string, value: string, y: number): number {
  doc
    .fontSize(typography.labelMedium)
    .fillColor(colors.onSurfaceVariant)
    .font("Helvetica")
    .text(`${label}:`, 50, y);
  
  doc
    .fontSize(typography.bodyMedium)
    .fillColor(colors.onSurface)
    .font("Helvetica")
    .text(value, 200, y, { width: doc.page.width - 250 });
  
  return y;
}

function addFooter(doc: PDFKit.PDFDocument) {
  // Add footer to the current (last) page
  // Note: We add a generation timestamp instead of page numbers to avoid buffer issues
  const generatedDate = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  
  doc
    .fontSize(typography.bodySmall)
    .fillColor(colors.onSurfaceVariant)
    .font("Helvetica")
    .text(
      `Generated on ${generatedDate} | Elevate MRO Training Center`,
      50,
      doc.page.height - 30,
      { align: "center", width: doc.page.width - 100 }
    );
}

function checkPageSpace(doc: PDFKit.PDFDocument, currentY: number, requiredSpace: number) {
  if (currentY + requiredSpace > doc.page.height - 80) {
    doc.addPage();
    return 50;
  }
  return currentY;
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function sanitizeFilename(name: string): string {
  // Remove or replace characters that are invalid in filenames
  return name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "") // Remove invalid characters
    .replace(/\s+/g, "_") // Replace spaces with underscores
    .replace(/\.+/g, ".") // Replace multiple dots with single dot
    .trim();
}
