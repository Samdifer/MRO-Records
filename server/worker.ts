import { storage } from "./storage";
import { objectStorage } from "./objectStorage";
import { extractTextFromDocument, findMatchingUser } from "./documentProcessor";
import { extractResumeData, mapTrainingDocument } from "./openai";

const POLL_INTERVAL = 10000; // 10 seconds
const CLEANUP_INTERVAL = 600000; // 10 minutes
let isProcessing = false;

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
    console.log(`First 300 chars: ${extractedText.substring(0, 300)}`);
    
    // Update with extracted text
    await storage.updateResumeUpload(resumeUpload.id, { extractedText });

    // AI extraction
    await storage.updateProcessingTask(task.id, { progress: 50 });
    const extractedData = await extractResumeData(extractedText);
    
    // Detailed logging for debugging
    console.log(`AI extraction completed:`, {
      hasPersonalInfo: !!extractedData.personalInfo,
      fullName: extractedData.personalInfo?.fullName,
      employmentCount: extractedData.employmentHistory?.length || 0,
      aircraftCount: extractedData.aircraftExperience?.length || 0,
      certificationCount: extractedData.certifications?.length || 0,
    });
    
    // Validate required fields
    if (!extractedData.personalInfo || !extractedData.personalInfo.fullName) {
      throw new Error('AI extraction failed: Missing personal information or name');
    }

    // Find matching user
    await storage.updateProcessingTask(task.id, { progress: 70 });
    const allUsers = await storage.getAllUsers();
    const matchResult = await findMatchingUser(
      extractedData.personalInfo.fullName,
      allUsers
    );

    // Create work history form with new detailed fields
    await storage.updateProcessingTask(task.id, { progress: 85 });
    const targetUserId = matchResult.matchedUserId || task.userId;
    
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
      apCertificateNumber: extractedData.apCertificate,
      iaStatus: extractedData.iaAuthorization === true ? "yes" : extractedData.iaAuthorization === false ? "no" : undefined,
      employmentScope: extractedData.employmentScope,
    });

    // Create employment entries from extracted data
    for (let i = 0; i < extractedData.employmentHistory.length; i++) {
      const emp = extractedData.employmentHistory[i];
      await storage.createEmploymentEntry({
        formId: form.id,
        entryNumber: i + 1,
        companyName: emp.company,
        positionTitle: emp.position,
        startDate: emp.startDate,
        endDate: emp.endDate,
        responsibilities: emp.responsibilities,
        operationCategory: emp.operationCategory,
        workAddress: emp.workAddress,
        isFullTime: emp.isFullTime,
      });
    }

    // Create aircraft experience entries from extracted data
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
        await storage.createAirframeExperience({
          formId: form.id,
          entryNumber: i + 1,
          aircraftMake: exp.make,
          aircraftModel: exp.model,
          yearsExperience: exp.yearsExperience,
          monthsExperience: exp.monthsExperience,
          maintenanceTypes: exp.maintenanceTypes,
          hasDocumentedTraining: exp.hasDocumentedTraining,
          hasFactoryTraining: exp.hasFactoryTraining,
        });
      }

      for (let i = 0; i < powerplantEntries.length; i++) {
        const exp = powerplantEntries[i];
        await storage.createPowerplantExperience({
          formId: form.id,
          entryNumber: i + 1,
          powerplantMake: exp.make,
          powerplantModel: exp.model,
          yearsExperience: exp.yearsExperience,
          monthsExperience: exp.monthsExperience,
          maintenanceTypes: exp.maintenanceTypes,
          hasDocumentedTraining: exp.hasDocumentedTraining,
          hasFactoryTraining: exp.hasFactoryTraining,
        });
      }

      for (let i = 0; i < avionicsEntries.length; i++) {
        const exp = avionicsEntries[i];
        await storage.createAvionicsExperience({
          formId: form.id,
          entryNumber: i + 1,
          avionicsMake: exp.make,
          avionicsModel: exp.model,
          yearsExperience: exp.yearsExperience,
          monthsExperience: exp.monthsExperience,
          maintenanceTypes: exp.maintenanceTypes,
          hasDocumentedTraining: exp.hasDocumentedTraining,
          hasFactoryTraining: exp.hasFactoryTraining,
        });
      }
    }

    // Update resume upload
    await storage.updateResumeUpload(resumeUpload.id, {
      processingStatus: "completed",
      matchStatus: matchResult.matchStatus as any,
      matchScore: matchResult.matchScore,
      workHistoryFormId: form.id,
    });

    // Complete task
    await storage.updateProcessingTask(task.id, {
      status: "completed",
      progress: 100,
    });

    console.log(`Resume task ${task.id} completed successfully with ${extractedData.employmentHistory.length} employment entries and ${extractedData.aircraftExperience?.length || 0} aircraft experience entries`);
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
          await storage.updateChecklistCompletion(task.userId, itemId, true);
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
