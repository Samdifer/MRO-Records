import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { ConvexError } from "convex/values";
import { getEffectiveUser, requireAdmin, canAccessForm } from "./_helpers";
import { processingStatus, iaStatus } from "./schema";

export const listByUser = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const { effectiveUser } = await getEffectiveUser(ctx, token);
    return await ctx.db
      .query("workHistoryForms")
      .withIndex("by_userId", (q) => q.eq("userId", effectiveUser._id))
      .collect();
  },
});

export const getById = query({
  args: { token: v.string(), id: v.id("workHistoryForms") },
  handler: async (ctx, { token, id }) => {
    const { user, effectiveUser, isImpersonating } = await getEffectiveUser(ctx, token);
    const form = await ctx.db.get(id);
    if (!form) throw new ConvexError("Form not found");
    if (!canAccessForm(form, effectiveUser._id, user, isImpersonating)) {
      throw new ConvexError("Access denied");
    }
    return form;
  },
});

export const getActive = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const { effectiveUser } = await getEffectiveUser(ctx, token);
    return await ctx.db
      .query("workHistoryForms")
      .withIndex("by_userId_and_isActive", (q) =>
        q.eq("userId", effectiveUser._id).eq("isActive", true)
      )
      .first();
  },
});

export const create = mutation({
  args: {
    token: v.string(),
    status: v.optional(processingStatus),
    isActive: v.optional(v.boolean()),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    email: v.optional(v.string()),
    roleTitle: v.optional(v.string()),
    dateOfHire: v.optional(v.string()),
    apCertificateNumber: v.optional(v.string()),
    iaStatus: v.optional(iaStatus),
    employmentScope: v.optional(v.string()),
    additionalDuties: v.optional(v.string()),
    personalInfo: v.optional(v.any()),
    employmentHistory: v.optional(v.any()),
    certifications: v.optional(v.any()),
    education: v.optional(v.any()),
    skills: v.optional(v.array(v.string())),
    aiExtractedData: v.optional(v.any()),
  },
  handler: async (ctx, { token, ...data }) => {
    const { effectiveUser } = await getEffectiveUser(ctx, token);

    // If this form should be active, deactivate others first
    if (data.isActive) {
      const existingForms = await ctx.db
        .query("workHistoryForms")
        .withIndex("by_userId", (q) => q.eq("userId", effectiveUser._id))
        .collect();
      for (const form of existingForms) {
        if (form.isActive) {
          await ctx.db.patch(form._id, { isActive: false });
        }
      }
    }

    const formId = await ctx.db.insert("workHistoryForms", {
      userId: effectiveUser._id,
      status: data.status || "draft",
      isActive: data.isActive ?? false,
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      roleTitle: data.roleTitle,
      dateOfHire: data.dateOfHire,
      apCertificateNumber: data.apCertificateNumber,
      iaStatus: data.iaStatus,
      employmentScope: data.employmentScope,
      additionalDuties: data.additionalDuties,
      personalInfo: data.personalInfo,
      employmentHistory: data.employmentHistory,
      certifications: data.certifications,
      education: data.education,
      skills: data.skills,
      aiExtractedData: data.aiExtractedData,
      updatedAt: Date.now(),
    });

    return await ctx.db.get(formId);
  },
});

export const update = mutation({
  args: {
    token: v.string(),
    id: v.id("workHistoryForms"),
    status: v.optional(processingStatus),
    isActive: v.optional(v.boolean()),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    email: v.optional(v.string()),
    roleTitle: v.optional(v.string()),
    dateOfHire: v.optional(v.string()),
    apCertificateNumber: v.optional(v.string()),
    iaStatus: v.optional(iaStatus),
    employmentScope: v.optional(v.string()),
    additionalDuties: v.optional(v.string()),
    personalInfo: v.optional(v.any()),
    employmentHistory: v.optional(v.any()),
    certifications: v.optional(v.any()),
    education: v.optional(v.any()),
    skills: v.optional(v.array(v.string())),
    aiExtractedData: v.optional(v.any()),
    pdfUrl: v.optional(v.string()),
  },
  handler: async (ctx, { token, id, ...updates }) => {
    const { user, effectiveUser, isImpersonating } = await getEffectiveUser(ctx, token);
    const form = await ctx.db.get(id);
    if (!form) throw new ConvexError("Form not found");
    if (!canAccessForm(form, effectiveUser._id, user, isImpersonating)) {
      throw new ConvexError("Access denied");
    }

    // If setting as active, deactivate others
    if (updates.isActive) {
      const existingForms = await ctx.db
        .query("workHistoryForms")
        .withIndex("by_userId", (q) => q.eq("userId", form.userId))
        .collect();
      for (const f of existingForms) {
        if (f._id !== id && f.isActive) {
          await ctx.db.patch(f._id, { isActive: false });
        }
      }
    }

    // Filter undefined values
    const patchData: Record<string, any> = { updatedAt: Date.now() };
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) {
        patchData[key] = value;
      }
    }

    await ctx.db.patch(id, patchData);
    return await ctx.db.get(id);
  },
});

export const remove = mutation({
  args: { token: v.string(), id: v.id("workHistoryForms") },
  handler: async (ctx, { token, id }) => {
    const { user, effectiveUser, isImpersonating } = await getEffectiveUser(ctx, token);
    const form = await ctx.db.get(id);
    if (!form) throw new ConvexError("Form not found");
    if (!canAccessForm(form, effectiveUser._id, user, isImpersonating)) {
      throw new ConvexError("Access denied");
    }

    // Delete related entries
    const employmentEntries = await ctx.db
      .query("employmentEntries")
      .withIndex("by_formId", (q) => q.eq("formId", id))
      .collect();
    for (const entry of employmentEntries) await ctx.db.delete(entry._id);

    const airframe = await ctx.db
      .query("airframeExperience")
      .withIndex("by_formId", (q) => q.eq("formId", id))
      .collect();
    for (const entry of airframe) await ctx.db.delete(entry._id);

    const powerplant = await ctx.db
      .query("powerplantExperience")
      .withIndex("by_formId", (q) => q.eq("formId", id))
      .collect();
    for (const entry of powerplant) await ctx.db.delete(entry._id);

    const avionics = await ctx.db
      .query("avionicsExperience")
      .withIndex("by_formId", (q) => q.eq("formId", id))
      .collect();
    for (const entry of avionics) await ctx.db.delete(entry._id);

    await ctx.db.delete(id);
    return { success: true };
  },
});

export const updateOnboarding = mutation({
  args: {
    token: v.string(),
    onboardingCompleted: v.optional(v.boolean()),
    skipOnboardingTour: v.optional(v.boolean()),
  },
  handler: async (ctx, { token, onboardingCompleted, skipOnboardingTour }) => {
    const { effectiveUser } = await getEffectiveUser(ctx, token);
    const patchData: Record<string, boolean> = {};
    if (onboardingCompleted !== undefined) patchData.onboardingCompleted = onboardingCompleted;
    if (skipOnboardingTour !== undefined) patchData.skipOnboardingTour = skipOnboardingTour;
    await ctx.db.patch(effectiveUser._id, patchData);
    const updated = await ctx.db.get(effectiveUser._id);
    if (!updated) return null;
    const { password: _, ...userWithoutPassword } = updated;
    return userWithoutPassword;
  },
});
