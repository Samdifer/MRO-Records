import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { userRole } from "./schema";

export const listUsers = internalMutation({
  args: {},
  handler: async (ctx) => {
    const users = await ctx.db.query("users").take(500);
    return users.map(({ password, ...user }) => user);
  },
});

export const createUser = internalMutation({
  args: {
    fullName: v.string(),
    email: v.string(),
    password: v.string(),
    role: userRole,
    emailVerified: v.boolean(),
    verifiedAt: v.optional(v.number()),
    roleTitle: v.optional(v.string()),
    technicianLevel: v.optional(v.string()),
    employeeNumber: v.optional(v.string()),
    dateOfHire: v.optional(v.string()),
    baseOfOperations: v.optional(v.string()),
    billable: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("users", {
      ...args,
      billable: args.billable ?? true,
      onboardingCompleted: false,
      skipOnboardingTour: false,
    });
  },
});

export const updateUser = internalMutation({
  args: {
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
    emailVerified: v.optional(v.boolean()),
    onboardingCompleted: v.optional(v.boolean()),
    skipOnboardingTour: v.optional(v.boolean()),
  },
  handler: async (ctx, { id, ...updates }) => {
    const patchData: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) patchData[key] = value;
    }
    await ctx.db.patch(id, patchData);
    return await ctx.db.get(id);
  },
});

export const deleteUser = internalMutation({
  args: { id: v.id("users") },
  handler: async (ctx, { id }) => {
    // Delete related work history forms and children
    const forms = await ctx.db
      .query("workHistoryForms")
      .withIndex("by_userId", (q) => q.eq("userId", id))
      .take(200);
    for (const form of forms) {
      const entries = await ctx.db
        .query("employmentEntries")
        .withIndex("by_formId", (q) => q.eq("formId", form._id))
        .take(500);
      for (const e of entries) await ctx.db.delete(e._id);

      const af = await ctx.db
        .query("airframeExperience")
        .withIndex("by_formId", (q) => q.eq("formId", form._id))
        .take(500);
      for (const e of af) await ctx.db.delete(e._id);

      const pp = await ctx.db
        .query("powerplantExperience")
        .withIndex("by_formId", (q) => q.eq("formId", form._id))
        .take(500);
      for (const e of pp) await ctx.db.delete(e._id);

      const av = await ctx.db
        .query("avionicsExperience")
        .withIndex("by_formId", (q) => q.eq("formId", form._id))
        .take(500);
      for (const e of av) await ctx.db.delete(e._id);

      await ctx.db.delete(form._id);
    }

    // Delete uploads
    const resumes = await ctx.db
      .query("resumeUploads")
      .withIndex("by_userId", (q) => q.eq("userId", id))
      .take(200);
    for (const r of resumes) {
      await ctx.storage.delete(r.storageId);
      await ctx.db.delete(r._id);
    }

    const training = await ctx.db
      .query("trainingUploads")
      .withIndex("by_userId", (q) => q.eq("userId", id))
      .take(200);
    for (const t of training) {
      await ctx.storage.delete(t.storageId);
      await ctx.db.delete(t._id);
    }

    // Delete completions
    const completions = await ctx.db
      .query("userChecklistCompletions")
      .withIndex("by_userId", (q) => q.eq("userId", id))
      .take(1000);
    for (const c of completions) await ctx.db.delete(c._id);

    // Delete sessions
    const sessions = await ctx.db
      .query("sessions")
      .withIndex("by_userId", (q) => q.eq("userId", id))
      .take(50);
    for (const s of sessions) await ctx.db.delete(s._id);

    await ctx.db.delete(id);
  },
});

export const upsertAiPrompt = internalMutation({
  args: {
    promptType: v.union(v.literal("resume"), v.literal("training"), v.literal("company_research"), v.literal("company_enrichment")),
    promptContent: v.string(),
    createdBy: v.id("users"),
  },
  handler: async (ctx, { promptType, promptContent, createdBy }) => {
    const existing = await ctx.db
      .query("aiPrompts")
      .withIndex("by_promptType", (q) => q.eq("promptType", promptType))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        promptContent,
        updatedAt: Date.now(),
      });
      return existing._id;
    } else {
      return await ctx.db.insert("aiPrompts", {
        promptType,
        promptContent,
        isActive: true,
        createdBy,
        updatedAt: Date.now(),
      });
    }
  },
});
