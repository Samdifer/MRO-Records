import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { ConvexError } from "convex/values";
import { getEffectiveUser, canAccessForm } from "./_helpers";

export const listByForm = query({
  args: { token: v.string(), formId: v.id("workHistoryForms") },
  handler: async (ctx, { token, formId }) => {
    const { user, effectiveUser, isImpersonating } = await getEffectiveUser(ctx, token);
    const form = await ctx.db.get(formId);
    if (!form) throw new ConvexError("Form not found");
    if (!canAccessForm(form, effectiveUser._id, user, isImpersonating)) {
      throw new ConvexError("Access denied");
    }

    return await ctx.db
      .query("avionicsExperience")
      .withIndex("by_formId", (q) => q.eq("formId", formId))
      .collect();
  },
});

export const create = mutation({
  args: {
    token: v.string(),
    formId: v.id("workHistoryForms"),
    entryNumber: v.number(),
    avionicsMake: v.optional(v.string()),
    avionicsModel: v.optional(v.string()),
    avionicsSeries: v.optional(v.string()),
    yearsExperience: v.optional(v.number()),
    monthsExperience: v.optional(v.number()),
    far91Checks: v.optional(v.boolean()),
    rvsm: v.optional(v.boolean()),
    installer: v.optional(v.boolean()),
    lineMaintenance: v.optional(v.boolean()),
    hasFactoryTraining: v.optional(v.boolean()),
    selectedEmploymentIds: v.optional(v.array(v.string())),
    includeCurrentEmployment: v.optional(v.boolean()),
    useManualDuration: v.optional(v.boolean()),
    manualYears: v.optional(v.number()),
    manualMonths: v.optional(v.number()),
    calculatedDurationMonths: v.optional(v.number()),
    isSuggested: v.optional(v.boolean()),
    suggestedFromCompany: v.optional(v.string()),
    suggestionStatus: v.optional(v.union(v.literal("pending"), v.literal("accepted"), v.literal("dismissed"))),
  },
  handler: async (ctx, { token, ...data }) => {
    const { user, effectiveUser, isImpersonating } = await getEffectiveUser(ctx, token);
    const form = await ctx.db.get(data.formId);
    if (!form) throw new ConvexError("Form not found");
    if (!canAccessForm(form, effectiveUser._id, user, isImpersonating)) {
      throw new ConvexError("Access denied");
    }

    const id = await ctx.db.insert("avionicsExperience", {
      ...data,
      updatedAt: Date.now(),
    });
    return await ctx.db.get(id);
  },
});

export const update = mutation({
  args: {
    token: v.string(),
    id: v.id("avionicsExperience"),
    entryNumber: v.optional(v.number()),
    avionicsMake: v.optional(v.string()),
    avionicsModel: v.optional(v.string()),
    avionicsSeries: v.optional(v.string()),
    yearsExperience: v.optional(v.number()),
    monthsExperience: v.optional(v.number()),
    far91Checks: v.optional(v.boolean()),
    rvsm: v.optional(v.boolean()),
    installer: v.optional(v.boolean()),
    lineMaintenance: v.optional(v.boolean()),
    hasFactoryTraining: v.optional(v.boolean()),
    selectedEmploymentIds: v.optional(v.array(v.string())),
    includeCurrentEmployment: v.optional(v.boolean()),
    useManualDuration: v.optional(v.boolean()),
    manualYears: v.optional(v.number()),
    manualMonths: v.optional(v.number()),
    calculatedDurationMonths: v.optional(v.number()),
    isSuggested: v.optional(v.boolean()),
    suggestedFromCompany: v.optional(v.string()),
    suggestionStatus: v.optional(v.union(v.literal("pending"), v.literal("accepted"), v.literal("dismissed"))),
  },
  handler: async (ctx, { token, id, ...updates }) => {
    const { user, effectiveUser, isImpersonating } = await getEffectiveUser(ctx, token);
    const entry = await ctx.db.get(id);
    if (!entry) throw new ConvexError("Entry not found");
    const form = await ctx.db.get(entry.formId);
    if (!form) throw new ConvexError("Form not found");
    if (!canAccessForm(form, effectiveUser._id, user, isImpersonating)) {
      throw new ConvexError("Access denied");
    }

    const patchData: Record<string, any> = { updatedAt: Date.now() };
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) patchData[key] = value;
    }

    await ctx.db.patch(id, patchData);
    return await ctx.db.get(id);
  },
});

export const remove = mutation({
  args: { token: v.string(), id: v.id("avionicsExperience") },
  handler: async (ctx, { token, id }) => {
    const { user, effectiveUser, isImpersonating } = await getEffectiveUser(ctx, token);
    const entry = await ctx.db.get(id);
    if (!entry) throw new ConvexError("Entry not found");
    const form = await ctx.db.get(entry.formId);
    if (!form) throw new ConvexError("Form not found");
    if (!canAccessForm(form, effectiveUser._id, user, isImpersonating)) {
      throw new ConvexError("Access denied");
    }

    await ctx.db.delete(id);
    return { success: true };
  },
});

export const confirmSuggestion = mutation({
  args: { token: v.string(), id: v.id("avionicsExperience") },
  handler: async (ctx, { token, id }) => {
    const { user, effectiveUser, isImpersonating } = await getEffectiveUser(ctx, token);
    const entry = await ctx.db.get(id);
    if (!entry) throw new ConvexError("Entry not found");
    const form = await ctx.db.get(entry.formId);
    if (!form) throw new ConvexError("Form not found");
    if (!canAccessForm(form, effectiveUser._id, user, isImpersonating)) {
      throw new ConvexError("Access denied");
    }
    await ctx.db.patch(id, {
      isSuggested: false,
      suggestionStatus: "accepted",
      updatedAt: Date.now(),
    });
    return await ctx.db.get(id);
  },
});

export const dismissSuggestion = mutation({
  args: { token: v.string(), id: v.id("avionicsExperience") },
  handler: async (ctx, { token, id }) => {
    const { user, effectiveUser, isImpersonating } = await getEffectiveUser(ctx, token);
    const entry = await ctx.db.get(id);
    if (!entry) throw new ConvexError("Entry not found");
    const form = await ctx.db.get(entry.formId);
    if (!form) throw new ConvexError("Form not found");
    if (!canAccessForm(form, effectiveUser._id, user, isImpersonating)) {
      throw new ConvexError("Access denied");
    }
    await ctx.db.patch(id, {
      suggestionStatus: "dismissed",
      updatedAt: Date.now(),
    });
    return await ctx.db.get(id);
  },
});
