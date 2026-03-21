"use node";

import { v } from "convex/values";
import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import OpenAI from "openai";

function getOpenAI() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

// ===== Resume Processing =====

export const processResume = internalAction({
  args: { uploadId: v.id("resumeUploads") },
  handler: async (ctx, { uploadId }) => {
    try {
      // Update status to processing
      await ctx.runMutation(internal.uploads.updateResumeStatus, {
        uploadId,
        processingStatus: "processing",
        processingProgress: 10,
      });

      // Get the upload record
      const upload = await ctx.runQuery(internal.processingQueries.getResumeUpload, {
        uploadId,
      });
      if (!upload) throw new Error("Upload not found");

      // Download and extract text from file
      const fileBlob = await ctx.storage.get(upload.storageId);
      if (!fileBlob) throw new Error("File not found in storage");

      const buffer = Buffer.from(await fileBlob.arrayBuffer());
      const extractedText = await extractTextFromDocument(
        buffer,
        upload.mimeType,
        upload.filename
      );

      await ctx.runMutation(internal.uploads.updateResumeStatus, {
        uploadId,
        processingStatus: "processing",
        processingProgress: 30,
        extractedText,
      });

      // Get AI prompt
      const aiPrompt = await ctx.runQuery(
        internal.processingQueries.getAiPrompt,
        { promptType: "resume" }
      );

      // Call OpenAI for extraction
      const extractionResult = await extractResumeData(
        extractedText,
        aiPrompt?.promptContent
      );

      await ctx.runMutation(internal.uploads.updateResumeStatus, {
        uploadId,
        processingStatus: "processing",
        processingProgress: 50,
      });

      // Create work history form with extracted data
      if (upload.userId) {
        const formId = await ctx.runMutation(
          internal.processingMutations.createWorkHistoryFromResume,
          {
            userId: upload.userId,
            extractionResult,
            uploadId,
          }
        );

        await ctx.runMutation(internal.uploads.updateResumeStatus, {
          uploadId,
          processingStatus: "completed",
          processingProgress: 100,
          matchStatus: "exact",
          matchScore: 100,
          workHistoryFormId: formId,
          processedAt: Date.now(),
        });
      } else {
        await ctx.runMutation(internal.uploads.updateResumeStatus, {
          uploadId,
          processingStatus: "completed",
          processingProgress: 100,
          matchStatus: "no_match",
          processedAt: Date.now(),
        });
      }
    } catch (error: any) {
      console.error("Resume processing failed:", error);
      await ctx.runMutation(internal.uploads.updateResumeStatus, {
        uploadId,
        processingStatus: "failed",
        errorMessage: error.message || "Processing failed",
      });
    }
  },
});

// ===== Training Processing =====

export const processTraining = internalAction({
  args: { uploadId: v.id("trainingUploads") },
  handler: async (ctx, { uploadId }) => {
    try {
      await ctx.runMutation(internal.uploads.updateTrainingStatus, {
        uploadId,
        processingStatus: "processing",
        processingProgress: 10,
      });

      const upload = await ctx.runQuery(
        internal.processingQueries.getTrainingUpload,
        { uploadId }
      );
      if (!upload) throw new Error("Upload not found");

      // Download and extract text
      const fileBlob = await ctx.storage.get(upload.storageId);
      if (!fileBlob) throw new Error("File not found in storage");

      const buffer = Buffer.from(await fileBlob.arrayBuffer());
      const extractedText = await extractTextFromDocument(
        buffer,
        upload.mimeType,
        upload.filename
      );

      await ctx.runMutation(internal.uploads.updateTrainingStatus, {
        uploadId,
        processingStatus: "processing",
        processingProgress: 30,
        extractedText,
      });

      // Get checklist structure for mapping
      const checklistStructure = await ctx.runQuery(
        internal.processingQueries.getChecklistStructure,
        {}
      );

      // Get AI prompt
      const aiPrompt = await ctx.runQuery(
        internal.processingQueries.getAiPrompt,
        { promptType: "training" }
      );

      // Call OpenAI for mapping
      const mappings = await mapTrainingDocument(
        extractedText,
        checklistStructure,
        aiPrompt?.promptContent
      );

      await ctx.runMutation(internal.uploads.updateTrainingStatus, {
        uploadId,
        processingStatus: "processing",
        processingProgress: 70,
      });

      // Auto-complete matched checklist items
      if (upload.userId && mappings.length > 0) {
        await ctx.runMutation(
          internal.processingMutations.autoCompleteChecklistItems,
          {
            userId: upload.userId,
            mappings,
          }
        );
      }

      await ctx.runMutation(internal.uploads.updateTrainingStatus, {
        uploadId,
        processingStatus: "completed",
        processingProgress: 100,
        mappedChecklists: mappings,
        matchStatus: mappings.length > 0 ? "exact" : "no_match",
        matchScore: mappings.length > 0 ? 100 : 0,
        processedAt: Date.now(),
      });
    } catch (error: any) {
      console.error("Training processing failed:", error);
      await ctx.runMutation(internal.uploads.updateTrainingStatus, {
        uploadId,
        processingStatus: "failed",
        errorMessage: error.message || "Processing failed",
      });
    }
  },
});

