import { v } from "convex/values";
import { query, mutation, internalMutation } from "./_generated/server";
import { Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { ConvexError } from "convex/values";
import { getEffectiveUser } from "./_helpers";
import { processingStatus, matchStatus, documentType } from "./schema";

export const generateUploadUrl = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await getEffectiveUser(ctx, token);
    return await ctx.storage.generateUploadUrl();
  },
});

export const completeResumeUpload = mutation({
  args: {
    token: v.string(),
    storageId: v.id("_storage"),
    filename: v.string(),
    fileSize: v.number(),
    mimeType: v.string(),
  },
  handler: async (ctx, { token, storageId, filename, fileSize, mimeType }) => {
    const { effectiveUser } = await getEffectiveUser(ctx, token);

    const uploadId = await ctx.db.insert("resumeUploads", {
      userId: effectiveUser._id,
      filename,
      storageId,
      fileSize,
      mimeType,
      processingStatus: "queued",
      processingProgress: 0,
    });

    // Schedule processing immediately
    await ctx.scheduler.runAfter(0, internal.processing.processResume, {
      uploadId,
    });

    return await ctx.db.get(uploadId);
  },
});

export const completeTrainingUpload = mutation({
  args: {
    token: v.string(),
    storageId: v.id("_storage"),
    filename: v.string(),
    fileSize: v.number(),
    mimeType: v.string(),
  },
  handler: async (ctx, { token, storageId, filename, fileSize, mimeType }) => {
    const { effectiveUser } = await getEffectiveUser(ctx, token);

    const uploadId = await ctx.db.insert("trainingUploads", {
      userId: effectiveUser._id,
      filename,
      storageId,
      fileSize,
      mimeType,
      processingStatus: "queued",
      processingProgress: 0,
    });

    // Schedule processing immediately
    await ctx.scheduler.runAfter(0, internal.processing.processTraining, {
      uploadId,
    });

    return await ctx.db.get(uploadId);
  },
});

export const listByUser = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const { effectiveUser } = await getEffectiveUser(ctx, token);

    const resumes = await ctx.db
      .query("resumeUploads")
      .withIndex("by_userId", (q) => q.eq("userId", effectiveUser._id))
      .collect();

    const training = await ctx.db
      .query("trainingUploads")
      .withIndex("by_userId", (q) => q.eq("userId", effectiveUser._id))
      .collect();

    return { resumes, training };
  },
});

export const getProcessingStatus = query({
  args: {
    token: v.string(),
    documentType: documentType,
    documentId: v.string(),
  },
  handler: async (ctx, { token, documentType: docType, documentId }) => {
    await getEffectiveUser(ctx, token);

    if (docType === "resume") {
      const upload = await ctx.db.get(documentId as Id<"resumeUploads">);
      if (!upload) return null;
      return {
        processingStatus: upload.processingStatus,
        processingProgress: upload.processingProgress || 0,
        errorMessage: upload.errorMessage,
      };
    } else {
      const upload = await ctx.db.get(documentId as Id<"trainingUploads">);
      if (!upload) return null;
      return {
        processingStatus: upload.processingStatus,
        processingProgress: upload.processingProgress || 0,
        errorMessage: upload.errorMessage,
      };
    }
  },
});

export const removeResume = mutation({
  args: { token: v.string(), id: v.id("resumeUploads") },
  handler: async (ctx, { token, id }) => {
    const { effectiveUser } = await getEffectiveUser(ctx, token);
    const upload = await ctx.db.get(id);
    if (!upload) throw new ConvexError("Upload not found");
    if (upload.userId !== effectiveUser._id) {
      throw new ConvexError("Access denied");
    }

    // Delete from storage
    await ctx.storage.delete(upload.storageId);
    await ctx.db.delete(id);
    return { success: true };
  },
});

export const removeTraining = mutation({
  args: { token: v.string(), id: v.id("trainingUploads") },
  handler: async (ctx, { token, id }) => {
    const { effectiveUser } = await getEffectiveUser(ctx, token);
    const upload = await ctx.db.get(id);
    if (!upload) throw new ConvexError("Upload not found");
    if (upload.userId !== effectiveUser._id) {
      throw new ConvexError("Access denied");
    }

    await ctx.storage.delete(upload.storageId);
    await ctx.db.delete(id);
    return { success: true };
  },
});

export const reprocessResume = mutation({
  args: { token: v.string(), id: v.id("resumeUploads") },
  handler: async (ctx, { token, id }) => {
    const { effectiveUser } = await getEffectiveUser(ctx, token);
    const upload = await ctx.db.get(id);
    if (!upload) throw new ConvexError("Upload not found");
    if (upload.userId !== effectiveUser._id) {
      throw new ConvexError("Access denied");
    }

    await ctx.db.patch(id, {
      processingStatus: "queued",
      processingProgress: 0,
      errorMessage: undefined,
    });

    await ctx.scheduler.runAfter(0, internal.processing.processResume, {
      uploadId: id,
    });

    return { success: true };
  },
});

export const reprocessTraining = mutation({
  args: { token: v.string(), id: v.id("trainingUploads") },
  handler: async (ctx, { token, id }) => {
    const { effectiveUser } = await getEffectiveUser(ctx, token);
    const upload = await ctx.db.get(id);
    if (!upload) throw new ConvexError("Upload not found");
    if (upload.userId !== effectiveUser._id) {
      throw new ConvexError("Access denied");
    }

    await ctx.db.patch(id, {
      processingStatus: "queued",
      processingProgress: 0,
      errorMessage: undefined,
    });

    await ctx.scheduler.runAfter(0, internal.processing.processTraining, {
      uploadId: id,
    });

    return { success: true };
  },
});

// Internal mutations for processing actions to update status
export const updateResumeStatus = internalMutation({
  args: {
    uploadId: v.id("resumeUploads"),
    processingStatus: processingStatus,
    processingProgress: v.optional(v.number()),
    extractedText: v.optional(v.string()),
    matchStatus: v.optional(matchStatus),
    matchScore: v.optional(v.number()),
    workHistoryFormId: v.optional(v.id("workHistoryForms")),
    errorMessage: v.optional(v.string()),
    processedAt: v.optional(v.number()),
  },
  handler: async (ctx, { uploadId, ...updates }) => {
    const patchData: Record<string, any> = {};
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) patchData[key] = value;
    }
    await ctx.db.patch(uploadId, patchData);
  },
});

export const updateTrainingStatus = internalMutation({
  args: {
    uploadId: v.id("trainingUploads"),
    processingStatus: processingStatus,
    processingProgress: v.optional(v.number()),
    extractedText: v.optional(v.string()),
    matchStatus: v.optional(matchStatus),
    matchScore: v.optional(v.number()),
    mappedChecklists: v.optional(v.any()),
    errorMessage: v.optional(v.string()),
    processedAt: v.optional(v.number()),
  },
  handler: async (ctx, { uploadId, ...updates }) => {
    const patchData: Record<string, any> = {};
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) patchData[key] = value;
    }
    await ctx.db.patch(uploadId, patchData);
  },
});
