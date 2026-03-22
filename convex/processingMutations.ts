import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { Id } from "./_generated/dataModel";

export const createWorkHistoryFromResume = internalMutation({
  args: {
    userId: v.id("users"),
    extractionResult: v.any(),
    uploadId: v.id("resumeUploads"),
  },
  handler: async (ctx, { userId, extractionResult, uploadId }) => {
    const data = extractionResult;
    const now = Date.now();

    // Deactivate existing active forms
    const existingForms = await ctx.db
      .query("workHistoryForms")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();
    for (const form of existingForms) {
      if (form.isActive) {
        await ctx.db.patch(form._id, { isActive: false });
      }
    }

    // Create the work history form
    const formId = await ctx.db.insert("workHistoryForms", {
      userId,
      status: "completed",
      isActive: true,
      firstName: data.personalInfo?.fullName?.split(" ")[0],
      lastName: data.personalInfo?.fullName?.split(" ").slice(1).join(" "),
      email: data.personalInfo?.email,
      roleTitle: data.roleTitle,
      dateOfHire: data.dateOfHire,
      apCertificateNumber: data.apCertificate?.certificateNumber,
      iaStatus: data.iaAuthorization
        ? data.iaAuthorization === "yes"
          ? "yes"
          : data.iaAuthorization === "past_not_current"
            ? "past_not_current"
            : "no"
        : undefined,
      employmentScope: data.employmentScope,
      additionalDuties: data.additionalDuties,
      personalInfo: data.personalInfo,
      employmentHistory: data.employmentHistory,
      certifications: data.certifications,
      education: data.education,
      skills: data.skills,
      aiExtractedData: data,
      updatedAt: now,
    });

    // Create employment entries
    if (data.employmentHistory && Array.isArray(data.employmentHistory)) {
      for (let i = 0; i < data.employmentHistory.length; i++) {
        const emp = data.employmentHistory[i];
        await ctx.db.insert("employmentEntries", {
          formId,
          entryNumber: i + 1,
          companyName: emp.company,
          positionTitle: emp.position,
          operationCategory: normalizeOperationCategory(emp.operationCategory),
          workAddress: emp.workAddress,
          startDate: normalizeDateForStorage(emp.startDate),
          endDate: emp.endDate ? normalizeDateForStorage(emp.endDate) : undefined,
          responsibilities: emp.responsibilities,
          isFullTime: emp.isFullTime ?? false,
          countAsAviationExperience: true,
          updatedAt: now,
        });
      }
    }

    // Create aircraft experience entries
    if (data.aircraftExperience && Array.isArray(data.aircraftExperience)) {
      let airframeCount = 0;
      let powerplantCount = 0;
      let avionicsCount = 0;

      for (const exp of data.aircraftExperience) {
        const type = exp.type?.toLowerCase();

        if (type === "airframe") {
          airframeCount++;
          await ctx.db.insert("airframeExperience", {
            formId,
            entryNumber: airframeCount,
            aircraftMake: exp.make,
            aircraftModel: exp.model,
            aircraftSeries: exp.series,
            yearsExperience: safeParseInt(exp.yearsExperience),
            monthsExperience: safeParseInt(exp.monthsExperience),
            sheetMetalRepair: exp.capabilities?.sheetMetalRepair ?? false,
            engineRuns: exp.capabilities?.engineRuns ?? false,
            taxi: exp.capabilities?.taxi ?? false,
            hasFactoryTraining: exp.capabilities?.hasFactoryTraining ?? false,
            updatedAt: now,
          });
        } else if (type === "powerplant") {
          powerplantCount++;
          await ctx.db.insert("powerplantExperience", {
            formId,
            entryNumber: powerplantCount,
            powerplantMake: exp.make,
            powerplantModel: exp.model,
            powerplantSeries: exp.series,
            yearsExperience: safeParseInt(exp.yearsExperience),
            monthsExperience: safeParseInt(exp.monthsExperience),
            hotSectionInspection:
              exp.capabilities?.hotSectionInspection ?? false,
            hasFactoryTraining: exp.capabilities?.hasFactoryTraining ?? false,
            updatedAt: now,
          });
        } else if (type === "avionics") {
          avionicsCount++;
          await ctx.db.insert("avionicsExperience", {
            formId,
            entryNumber: avionicsCount,
            avionicsMake: exp.make,
            avionicsModel: exp.model,
            avionicsSeries: exp.series,
            yearsExperience: safeParseInt(exp.yearsExperience),
            monthsExperience: safeParseInt(exp.monthsExperience),
            far91Checks: exp.capabilities?.far91Checks ?? false,
            rvsm: exp.capabilities?.rvsm ?? false,
            installer: exp.capabilities?.installer ?? false,
            lineMaintenance: exp.capabilities?.lineMaintenance ?? false,
            hasFactoryTraining: exp.capabilities?.hasFactoryTraining ?? false,
            updatedAt: now,
          });
        }
      }
    }

    return formId;
  },
});

