import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { ConvexError } from "convex/values";
import { getEffectiveUser, canAccessForm } from "./_helpers";
import { operationCategory } from "./schema";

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
      .query("employmentEntries")
      .withIndex("by_formId", (q) => q.eq("formId", formId))
      .collect();
  },
});

export const create = mutation({
  args: {
    token: v.string(),
    formId: v.id("workHistoryForms"),
    entryNumber: v.number(),
    companyName: v.optional(v.string()),
    positionTitle: v.optional(v.string()),
    operationCategory: v.optional(operationCategory),
    workAddress: v.optional(v.string()),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
    responsibilities: v.optional(v.string()),
    isFullTime: v.optional(v.boolean()),
    countAsAviationExperience: v.optional(v.boolean()),
  },
  handler: async (ctx, { token, ...data }) => {
    const { user, effectiveUser, isImpersonating } = await getEffectiveUser(ctx, token);
    const form = await ctx.db.get(data.formId);
    if (!form) throw new ConvexError("Form not found");
    if (!canAccessForm(form, effectiveUser._id, user, isImpersonating)) {
      throw new ConvexError("Access denied");
    }

    const entryId = await ctx.db.insert("employmentEntries", {
      ...data,
      countAsAviationExperience: data.countAsAviationExperience ?? true,
      updatedAt: Date.now(),
    });

    return await ctx.db.get(entryId);
  },
});

export const update = mutation({
  args: {
    token: v.string(),
    id: v.id("employmentEntries"),
    entryNumber: v.optional(v.number()),
    companyName: v.optional(v.string()),
    positionTitle: v.optional(v.string()),
    operationCategory: v.optional(operationCategory),
    workAddress: v.optional(v.string()),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
    responsibilities: v.optional(v.string()),
    isFullTime: v.optional(v.boolean()),
    countAsAviationExperience: v.optional(v.boolean()),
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
  args: { token: v.string(), id: v.id("employmentEntries") },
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
