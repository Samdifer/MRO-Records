import { storage } from "./storage";
import { objectStorage } from "./objectStorage";
import { extractTextFromDocument } from "./documentProcessor";
import { extractResumeData, mapTrainingDocument } from "./openai";

const POLL_INTERVAL = 10000; // 10 seconds
const CLEANUP_INTERVAL = 600000; // 10 minutes
let isProcessing = false;

/**
 * Normalize date to YYYY-MM-DD format for HTML date inputs and database storage
 * 
 * This function handles partial dates from resume scanning where only month and year are provided.
 * When a resume lists employment dates as "June 2020" instead of a specific day, the AI extraction
 * returns YYYY-MM format, and this function automatically assigns the first day of that month.
 * 
 * Conversion rules:
 * - YYYY-MM-DD format: Returned as-is (e.g., "2020-06-15" → "2020-06-15")
 * - YYYY-MM format: First day of month is assigned (e.g., "2020-06" → "2020-06-01")
 * - Other parseable formats: Converted to YYYY-MM-DD
 * - Invalid/unparseable dates: Returns undefined
 * 
 * This ensures that employment history forms can be properly filled even when resumes
 * only provide partial date information.
 */
function normalizeDateForStorage(dateStr: string | undefined): string | undefined {
  if (!dateStr) return undefined;
  
  // Trim whitespace
  const trimmed = dateStr.trim();
  
  // If already in YYYY-MM-DD format, return as-is
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  
  // If in YYYY-MM format (partial date with month and year only),
  // automatically assign the first day of the month
  if (/^\d{4}-\d{2}$/.test(trimmed)) {
    return `${trimmed}-01`;
  }
  
  // If other format, try to parse and convert
  try {
    const date = new Date(trimmed);
    if (!isNaN(date.getTime())) {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  } catch (e) {
    console.warn(`Could not parse date: ${dateStr}`);
  }
  
  return undefined;
}

/**
 * Match employment references from AI extraction to actual employment entry IDs
 * Returns array of employment IDs that match the company names in employmentReferences
 */
// Helper function to safely parse integer values from AI extraction
// Converts empty strings, null, undefined, or invalid values to undefined
function safeParseInt(value: any): number | undefined {
  if (value === null || value === undefined || value === '') {
    return undefined;
  }
  const parsed = parseInt(String(value), 10);
  return isNaN(parsed) ? undefined : parsed;
}

function matchEmploymentReferences(
  employmentReferences: string[] | undefined,
  companyToEmploymentIds: Map<string, string[]>
): string[] {
  if (!employmentReferences || employmentReferences.length === 0) {
    return [];
  }
  
  const matchedIds: string[] = [];
  
  for (const reference of employmentReferences) {
    const normalizedRef = reference.toLowerCase().trim();
    
    // Try exact match first
    if (companyToEmploymentIds.has(normalizedRef)) {
      matchedIds.push(...companyToEmploymentIds.get(normalizedRef)!);
      continue;
    }
    
    // Try partial matching (e.g., "Delta" matches "Delta Airlines")
    for (const [companyName, ids] of Array.from(companyToEmploymentIds.entries())) {
      if (companyName.includes(normalizedRef) || normalizedRef.includes(companyName)) {
        matchedIds.push(...ids);
        break; // Only match one company per reference
      }
    }
  }
  
  // Remove duplicates
  return Array.from(new Set(matchedIds));
}

export async function startProcessingWorker() {
  console.log("Background processing worker started");
  
  // Main processing loop
  setInterval(async () => {
    if (isProcessing) return;
    
    try {
      isProcessing = true;
      await processNextTask();
    } catch (error) {
      console.error("Worker error:", error);
    } finally {
      isProcessing = false;
    }
  }, POLL_INTERVAL);

  // Cleanup expired verification codes every 10 minutes
  setInterval(async () => {
    try {
      await storage.cleanupExpiredVerifications();
      console.log("Cleaned up expired verification codes");
    } catch (error) {
      console.error("Verification cleanup error:", error);
    }
  }, CLEANUP_INTERVAL);
}

async function processNextTask() {
  const queue = await storage.getProcessingQueue();
  const queuedTask = queue.find(task => task.status === 'queued');
  
  if (!queuedTask) return;

  console.log(`Processing task ${queuedTask.id} (${queuedTask.documentType})`);

  try {
    await storage.updateProcessingTask(queuedTask.id, {
      status: "processing",
      progress: 10,
    });

    if (queuedTask.documentType === "resume") {
      await processResumeTask(queuedTask);
    } else if (queuedTask.documentType === "training") {
      await processTrainingTask(queuedTask);
    }
  } catch (error: any) {
    console.error(`Task ${queuedTask.id} failed:`, error.message);
    await storage.updateProcessingTask(queuedTask.id, {
      status: "failed",
      errorMessage: error.message,
    });
  }
}

async function processResumeTask(task: any) {
  const resumeUpload = await storage.getResumeUpload(task.documentId);
  if (!resumeUpload) {
    throw new Error("Resume upload not found");
  }

  try {
    // Download file from object storage
    const buffer = await objectStorage.getFile(resumeUpload.fileUrl);
    
    // Extract text based on file type
    await storage.updateProcessingTask(task.id, { progress: 30 });
    const extractedText = await extractTextFromDocument(buffer, resumeUpload.mimeType);
    console.log(`Extracted ${extractedText.length} characters from ${resumeUpload.mimeType}`);
    
    // Update with extracted text
    await storage.updateResumeUpload(resumeUpload.id, { extractedText });

    // AI extraction
    await storage.updateProcessingTask(task.id, { progress: 50 });
    const extractedData = await extractResumeData(extractedText);
    
    // Detailed logging for debugging (no PII)
    console.log(`AI extraction completed:`, {
      hasPersonalInfo: !!extractedData.personalInfo,
      employmentCount: extractedData.employmentHistory?.length || 0,
      aircraftCount: extractedData.aircraftExperience?.length || 0,
      certificationCount: extractedData.certifications?.length || 0,
    });
    
    // Validate required fields with detailed error messages
    if (!extractedData.personalInfo) {
      throw new Error('AI extraction failed: No personal information section found. The document may not contain a clearly formatted resume. Please ensure the document has a resume with contact information.');
    }
    
    if (!extractedData.personalInfo.fullName) {
      const hasEmail = !!extractedData.personalInfo.email;
      const hasPhone = !!extractedData.personalInfo.phone;
      const contactInfo = hasEmail || hasPhone ? `Found: ${hasEmail ? 'email' : ''} ${hasPhone ? 'phone' : ''}` : 'No contact info found';
      throw new Error(`AI extraction failed: No name found in the document. ${contactInfo}. Please ensure the document clearly displays the person's full name.`);
    }

    // Validate that task has a user ID (must be from authenticated upload)
    if (!task.userId) {
      throw new Error('Cannot process resume: No user ID associated with upload. Please re-upload the document.');
    }

    // Always use the logged-in user's ID (no fuzzy matching)
    await storage.updateProcessingTask(task.id, { progress: 70 });
    const targetUserId = task.userId;

    // Create work history form with new detailed fields
    await storage.updateProcessingTask(task.id, { progress: 85 });
    
    // Split fullName into firstName and lastName
    const fullName = extractedData.personalInfo.fullName;
    const nameParts = fullName.trim().split(/\s+/);
    const firstName = nameParts[0] || "";
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : "";
    
    // Fallback: If AI didn't extract roleTitle/dateOfHire, use most recent employment entry
    const mostRecentJob = extractedData.employmentHistory && extractedData.employmentHistory.length > 0 
      ? extractedData.employmentHistory[0] 
      : null;
    
    const roleTitle = extractedData.roleTitle || mostRecentJob?.position;
    const dateOfHire = normalizeDateForStorage(extractedData.dateOfHire || mostRecentJob?.startDate);
    
    // Fallback: If AI didn't extract additionalDuties, try to extract from responsibilities
    let additionalDuties = extractedData.additionalDuties;
    if (!additionalDuties && mostRecentJob?.responsibilities) {
      // Look for keywords that indicate additional duties
      const keywords = ['additional', 'also', 'train', 'mentor', 'review', 'supervise', 'assist'];
      const responsibilities = mostRecentJob.responsibilities.toLowerCase();
      if (keywords.some(keyword => responsibilities.includes(keyword))) {
        additionalDuties = mostRecentJob.responsibilities;
      }
    }
    
    const form = await storage.createWorkHistoryForm({
      userId: targetUserId!,
      status: "draft",
      personalInfo: {
        ...extractedData.personalInfo,
        email: extractedData.personalInfo.email || "",
      },
      employmentHistory: extractedData.employmentHistory,
      certifications: extractedData.certifications,
      education: extractedData.education,
      skills: extractedData.skills,
      aiExtractedData: extractedData,
      // Populate dedicated personal information fields
      firstName: firstName,
      lastName: lastName,
      email: extractedData.personalInfo.email,
      roleTitle: roleTitle,
      dateOfHire: dateOfHire,
      apCertificateNumber: extractedData.apCertificate,
      iaStatus: extractedData.iaAuthorization === true ? "yes" : extractedData.iaAuthorization === false ? "no" : undefined,
      employmentScope: extractedData.employmentScope,
      additionalDuties: additionalDuties,
    });

    // Set this form as active (deactivates all other forms for the user)
    await storage.setFormAsActive(form.id, targetUserId!);

    // Create employment entries from extracted data
    for (let i = 0; i < extractedData.employmentHistory.length; i++) {
      const emp = extractedData.employmentHistory[i];
      await storage.createEmploymentEntry({
        formId: form.id,
        entryNumber: i + 1,
        companyName: emp.company,
        positionTitle: emp.position,
        startDate: normalizeDateForStorage(emp.startDate),
        endDate: normalizeDateForStorage(emp.endDate),
        responsibilities: emp.responsibilities,
        operationCategory: emp.operationCategory || undefined, // Don't pass empty string
        workAddress: emp.workAddress,
        isFullTime: emp.isFullTime,
      });
    }

    // Fetch created employment entries to get their IDs for mapping
    const employmentEntries = await storage.getEmploymentEntriesByForm(form.id);
    
    // Create a mapping of company name -> employment ID(s)
    // Multiple entries can have the same company name (re-hires)
    const companyToEmploymentIds = new Map<string, string[]>();
    for (const entry of employmentEntries) {
      const companyName = entry.companyName?.toLowerCase().trim();
      if (companyName) {
        if (!companyToEmploymentIds.has(companyName)) {
          companyToEmploymentIds.set(companyName, []);
        }
        companyToEmploymentIds.get(companyName)!.push(entry.id);
      }
    }
    
    console.log(`Created employment mapping for ${companyToEmploymentIds.size} companies`);

    // Create aircraft experience entries from extracted data
    console.log(`AI extracted aircraftExperience:`, JSON.stringify(extractedData.aircraftExperience, null, 2));
    console.log(`Aircraft experience count: ${extractedData.aircraftExperience?.length || 0}`);
    
    if (extractedData.aircraftExperience && extractedData.aircraftExperience.length > 0) {
      console.log(`Processing ${extractedData.aircraftExperience.length} aircraft experience entries:`, 
        extractedData.aircraftExperience.map(exp => ({ type: exp.type, make: exp.make, model: exp.model })));
      
      // Normalize type to lowercase for case-insensitive matching
      const airframeEntries = extractedData.aircraftExperience.filter(exp => exp.type?.toLowerCase() === 'airframe');
      const powerplantEntries = extractedData.aircraftExperience.filter(exp => exp.type?.toLowerCase() === 'powerplant');
      const avionicsEntries = extractedData.aircraftExperience.filter(exp => exp.type?.toLowerCase() === 'avionics');

      console.log(`Filtered: ${airframeEntries.length} airframe, ${powerplantEntries.length} powerplant, ${avionicsEntries.length} avionics`);

      for (let i = 0; i < airframeEntries.length; i++) {
        const exp = airframeEntries[i];
        const capabilities = [];
        if (exp.sheetMetalRepair) capabilities.push('sheetMetalRepair');
        if (exp.engineRuns) capabilities.push('engineRuns');
        if (exp.taxi) capabilities.push('taxi');
        if (exp.hasFactoryTraining) capabilities.push('factoryTraining');
        if (capabilities.length > 0) {
          console.log(`AI detected airframe capabilities for ${exp.make} ${exp.model}:`, capabilities);
        }
        
        // Match employment references to employment IDs
        const selectedEmploymentIds = matchEmploymentReferences(exp.employmentReferences, companyToEmploymentIds);
        if (selectedEmploymentIds.length > 0) {
          console.log(`Mapped ${exp.make} ${exp.model} airframe experience to ${selectedEmploymentIds.length} employment(s):`, exp.employmentReferences);
        }
        
        await storage.createAirframeExperience({
          formId: form.id,
          entryNumber: i + 1,
          aircraftMake: exp.make,
          aircraftModel: exp.model,
          aircraftSeries: exp.series,
          yearsExperience: safeParseInt(exp.yearsExperience),
          monthsExperience: safeParseInt(exp.monthsExperience),
          sheetMetalRepair: exp.sheetMetalRepair,
          engineRuns: exp.engineRuns,
          taxi: exp.taxi,
          hasFactoryTraining: exp.hasFactoryTraining,
          selectedEmploymentIds: selectedEmploymentIds,
        });
      }

      for (let i = 0; i < powerplantEntries.length; i++) {
        const exp = powerplantEntries[i];
        const capabilities = [];
        if (exp.hotSectionInspection) capabilities.push('hotSectionInspection');
        if (exp.hasFactoryTraining) capabilities.push('factoryTraining');
        if (capabilities.length > 0) {
          console.log(`AI detected powerplant capabilities for ${exp.make} ${exp.model}:`, capabilities);
        }
        
        // Match employment references to employment IDs
        const selectedEmploymentIds = matchEmploymentReferences(exp.employmentReferences, companyToEmploymentIds);
        if (selectedEmploymentIds.length > 0) {
          console.log(`Mapped ${exp.make} ${exp.model} powerplant experience to ${selectedEmploymentIds.length} employment(s):`, exp.employmentReferences);
        }
        
        await storage.createPowerplantExperience({
          formId: form.id,
          entryNumber: i + 1,
          powerplantMake: exp.make,
          powerplantModel: exp.model,
          powerplantSeries: exp.series,
          yearsExperience: safeParseInt(exp.yearsExperience),
          monthsExperience: safeParseInt(exp.monthsExperience),
          hotSectionInspection: exp.hotSectionInspection,
          hasFactoryTraining: exp.hasFactoryTraining,
          selectedEmploymentIds: selectedEmploymentIds,
        });
      }

      for (let i = 0; i < avionicsEntries.length; i++) {
        const exp = avionicsEntries[i];
        const capabilities = [];
        if (exp.far91Checks) capabilities.push('far91Checks');
        if (exp.rvsm) capabilities.push('rvsm');
        if (exp.installer) capabilities.push('installer');
        if (exp.lineMaintenance) capabilities.push('lineMaintenance');
        if (exp.hasFactoryTraining) capabilities.push('factoryTraining');
        if (capabilities.length > 0) {
          console.log(`AI detected avionics capabilities for ${exp.make} ${exp.model}:`, capabilities);
        }
        
        // Match employment references to employment IDs
        const selectedEmploymentIds = matchEmploymentReferences(exp.employmentReferences, companyToEmploymentIds);
        if (selectedEmploymentIds.length > 0) {
          console.log(`Mapped ${exp.make} ${exp.model} avionics experience to ${selectedEmploymentIds.length} employment(s):`, exp.employmentReferences);
        }
        
        await storage.createAvionicsExperience({
          formId: form.id,
          entryNumber: i + 1,
          avionicsMake: exp.make,
          avionicsModel: exp.model,
          avionicsSeries: exp.series,
          yearsExperience: safeParseInt(exp.yearsExperience),
          monthsExperience: safeParseInt(exp.monthsExperience),
          far91Checks: exp.far91Checks,
          rvsm: exp.rvsm,
          installer: exp.installer,
          lineMaintenance: exp.lineMaintenance,
          hasFactoryTraining: exp.hasFactoryTraining,
          selectedEmploymentIds: selectedEmploymentIds,
        });
      }
    }

    // Validate that meaningful data was actually transferred to the work history form
    const employmentCount = extractedData.employmentHistory?.length || 0;
    const aircraftCount = extractedData.aircraftExperience?.length || 0;
    const hasPersonalInfo = !!(extractedData.personalInfo?.fullName || extractedData.personalInfo?.email);
    
    // Check if ANY meaningful data was extracted
    const hasAnyData = employmentCount > 0 || aircraftCount > 0 || hasPersonalInfo;
    
    if (!hasAnyData) {
      throw new Error('No usable data was extracted from the document. The file may be blank, corrupted, or not contain resume information. Please verify your file contains actual resume content and try again.');
    }
    
    // Log what was successfully extracted
    const extractedSummary = [];
    if (hasPersonalInfo) extractedSummary.push('personal information');
    if (employmentCount > 0) extractedSummary.push(`${employmentCount} employment entr${employmentCount === 1 ? 'y' : 'ies'}`);
    if (aircraftCount > 0) extractedSummary.push(`${aircraftCount} aircraft experience entr${aircraftCount === 1 ? 'y' : 'ies'}`);
    
    console.log(`Successfully extracted: ${extractedSummary.join(', ')}`);

    // Update resume upload
    await storage.updateResumeUpload(resumeUpload.id, {
      processingStatus: "completed",
      workHistoryFormId: form.id,
    });

    // Complete task
    await storage.updateProcessingTask(task.id, {
      status: "completed",
      progress: 100,
    });

    console.log(`Resume task ${task.id} completed successfully with ${employmentCount} employment entries and ${aircraftCount} aircraft experience entries`);
  } catch (error: any) {
    await storage.updateResumeUpload(resumeUpload.id, {
      processingStatus: "failed",
      errorMessage: error.message,
    });
    throw error;
  }
}

async function processTrainingTask(task: any) {
  const trainingUpload = await storage.getTrainingUpload(task.documentId);
  if (!trainingUpload) {
    throw new Error("Training upload not found");
  }

  try {
    // Download and extract based on file type
    const buffer = await objectStorage.getFile(trainingUpload.fileUrl);
    await storage.updateProcessingTask(task.id, { progress: 30 });
    const extractedText = await extractTextFromDocument(buffer, trainingUpload.mimeType);

    // Update with extracted text
    await storage.updateTrainingUpload(trainingUpload.id, { extractedText });

    // Get checklist structure
    const tabs = await storage.getAllChecklistTabs();
    const structure = [];
    for (const tab of tabs) {
      const sections = await storage.getChecklistSectionsByTab(tab.id);
      for (const section of sections) {
        const items = await storage.getChecklistItemsBySection(section.id);
        structure.push({ tab, section, items });
      }
    }

    // AI mapping
    await storage.updateProcessingTask(task.id, { progress: 70 });
    const mappings = await mapTrainingDocument(extractedText, structure);

    // Update completions
    if (task.userId) {
      for (const mapping of mappings) {
        for (const itemId of mapping.itemIds) {
          await storage.updateChecklistCompletion(task.userId, itemId, true, task.userId, false);
        }
      }
    }

    // Update training upload
    await storage.updateTrainingUpload(trainingUpload.id, {
      processingStatus: "completed",
      mappedChecklists: mappings,
    });

    // Complete task
    await storage.updateProcessingTask(task.id, {
      status: "completed",
      progress: 100,
    });

    console.log(`Training task ${task.id} completed successfully`);
  } catch (error: any) {
    await storage.updateTrainingUpload(trainingUpload.id, {
      processingStatus: "failed",
      errorMessage: error.message,
    });
    throw error;
  }
}
