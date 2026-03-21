import { v } from "convex/values";
import { query } from "./_generated/server";
import { getEffectiveUser, requireAdmin } from "./_helpers";

export const getStats = query({
  args: {
    token: v.string(),
    baseOfOperations: v.optional(v.string()),
    billable: v.optional(v.boolean()),
  },
  handler: async (ctx, { token, baseOfOperations, billable }) => {
    await getEffectiveUser(ctx, token);

    let users = await ctx.db.query("users").take(500);

    // Apply filters
    if (baseOfOperations) {
      users = users.filter((u) => u.baseOfOperations === baseOfOperations);
    }
    if (billable !== undefined) {
      users = users.filter((u) => u.billable === billable);
    }

    let totalAirframeMonths = 0;
    let totalPowerplantMonths = 0;
    let totalAvionicsMonths = 0;
    let totalEmploymentMonths = 0;
    let usersWithForms = 0;

    for (const user of users) {
      const activeForm = await ctx.db
        .query("workHistoryForms")
        .withIndex("by_userId_and_isActive", (q) =>
          q.eq("userId", user._id).eq("isActive", true)
        )
        .first();

      if (!activeForm) continue;
      usersWithForms++;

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
      const employment = await ctx.db
        .query("employmentEntries")
        .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
        .collect();

      totalAirframeMonths += airframe.reduce(
        (s, e) => s + (e.yearsExperience || 0) * 12 + (e.monthsExperience || 0),
        0
      );
      totalPowerplantMonths += powerplant.reduce(
        (s, e) => s + (e.yearsExperience || 0) * 12 + (e.monthsExperience || 0),
        0
      );
      totalAvionicsMonths += avionics.reduce(
        (s, e) => s + (e.yearsExperience || 0) * 12 + (e.monthsExperience || 0),
        0
      );

      for (const emp of employment) {
        if (emp.countAsAviationExperience && emp.startDate) {
          const start = new Date(emp.startDate);
          const end = emp.endDate ? new Date(emp.endDate) : new Date();
          const months =
            (end.getFullYear() - start.getFullYear()) * 12 +
            (end.getMonth() - start.getMonth());
          totalEmploymentMonths += Math.max(0, months);
        }
      }
    }

    return {
      memberCount: users.length,
      usersWithForms,
      totalAirframeMonths,
      totalPowerplantMonths,
      totalAvionicsMonths,
      totalEmploymentMonths,
      avgAirframeMonths: usersWithForms > 0
        ? Math.round(totalAirframeMonths / usersWithForms)
        : 0,
      avgPowerplantMonths: usersWithForms > 0
        ? Math.round(totalPowerplantMonths / usersWithForms)
        : 0,
      avgAvionicsMonths: usersWithForms > 0
        ? Math.round(totalAvionicsMonths / usersWithForms)
        : 0,
    };
  },
});

export const getEquipmentChart = query({
  args: {
    token: v.string(),
    baseOfOperations: v.optional(v.string()),
    billable: v.optional(v.boolean()),
  },
  handler: async (ctx, { token, baseOfOperations, billable }) => {
    await getEffectiveUser(ctx, token);

    let users = await ctx.db.query("users").take(500);
    if (baseOfOperations) users = users.filter((u) => u.baseOfOperations === baseOfOperations);
    if (billable !== undefined) users = users.filter((u) => u.billable === billable);

    const equipmentMap = new Map<string, number>();

    for (const user of users) {
      const activeForm = await ctx.db
        .query("workHistoryForms")
        .withIndex("by_userId_and_isActive", (q) =>
          q.eq("userId", user._id).eq("isActive", true)
        )
        .first();
      if (!activeForm) continue;

      const airframe = await ctx.db
        .query("airframeExperience")
        .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
        .collect();

      for (const e of airframe) {
        const key = `${e.aircraftMake || ""} ${e.aircraftModel || ""}`.trim();
        if (key) equipmentMap.set(key, (equipmentMap.get(key) || 0) + 1);
      }

      const powerplant = await ctx.db
        .query("powerplantExperience")
        .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
        .collect();

      for (const e of powerplant) {
        const key = `${e.powerplantMake || ""} ${e.powerplantModel || ""}`.trim();
        if (key) equipmentMap.set(key, (equipmentMap.get(key) || 0) + 1);
      }

      const avionics = await ctx.db
        .query("avionicsExperience")
        .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
        .collect();

      for (const e of avionics) {
        const key = `${e.avionicsMake || ""} ${e.avionicsModel || ""}`.trim();
        if (key) equipmentMap.set(key, (equipmentMap.get(key) || 0) + 1);
      }
    }

    return Array.from(equipmentMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);
  },
});

