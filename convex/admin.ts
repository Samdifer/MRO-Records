"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import { ConvexError } from "convex/values";
import { hashPassword } from "./authHelpers";
import { userRole } from "./schema";

// Helper to verify admin session from an action
async function verifyAdmin(ctx: any, token: string) {
  const session = await ctx.runQuery(internal.authQueries.getSession, { token });
  if (!session) throw new ConvexError("Not authenticated");
  const user = await ctx.runQuery(internal.authQueries.getUserById, {
    userId: session.userId,
  });
  if (!user || user.role !== "admin") throw new ConvexError("Forbidden");
  return { session, user };
}

export const listUsers = action({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await verifyAdmin(ctx, token);
    return await ctx.runMutation(internal.adminMutations.listUsers, {});
  },
});

export const createUser = action({
  args: {
    token: v.string(),
    fullName: v.string(),
    email: v.string(),
    password: v.string(),
    role: v.optional(userRole),
    roleTitle: v.optional(v.string()),
    technicianLevel: v.optional(v.string()),
    employeeNumber: v.optional(v.string()),
    dateOfHire: v.optional(v.string()),
    baseOfOperations: v.optional(v.string()),
    billable: v.optional(v.boolean()),
  },
  handler: async (ctx, { token, password, ...data }) => {
    await verifyAdmin(ctx, token);

    // Check for existing email
    const existing = await ctx.runQuery(internal.authQueries.getUserByEmail, {
      email: data.email.toLowerCase(),
    });
    if (existing) throw new ConvexError("Email already exists");

    const hashedPassword = await hashPassword(password);
    const userId = await ctx.runMutation(internal.adminMutations.createUser, {
      ...data,
      email: data.email.toLowerCase(),
      password: hashedPassword,
      role: data.role || "user",
      emailVerified: true, // Admin-created users are pre-verified
      verifiedAt: Date.now(),
    });

    return userId;
  },
});

export const updateUser = action({
  args: {
    token: v.string(),
    id: v.id("users"),
    fullName: v.optional(v.string()),
    email: v.optional(v.string()),
    password: v.optional(v.string()),
    role: v.optional(userRole),
    roleTitle: v.optional(v.string()),
    technicianLevel: v.optional(v.string()),
    employeeNumber: v.optional(v.string()),
    dateOfHire: v.optional(v.string()),
    baseOfOperations: v.optional(v.string()),
    billable: v.optional(v.boolean()),
    onboardingCompleted: v.optional(v.boolean()),
    skipOnboardingTour: v.optional(v.boolean()),
  },
  handler: async (ctx, { token, id, password, ...updates }) => {
    await verifyAdmin(ctx, token);

    const updateData: Record<string, unknown> = { ...updates, id };
    if (password) {
      updateData.password = await hashPassword(password);
    }

    return await ctx.runMutation(
      internal.adminMutations.updateUser,
      updateData as any
    );
  },
});

export const deleteUser = action({
  args: { token: v.string(), id: v.id("users") },
  handler: async (ctx, { token, id }) => {
    const { user } = await verifyAdmin(ctx, token);

    if (user._id === id) {
      throw new ConvexError("Cannot delete your own account");
    }

    await ctx.runMutation(internal.adminMutations.deleteUser, { id });
    return { success: true };
  },
});

export const bulkDeleteUsers = action({
  args: { token: v.string(), userIds: v.array(v.id("users")) },
  handler: async (ctx, { token, userIds }) => {
    const { user } = await verifyAdmin(ctx, token);

    for (const id of userIds) {
      if (id !== user._id) {
        await ctx.runMutation(internal.adminMutations.deleteUser, { id });
      }
    }

    return { success: true, deleted: userIds.length };
  },
});

export const adminResetPassword = action({
  args: {
    token: v.string(),
    userId: v.id("users"),
    newPassword: v.string(),
  },
  handler: async (ctx, { token, userId, newPassword }) => {
    await verifyAdmin(ctx, token);

    if (newPassword.length < 8) {
      throw new ConvexError("Password must be at least 8 characters");
    }

    const hashedPassword = await hashPassword(newPassword);
    await ctx.runMutation(internal.authMutations.updateUserPassword, {
      userId,
      password: hashedPassword,
    });

    return { message: "Password reset successfully" };
  },
});

// ===== AI Prompts =====

export const getAiPrompts = action({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await verifyAdmin(ctx, token);
    return await ctx.runQuery(internal.adminQueries.getAllAiPrompts, {});
  },
});

