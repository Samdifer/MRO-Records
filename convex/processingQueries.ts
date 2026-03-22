import { v } from "convex/values";
import { internalQuery } from "./_generated/server";

export const getResumeUpload = internalQuery({
  args: { uploadId: v.id("resumeUploads") },
  handler: async (ctx, { uploadId }) => {
    return await ctx.db.get(uploadId);
  },
});

export const getTrainingUpload = internalQuery({
  args: { uploadId: v.id("trainingUploads") },
  handler: async (ctx, { uploadId }) => {
    return await ctx.db.get(uploadId);
  },
});

export const getAiPrompt = internalQuery({
  args: { promptType: v.union(v.literal("resume"), v.literal("training"), v.literal("company_research"), v.literal("company_enrichment")) },
  handler: async (ctx, { promptType }) => {
    return await ctx.db
      .query("aiPrompts")
      .withIndex("by_promptType", (q) => q.eq("promptType", promptType))
      .first();
  },
});

export const getAllResumeUploads = internalQuery({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("resumeUploads").collect();
  },
});

export const getAllTrainingUploads = internalQuery({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("trainingUploads").collect();
  },
});

export const getChecklistStructure = internalQuery({
  args: {},
  handler: async (ctx) => {
    const tabs = await ctx.db.query("checklistTabs").collect();
    const structure = [];

    for (const tab of tabs) {
      const sections = await ctx.db
        .query("checklistSections")
        .withIndex("by_tabId", (q) => q.eq("tabId", tab._id))
        .collect();

      const sectionData = [];
      for (const section of sections) {
        const items = await ctx.db
          .query("checklistItems")
          .withIndex("by_sectionId", (q) => q.eq("sectionId", section._id))
          .collect();

        sectionData.push({
          id: section._id,
          name: section.name,
          items: items.map((item) => ({
            id: item._id,
            itemCode: item.itemCode,
            content: item.content,
          })),
        });
      }

      structure.push({
        id: tab._id,
        name: tab.name,
        checklistType: tab.checklistType,
        sections: sectionData,
      });
    }

    return structure;
  },
});