export const getTechnicianScatter = query({
  args: {
    token: v.string(),
    baseOfOperations: v.optional(v.string()),
    billable: v.optional(v.boolean()),
  },
  handler: async (ctx, { token, baseOfOperations, billable }) => {
    await getEffectiveUser(ctx, token);

    let users = await ctx.db.query("users").take(500);
    if (baseOfOperations) users = users.filter((u) => u.baseOfOperations === baseOfOperations);
    if (billable !== undefined) users = users.filter((u) => u.billable === billable);

    const scatterData = [];

    for (const user of users) {
      const activeForm = await ctx.db
        .query("workHistoryForms")
        .withIndex("by_userId_and_isActive", (q) =>
          q.eq("userId", user._id).eq("isActive", true)
        )
        .first();
      if (!activeForm) continue;

      const employment = await ctx.db
        .query("employmentEntries")
        .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
        .collect();

      let totalMonths = 0;
      for (const emp of employment) {
        if (emp.countAsAviationExperience && emp.startDate) {
          const start = new Date(emp.startDate);
          const end = emp.endDate ? new Date(emp.endDate) : new Date();
          const months =
            (end.getFullYear() - start.getFullYear()) * 12 +
            (end.getMonth() - start.getMonth());
          totalMonths += Math.max(0, months);
        }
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

      scatterData.push({
        userId: user._id,
        fullName: user.fullName,
        yearsExperience: Math.round((totalMonths / 12) * 10) / 10,
        equipmentCount: airframe.length + powerplant.length + avionics.length,
        employmentCount: employment.length,
        baseOfOperations: user.baseOfOperations,
      });
    }

    return scatterData;
  },
});

export const getEquipmentBreakdown = query({
  args: {
    token: v.string(),
    equipmentType: v.string(),
    equipmentName: v.string(),
    baseOfOperations: v.optional(v.string()),
    billable: v.optional(v.boolean()),
  },
  handler: async (ctx, { token, equipmentType, equipmentName, baseOfOperations, billable }) => {
    await getEffectiveUser(ctx, token);

    let users = await ctx.db.query("users").take(500);
    if (baseOfOperations) users = users.filter((u) => u.baseOfOperations === baseOfOperations);
    if (billable !== undefined) users = users.filter((u) => u.billable === billable);

    const breakdown: Array<{
      userId: string;
      fullName: string;
      roleTitle: string | undefined;
      baseOfOperations: string | undefined;
      totalMonths: number;
      equipment: Array<{
        name: string;
        months: number;
        years: number;
        monthsRemainder: number;
      }>;
    }> = [];

    let totalMonths = 0;

    const nameLower = equipmentName.toLowerCase();

    for (const user of users) {
      const activeForm = await ctx.db
        .query("workHistoryForms")
        .withIndex("by_userId_and_isActive", (q) =>
          q.eq("userId", user._id).eq("isActive", true)
        )
        .first();
      if (!activeForm) continue;

      let entries: Array<{
        make: string | undefined;
        model: string | undefined;
        years: number;
        months: number;
      }> = [];

      const typeLower = equipmentType.toLowerCase();

      if (typeLower === "airframe") {
        const airframe = await ctx.db
          .query("airframeExperience")
          .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
          .collect();
        entries = airframe.map((e) => ({
          make: e.aircraftMake,
          model: e.aircraftModel,
          years: e.yearsExperience || 0,
          months: e.monthsExperience || 0,
        }));
      } else if (typeLower === "powerplant") {
        const powerplant = await ctx.db
          .query("powerplantExperience")
          .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
          .collect();
        entries = powerplant.map((e) => ({
          make: e.powerplantMake,
          model: e.powerplantModel,
          years: e.yearsExperience || 0,
          months: e.monthsExperience || 0,
        }));
      } else if (typeLower === "avionics") {
        const avionics = await ctx.db
          .query("avionicsExperience")
          .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
          .collect();
        entries = avionics.map((e) => ({
          make: e.avionicsMake,
          model: e.avionicsModel,
          years: e.yearsExperience || 0,
          months: e.monthsExperience || 0,
        }));
      }

      // Filter entries matching the manufacturer name (case-insensitive)
      const matchingEntries = entries.filter(
        (e) => (e.make || "").toLowerCase() === nameLower
      );

      if (matchingEntries.length === 0) continue;

      const equipmentList = matchingEntries.map((e) => {
        const totalM = e.years * 12 + e.months;
        return {
          name: `${e.make || ""} ${e.model || ""}`.trim(),
          months: totalM,
          years: Math.floor(totalM / 12),
          monthsRemainder: totalM % 12,
        };
      });

      const userTotalMonths = equipmentList.reduce((s, e) => s + e.months, 0);
      totalMonths += userTotalMonths;

      breakdown.push({
        userId: user._id,
        fullName: user.fullName,
        roleTitle: user.roleTitle,
        baseOfOperations: user.baseOfOperations,
        totalMonths: userTotalMonths,
        equipment: equipmentList,
      });
    }

    return {
      equipmentType,
      equipmentName,
      users: breakdown,
      totalUsers: breakdown.length,
      totalMonths,
    };
  },
});

export const getTechnicianDetail = query({
  args: { token: v.string(), userId: v.id("users") },
  handler: async (ctx, { token, userId }) => {
    const adminUser = await requireAdmin(ctx, token);

    const user = await ctx.db.get(userId);
    if (!user) return null;

    const activeForm = await ctx.db
      .query("workHistoryForms")
      .withIndex("by_userId_and_isActive", (q) =>
        q.eq("userId", userId).eq("isActive", true)
      )
      .first();

    if (!activeForm) {
      return {
        user: { fullName: user.fullName, email: user.email, baseOfOperations: user.baseOfOperations },
        employment: [],
        airframe: [],
        powerplant: [],
        avionics: [],
      };
    }

    const employment = await ctx.db
      .query("employmentEntries")
      .withIndex("by_formId", (q) => q.eq("formId", activeForm._id))
      .collect();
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
      user: { fullName: user.fullName, email: user.email, baseOfOperations: user.baseOfOperations },
      employment,
      airframe,
      powerplant,
      avionics,
    };
  },
});
