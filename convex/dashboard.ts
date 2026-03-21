import { v } from "convex/values";
import { query } from "./_generated/server";
import { getEffectiveUser } from "./_helpers";

export const getStats = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const { effectiveUser } = await getEffectiveUser(ctx, token);

    // Get active form
    const activeForm = await ctx.db
      .query("workHistoryForms")
      .withIndex("by_userId_and_isActive", (q) =>
        q.eq("userId", effectiveUser._id).eq("isActive", true)
      )
      .first();

    if (!activeForm) {
      return {
        totalAviationMonths: 0,
        airframeMonths: 0,
        powerplantMonths: 0,
        avionicsMonths: 0,
        equipmentCount: 0,
        employmentCount: 0,
        formCount: 0,
      };
    }

    // Get employment entries
    const employment = await ctx.db
      .query("employmentEntries")
      .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
      .collect();

    // Get experience entries
    const airframe = await ctx.db
      .query("airframeExperience")
      .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
      .collect();

    const powerplant = await ctx.db
      .query("powerplantExperience")
      .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
      .collect();

    const avionics = await ctx.db
      .query("avionicsExperience")
      .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
      .collect();

    // Calculate months from employment entries
    let totalAviationMonths = 0;
    for (const emp of employment) {
      if (emp.countAsAviationExperience && emp.startDate) {
        const start = new Date(emp.startDate);
        const end = emp.endDate ? new Date(emp.endDate) : new Date();
        const months =
          (end.getFullYear() - start.getFullYear()) * 12 +
          (end.getMonth() - start.getMonth());
        totalAviationMonths += Math.max(0, months);
      }
    }

    // Calculate experience months
    const airframeMonths = airframe.reduce(
      (sum, e) => sum + (e.yearsExperience || 0) * 12 + (e.monthsExperience || 0),
      0
    );
    const powerplantMonths = powerplant.reduce(
      (sum, e) => sum + (e.yearsExperience || 0) * 12 + (e.monthsExperience || 0),
      0
    );
    const avionicsMonths = avionics.reduce(
      (sum, e) => sum + (e.yearsExperience || 0) * 12 + (e.monthsExperience || 0),
      0
    );

    const allForms = await ctx.db
      .query("workHistoryForms")
      .withIndex("by_userId", (q) => q.eq("userId", effectiveUser._id))
      .collect();

    return {
      totalAviationMonths,
      airframeMonths,
      powerplantMonths,
      avionicsMonths,
      equipmentCount: airframe.length + powerplant.length + avionics.length,
      employmentCount: employment.length,
      formCount: allForms.length,
    };
  },
});

export const getExperienceSummary = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const { effectiveUser } = await getEffectiveUser(ctx, token);

    const activeForm = await ctx.db
      .query("workHistoryForms")
      .withIndex("by_userId_and_isActive", (q) =>
        q.eq("userId", effectiveUser._id).eq("isActive", true)
      )
      .first();

    if (!activeForm) {
      return { airframeCount: 0, powerplantCount: 0, avionicsCount: 0 };
    }

    const airframe = await ctx.db
      .query("airframeExperience")
      .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
      .collect();

    const powerplant = await ctx.db
      .query("powerplantExperience")
      .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
      .collect();

    const avionics = await ctx.db
      .query("avionicsExperience")
      .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
      .collect();

    return {
      airframeCount: airframe.length,
      powerplantCount: powerplant.length,
      avionicsCount: avionics.length,
    };
  },
});

export const getEquipmentChart = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const { effectiveUser } = await getEffectiveUser(ctx, token);

    const activeForm = await ctx.db
      .query("workHistoryForms")
      .withIndex("by_userId_and_isActive", (q) =>
        q.eq("userId", effectiveUser._id).eq("isActive", true)
      )
      .first();

    if (!activeForm) return [];

    const airframe = await ctx.db
      .query("airframeExperience")
      .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
      .collect();

    const powerplant = await ctx.db
      .query("powerplantExperience")
      .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
      .collect();

    const avionics = await ctx.db
      .query("avionicsExperience")
      .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
      .collect();

    const equipmentMap = new Map<string, { type: string; months: number }>();

    for (const e of airframe) {
      const key = `${e.aircraftMake || ""} ${e.aircraftModel || ""}`.trim();
      if (key) {
        const existing = equipmentMap.get(key);
        const months = (e.yearsExperience || 0) * 12 + (e.monthsExperience || 0);
        equipmentMap.set(key, {
          type: "Airframe",
          months: (existing?.months || 0) + months,
        });
      }
    }

    for (const e of powerplant) {
      const key = `${e.powerplantMake || ""} ${e.powerplantModel || ""}`.trim();
      if (key) {
        const existing = equipmentMap.get(key);
        const months = (e.yearsExperience || 0) * 12 + (e.monthsExperience || 0);
        equipmentMap.set(key, {
          type: "Powerplant",
          months: (existing?.months || 0) + months,
        });
      }
    }

    for (const e of avionics) {
      const key = `${e.avionicsMake || ""} ${e.avionicsModel || ""}`.trim();
      if (key) {
        const existing = equipmentMap.get(key);
        const months = (e.yearsExperience || 0) * 12 + (e.monthsExperience || 0);
        equipmentMap.set(key, {
          type: "Avionics",
          months: (existing?.months || 0) + months,
        });
      }
    }

    return Array.from(equipmentMap.entries())
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.months - a.months)
      .slice(0, 15);
  },
});

export const getSkillsChart = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const { effectiveUser } = await getEffectiveUser(ctx, token);

    const activeForm = await ctx.db
      .query("workHistoryForms")
      .withIndex("by_userId_and_isActive", (q) =>
        q.eq("userId", effectiveUser._id).eq("isActive", true)
      )
      .first();

    if (!activeForm) return [];

    const airframe = await ctx.db
      .query("airframeExperience")
      .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
      .collect();

    const powerplant = await ctx.db
      .query("powerplantExperience")
      .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
      .collect();

    const avionics = await ctx.db
      .query("avionicsExperience")
      .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
      .collect();

    const skills: Record<string, number> = {
      "Sheet Metal Repair": airframe.filter((e) => e.sheetMetalRepair).length,
      "Engine Runs": airframe.filter((e) => e.engineRuns).length,
      Taxi: airframe.filter((e) => e.taxi).length,
      "Hot Section Inspection": powerplant.filter((e) => e.hotSectionInspection).length,
      "FAR 91 Checks": avionics.filter((e) => e.far91Checks).length,
      RVSM: avionics.filter((e) => e.rvsm).length,
      Installer: avionics.filter((e) => e.installer).length,
      "Line Maintenance": avionics.filter((e) => e.lineMaintenance).length,
      "Factory Training (Airframe)": airframe.filter((e) => e.hasFactoryTraining).length,
      "Factory Training (Powerplant)": powerplant.filter((e) => e.hasFactoryTraining).length,
      "Factory Training (Avionics)": avionics.filter((e) => e.hasFactoryTraining).length,
    };

    return Object.entries(skills)
      .filter(([_, count]) => count > 0)
      .map(([name, count]) => ({ name, count }));
  },
});