export const updateAiPrompt = action({
  args: {
    token: v.string(),
    promptType: v.union(v.literal("resume"), v.literal("training"), v.literal("company_research"), v.literal("company_enrichment")),
    promptContent: v.string(),
  },
  handler: async (ctx, { token, promptType, promptContent }) => {
    const { user } = await verifyAdmin(ctx, token);

    await ctx.runMutation(internal.adminMutations.upsertAiPrompt, {
      promptType,
      promptContent,
      createdBy: user._id,
    });

    return { success: true };
  },
});

// ===== Impersonation =====

export const startImpersonation = action({
  args: { token: v.string(), userId: v.id("users") },
  handler: async (ctx, { token, userId }) => {
    const { user } = await verifyAdmin(ctx, token);

    const targetUser = await ctx.runQuery(internal.authQueries.getUserById, {
      userId,
    });
    if (!targetUser) throw new ConvexError("User not found");

    await ctx.runMutation(internal.authMutations.updateSessionImpersonation, {
      token,
      impersonatedUserId: userId,
    });

    const { password: _, ...userWithoutPassword } = targetUser;
    return {
      ...userWithoutPassword,
      isImpersonating: true,
      realAdminId: user._id,
    };
  },
});

export const stopImpersonation = action({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const { user } = await verifyAdmin(ctx, token);

    await ctx.runMutation(internal.authMutations.updateSessionImpersonation, {
      token,
      impersonatedUserId: undefined,
    });

    const { password: _, ...userWithoutPassword } = user;
    return userWithoutPassword;
  },
});

// ===== Processing Queue =====

export const getProcessingQueue = action({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await verifyAdmin(ctx, token);

    const resumes = await ctx.runQuery(
      internal.processingQueries.getAllResumeUploads,
      {}
    );
    const training = await ctx.runQuery(
      internal.processingQueries.getAllTrainingUploads,
      {}
    );

    const combined: Array<{
      id: string;
      documentType: "resume" | "training";
      userId: string | undefined;
      filename: string;
      processingStatus: string;
      processingProgress: number | undefined;
      errorMessage: string | undefined;
      uploadedAt: number;
    }> = [];

    for (const r of resumes) {
      combined.push({
        id: r._id,
        documentType: "resume",
        userId: r.userId ?? undefined,
        filename: r.filename,
        processingStatus: r.processingStatus,
        processingProgress: r.processingProgress,
        errorMessage: r.errorMessage,
        uploadedAt: r._creationTime,
      });
    }

    for (const t of training) {
      combined.push({
        id: t._id,
        documentType: "training",
        userId: t.userId ?? undefined,
        filename: t.filename,
        processingStatus: t.processingStatus,
        processingProgress: t.processingProgress,
        errorMessage: t.errorMessage,
        uploadedAt: t._creationTime,
      });
    }

    // Sort by most recent first
    combined.sort((a, b) => b.uploadedAt - a.uploadedAt);

    return combined;
  },
});

export const processTask = action({
  args: {
    token: v.string(),
    documentType: v.string(),
    documentId: v.string(),
  },
  handler: async (ctx, { token, documentType: docType, documentId }) => {
    await verifyAdmin(ctx, token);

    if (docType === "resume") {
      await ctx.runMutation(internal.uploads.updateResumeStatus, {
        uploadId: documentId as any,
        processingStatus: "processing" as const,
        processingProgress: 0,
      });
      await ctx.scheduler.runAfter(0, internal.processing.processResume, {
        uploadId: documentId as any,
      });
    } else if (docType === "training") {
      await ctx.runMutation(internal.uploads.updateTrainingStatus, {
        uploadId: documentId as any,
        processingStatus: "processing" as const,
        processingProgress: 0,
      });
      await ctx.scheduler.runAfter(0, internal.processing.processTraining, {
        uploadId: documentId as any,
      });
    } else {
      throw new ConvexError(`Unknown document type: ${docType}`);
    }

    return { success: true };
  },
});

// ===== Bulk Upload Template =====

export const getUserTemplate = action({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await verifyAdmin(ctx, token);

    const headers = [
      "Email",
      "Password",
      "Full Name",
      "Role",
      "Job Title",
      "Technician Level",
      "Employee Number",
      "Date of Hire",
      "Base of Operations",
      "Billable",
    ];

    const row1 = [
      "user1@example.com",
      "TempPass123!",
      "John Doe",
      "user",
      "A&P Mechanic",
      "Level 2",
      "EMP001",
      "2024-01-15",
      "SLC",
      "true",
    ];

    const row2 = [
      "user2@example.com",
      "TempPass123!",
      "Jane Smith",
      "user",
      "Avionics Technician",
      "Level 3",
      "EMP002",
      "2024-02-01",
      "BJC",
      "true",
    ];

    return [headers.join(","), row1.join(","), row2.join(",")].join("\n");
  },
});
