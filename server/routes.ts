import type { Express } from "express";
import { createServer, type Server } from "http";
import { setupAuth, isAuthenticated, isAdmin, hashPassword, setEffectiveUser } from "./auth";
import { storage } from "./storage";
import { objectStorage } from "./objectStorage";
import { extractTextFromPDF, findMatchingUser } from "./documentProcessor";
import { detectFileType, hasFileTypeMismatch, normalizeMimeType } from "./fileTypeDetector";
import { extractResumeData, mapTrainingDocument } from "./openai";
import { generateWorkHistoryPDF, sanitizeFilename } from "./pdfGenerator";
import multer from "multer";
import { z } from "zod";
import { 
  insertUserSchema, 
  processingQueue,
  insertChecklistTabSchema,
  insertChecklistSectionSchema,
  insertChecklistItemSchema,
  checklistItems
} from "@shared/schema";

// Validation schema for updating checklist completions
const updateCompletionSchema = z.object({
  itemId: z.string().uuid(),
  completed: z.boolean(),
  targetUserId: z.string().uuid().optional(),
});
import { sendVerificationEmail, generateVerificationCode, sendPasswordResetEmail, generateResetToken } from "./emailService";
import { db } from "./db";
import { eq } from "drizzle-orm";

const upload = multer({ storage: multer.memoryStorage() });

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication routes
  setupAuth(app);

  // Apply effective user middleware to all authenticated routes
  app.use(setEffectiveUser);

  // ===== Work History Form Routes =====
  
  app.get("/api/forms", isAuthenticated, async (req, res, next) => {
    try {
      const forms = await storage.getWorkHistoryFormsByUser((req as any).effectiveUser.id);
      res.json(forms);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/forms/:id", isAuthenticated, async (req, res, next) => {
    try {
      const form = await storage.getWorkHistoryForm(req.params.id);
      if (!form) {
        return res.status(404).send("Form not found");
      }
      // During impersonation: strict isolation (only effectiveUser's forms)
      // Not impersonating: admin can access any form, non-admin only their own
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (form.userId !== (req as any).effectiveUser.id && (isImpersonating || req.user!.role !== "admin")) {
        return res.status(403).send("Access denied");
      }
      res.json(form);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/forms", isAuthenticated, async (req, res, next) => {
    try {
      const form = await storage.createWorkHistoryForm({
        ...req.body,
        userId: (req as any).effectiveUser.id,
      });
      res.status(201).json(form);
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/forms/:id", isAuthenticated, async (req, res, next) => {
    try {
      const existing = await storage.getWorkHistoryForm(req.params.id);
      if (!existing) {
        return res.status(404).send("Form not found");
      }
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (existing.userId !== (req as any).effectiveUser.id && (isImpersonating || req.user!.role !== "admin")) {
        return res.status(403).send("Access denied");
      }
      const updated = await storage.updateWorkHistoryForm(req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/forms/:id", isAuthenticated, async (req, res, next) => {
    try {
      const existing = await storage.getWorkHistoryForm(req.params.id);
      if (!existing) {
        return res.status(404).send("Form not found");
      }
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (existing.userId !== (req as any).effectiveUser.id && (isImpersonating || req.user!.role !== "admin")) {
        return res.status(403).send("Access denied");
      }
      await storage.deleteWorkHistoryForm(req.params.id);
      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/forms/:id/download-pdf", isAuthenticated, async (req, res, next) => {
    try {
      const form = await storage.getWorkHistoryForm(req.params.id);
      if (!form) {
        return res.status(404).send("Form not found");
      }
      
      // Check access permissions
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (form.userId !== (req as any).effectiveUser.id && (isImpersonating || req.user!.role !== "admin")) {
        return res.status(403).send("Access denied");
      }

      // Fetch all form data
      const [employmentEntries, airframeExperience, powerplantExperience, avionicsExperience] = await Promise.all([
        storage.getEmploymentEntriesByForm(form.id),
        storage.getAirframeExperienceByForm(form.id),
        storage.getPowerplantExperienceByForm(form.id),
        storage.getAvionicsExperienceByForm(form.id),
      ]);

      // Calculate dashboard metrics
      let totalAviationMonths = 0;
      let totalAirframeMonths = 0;
      let totalPowerplantMonths = 0;
      let totalAvionicsMonths = 0;

      // Calculate from employment entries
      for (const entry of employmentEntries) {
        const countsAsAviation = entry.countAsAviationExperience ?? true;
        if (countsAsAviation && entry.startDate) {
          const start = new Date(entry.startDate);
          const end = entry.endDate ? new Date(entry.endDate) : new Date();
          
          if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
            const months = (end.getFullYear() - start.getFullYear()) * 12 + 
                         (end.getMonth() - start.getMonth());
            totalAviationMonths += Math.max(0, months);
          }
        }
      }

      // Add current tenure if applicable
      if (form.dateOfHire) {
        const hireDate = new Date(form.dateOfHire);
        const today = new Date();
        
        if (!isNaN(hireDate.getTime())) {
          const tenureMonths = (today.getFullYear() - hireDate.getFullYear()) * 12 + 
                             (today.getMonth() - hireDate.getMonth());
          totalAviationMonths += Math.max(0, tenureMonths);
        }
      }

      // For now, set aircraft-specific months to total aviation months
      // (Future enhancement: calculate based on employment period mappings)
      totalAirframeMonths = totalAviationMonths;
      totalPowerplantMonths = totalAviationMonths;
      totalAvionicsMonths = totalAviationMonths;

      const dashboardData = {
        totalAviationMonths,
        totalAirframeMonths,
        totalPowerplantMonths,
        totalAvionicsMonths,
        airframeCount: airframeExperience.length,
        powerplantCount: powerplantExperience.length,
        avionicsCount: avionicsExperience.length,
        employmentCount: employmentEntries.length,
      };

      // Generate PDF
      const pdfDoc = generateWorkHistoryPDF({
        form,
        employmentEntries,
        airframeExperience,
        powerplantExperience,
        avionicsExperience,
        dashboard: dashboardData,
      });

      // Create filename: "FirstName_LastName_EMRO_Work_History_YYYY-MM-DD_HHMMSS.pdf"
      const firstName = form.firstName || "Unknown";
      const lastName = form.lastName || "User";
      const timestamp = new Date().toISOString().replace(/:/g, "-").replace(/\..+/, "").replace("T", "_");
      const filename = sanitizeFilename(`${firstName}_${lastName}_EMRO_Work_History_${timestamp}.pdf`);

      // Set response headers for PDF download
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

      // Pipe the PDF to the response and finalize
      pdfDoc.pipe(res);
      pdfDoc.end();
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/work-history/active", isAuthenticated, async (req, res, next) => {
    try {
      const activeForm = await storage.getActiveWorkHistoryForm((req as any).effectiveUser.id);
      if (!activeForm) {
        return res.status(404).json({ error: "No active work history form found" });
      }
      res.json(activeForm);
    } catch (error) {
      next(error);
    }
  });

  // ===== Onboarding Preferences Routes =====
  
  app.patch("/api/user/onboarding", isAuthenticated, async (req, res, next) => {
    try {
      const schema = z.object({
        onboardingCompleted: z.boolean().optional(),
        skipOnboardingTour: z.boolean().optional(),
      });
      
      const validated = schema.parse(req.body);
      const updated = await storage.updateUser(req.user!.id, validated);
      
      if (!updated) {
        return res.status(404).send("User not found");
      }
      
      res.json(updated);
    } catch (error) {
      next(error);
    }
  });

  // ===== Employment Entry Routes =====

  app.get("/api/employment-entries/:formId", isAuthenticated, async (req, res, next) => {
    try {
      const form = await storage.getWorkHistoryForm(req.params.formId);
      if (!form) {
        return res.status(404).send("Form not found");
      }
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (form.userId !== (req as any).effectiveUser.id && (isImpersonating || req.user!.role !== "admin")) {
        return res.status(403).send("Access denied");
      }
      const entries = await storage.getEmploymentEntriesByForm(req.params.formId);
      res.json(entries);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/employment-entries", isAuthenticated, async (req, res, next) => {
    try {
      const form = await storage.getWorkHistoryForm(req.body.formId);
      if (!form) {
        return res.status(404).send("Form not found");
      }
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (form.userId !== (req as any).effectiveUser.id && (isImpersonating || req.user!.role !== "admin")) {
        return res.status(403).send("Access denied");
      }
      const entry = await storage.createEmploymentEntry(req.body);
      res.status(201).json(entry);
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/employment-entries/:id", isAuthenticated, async (req, res, next) => {
    try {
      const entries = await storage.getEmploymentEntriesByForm(req.body.formId);
      const entry = entries.find(e => e.id === req.params.id);
      if (!entry) {
        return res.status(404).send("Entry not found");
      }
      const form = await storage.getWorkHistoryForm(entry.formId);
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (!form || (form.userId !== (req as any).effectiveUser.id && (isImpersonating || req.user!.role !== "admin"))) {
        return res.status(403).send("Access denied");
      }
      const updated = await storage.updateEmploymentEntry(req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/employment-entries/:id", isAuthenticated, async (req, res, next) => {
    try {
      const allForms = await storage.getWorkHistoryFormsByUser((req as any).effectiveUser.id);
      let entryForm = null;
      for (const form of allForms) {
        const entries = await storage.getEmploymentEntriesByForm(form.id);
        if (entries.some(e => e.id === req.params.id)) {
          entryForm = form;
          break;
        }
      }
      
      // Allow admin to delete any entry (but not during impersonation)
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (!entryForm && !isImpersonating && req.user!.role === "admin") {
        await storage.deleteEmploymentEntry(req.params.id);
        return res.sendStatus(204);
      }
      
      if (!entryForm) {
        return res.status(404).send("Entry not found or access denied");
      }
      
      await storage.deleteEmploymentEntry(req.params.id);
      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });

  // ===== Aircraft Experience Routes =====

  // Airframe
  app.get("/api/airframe-experience/:formId", isAuthenticated, async (req, res, next) => {
    try {
      const form = await storage.getWorkHistoryForm(req.params.formId);
      if (!form) {
        return res.status(404).send("Form not found");
      }
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (form.userId !== (req as any).effectiveUser.id && (isImpersonating || req.user!.role !== "admin")) {
        return res.status(403).send("Access denied");
      }
      const entries = await storage.getAirframeExperienceByForm(req.params.formId);
      res.json(entries);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/airframe-experience", isAuthenticated, async (req, res, next) => {
    try {
      const form = await storage.getWorkHistoryForm(req.body.formId);
      if (!form) {
        return res.status(404).send("Form not found");
      }
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (form.userId !== (req as any).effectiveUser.id && (isImpersonating || req.user!.role !== "admin")) {
        return res.status(403).send("Access denied");
      }
      const entry = await storage.createAirframeExperience(req.body);
      res.status(201).json(entry);
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/airframe-experience/:id", isAuthenticated, async (req, res, next) => {
    try {
      // Get all entries to find the one being updated and verify its formId
      const userForms = await storage.getWorkHistoryFormsByUser((req as any).effectiveUser.id);
      let existingEntry = null;
      for (const form of userForms) {
        const entries = await storage.getAirframeExperienceByForm(form.id);
        const found = entries.find(e => e.id === req.params.id);
        if (found) {
          existingEntry = found;
          break;
        }
      }
      
      // Allow admin to update any entry (but not during impersonation)
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (!existingEntry && !isImpersonating && req.user!.role === "admin") {
        const updated = await storage.updateAirframeExperience(req.params.id, req.body);
        return res.json(updated);
      }
      
      if (!existingEntry) {
        return res.status(404).send("Entry not found or access denied");
      }
      
      const updated = await storage.updateAirframeExperience(req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/airframe-experience/:id", isAuthenticated, async (req, res, next) => {
    try {
      const userForms = await storage.getWorkHistoryFormsByUser((req as any).effectiveUser.id);
      let existingEntry = null;
      for (const form of userForms) {
        const entries = await storage.getAirframeExperienceByForm(form.id);
        const found = entries.find(e => e.id === req.params.id);
        if (found) {
          existingEntry = found;
          break;
        }
      }
      
      // Allow admin to delete any entry (but not during impersonation)
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (!existingEntry && !isImpersonating && req.user!.role === "admin") {
        await storage.deleteAirframeExperience(req.params.id);
        return res.sendStatus(204);
      }
      
      if (!existingEntry) {
        return res.status(404).send("Entry not found or access denied");
      }
      
      await storage.deleteAirframeExperience(req.params.id);
      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });

  // Powerplant
  app.get("/api/powerplant-experience/:formId", isAuthenticated, async (req, res, next) => {
    try {
      const form = await storage.getWorkHistoryForm(req.params.formId);
      if (!form) {
        return res.status(404).send("Form not found");
      }
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (form.userId !== (req as any).effectiveUser.id && (isImpersonating || req.user!.role !== "admin")) {
        return res.status(403).send("Access denied");
      }
      const entries = await storage.getPowerplantExperienceByForm(req.params.formId);
      res.json(entries);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/powerplant-experience", isAuthenticated, async (req, res, next) => {
    try {
      const form = await storage.getWorkHistoryForm(req.body.formId);
      if (!form) {
        return res.status(404).send("Form not found");
      }
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (form.userId !== (req as any).effectiveUser.id && (isImpersonating || req.user!.role !== "admin")) {
        return res.status(403).send("Access denied");
      }
      const entry = await storage.createPowerplantExperience(req.body);
      res.status(201).json(entry);
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/powerplant-experience/:id", isAuthenticated, async (req, res, next) => {
    try {
      const userForms = await storage.getWorkHistoryFormsByUser((req as any).effectiveUser.id);
      let existingEntry = null;
      for (const form of userForms) {
        const entries = await storage.getPowerplantExperienceByForm(form.id);
        const found = entries.find(e => e.id === req.params.id);
        if (found) {
          existingEntry = found;
          break;
        }
      }
      
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (!existingEntry && !isImpersonating && req.user!.role === "admin") {
        const updated = await storage.updatePowerplantExperience(req.params.id, req.body);
        return res.json(updated);
      }
      
      if (!existingEntry) {
        return res.status(404).send("Entry not found or access denied");
      }
      
      const updated = await storage.updatePowerplantExperience(req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/powerplant-experience/:id", isAuthenticated, async (req, res, next) => {
    try {
      const userForms = await storage.getWorkHistoryFormsByUser((req as any).effectiveUser.id);
      let existingEntry = null;
      for (const form of userForms) {
        const entries = await storage.getPowerplantExperienceByForm(form.id);
        const found = entries.find(e => e.id === req.params.id);
        if (found) {
          existingEntry = found;
          break;
        }
      }
      
      // Allow admin to delete any entry (but not during impersonation)
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (!existingEntry && !isImpersonating && req.user!.role === "admin") {
        await storage.deletePowerplantExperience(req.params.id);
        return res.sendStatus(204);
      }
      
      if (!existingEntry) {
        return res.status(404).send("Entry not found or access denied");
      }
      
      await storage.deletePowerplantExperience(req.params.id);
      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });

  // Avionics
  app.get("/api/avionics-experience/:formId", isAuthenticated, async (req, res, next) => {
    try {
      const form = await storage.getWorkHistoryForm(req.params.formId);
      if (!form) {
        return res.status(404).send("Form not found");
      }
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (form.userId !== (req as any).effectiveUser.id && (isImpersonating || req.user!.role !== "admin")) {
        return res.status(403).send("Access denied");
      }
      const entries = await storage.getAvionicsExperienceByForm(req.params.formId);
      res.json(entries);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/avionics-experience", isAuthenticated, async (req, res, next) => {
    try {
      const form = await storage.getWorkHistoryForm(req.body.formId);
      if (!form) {
        return res.status(404).send("Form not found");
      }
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (form.userId !== (req as any).effectiveUser.id && (isImpersonating || req.user!.role !== "admin")) {
        return res.status(403).send("Access denied");
      }
      const entry = await storage.createAvionicsExperience(req.body);
      res.status(201).json(entry);
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/avionics-experience/:id", isAuthenticated, async (req, res, next) => {
    try {
      const userForms = await storage.getWorkHistoryFormsByUser((req as any).effectiveUser.id);
      let existingEntry = null;
      for (const form of userForms) {
        const entries = await storage.getAvionicsExperienceByForm(form.id);
        const found = entries.find(e => e.id === req.params.id);
        if (found) {
          existingEntry = found;
          break;
        }
      }
      
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (!existingEntry && !isImpersonating && req.user!.role === "admin") {
        const updated = await storage.updateAvionicsExperience(req.params.id, req.body);
        return res.json(updated);
      }
      
      if (!existingEntry) {
        return res.status(404).send("Entry not found or access denied");
      }
      
      const updated = await storage.updateAvionicsExperience(req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/avionics-experience/:id", isAuthenticated, async (req, res, next) => {
    try {
      const userForms = await storage.getWorkHistoryFormsByUser((req as any).effectiveUser.id);
      let existingEntry = null;
      for (const form of userForms) {
        const entries = await storage.getAvionicsExperienceByForm(form.id);
        const found = entries.find(e => e.id === req.params.id);
        if (found) {
          existingEntry = found;
          break;
        }
      }
      
      // Allow admin to delete any entry (but not during impersonation)
      const isImpersonating = (req as any).session?.impersonatedUserId;
      if (!existingEntry && !isImpersonating && req.user!.role === "admin") {
        await storage.deleteAvionicsExperience(req.params.id);
        return res.sendStatus(204);
      }
      
      if (!existingEntry) {
        return res.status(404).send("Entry not found or access denied");
      }
      
      await storage.deleteAvionicsExperience(req.params.id);
      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });

  // ===== Document Upload Routes =====

  app.post("/api/upload/presigned-url", isAuthenticated, async (req, res, next) => {
    try {
      const { filename, contentType } = req.body;
      const { url, objectPath } = await objectStorage.generatePresignedUrl(
        filename,
        contentType,
        true // private upload
      );
      res.json({ url, objectPath });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/upload/complete", isAuthenticated, async (req, res, next) => {
    try {
      const { objectPath, filename, fileSize, mimeType, documentType } = req.body;

      // Download file to detect actual file type from content
      let detectedMimeType = mimeType;
      let fileTypeMismatch = false;
      let mismatchMessage = '';
      
      try {
        const buffer = await objectStorage.getFile(objectPath);
        const detection = await detectFileType(buffer);
        
        // Get file extension from filename
        const fileExtension = filename.toLowerCase().split('.').pop() || '';
        
        // Check for file type mismatch
        const mismatchCheck = hasFileTypeMismatch(fileExtension, detection.detectedMimeType);
        if (mismatchCheck.mismatch) {
          fileTypeMismatch = true;
          mismatchMessage = mismatchCheck.message || 'File type mismatch detected';
          console.warn(`File type mismatch for ${filename}: ${mismatchMessage}`);
        }
        
        // Use detected MIME type for processing (normalized for .docx)
        detectedMimeType = normalizeMimeType(detection.detectedMimeType, filename);
        console.log(`File ${filename}: claimed type=${mimeType}, detected type=${detectedMimeType}, confidence=${detection.confidence}`);
        
        // If there's a mismatch, reject the upload
        if (fileTypeMismatch) {
          // Delete the uploaded file from storage
          await objectStorage.deleteFile(objectPath);
          return res.status(400).json({ 
            error: 'File type mismatch', 
            message: mismatchMessage 
          });
        }
      } catch (detectionError: any) {
        console.error('File type detection failed:', detectionError);
        // Continue with claimed MIME type if detection fails
        console.warn(`Using claimed MIME type ${mimeType} for ${filename} due to detection failure`);
      }

      if (documentType === "resume") {
        // Create resume upload record with detected MIME type
        const upload = await storage.createResumeUpload({
          userId: (req as any).effectiveUser.id,
          filename,
          fileUrl: objectPath,
          fileSize,
          mimeType: detectedMimeType,
          processingStatus: "queued",
        });

        // Create processing queue task
        await storage.createProcessingTask({
          userId: (req as any).effectiveUser.id,
          documentType: "resume",
          documentId: upload.id,
          status: "queued",
          progress: 0,
        });

        res.status(201).json(upload);
      } else if (documentType === "training") {
        // Create training upload record with detected MIME type
        const upload = await storage.createTrainingUpload({
          userId: (req as any).effectiveUser.id,
          filename,
          fileUrl: objectPath,
          fileSize,
          mimeType: detectedMimeType,
          processingStatus: "queued",
        });

        // Create processing queue task
        await storage.createProcessingTask({
          userId: (req as any).effectiveUser.id,
          documentType: "training",
          documentId: upload.id,
          status: "queued",
          progress: 0,
        });

        res.status(201).json(upload);
      } else {
        res.status(400).send("Invalid document type");
      }
    } catch (error) {
      next(error);
    }
  });

  // Get user's uploaded documents
  app.get("/api/uploads", isAuthenticated, async (req, res, next) => {
    try {
      const userId = (req as any).effectiveUser.id;
      const resumeUploads = await storage.getResumeUploadsByUser(userId);
      const trainingUploads = await storage.getTrainingUploadsByUser(userId);
      
      // Get processing tasks for THIS USER ONLY
      const queue = await storage.getProcessingQueueByUser(userId);
      
      const uploads = [
        ...resumeUploads.map(upload => ({
          ...upload,
          documentType: 'resume' as const,
          task: queue.find(task => task.documentType === 'resume' && task.documentId === upload.id)
        })),
        ...trainingUploads.map(upload => ({
          ...upload,
          documentType: 'training' as const,
          task: queue.find(task => task.documentType === 'training' && task.documentId === upload.id)
        }))
      ].sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
      
      res.json(uploads);
    } catch (error) {
      next(error);
    }
  });

  // Get processing task status by document ID
  app.get("/api/processing/status/:documentType/:documentId", isAuthenticated, async (req, res, next) => {
    try {
      const { documentType, documentId } = req.params;
      const userId = (req as any).effectiveUser.id;
      
      // Get processing task for this document
      const queue = await storage.getProcessingQueueByUser(userId);
      const task = queue.find(t => t.documentType === documentType && t.documentId === documentId);
      
      if (!task) {
        return res.status(404).json({ error: "Processing task not found" });
      }
      
      res.json({
        status: task.status,
        progress: task.progress || 0,
        errorMessage: task.errorMessage,
      });
    } catch (error) {
      next(error);
    }
  });

  // Delete uploaded document
  app.delete("/api/uploads/:documentType/:id", isAuthenticated, async (req, res, next) => {
    try {
      const { documentType, id } = req.params;
      
      if (documentType === 'resume') {
        const upload = await storage.getResumeUpload(id);
        if (!upload) {
          return res.status(404).send("Upload not found");
        }
        const isImpersonating = (req as any).session?.impersonatedUserId;
        if (upload.userId !== (req as any).effectiveUser.id && (isImpersonating || req.user!.role !== "admin")) {
          return res.status(403).send("Access denied");
        }
        
        // Delete file from object storage
        try {
          await objectStorage.deleteFile(upload.fileUrl);
        } catch (error) {
          console.error("Failed to delete file from storage:", error);
        }
        
        // Delete processing task if exists
        const queue = await storage.getProcessingQueue();
        const task = queue.find(t => t.documentType === 'resume' && t.documentId === id);
        if (task) {
          await db.delete(processingQueue).where(eq(processingQueue.id, task.id));
        }
        
        // Delete upload record
        await storage.deleteResumeUpload(id);
      } else if (documentType === 'training') {
        const upload = await storage.getTrainingUpload(id);
        if (!upload) {
          return res.status(404).send("Upload not found");
        }
        const isImpersonating = (req as any).session?.impersonatedUserId;
        if (upload.userId !== (req as any).effectiveUser.id && (isImpersonating || req.user!.role !== "admin")) {
          return res.status(403).send("Access denied");
        }
        
        // Delete file from object storage
        try {
          await objectStorage.deleteFile(upload.fileUrl);
        } catch (error) {
          console.error("Failed to delete file from storage:", error);
        }
        
        // Delete processing task if exists
        const queue = await storage.getProcessingQueue();
        const task = queue.find(t => t.documentType === 'training' && t.documentId === id);
        if (task) {
          await db.delete(processingQueue).where(eq(processingQueue.id, task.id));
        }
        
        // Delete upload record
        await storage.deleteTrainingUpload(id);
      } else {
        return res.status(400).send("Invalid document type");
      }
      
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  // Trigger processing for a specific document
  app.post("/api/uploads/:documentType/:id/process", isAuthenticated, async (req, res, next) => {
    try {
      const { documentType, id } = req.params;
      
      if (documentType === 'resume') {
        const upload = await storage.getResumeUpload(id);
        if (!upload) {
          return res.status(404).send("Upload not found");
        }
        const isImpersonating = (req as any).session?.impersonatedUserId;
        if (upload.userId !== (req as any).effectiveUser.id && (isImpersonating || req.user!.role !== "admin")) {
          return res.status(403).send("Access denied");
        }
        
        // Check if task already exists
        const queue = await storage.getProcessingQueue();
        let task = queue.find(t => t.documentType === 'resume' && t.documentId === id);
        
        if (!task) {
          // Create new processing task
          task = await storage.createProcessingTask({
            userId: upload.userId,
            documentType: 'resume',
            documentId: id,
            status: 'queued',
            progress: 0,
          });
        } else if (task.status === 'failed') {
          // Reset failed task
          task = await storage.updateProcessingTask(task.id, {
            status: 'queued',
            progress: 0,
            errorMessage: null as any,
          });
        }
        
        res.json(task);
      } else if (documentType === 'training') {
        const upload = await storage.getTrainingUpload(id);
        if (!upload) {
          return res.status(404).send("Upload not found");
        }
        const isImpersonating = (req as any).session?.impersonatedUserId;
        if (upload.userId !== (req as any).effectiveUser.id && (isImpersonating || req.user!.role !== "admin")) {
          return res.status(403).send("Access denied");
        }
        
        // Check if task already exists
        const queue = await storage.getProcessingQueue();
        let task = queue.find(t => t.documentType === 'training' && t.documentId === id);
        
        if (!task) {
          // Create new processing task
          task = await storage.createProcessingTask({
            userId: upload.userId,
            documentType: 'training',
            documentId: id,
            status: 'queued',
            progress: 0,
          });
        } else if (task.status === 'failed') {
          // Reset failed task
          task = await storage.updateProcessingTask(task.id, {
            status: 'queued',
            progress: 0,
            errorMessage: null as any,
          });
        }
        
        res.json(task);
      } else {
        return res.status(400).send("Invalid document type");
      }
    } catch (error) {
      next(error);
    }
  });

  // ===== Processing Queue Routes =====

  app.get("/api/processing-queue", isAdmin, async (req, res, next) => {
    try {
      const queue = await storage.getProcessingQueue();
      res.json(queue);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/process/:taskId", isAdmin, async (req, res, next) => {
    try {
      const task = await storage.updateProcessingTask(req.params.taskId, {
        status: "processing",
        startedAt: new Date(),
        progress: 10,
      } as any);

      if (!task) {
        return res.status(404).send("Task not found");
      }

      // Process based on document type
      if (task.documentType === "resume") {
        const resumeUpload = await storage.getResumeUpload(task.documentId);
        if (!resumeUpload) {
          await storage.updateProcessingTask(task.id, {
            status: "failed",
            errorMessage: "Resume upload not found",
          });
          return res.status(404).send("Resume upload not found");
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
            personalInfo: {
              ...extractedData.personalInfo,
              email: extractedData.personalInfo.email || "",
            },
            employmentHistory: extractedData.employmentHistory,
            certifications: extractedData.certifications,
            education: extractedData.education,
            skills: extractedData.skills,
            aiExtractedData: extractedData,
          });

          // Set this form as active (deactivates all other forms for the user)
          await storage.setFormAsActive(form.id, targetUserId!);

          // Update resume upload
          await storage.updateResumeUpload(resumeUpload.id, {
            processingStatus: "completed",
            matchStatus: matchResult.matchStatus as any,
            matchScore: matchResult.matchScore,
            workHistoryFormId: form.id,
            processedAt: new Date(),
          } as any);

          // Complete task
          await storage.updateProcessingTask(task.id, {
            status: "completed",
            progress: 100,
            completedAt: new Date(),
          } as any);

          res.json({ success: true, formId: form.id });
        } catch (error: any) {
          await storage.updateProcessingTask(task.id, {
            status: "failed",
            errorMessage: error.message,
          });
          await storage.updateResumeUpload(resumeUpload.id, {
            processingStatus: "failed",
            errorMessage: error.message,
          });
          throw error;
        }
      } else if (task.documentType === "training") {
        const trainingUpload = await storage.getTrainingUpload(task.documentId);
        if (!trainingUpload) {
          await storage.updateProcessingTask(task.id, {
            status: "failed",
            errorMessage: "Training upload not found",
          });
          return res.status(404).send("Training upload not found");
        }

        try {
          // Download and extract
          const buffer = await objectStorage.getFile(trainingUpload.fileUrl);
          await storage.updateProcessingTask(task.id, { progress: 30 });
          const extractedText = await extractTextFromPDF(buffer);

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

          // Update completions (system operation, bypass admin-only checks)
          if (task.userId) {
            for (const mapping of mappings) {
              for (const itemId of mapping.itemIds) {
                await storage.updateChecklistCompletion(task.userId, itemId, true, task.userId, true);
              }
            }
          }

          // Update training upload
          await storage.updateTrainingUpload(trainingUpload.id, {
            extractedText,
            processingStatus: "completed",
            mappedChecklists: mappings,
            processedAt: new Date(),
          } as any);

          // Complete task
          await storage.updateProcessingTask(task.id, {
            status: "completed",
            progress: 100,
            completedAt: new Date(),
          } as any);

          res.json({ success: true, mappings });
        } catch (error: any) {
          await storage.updateProcessingTask(task.id, {
            status: "failed",
            errorMessage: error.message,
          });
          await storage.updateTrainingUpload(trainingUpload.id, {
            processingStatus: "failed",
            errorMessage: error.message,
          });
          throw error;
        }
      }
    } catch (error) {
      next(error);
    }
  });

  // ===== Checklist Routes =====

  app.get("/api/checklists", isAuthenticated, async (req, res, next) => {
    try {
      const checklistType = req.query.checklistType as string | undefined;
      const targetUserId = req.query.userId as string | undefined;
      const allTabs = await storage.getAllChecklistTabs();
      
      // Filter tabs by checklistType if provided
      const tabs = checklistType 
        ? allTabs.filter(tab => tab.checklistType === checklistType)
        : allTabs;
      
      // Determine which user's completions to fetch
      // If targetUserId is provided and user is admin, fetch for that user
      // Otherwise, fetch for effectiveUser
      let userId = (req as any).effectiveUser.id;
      if (targetUserId && req.user!.role === "admin") {
        userId = targetUserId;
      }
      
      const completions = await storage.getUserChecklistCompletions(userId);
      
      const result = [];
      for (const tab of tabs) {
        const sections = await storage.getChecklistSectionsByTab(tab.id);
        const sectionsWithItems = [];
        
        for (const section of sections) {
          const items = await storage.getChecklistItemsBySection(section.id);
          const itemsWithCompletion = items.map(item => {
            const completion = completions.find(c => c.itemId === item.id);
            return {
              ...item,
              completed: completion?.completed || false,
              completedAt: completion?.completedAt,
              completedByUserId: completion?.completedByUserId,
              recurrentTrainingDue: completion?.recurrentTrainingDue,
            };
          });
          sectionsWithItems.push({
            ...section,
            items: itemsWithCompletion,
          });
        }
        
        result.push({
          ...tab,
          sections: sectionsWithItems,
        });
      }
      
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/checklists/complete", isAuthenticated, async (req, res, next) => {
    try {
      const { itemId, completed } = req.body;
      const userId = (req as any).effectiveUser.id;
      const isAdmin = req.user!.role === "admin";
      await storage.updateChecklistCompletion(userId, itemId, completed, userId, isAdmin);
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  });

  // ===== Admin Routes =====

  app.get("/api/admin/users", isAdmin, async (req, res, next) => {
    try {
      const users = await storage.getAllUsers();
      // Remove passwords
      const sanitized = users.map(({ password, ...user }) => user);
      res.json(sanitized);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/admin/users", isAdmin, async (req, res, next) => {
    try {
      // Validate request body
      const validated = insertUserSchema.parse(req.body);
      // Hash password before storing and mark as verified (admin-created users bypass verification)
      const user = await storage.createUser({
        ...validated,
        password: await hashPassword(validated.password),
        emailVerified: true,
        verifiedAt: new Date(),
      } as any);
      // Remove password from response
      const { password, ...sanitized } = user;
      res.status(201).json(sanitized);
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/admin/users/:id", isAdmin, async (req, res, next) => {
    try {
      // Hash password if it's being updated
      const updates = { ...req.body };
      if (updates.password) {
        updates.password = await hashPassword(updates.password);
      }
      const updated = await storage.updateUser(req.params.id, updates);
      if (!updated) {
        return res.status(404).send("User not found");
      }
      // Remove password from response
      const { password, ...sanitized } = updated;
      res.json(sanitized);
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/admin/users/:id", isAdmin, async (req, res, next) => {
    try {
      // Prevent admin from deleting themselves
      if (req.params.id === req.user!.id) {
        return res.status(400).send("Cannot delete your own account");
      }
      await storage.deleteUser(req.params.id);
      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });

  // Bulk user upload endpoint
  app.post("/api/admin/users/bulk-upload", isAdmin, async (req, res, next) => {
    try {
      const { users } = req.body;
      
      console.log("[BULK UPLOAD] Received request with", users?.length, "users");
      
      if (!Array.isArray(users) || users.length === 0) {
        return res.status(400).json({ error: "Invalid request: users array is required" });
      }

      const results = {
        successful: [] as any[],
        failed: [] as any[],
      };

      // Process each user
      for (let i = 0; i < users.length; i++) {
        const userData = users[i];
        const rowNumber = i + 2; // +2 because row 1 is headers and array is 0-indexed

        console.log(`[BULK UPLOAD] Processing row ${rowNumber}:`, JSON.stringify(userData));

        try {
          // Validate user data
          const validationSchema = insertUserSchema.extend({
            roleTitle: z.string().nullable().optional(),
            technicianLevel: z.string().nullable().optional(),
            employeeNumber: z.string().nullable().optional(),
            dateOfHire: z.string().nullable().optional(),
            baseOfOperations: z.string().nullable().optional(),
          });

          const validated = validationSchema.parse(userData);
          console.log(`[BULK UPLOAD] Row ${rowNumber} validated successfully`);

          // Check if user with this email already exists
          const existingUsers = await storage.getAllUsers();
          if (existingUsers.some(u => u.email === validated.email)) {
            console.log(`[BULK UPLOAD] Row ${rowNumber} failed: duplicate email`);
            results.failed.push({
              row: rowNumber,
              email: userData.email,
              error: "User with this email already exists",
            });
            continue;
          }

          // Hash password and create user
          const user = await storage.createUser({
            ...validated,
            password: await hashPassword(validated.password),
            emailVerified: true,
            verifiedAt: new Date(),
          } as any);

          console.log(`[BULK UPLOAD] Row ${rowNumber} created successfully:`, user.email);
          results.successful.push({
            row: rowNumber,
            email: user.email,
            fullName: user.fullName,
          });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : "Validation failed";
          console.log(`[BULK UPLOAD] Row ${rowNumber} validation error:`, errorMessage);
          results.failed.push({
            row: rowNumber,
            email: userData.email,
            error: errorMessage,
          });
        }
      }

      console.log(`[BULK UPLOAD] Complete. Success: ${results.successful.length}, Failed: ${results.failed.length}`);
      res.json(results);
    } catch (error) {
      console.error("[BULK UPLOAD] Fatal error:", error);
      next(error);
    }
  });

  // Bulk delete users endpoint
  app.post("/api/admin/users/bulk-delete", isAdmin, async (req, res, next) => {
    try {
      const { userIds } = req.body;
      
      if (!Array.isArray(userIds) || userIds.length === 0) {
        return res.status(400).send("userIds array is required");
      }

      console.log(`[BULK DELETE] Deleting ${userIds.length} users:`, userIds);

      let deletedCount = 0;
      for (const userId of userIds) {
        try {
          // Prevent deleting the current admin user
          if (userId === req.user!.id) {
            console.log(`[BULK DELETE] Skipping deletion of current admin user:`, userId);
            continue;
          }

          await storage.deleteUser(userId);
          deletedCount++;
          console.log(`[BULK DELETE] Successfully deleted user:`, userId);
        } catch (error) {
          console.error(`[BULK DELETE] Failed to delete user ${userId}:`, error);
          // Continue with other deletions
        }
      }

      console.log(`[BULK DELETE] Complete. Deleted ${deletedCount}/${userIds.length} users`);
      res.json({ deletedCount, requestedCount: userIds.length });
    } catch (error) {
      console.error("[BULK DELETE] Fatal error:", error);
      next(error);
    }
  });

  // Bulk update users endpoint
  app.post("/api/admin/users/bulk-update", isAdmin, async (req, res, next) => {
    try {
      const { userIds, updates } = req.body;
      
      if (!Array.isArray(userIds) || userIds.length === 0) {
        return res.status(400).send("userIds array is required");
      }

      if (!updates || typeof updates !== 'object') {
        return res.status(400).send("updates object is required");
      }

      console.log(`[BULK UPDATE] Updating ${userIds.length} users with:`, updates);

      let updatedCount = 0;
      for (const userId of userIds) {
        try {
          await storage.updateUser(userId, updates);
          updatedCount++;
          console.log(`[BULK UPDATE] Successfully updated user:`, userId);
        } catch (error) {
          console.error(`[BULK UPDATE] Failed to update user ${userId}:`, error);
          // Continue with other updates
        }
      }

      console.log(`[BULK UPDATE] Complete. Updated ${updatedCount}/${userIds.length} users`);
      res.json({ updatedCount, requestedCount: userIds.length });
    } catch (error) {
      console.error("[BULK UPDATE] Fatal error:", error);
      next(error);
    }
  });

  // Template download endpoint
  app.get("/api/admin/users/template", isAdmin, async (req, res, next) => {
    try {
      const csv = [
        ["Email", "Password", "Full Name", "Role", "Job Title", "Technician Level", "Employee Number", "Date of Hire", "Base of Operations", "Billable"],
        ["user1@example.com", "TempPass123!", "John Doe", "user", "A&P Mechanic", "Level 2", "EMP001", "2024-01-15", "SLC", "true"],
        ["user2@example.com", "TempPass123!", "Jane Smith", "user", "Avionics Technician", "Level 3", "EMP002", "2024-02-01", "BJC", "true"],
      ].map(row => row.join(",")).join("\n");

      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=user-upload-template.csv");
      res.send(csv);
    } catch (error) {
      next(error);
    }
  });

  // AI Prompts Management Routes
  app.get("/api/admin/ai-prompts", isAdmin, async (req, res, next) => {
    try {
      const prompts = await storage.getAllAiPrompts();
      res.json(prompts);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/admin/ai-prompts/:type", isAdmin, async (req, res, next) => {
    try {
      const promptType = req.params.type as "resume" | "training";
      if (promptType !== "resume" && promptType !== "training") {
        return res.status(400).send("Invalid prompt type");
      }
      const prompt = await storage.getAiPrompt(promptType);
      if (!prompt) {
        return res.status(404).send("Prompt not found");
      }
      res.json(prompt);
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/admin/ai-prompts/:type", isAdmin, async (req, res, next) => {
    try {
      const promptType = req.params.type as "resume" | "training";
      if (promptType !== "resume" && promptType !== "training") {
        return res.status(400).send("Invalid prompt type");
      }
      const { promptContent } = req.body;
      if (!promptContent) {
        return res.status(400).send("Prompt content is required");
      }
      const updated = await storage.updateAiPrompt(promptType, {
        promptContent,
        createdBy: req.user!.id,
      });
      if (!updated) {
        return res.status(404).send("Prompt not found");
      }
      res.json(updated);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/team/stats", isAuthenticated, async (req, res, next) => {
    try {
      if (req.user!.role !== "admin") {
        return res.status(403).send("Access denied");
      }

      const users = await storage.getAllUsers();
      const allForms = [];
      
      for (const user of users) {
        const forms = await storage.getWorkHistoryFormsByUser(user.id);
        allForms.push(...forms);
      }

      const stats = {
        totalMembers: users.length,
        avgCertifications: 0,
        avgExperience: 0,
        avgTrainingCompletion: 0,
      };

      res.json(stats);
    } catch (error) {
      next(error);
    }
  });

  // Email verification endpoints
  app.post("/api/verify-email", async (req, res, next) => {
    try {
      const { email, code } = req.body;

      if (!email || !code) {
        return res.status(400).json({ error: "Email and code are required" });
      }

      // Get verification record
      const verification = await storage.getEmailVerification(email, code);
      
      if (!verification) {
        return res.status(400).json({ error: "Invalid or expired verification code" });
      }

      // Check if expired
      if (new Date() > verification.expiresAt) {
        return res.status(400).json({ error: "Verification code has expired. Please request a new one." });
      }

      // Get user and mark as verified
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      await storage.markEmailAsVerified(user.id);

      res.json({ 
        success: true, 
        message: "Email verified successfully! You can now log in." 
      });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/resend-verification", async (req, res, next) => {
    try {
      const { email } = req.body;

      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }

      // Get user
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      if (user.emailVerified) {
        return res.status(400).json({ error: "Email already verified" });
      }

      // Generate new code
      const verificationCode = generateVerificationCode();
      const expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + 15);

      await storage.createEmailVerification({
        email: user.email,
        code: verificationCode,
        expiresAt,
        verified: false,
      });

      // Send email
      try {
        await sendVerificationEmail(user.email, verificationCode, user.fullName);
        res.json({ 
          success: true, 
          message: "Verification code sent! Please check your email." 
        });
      } catch (emailError) {
        console.error("Failed to resend verification email:", emailError);
        return res.status(500).json({ error: "Failed to send verification email. Please try again later." });
      }
    } catch (error) {
      next(error);
    }
  });

  // ===== Dashboard Stats =====
  
  app.get("/api/dashboard/stats", isAuthenticated, async (req, res, next) => {
    try {
      const userId = (req as any).effectiveUser.id;
      
      // Get user's ACTIVE work history form only
      const activeForm = await storage.getActiveWorkHistoryForm(userId);
      
      // Calculate total years of experience from active form only
      let totalMonths = 0;
      
      if (activeForm) {
        // Get employment entries for the active form
        const employmentEntries = await storage.getEmploymentEntriesByForm(activeForm.id);
        
        // Sum up all employment entry durations (only count aviation experience)
        for (const entry of employmentEntries) {
          // Only count entries marked as aviation experience (default to true if not set)
          const countsAsAviation = entry.countAsAviationExperience ?? true;
          if (countsAsAviation && entry.startDate) {
            const start = new Date(entry.startDate);
            const end = entry.endDate ? new Date(entry.endDate) : new Date();
            
            if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
              const months = (end.getFullYear() - start.getFullYear()) * 12 + 
                           (end.getMonth() - start.getMonth());
              totalMonths += Math.max(0, months);
            }
          }
        }
        
        // Add current tenure at Elevate MRO (from dateOfHire to today) - only once!
        if (activeForm.dateOfHire) {
          const hireDate = new Date(activeForm.dateOfHire);
          const today = new Date();
          
          if (!isNaN(hireDate.getTime())) {
            const tenureMonths = (today.getFullYear() - hireDate.getFullYear()) * 12 + 
                               (today.getMonth() - hireDate.getMonth());
            totalMonths += Math.max(0, tenureMonths);
          }
        }
      }
      
      // Convert to years and months
      const years = Math.floor(totalMonths / 12);
      const months = totalMonths % 12;
      
      // Format as readable string
      const experienceText = months > 0 
        ? `${years} years, ${months} months`
        : `${years} years`;
      
      // Get all forms for form count stats
      const allForms = await storage.getWorkHistoryFormsByUser(userId);
      
      res.json({
        totalCertifications: 0,
        activeCertifications: 0,
        experienceYears: years,
        experienceText,
        trainingCompletion: 0,
        formsCompleted: allForms.filter(f => f.status === "completed").length,
        totalForms: allForms.length,
      });
    } catch (error) {
      next(error);
    }
  });

  // ===== Experience Summary =====
  
  app.get("/api/experience-summary", isAuthenticated, async (req, res, next) => {
    try {
      const userId = (req as any).effectiveUser.id;
      const summary = await storage.getExperienceSummary(userId);
      
      if (!summary) {
        return res.json({
          airframeCount: 0,
          powerplantCount: 0,
          avionicsCount: 0,
        });
      }
      
      res.json(summary);
    } catch (error) {
      next(error);
    }
  });

  // ===== Dashboard Chart Data =====
  
  app.get("/api/dashboard/equipment-chart", isAuthenticated, async (req, res, next) => {
    try {
      const userId = (req as any).effectiveUser.id;
      const activeForm = await storage.getActiveWorkHistoryForm(userId);
      
      if (!activeForm) {
        return res.json({
          airframes: [],
          powerplants: [],
          avionics: [],
        });
      }

      const [airframeEntries, powerplantEntries, avionicsEntries] = await Promise.all([
        storage.getAirframeExperienceByForm(activeForm.id),
        storage.getPowerplantExperienceByForm(activeForm.id),
        storage.getAvionicsExperienceByForm(activeForm.id),
      ]);

      // Aggregate airframe data by make + series + model
      const airframeMap = new Map<string, { name: string; count: number; months: number }>();
      airframeEntries.forEach(entry => {
        const make = entry.aircraftMake || 'Unknown';
        const series = entry.aircraftSeries || '';
        const model = entry.aircraftModel || '';
        const key = `${make} ${series} ${model}`.trim();
        
        const existing = airframeMap.get(key) || { name: key, count: 0, months: 0 };
        existing.count += 1;
        existing.months += entry.calculatedDurationMonths || 0;
        airframeMap.set(key, existing);
      });

      // Aggregate powerplant data
      const powerplantMap = new Map<string, { name: string; count: number; months: number }>();
      powerplantEntries.forEach(entry => {
        const make = entry.powerplantMake || 'Unknown';
        const series = entry.powerplantSeries || '';
        const model = entry.powerplantModel || '';
        const key = `${make} ${series} ${model}`.trim();
        
        const existing = powerplantMap.get(key) || { name: key, count: 0, months: 0 };
        existing.count += 1;
        existing.months += entry.calculatedDurationMonths || 0;
        powerplantMap.set(key, existing);
      });

      // Aggregate avionics data
      const avionicsMap = new Map<string, { name: string; count: number; months: number }>();
      avionicsEntries.forEach(entry => {
        const make = entry.avionicsMake || 'Unknown';
        const series = entry.avionicsSeries || '';
        const model = entry.avionicsModel || '';
        const key = `${make} ${series} ${model}`.trim();
        
        const existing = avionicsMap.get(key) || { name: key, count: 0, months: 0 };
        existing.count += 1;
        existing.months += entry.calculatedDurationMonths || 0;
        avionicsMap.set(key, existing);
      });

      res.json({
        airframes: Array.from(airframeMap.values()).sort((a, b) => b.months - a.months),
        powerplants: Array.from(powerplantMap.values()).sort((a, b) => b.months - a.months),
        avionics: Array.from(avionicsMap.values()).sort((a, b) => b.months - a.months),
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/dashboard/skills-chart", isAuthenticated, async (req, res, next) => {
    try {
      const userId = (req as any).effectiveUser.id;
      const activeForm = await storage.getActiveWorkHistoryForm(userId);
      
      if (!activeForm) {
        return res.json({
          airframeSkills: [],
          powerplantSkills: [],
          avionicsSkills: [],
        });
      }

      const [airframeEntries, powerplantEntries, avionicsEntries] = await Promise.all([
        storage.getAirframeExperienceByForm(activeForm.id),
        storage.getPowerplantExperienceByForm(activeForm.id),
        storage.getAvionicsExperienceByForm(activeForm.id),
      ]);

      // Aggregate airframe skills
      const airframeSkills = [
        {
          name: 'Sheet Metal Repair',
          months: airframeEntries
            .filter(e => e.sheetMetalRepair)
            .reduce((sum, e) => sum + (e.calculatedDurationMonths || 0), 0),
        },
        {
          name: 'Engine Runs',
          months: airframeEntries
            .filter(e => e.engineRuns)
            .reduce((sum, e) => sum + (e.calculatedDurationMonths || 0), 0),
        },
        {
          name: 'Taxi',
          months: airframeEntries
            .filter(e => e.taxi)
            .reduce((sum, e) => sum + (e.calculatedDurationMonths || 0), 0),
        },
        {
          name: 'Factory Training',
          months: airframeEntries
            .filter(e => e.hasFactoryTraining)
            .reduce((sum, e) => sum + (e.calculatedDurationMonths || 0), 0),
        },
      ].filter(skill => skill.months > 0);

      // Aggregate powerplant skills
      const powerplantSkills = [
        {
          name: 'Hot Section Inspection',
          months: powerplantEntries
            .filter(e => e.hotSectionInspection)
            .reduce((sum, e) => sum + (e.calculatedDurationMonths || 0), 0),
        },
        {
          name: 'Factory Training',
          months: powerplantEntries
            .filter(e => e.hasFactoryTraining)
            .reduce((sum, e) => sum + (e.calculatedDurationMonths || 0), 0),
        },
      ].filter(skill => skill.months > 0);

      // Aggregate avionics skills
      const avionicsSkills = [
        {
          name: 'FAR 91 Checks',
          months: avionicsEntries
            .filter(e => e.far91Checks)
            .reduce((sum, e) => sum + (e.calculatedDurationMonths || 0), 0),
        },
        {
          name: 'RVSM',
          months: avionicsEntries
            .filter(e => e.rvsm)
            .reduce((sum, e) => sum + (e.calculatedDurationMonths || 0), 0),
        },
        {
          name: 'Installer',
          months: avionicsEntries
            .filter(e => e.installer)
            .reduce((sum, e) => sum + (e.calculatedDurationMonths || 0), 0),
        },
        {
          name: 'Line Maintenance',
          months: avionicsEntries
            .filter(e => e.lineMaintenance)
            .reduce((sum, e) => sum + (e.calculatedDurationMonths || 0), 0),
        },
        {
          name: 'Factory Training',
          months: avionicsEntries
            .filter(e => e.hasFactoryTraining)
            .reduce((sum, e) => sum + (e.calculatedDurationMonths || 0), 0),
        },
      ].filter(skill => skill.months > 0);

      res.json({
        airframeSkills: airframeSkills.sort((a, b) => b.months - a.months),
        powerplantSkills: powerplantSkills.sort((a, b) => b.months - a.months),
        avionicsSkills: avionicsSkills.sort((a, b) => b.months - a.months),
      });
    } catch (error) {
      next(error);
    }
  });

  // ===== Team Dashboard Routes =====
  
  app.get("/api/team-dashboard/stats", isAuthenticated, async (req, res, next) => {
    try {
      const baseOfOperations = req.query.baseOfOperations as string | undefined;
      const billableParam = req.query.billable as string | undefined;
      
      // Get all users, filtered by base of operations and billable if specified
      const allUsers = await storage.getAllUsers();
      let filteredUsers = baseOfOperations && baseOfOperations !== 'ALL'
        ? allUsers.filter(u => u.baseOfOperations === baseOfOperations)
        : allUsers;
      
      // Apply billable filter if specified
      if (billableParam === 'true') {
        filteredUsers = filteredUsers.filter(u => u.billable === true);
      } else if (billableParam === 'false') {
        filteredUsers = filteredUsers.filter(u => u.billable === false);
      }
      
      // Calculate total technicians
      const totalTechnicians = filteredUsers.length;
      
      // Calculate total years of experience across all filtered users
      let totalMonths = 0;
      
      for (const user of filteredUsers) {
        const activeForm = await storage.getActiveWorkHistoryForm(user.id);
        if (activeForm) {
          const employmentEntries = await storage.getEmploymentEntriesByForm(activeForm.id);
          
          for (const entry of employmentEntries) {
            // Only count entries marked as aviation experience (default to true if not set)
            const countsAsAviation = entry.countAsAviationExperience ?? true;
            if (countsAsAviation && entry.startDate) {
              const start = new Date(entry.startDate);
              const end = entry.endDate ? new Date(entry.endDate) : new Date();
              
              if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
                const months = (end.getFullYear() - start.getFullYear()) * 12 + 
                              (end.getMonth() - start.getMonth());
                totalMonths += Math.max(0, months);
              }
            }
          }
        }
      }
      
      const years = Math.floor(totalMonths / 12);
      const months = totalMonths % 12;
      
      res.json({
        totalTechnicians,
        totalExperienceYears: years,
        totalExperienceMonths: months,
        totalExperienceText: years > 0 
          ? (months > 0 ? `${years} years ${months} months` : `${years} years`)
          : (months > 0 ? `${months} months` : '0 months'),
      });
    } catch (error) {
      next(error);
    }
  });
  
  app.get("/api/team-dashboard/equipment-chart", isAuthenticated, async (req, res, next) => {
    try {
      const baseOfOperations = req.query.baseOfOperations as string | undefined;
      const billableParam = req.query.billable as string | undefined;
      
      // Get all users, filtered by base of operations and billable if specified
      const allUsers = await storage.getAllUsers();
      let filteredUsers = baseOfOperations && baseOfOperations !== 'ALL'
        ? allUsers.filter(u => u.baseOfOperations === baseOfOperations)
        : allUsers;
      
      // Apply billable filter if specified
      if (billableParam === 'true') {
        filteredUsers = filteredUsers.filter(u => u.billable === true);
      } else if (billableParam === 'false') {
        filteredUsers = filteredUsers.filter(u => u.billable === false);
      }
      
      // Aggregate equipment experience across all filtered users
      const airframeMap = new Map<string, { name: string; count: number; months: number }>();
      const powerplantMap = new Map<string, { name: string; count: number; months: number }>();
      const avionicsMap = new Map<string, { name: string; count: number; months: number }>();
      
      for (const user of filteredUsers) {
        const activeForm = await storage.getActiveWorkHistoryForm(user.id);
        if (!activeForm) continue;
        
        // Get experience entries for this user
        const [airframeEntries, powerplantEntries, avionicsEntries] = await Promise.all([
          storage.getAirframeExperienceByForm(activeForm.id),
          storage.getPowerplantExperienceByForm(activeForm.id),
          storage.getAvionicsExperienceByForm(activeForm.id),
        ]);
        
        // Aggregate airframe data by make only
        for (const entry of airframeEntries) {
          const makeTrimmed = (entry.aircraftMake || '').trim();
          const make = makeTrimmed || 'Unknown';
          const key = make.toLowerCase();
          const existing = airframeMap.get(key) || { 
            name: make, 
            count: 0, 
            months: 0 
          };
          existing.count += 1;
          existing.months += entry.calculatedDurationMonths || 0;
          airframeMap.set(key, existing);
        }
        
        // Aggregate powerplant data by make only
        for (const entry of powerplantEntries) {
          const makeTrimmed = (entry.powerplantMake || '').trim();
          const make = makeTrimmed || 'Unknown';
          const key = make.toLowerCase();
          const existing = powerplantMap.get(key) || { 
            name: make, 
            count: 0, 
            months: 0 
          };
          existing.count += 1;
          existing.months += entry.calculatedDurationMonths || 0;
          powerplantMap.set(key, existing);
        }
        
        // Aggregate avionics data by make only
        for (const entry of avionicsEntries) {
          const makeTrimmed = (entry.avionicsMake || '').trim();
          const make = makeTrimmed || 'Unknown';
          const key = make.toLowerCase();
          const existing = avionicsMap.get(key) || { 
            name: make, 
            count: 0, 
            months: 0 
          };
          existing.count += 1;
          existing.months += entry.calculatedDurationMonths || 0;
          avionicsMap.set(key, existing);
        }
      }
      
      // Convert maps to sorted arrays
      const airframes = Array.from(airframeMap.values())
        .sort((a, b) => b.months - a.months)
        .slice(0, 15); // Limit to top 15
      
      const powerplants = Array.from(powerplantMap.values())
        .sort((a, b) => b.months - a.months)
        .slice(0, 15);
      
      const avionics = Array.from(avionicsMap.values())
        .sort((a, b) => b.months - a.months)
        .slice(0, 15);
      
      res.json({
        airframes,
        powerplants,
        avionics,
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/team-dashboard/equipment-breakdown", isAuthenticated, async (req, res, next) => {
    try {
      const { equipmentType, equipmentName, baseOfOperations, billable } = req.query as {
        equipmentType: string;
        equipmentName: string;
        baseOfOperations?: string;
        billable?: string;
      };

      if (!equipmentType || !equipmentName) {
        return res.status(400).json({ error: "equipmentType and equipmentName are required" });
      }

      // Get all users, filtered by base of operations and billable if specified
      const allUsers = await storage.getAllUsers();
      let filteredUsers = baseOfOperations && baseOfOperations !== 'ALL'
        ? allUsers.filter(u => u.baseOfOperations === baseOfOperations)
        : allUsers;
      
      // Apply billable filter if specified
      if (billable === 'true') {
        filteredUsers = filteredUsers.filter(u => u.billable === true);
      } else if (billable === 'false') {
        filteredUsers = filteredUsers.filter(u => u.billable === false);
      }

      // Collect user breakdown data with detailed equipment entries
      const userBreakdown: Array<{
        userId: string;
        fullName: string;
        roleTitle: string | null;
        baseOfOperations: string | null;
        totalMonths: number;
        equipment: Array<{
          name: string;
          months: number;
          years: number;
          monthsRemainder: number;
        }>;
      }> = [];

      for (const user of filteredUsers) {
        const activeForm = await storage.getActiveWorkHistoryForm(user.id);
        if (!activeForm) continue;

        const userEquipment: Array<{
          name: string;
          months: number;
          years: number;
          monthsRemainder: number;
        }> = [];
        let totalMonths = 0;

        // Get the appropriate experience entries based on type and match by manufacturer
        if (equipmentType === 'airframe') {
          const entries = await storage.getAirframeExperienceByForm(activeForm.id);
          for (const entry of entries) {
            const makeTrimmed = (entry.aircraftMake || '').trim();
            const make = makeTrimmed || 'Unknown';
            
            // Match by manufacturer name (case-insensitive)
            if (make.toLowerCase() === equipmentName.toLowerCase()) {
              const equipmentName = [entry.aircraftMake, entry.aircraftSeries, entry.aircraftModel]
                .filter(Boolean)
                .join(' - ');
              const months = entry.calculatedDurationMonths || 0;
              
              userEquipment.push({
                name: equipmentName,
                months,
                years: Math.floor(months / 12),
                monthsRemainder: months % 12,
              });
              totalMonths += months;
            }
          }
        } else if (equipmentType === 'powerplant') {
          const entries = await storage.getPowerplantExperienceByForm(activeForm.id);
          for (const entry of entries) {
            const makeTrimmed = (entry.powerplantMake || '').trim();
            const make = makeTrimmed || 'Unknown';
            
            // Match by manufacturer name (case-insensitive)
            if (make.toLowerCase() === equipmentName.toLowerCase()) {
              const equipmentName = [entry.powerplantMake, entry.powerplantSeries, entry.powerplantModel]
                .filter(Boolean)
                .join(' - ');
              const months = entry.calculatedDurationMonths || 0;
              
              userEquipment.push({
                name: equipmentName,
                months,
                years: Math.floor(months / 12),
                monthsRemainder: months % 12,
              });
              totalMonths += months;
            }
          }
        } else if (equipmentType === 'avionics') {
          const entries = await storage.getAvionicsExperienceByForm(activeForm.id);
          for (const entry of entries) {
            const makeTrimmed = (entry.avionicsMake || '').trim();
            const make = makeTrimmed || 'Unknown';
            
            // Match by manufacturer name (case-insensitive)
            if (make.toLowerCase() === equipmentName.toLowerCase()) {
              const equipmentName = [entry.avionicsMake, entry.avionicsSeries, entry.avionicsModel]
                .filter(Boolean)
                .join(' - ');
              const months = entry.calculatedDurationMonths || 0;
              
              userEquipment.push({
                name: equipmentName,
                months,
                years: Math.floor(months / 12),
                monthsRemainder: months % 12,
              });
              totalMonths += months;
            }
          }
        }

        // Only include users who have experience with this equipment
        if (totalMonths > 0) {
          userBreakdown.push({
            userId: user.id,
            fullName: user.fullName,
            roleTitle: user.roleTitle,
            baseOfOperations: user.baseOfOperations,
            totalMonths,
            equipment: userEquipment,
          });
        }
      }

      // Sort by total months descending
      userBreakdown.sort((a, b) => b.totalMonths - a.totalMonths);

      res.json({
        equipmentType,
        equipmentName,
        users: userBreakdown,
        totalUsers: userBreakdown.length,
        totalMonths: userBreakdown.reduce((sum, u) => sum + u.totalMonths, 0),
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/team-dashboard/technician-scatter", isAuthenticated, async (req, res, next) => {
    try {
      const baseOfOperations = req.query.baseOfOperations as string | undefined;
      const billableParam = req.query.billable as string | undefined;
      
      // Get all users, filtered by base of operations and billable if specified
      const allUsers = await storage.getAllUsers();
      let filteredUsers = baseOfOperations && baseOfOperations !== 'ALL'
        ? allUsers.filter(u => u.baseOfOperations === baseOfOperations)
        : allUsers;
      
      // Apply billable filter if specified
      if (billableParam === 'true') {
        filteredUsers = filteredUsers.filter(u => u.billable === true);
      } else if (billableParam === 'false') {
        filteredUsers = filteredUsers.filter(u => u.billable === false);
      }
      
      // Calculate scatter plot data for each technician
      const technicianData = [];
      
      for (const user of filteredUsers) {
        const activeForm = await storage.getActiveWorkHistoryForm(user.id);
        if (!activeForm) continue;
        
        // Calculate total years of experience from employment entries marked as aviation experience
        let totalMonths = 0;
        const employmentEntries = await storage.getEmploymentEntriesByForm(activeForm.id);
        
        for (const entry of employmentEntries) {
          // Only count entries marked as aviation experience (default to true if not set)
          const countsAsAviation = entry.countAsAviationExperience ?? true;
          if (countsAsAviation && entry.startDate) {
            const start = new Date(entry.startDate);
            const end = entry.endDate ? new Date(entry.endDate) : new Date();
            
            if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
              const months = (end.getFullYear() - start.getFullYear()) * 12 + 
                            (end.getMonth() - start.getMonth());
              totalMonths += Math.max(0, months);
            }
          }
        }
        
        // Count total individual equipment experience entries across all categories
        const [airframeEntries, powerplantEntries, avionicsEntries] = await Promise.all([
          storage.getAirframeExperienceByForm(activeForm.id),
          storage.getPowerplantExperienceByForm(activeForm.id),
          storage.getAvionicsExperienceByForm(activeForm.id),
        ]);
        
        const totalYears = totalMonths / 12;
        const entryCount = airframeEntries.length + powerplantEntries.length + avionicsEntries.length;
        
        technicianData.push({
          userId: user.id,
          name: user.fullName,
          employeeNumber: user.employeeNumber || null,
          baseOfOperations: user.baseOfOperations || null,
          totalYears: parseFloat(totalYears.toFixed(1)),
          entryCount,
        });
      }
      
      res.json(technicianData);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/team-dashboard/technician-detail/:userId", isAuthenticated, isAdmin, async (req, res, next) => {
    try {
      const { userId } = req.params;
      
      // Get user details
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      
      // Get active form
      const activeForm = await storage.getActiveWorkHistoryForm(userId);
      if (!activeForm) {
        return res.json({
          name: user.fullName,
          employeeNumber: user.employeeNumber || null,
          baseOfOperations: user.baseOfOperations || null,
          workExperience: [],
        });
      }
      
      // Get all employment entries
      const employmentEntries = await storage.getEmploymentEntriesByForm(activeForm.id);
      
      // Get all experience entries
      const [airframeEntries, powerplantEntries, avionicsEntries] = await Promise.all([
        storage.getAirframeExperienceByForm(activeForm.id),
        storage.getPowerplantExperienceByForm(activeForm.id),
        storage.getAvionicsExperienceByForm(activeForm.id),
      ]);
      
      // Build work experience summary grouped by employment entry
      const workExperience = employmentEntries.map(entry => {
        // Calculate duration
        let duration = "Unknown";
        if (entry.startDate) {
          const start = new Date(entry.startDate);
          const end = entry.endDate ? new Date(entry.endDate) : new Date();
          
          if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
            const months = (end.getFullYear() - start.getFullYear()) * 12 + 
                          (end.getMonth() - start.getMonth());
            const years = Math.floor(months / 12);
            const remainderMonths = months % 12;
            
            if (years > 0 && remainderMonths > 0) {
              duration = `${years} years ${remainderMonths} months`;
            } else if (years > 0) {
              duration = `${years} years`;
            } else {
              duration = `${remainderMonths} months`;
            }
          }
        }
        
        // Collect equipment for this entry
        const equipment: string[] = [];
        
        // Add airframes
        airframeEntries.forEach(exp => {
          if (exp.selectedEmploymentIds?.includes(entry.id)) {
            const parts = [exp.aircraftMake, exp.aircraftSeries, exp.aircraftModel].filter(Boolean);
            if (parts.length > 0) {
              equipment.push(parts.join(' '));
            }
          }
        });
        
        // Add powerplants
        powerplantEntries.forEach(exp => {
          if (exp.selectedEmploymentIds?.includes(entry.id)) {
            const parts = [exp.powerplantMake, exp.powerplantSeries, exp.powerplantModel].filter(Boolean);
            if (parts.length > 0) {
              equipment.push(parts.join(' '));
            }
          }
        });
        
        // Add avionics
        avionicsEntries.forEach(exp => {
          if (exp.selectedEmploymentIds?.includes(entry.id)) {
            const parts = [exp.avionicsMake, exp.avionicsSeries, exp.avionicsModel].filter(Boolean);
            if (parts.length > 0) {
              equipment.push(parts.join(' '));
            }
          }
        });
        
        return {
          companyName: entry.companyName || "Unknown Company",
          positionTitle: entry.positionTitle || null,
          duration,
          equipment: Array.from(new Set(equipment)), // Remove duplicates
        };
      });
      
      res.json({
        name: user.fullName,
        employeeNumber: user.employeeNumber || null,
        baseOfOperations: user.baseOfOperations || null,
        workExperience,
      });
    } catch (error) {
      next(error);
    }
  });

  // =====================
  // Checklist Routes
  // =====================

  // Get all tabs for a specific checklist type
  app.get("/api/checklists/:checklistType/tabs", isAuthenticated, async (req, res, next) => {
    try {
      const { checklistType } = req.params;
      if (!["maintenance_pp", "onboarding", "repair_station"].includes(checklistType)) {
        return res.status(400).json({ message: "Invalid checklist type" });
      }
      const tabs = await storage.getChecklistTabsByType(checklistType as "maintenance_pp" | "onboarding" | "repair_station");
      res.json(tabs);
    } catch (error) {
      next(error);
    }
  });

  // Get sections for a tab
  app.get("/api/checklists/tabs/:tabId/sections", isAuthenticated, async (req, res, next) => {
    try {
      const { tabId } = req.params;
      const sections = await storage.getChecklistSectionsByTab(tabId);
      res.json(sections);
    } catch (error) {
      next(error);
    }
  });

  // Get items for a section
  app.get("/api/checklists/sections/:sectionId/items", isAuthenticated, async (req, res, next) => {
    try {
      const { sectionId } = req.params;
      const items = await storage.getChecklistItemsBySection(sectionId);
      res.json(items);
    } catch (error) {
      next(error);
    }
  });

  // Get user's completion stats for a checklist type
  app.get("/api/checklists/:checklistType/stats", isAuthenticated, async (req, res, next) => {
    try {
      const { checklistType } = req.params;
      const targetUserId = req.query.userId as string | undefined;
      
      if (!["maintenance_pp", "onboarding", "repair_station"].includes(checklistType)) {
        return res.status(400).json({ message: "Invalid checklist type" });
      }
      
      // Determine which user's stats to fetch
      // If targetUserId is provided and user is admin, fetch for that user
      // Otherwise, fetch for effectiveUser
      let userId = (req as any).effectiveUser.id;
      if (targetUserId && req.user!.role === "admin") {
        userId = targetUserId;
      }
      
      const stats = await storage.getUserChecklistCompletionStats(userId, checklistType as "maintenance_pp" | "onboarding" | "repair_station");
      res.json(stats);
    } catch (error) {
      next(error);
    }
  });

  // Get user's completions
  app.get("/api/checklists/completions", isAuthenticated, async (req, res, next) => {
    try {
      const userId = (req as any).effectiveUser.id;
      const completions = await storage.getUserChecklistCompletions(userId);
      res.json(completions);
    } catch (error) {
      next(error);
    }
  });

  // Update a checklist item completion
  app.post("/api/checklists/completions", isAuthenticated, async (req, res, next) => {
    try {
      // Validate request body
      const validation = updateCompletionSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ message: validation.error.message });
      }

      const { itemId, completed, targetUserId } = validation.data;
      const currentUserId = req.user!.id;
      const isAdmin = req.user!.role === "admin";
      
      // Determine which user's completion to update
      // During impersonation: only effectiveUser
      // Not impersonating: admin can target any user, non-admin only themselves
      const isImpersonating = (req as any).session?.impersonatedUserId;
      let userId: string;
      
      if (isImpersonating) {
        userId = (req as any).effectiveUser.id;
      } else if (isAdmin && targetUserId) {
        // Validate target user exists
        const targetUser = await storage.getUser(targetUserId);
        if (!targetUser) {
          return res.status(404).json({ message: "Target user not found" });
        }
        userId = targetUserId;
      } else {
        userId = (req as any).effectiveUser.id;
      }
      
      // Delegate admin-only check to storage
      const completion = await storage.updateChecklistCompletion(userId, itemId, completed, currentUserId, isAdmin);
      res.json(completion);
    } catch (error) {
      next(error);
    }
  });

  // Admin: Create a new tab
  app.post("/api/checklists/tabs", isAdmin, async (req, res, next) => {
    try {
      const validation = insertChecklistTabSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ message: validation.error.message });
      }
      const tab = await storage.createChecklistTab(validation.data);
      res.json(tab);
    } catch (error) {
      next(error);
    }
  });

  // Admin: Update a tab
  app.patch("/api/checklists/tabs/:id", isAdmin, async (req, res, next) => {
    try {
      const { id } = req.params;
      const validation = insertChecklistTabSchema.partial().safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ message: validation.error.message });
      }
      const tab = await storage.updateChecklistTab(id, validation.data);
      if (!tab) {
        return res.status(404).json({ message: "Tab not found" });
      }
      res.json(tab);
    } catch (error) {
      next(error);
    }
  });

  // Admin: Delete a tab
  app.delete("/api/checklists/tabs/:id", isAdmin, async (req, res, next) => {
    try {
      const { id } = req.params;
      await storage.deleteChecklistTab(id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  // Admin: Create a new section
  app.post("/api/checklists/sections", isAdmin, async (req, res, next) => {
    try {
      const validation = insertChecklistSectionSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ message: validation.error.message });
      }
      const section = await storage.createChecklistSection(validation.data);
      res.json(section);
    } catch (error) {
      next(error);
    }
  });

  // Admin: Update a section
  app.patch("/api/checklists/sections/:id", isAdmin, async (req, res, next) => {
    try {
      const { id } = req.params;
      const validation = insertChecklistSectionSchema.partial().safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ message: validation.error.message });
      }
      const section = await storage.updateChecklistSection(id, validation.data);
      if (!section) {
        return res.status(404).json({ message: "Section not found" });
      }
      res.json(section);
    } catch (error) {
      next(error);
    }
  });

  // Admin: Delete a section
  app.delete("/api/checklists/sections/:id", isAdmin, async (req, res, next) => {
    try {
      const { id } = req.params;
      await storage.deleteChecklistSection(id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  // Admin: Create a new item
  app.post("/api/checklists/items", isAdmin, async (req, res, next) => {
    try {
      const validation = insertChecklistItemSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ message: validation.error.message });
      }
      const item = await storage.createChecklistItem(validation.data);
      res.json(item);
    } catch (error) {
      next(error);
    }
  });

  // Admin: Update an item
  app.patch("/api/checklists/items/:id", isAdmin, async (req, res, next) => {
    try {
      const { id } = req.params;
      const validation = insertChecklistItemSchema.partial().safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ message: validation.error.message });
      }
      const item = await storage.updateChecklistItem(id, validation.data);
      if (!item) {
        return res.status(404).json({ message: "Item not found" });
      }
      res.json(item);
    } catch (error) {
      next(error);
    }
  });

  // Admin: Delete an item
  app.delete("/api/checklists/items/:id", isAdmin, async (req, res, next) => {
    try {
      const { id } = req.params;
      await storage.deleteChecklistItem(id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  // Admin: Get all users' completion stats for a checklist type
  app.get("/api/admin/checklists/:checklistType/all-stats", isAdmin, async (req, res, next) => {
    try {
      const { checklistType } = req.params;
      if (!["maintenance_pp", "onboarding", "repair_station"].includes(checklistType)) {
        return res.status(400).json({ message: "Invalid checklist type" });
      }
      const stats = await storage.getAllUsersChecklistStats(checklistType as "maintenance_pp" | "onboarding" | "repair_station");
      res.json(stats);
    } catch (error) {
      next(error);
    }
  });

  // Admin: Download CSV template for a checklist type
  app.get("/api/admin/checklists/:checklistType/template", isAdmin, async (req, res, next) => {
    try {
      const { checklistType } = req.params;
      if (!["maintenance_pp", "onboarding", "repair_station"].includes(checklistType)) {
        return res.status(400).json({ message: "Invalid checklist type" });
      }

      const tabs = await storage.getChecklistTabsByType(checklistType as "maintenance_pp" | "onboarding" | "repair_station");
      
      // Helper function to sanitize CSV cells against formula injection
      const sanitizeCSVCell = (value: string | number): string | number => {
        if (typeof value !== 'string') return value;
        // Check if starts with =, +, -, @, or whitespace followed by these characters
        // Also check for tab, carriage return, newline
        if (/^[\s]*[=+\-@\t\r\n]/.test(value)) {
          return `'${value}`; // Prefix with apostrophe to prevent formula interpretation
        }
        return value;
      };

      // Build CSV data
      const csvData = [];
      for (const tab of tabs) {
        const sections = await storage.getChecklistSectionsByTab(tab.id);
        for (const section of sections) {
          const items = await storage.getChecklistItemsBySection(section.id);
          for (const item of items) {
            csvData.push({
              'Tab Name': sanitizeCSVCell(tab.name),
              'Tab Order': tab.order,
              'Section Name': sanitizeCSVCell(section.name),
              'Section Order': section.order,
              'Item Code': sanitizeCSVCell(item.itemCode || ''),
              'Item Content': sanitizeCSVCell(item.content),
              'Revision Number': sanitizeCSVCell(item.revisionNumber || ''),
              'Item Order': item.order,
            });
          }
        }
      }

      // Generate CSV using Papa Parse
      const Papa = (await import('papaparse')).default;
      const csv = Papa.unparse(csvData);
      
      // Set headers for file download
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${checklistType}_checklist_template.csv"`);
      res.send(csv);
    } catch (error) {
      next(error);
    }
  });

  // Admin: Upload CSV to update checklist content
  app.post("/api/admin/checklists/:checklistType/upload", isAdmin, async (req, res, next) => {
    try {
      const { checklistType } = req.params;
      if (!["maintenance_pp", "onboarding", "repair_station"].includes(checklistType)) {
        return res.status(400).json({ message: "Invalid checklist type" });
      }

      const { csvData } = req.body;
      if (!csvData) {
        return res.status(400).json({ message: "CSV data is required" });
      }

      // Validate CSV size (limit to 5MB)
      const maxSize = 5 * 1024 * 1024; // 5MB
      const byteSize = Buffer.byteLength(csvData, 'utf8');
      if (byteSize > maxSize) {
        return res.status(400).json({ 
          message: `CSV file too large. Maximum size is ${maxSize / 1024 / 1024}MB` 
        });
      }

      // Parse CSV
      const Papa = (await import('papaparse')).default;
      const parsed = Papa.parse(csvData, { header: true, skipEmptyLines: true });
      
      if (parsed.errors.length > 0) {
        return res.status(400).json({ 
          message: "CSV parsing error", 
          errors: parsed.errors.slice(0, 10).map(e => ({ 
            row: e.row, 
            message: e.message 
          })),
          totalErrors: parsed.errors.length,
        });
      }

      const rows = parsed.data as any[];
      
      // Validate required columns
      const requiredColumns = ['Tab Name', 'Tab Order', 'Section Name', 'Section Order', 'Item Content', 'Item Order'];
      const firstRow = rows[0] || {};
      const missingColumns = requiredColumns.filter(col => !(col in firstRow));
      
      if (missingColumns.length > 0) {
        return res.status(400).json({ 
          message: `Missing required columns: ${missingColumns.join(', ')}` 
        });
      }

      // Group by tabs and sections
      interface TabData {
        name: string;
        order: number;
        sections: {
          name: string;
          order: number;
          items: {
            itemCode: string;
            content: string;
            revisionNumber: string;
            order: number;
          }[];
        }[];
      }

      const tabsMap: Record<string, TabData> = {};
      const validationErrors: string[] = [];
      
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const rowNum = i + 2; // +2 because: 1-indexed and 1 for header row
        
        const tabName = row['Tab Name']?.trim();
        const tabOrder = parseInt(row['Tab Order']);
        const sectionName = row['Section Name']?.trim();
        const sectionOrder = parseInt(row['Section Order']);
        const itemCode = row['Item Code']?.trim() || '';
        const itemContent = row['Item Content']?.trim();
        const revisionNumber = row['Revision Number']?.trim() || '';
        const itemOrder = parseInt(row['Item Order']);

        // Track per-row validation errors
        const rowErrors: string[] = [];
        if (!tabName) rowErrors.push(`Row ${rowNum}: Missing Tab Name`);
        if (isNaN(tabOrder)) rowErrors.push(`Row ${rowNum}: Invalid Tab Order`);
        if (!sectionName) rowErrors.push(`Row ${rowNum}: Missing Section Name`);
        if (isNaN(sectionOrder)) rowErrors.push(`Row ${rowNum}: Invalid Section Order`);
        if (!itemContent) rowErrors.push(`Row ${rowNum}: Missing Item Content`);
        if (isNaN(itemOrder)) rowErrors.push(`Row ${rowNum}: Invalid Item Order`);

        // Skip this row if it has validation errors
        if (rowErrors.length > 0) {
          validationErrors.push(...rowErrors);
          continue;
        }

        // Get or create tab
        if (!tabsMap[tabName]) {
          tabsMap[tabName] = {
            name: tabName,
            order: tabOrder,
            sections: [],
          };
        }
        
        const tabData = tabsMap[tabName];
        
        // Find or create section
        let sectionData = tabData.sections.find(s => s.name === sectionName);
        if (!sectionData) {
          sectionData = {
            name: sectionName,
            order: sectionOrder,
            items: [],
          };
          tabData.sections.push(sectionData);
        }
        
        // Add item
        sectionData.items.push({
          itemCode,
          content: itemContent,
          revisionNumber,
          order: itemOrder,
        });
      }

      // Return validation errors if any
      if (validationErrors.length > 0) {
        return res.status(400).json({ 
          message: `Found ${validationErrors.length} validation error(s)`,
          errors: validationErrors.slice(0, 10), // Return first 10 errors
          totalErrors: validationErrors.length,
        });
      }

      // Check if any valid data was parsed
      if (Object.keys(tabsMap).length === 0) {
        return res.status(400).json({ 
          message: "No valid data found in CSV file" 
        });
      }

      // Delete existing checklist data for this type
      const existingTabs = await storage.getChecklistTabsByType(checklistType as "maintenance_pp" | "onboarding" | "repair_station");
      for (const tab of existingTabs) {
        await storage.deleteChecklistTab(tab.id);
      }

      // Create new tabs, sections, and items
      const createdTabs = [];
      let itemsCreated = 0;
      let sectionsCreated = 0;
      
      for (const tabName of Object.keys(tabsMap)) {
        const tabData = tabsMap[tabName];
        const newTab = await storage.createChecklistTab({
          name: tabData.name,
          order: tabData.order,
          checklistType: checklistType as "maintenance_pp" | "onboarding" | "repair_station",
        });
        
        for (const sectionData of tabData.sections) {
          const newSection = await storage.createChecklistSection({
            tabId: newTab.id,
            name: sectionData.name,
            order: sectionData.order,
          });
          sectionsCreated++;
          
          for (const itemData of sectionData.items) {
            await storage.createChecklistItem({
              sectionId: newSection.id,
              itemCode: itemData.itemCode || undefined,
              content: itemData.content,
              revisionNumber: itemData.revisionNumber || undefined,
              order: itemData.order,
            });
            itemsCreated++;
          }
        }
        
        createdTabs.push(newTab);
      }

      res.json({ 
        message: "Checklist updated successfully", 
        tabsCreated: createdTabs.length,
        sectionsCreated,
        itemsCreated,
      });
    } catch (error) {
      next(error);
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
