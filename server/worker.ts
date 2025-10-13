import { storage } from "./storage";
import { objectStorage } from "./objectStorage";
import { extractTextFromPDF, findMatchingUser } from "./documentProcessor";
import { extractResumeData, mapTrainingDocument } from "./openai";

const POLL_INTERVAL = 10000; // 10 seconds
let isProcessing = false;

export async function startProcessingWorker() {
  console.log("Background processing worker started");
  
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
}

async function processNextTask() {
  const queue = await storage.getProcessingQueue();
  const queuedTask = queue.find(task => task.status === 'queued');
  
  if (!queuedTask) return;

  console.log(`Processing task ${queuedTask.id} (${queuedTask.documentType})`);

  try {
    await storage.updateProcessingTask(queuedTask.id, {
      status: "processing",
      startedAt: new Date(),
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
    
    // Extract text
    await storage.updateProcessingTask(task.id, { progress: 30 });
    const extractedText = await extractTextFromPDF(buffer);
    
    // Update with extracted text
    await storage.updateResumeUpload(resumeUpload.id, { extractedText });

    // AI extraction
    await storage.updateProcessingTask(task.id, { progress: 50 });
    const extractedData = await extractResumeData(extractedText);

    // Find matching user
    await storage.updateProcessingTask(task.id, { progress: 70 });
    const allUsers = await storage.getAllUsers();
    const matchResult = await findMatchingUser(
      extractedData.personalInfo.fullName,
      allUsers
    );

    // Create work history form
    await storage.updateProcessingTask(task.id, { progress: 85 });
    const targetUserId = matchResult.matchedUserId || task.userId;
    
    const form = await storage.createWorkHistoryForm({
      userId: targetUserId!,
      status: "draft",
      personalInfo: extractedData.personalInfo,
      employmentHistory: extractedData.employmentHistory,
      certifications: extractedData.certifications,
      education: extractedData.education,
      skills: extractedData.skills,
      aiExtractedData: extractedData,
    });

    // Update resume upload
    await storage.updateResumeUpload(resumeUpload.id, {
      processingStatus: "completed",
      matchStatus: matchResult.matchStatus as any,
      matchScore: matchResult.matchScore,
      workHistoryFormId: form.id,
      processedAt: new Date(),
    });

    // Complete task
    await storage.updateProcessingTask(task.id, {
      status: "completed",
      progress: 100,
      completedAt: new Date(),
    });

    console.log(`Resume task ${task.id} completed successfully`);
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
    // Download and extract
    const buffer = await objectStorage.getFile(trainingUpload.fileUrl);
    await storage.updateProcessingTask(task.id, { progress: 30 });
    const extractedText = await extractTextFromPDF(buffer);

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
      processedAt: new Date(),
    });

    // Complete task
    await storage.updateProcessingTask(task.id, {
      status: "completed",
      progress: 100,
      completedAt: new Date(),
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