// ===== Text Extraction =====

async function extractTextFromDocument(
  buffer: Buffer,
  mimeType: string,
  filename: string
): Promise<string> {
  const ext = filename.split(".").pop()?.toLowerCase();

  if (mimeType === "application/pdf" || ext === "pdf") {
    const pdfParse = require("pdf-parse");
    const data = await pdfParse(buffer);
    return data.text;
  }

  if (
    mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    ext === "docx"
  ) {
    const mammoth = require("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  }

  if (mimeType === "application/msword" || ext === "doc") {
    const WordExtractor = require("word-extractor");
    const extractor = new WordExtractor();
    const doc = await extractor.extract(buffer);
    return doc.getBody();
  }

  if (mimeType === "application/rtf" || ext === "rtf") {
    return buffer.toString("utf-8");
  }

  if (mimeType === "text/plain" || ext === "txt") {
    return buffer.toString("utf-8");
  }

  throw new Error(`Unsupported file type: ${mimeType}`);
}

// ===== OpenAI Integration =====

async function extractResumeData(
  text: string,
  customPrompt?: string
): Promise<any> {
  const defaultPrompt = `Extract structured employment and aircraft experience data from this aviation maintenance resume. Return JSON with: personalInfo (fullName, email, phone, address), employmentHistory (array of: company, position, startDate YYYY-MM-DD, endDate, responsibilities, operationCategory, workAddress, isFullTime), aircraftExperience (array of: type airframe|powerplant|avionics, make, model, series, yearsExperience, monthsExperience, employmentReferences, capabilities), certifications, education, skills.`;

  const prompt = customPrompt || defaultPrompt;

  const response = await getOpenAI().chat.completions.create({
    model: "gpt-4-turbo",
    messages: [
      { role: "system", content: prompt },
      { role: "user", content: text },
    ],
    response_format: { type: "json_object" },
    temperature: 0.1,
  });

  const content = response.choices[0]?.message?.content;
  if (!content) throw new Error("No response from OpenAI");

  return JSON.parse(content);
}

async function mapTrainingDocument(
  text: string,
  checklistStructure: any[],
  customPrompt?: string
): Promise<Array<{ tabId: string; sectionId: string; itemIds: string[] }>> {
  const defaultPrompt = `Given this training document and checklist structure, identify which checklist items are covered by the training. Return a JSON array of objects with tabId, sectionId, and itemIds fields.`;

  const prompt = customPrompt || defaultPrompt;

  const structureStr = JSON.stringify(checklistStructure);

  const response = await getOpenAI().chat.completions.create({
    model: "gpt-4-turbo",
    messages: [
      { role: "system", content: prompt },
      {
        role: "user",
        content: `TRAINING DOCUMENT:\n${text}\n\nCHECKLIST STRUCTURE:\n${structureStr}`,
      },
    ],
    response_format: { type: "json_object" },
    temperature: 0.1,
  });

  const content = response.choices[0]?.message?.content;
  if (!content) throw new Error("No response from OpenAI");

  const result = JSON.parse(content);
  return result.mappings || result.items || [];
}
