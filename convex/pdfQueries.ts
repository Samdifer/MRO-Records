import { v } from "convex/values";
import { internalQuery } from "./_generated/server";

export const getFormWithRelatedData = internalQuery({
  args: { formId: v.id("workHistoryForms") },
  handler: async (ctx, { formId }) => {
    const form = await ctx.db.get(formId);
    if (!form) return null;

    const employment = await ctx.db
      .query("employmentEntries")
      .withIndex("by_formId", (q) => q.eq("formId", formId))
      .collect();

    const airframe = await ctx.db
      .query("airframeExperience")
      .withIndex("by_formId", (q) => q.eq("formId", formId))
      .collect();

    const powerplant = await ctx.db
      .query("powerplantExperience")
      .withIndex("by_formId", (q) => q.eq("formId", formId))
      .collect();

    const avionics = await ctx.db
      .query("avionicsExperience")
      .withIndex("by_formId", (q) => q.eq("formId", formId))
      .collect();

    return {
      form,
      employment: employment.sort((a, b) => a.entryNumber - b.entryNumber),
      airframe: airframe.sort((a, b) => a.entryNumber - b.entryNumber),
      powerplant: powerplant.sort((a, b) => a.entryNumber - b.entryNumber),
      avionics: avionics.sort((a, b) => a.entryNumber - b.entryNumber),
    };
  },
});