export const autoCompleteChecklistItems = internalMutation({
  args: {
    userId: v.id("users"),
    mappings: v.any(),
  },
  handler: async (ctx, { userId, mappings }) => {
    const now = Date.now();
    const recurrentTrainingDue = now + 12 * 30 * 24 * 60 * 60 * 1000; // ~12 months

    for (const mapping of mappings) {
      if (!mapping.itemIds || !Array.isArray(mapping.itemIds)) continue;

      for (const itemId of mapping.itemIds) {
        // Check if completion already exists
        const existing = await ctx.db
          .query("userChecklistCompletions")
          .withIndex("by_userId_and_itemId", (q) =>
            q.eq("userId", userId).eq("itemId", itemId)
          )
          .first();

        if (existing) {
          if (!existing.completed) {
            await ctx.db.patch(existing._id, {
              completed: true,
              completedAt: now,
              recurrentTrainingDue,
              notes: "Auto-completed from training document upload",
            });
          }
        } else {
          await ctx.db.insert("userChecklistCompletions", {
            userId,
            itemId,
            completed: true,
            completedAt: now,
            recurrentTrainingDue,
            notes: "Auto-completed from training document upload",
          });
        }
      }
    }
  },
});

export const createSuggestedExperience = internalMutation({
  args: {
    formId: v.id("workHistoryForms"),
    researchResults: v.array(v.object({
      companyName: v.string(),
      researchSource: v.union(v.literal("claude"), v.literal("firecrawl")),
      rawResponse: v.optional(v.string()),
      aircraft: v.array(v.object({
        make: v.string(),
        model: v.string(),
        category: v.union(v.literal("airframe"), v.literal("powerplant"), v.literal("avionics")),
        confidence: v.union(v.literal("high"), v.literal("medium"), v.literal("low")),
      })),
    })),
  },
  handler: async (ctx, { formId, researchResults }) => {
    const now = Date.now();

    // Get existing experience entries for deduplication
    const existingAirframe = await ctx.db
      .query("airframeExperience")
      .withIndex("by_formId", (q) => q.eq("formId", formId))
      .collect();
    const existingPowerplant = await ctx.db
      .query("powerplantExperience")
      .withIndex("by_formId", (q) => q.eq("formId", formId))
      .collect();
    const existingAvionics = await ctx.db
      .query("avionicsExperience")
      .withIndex("by_formId", (q) => q.eq("formId", formId))
      .collect();

    // Build dedup sets (lowercase make+model)
    const existingSet = new Set<string>();
    for (const e of existingAirframe) {
      existingSet.add(`airframe:${(e.aircraftMake || "").toLowerCase().trim()}:${(e.aircraftModel || "").toLowerCase().trim()}`);
    }
    for (const e of existingPowerplant) {
      existingSet.add(`powerplant:${(e.powerplantMake || "").toLowerCase().trim()}:${(e.powerplantModel || "").toLowerCase().trim()}`);
    }
    for (const e of existingAvionics) {
      existingSet.add(`avionics:${(e.avionicsMake || "").toLowerCase().trim()}:${(e.avionicsModel || "").toLowerCase().trim()}`);
    }

    // Track current max entry numbers
    let airframeMax = existingAirframe.reduce((max, e) => Math.max(max, e.entryNumber), 0);
    let powerplantMax = existingPowerplant.reduce((max, e) => Math.max(max, e.entryNumber), 0);
    let avionicsMax = existingAvionics.reduce((max, e) => Math.max(max, e.entryNumber), 0);

    for (const result of researchResults) {
      // Store company research audit record
      await ctx.db.insert("companyResearch", {
        formId,
        companyName: result.companyName,
        researchSource: result.researchSource,
        rawResponse: result.rawResponse,
        aircraftFound: result.aircraft,
        researchedAt: now,
        updatedAt: now,
      });

      // Create suggested experience entries
      for (const aircraft of result.aircraft) {
        const dedupKey = `${aircraft.category}:${aircraft.make.toLowerCase().trim()}:${aircraft.model.toLowerCase().trim()}`;
        if (existingSet.has(dedupKey)) continue;
        existingSet.add(dedupKey); // prevent duplicates across companies

        if (aircraft.category === "airframe") {
          airframeMax++;
          await ctx.db.insert("airframeExperience", {
            formId,
            entryNumber: airframeMax,
            aircraftMake: aircraft.make,
            aircraftModel: aircraft.model,
            aircraftSeries: "",
            yearsExperience: 0,
            monthsExperience: 0,
            sheetMetalRepair: false,
            engineRuns: false,
            taxi: false,
            hasFactoryTraining: false,
            isSuggested: true,
            suggestionStatus: "pending",
            suggestedFromCompany: result.companyName,
            updatedAt: now,
          });
        } else if (aircraft.category === "powerplant") {
          powerplantMax++;
          await ctx.db.insert("powerplantExperience", {
            formId,
            entryNumber: powerplantMax,
            powerplantMake: aircraft.make,
            powerplantModel: aircraft.model,
            powerplantSeries: "",
            yearsExperience: 0,
            monthsExperience: 0,
            hotSectionInspection: false,
            hasFactoryTraining: false,
            isSuggested: true,
            suggestionStatus: "pending",
            suggestedFromCompany: result.companyName,
            updatedAt: now,
          });
        } else if (aircraft.category === "avionics") {
          avionicsMax++;
          await ctx.db.insert("avionicsExperience", {
            formId,
            entryNumber: avionicsMax,
            avionicsMake: aircraft.make,
            avionicsModel: aircraft.model,
            avionicsSeries: "",
            yearsExperience: 0,
            monthsExperience: 0,
            far91Checks: false,
            rvsm: false,
            installer: false,
            lineMaintenance: false,
            hasFactoryTraining: false,
            isSuggested: true,
            suggestionStatus: "pending",
            suggestedFromCompany: result.companyName,
            updatedAt: now,
          });
        }
      }
    }
  },
});

// ===== Helpers =====

function normalizeDateForStorage(date: string | undefined): string | undefined {
  if (!date) return undefined;
  // Convert YYYY-MM to YYYY-MM-01
  if (/^\d{4}-\d{2}$/.test(date)) {
    return `${date}-01`;
  }
  return date;
}

function normalizeOperationCategory(
  category: string | undefined
): "part_145_repair_station" | "part_135_air_carrier" | "part_121_air_carrier" | "general_aviation" | "corporate_aviation" | "military_aviation" | "other" | undefined {
  if (!category) return undefined;
  const normalized = category.toLowerCase().replace(/\s+/g, "_");
  const valid = [
    "part_145_repair_station",
    "part_135_air_carrier",
    "part_121_air_carrier",
    "general_aviation",
    "corporate_aviation",
    "military_aviation",
    "other",
  ];
  return valid.includes(normalized) ? (normalized as any) : "other";
}

function safeParseInt(value: any): number | undefined {
  if (value === undefined || value === null) return undefined;
  const parsed = parseInt(String(value), 10);
  return isNaN(parsed) ? undefined : parsed;
}
