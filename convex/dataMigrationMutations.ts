import { v } from "convex/values";
import { internalMutation } from "./_generated/server";

export const insertUser = internalMutation({
  args: {
    password: v.string(),
    fullName: v.string(),
    email: v.string(),
    role: v.union(v.literal("admin"), v.literal("user")),
    emailVerified: v.boolean(),
    verifiedAt: v.optional(v.number()),
    roleTitle: v.optional(v.string()),
    technicianLevel: v.optional(v.string()),
    employeeNumber: v.optional(v.string()),
    dateOfHire: v.optional(v.string()),
    baseOfOperations: v.optional(v.string()),
    billable: v.boolean(),
    onboardingCompleted: v.boolean(),
    skipOnboardingTour: v.boolean(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("users", args);
  },
});

export const insertForm = internalMutation({
  args: {
    userId: v.string(),
    status: v.string(),
    isActive: v.boolean(),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    email: v.optional(v.string()),
    roleTitle: v.optional(v.string()),
    dateOfHire: v.optional(v.string()),
    apCertificateNumber: v.optional(v.string()),
    iaStatus: v.optional(v.string()),
    employmentScope: v.optional(v.string()),
    additionalDuties: v.optional(v.string()),
    personalInfo: v.optional(v.any()),
    employmentHistory: v.optional(v.any()),
    certifications: v.optional(v.any()),
    education: v.optional(v.any()),
    skills: v.optional(v.any()),
    aiExtractedData: v.optional(v.any()),
    pdfUrl: v.optional(v.string()),
    updatedAt: v.number(),
  },
  handler: async (ctx, { userId, status, iaStatus, ...rest }) => {
    return await ctx.db.insert("workHistoryForms", {
      userId: userId as any,
      status: status as any,
      iaStatus: iaStatus as any,
      ...rest,
    });
  },
});

export const insertEmployment = internalMutation({
  args: {
    formId: v.string(),
    entryNumber: v.number(),
    companyName: v.optional(v.string()),
    positionTitle: v.optional(v.string()),
    operationCategory: v.optional(v.string()),
    workAddress: v.optional(v.string()),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
    responsibilities: v.optional(v.string()),
    isFullTime: v.optional(v.boolean()),
    countAsAviationExperience: v.boolean(),
    updatedAt: v.number(),
  },
  handler: async (ctx, { formId, operationCategory, ...rest }) => {
    return await ctx.db.insert("employmentEntries", {
      formId: formId as any,
      operationCategory: operationCategory as any,
      ...rest,
    });
  },
});

export const insertAirframe = internalMutation({
  args: {
    formId: v.string(),
    entryNumber: v.number(),
    aircraftMake: v.optional(v.string()),
    aircraftModel: v.optional(v.string()),
    aircraftSeries: v.optional(v.string()),
    yearsExperience: v.optional(v.number()),
    monthsExperience: v.optional(v.number()),
    sheetMetalRepair: v.optional(v.boolean()),
    engineRuns: v.optional(v.boolean()),
    taxi: v.optional(v.boolean()),
    hasFactoryTraining: v.optional(v.boolean()),
    selectedEmploymentIds: v.optional(v.any()),
    includeCurrentEmployment: v.optional(v.boolean()),
    useManualDuration: v.optional(v.boolean()),
    manualYears: v.optional(v.number()),
    manualMonths: v.optional(v.number()),
    calculatedDurationMonths: v.optional(v.number()),
    updatedAt: v.number(),
  },
  handler: async (ctx, { formId, ...rest }) => {
    return await ctx.db.insert("airframeExperience", {
      formId: formId as any,
      ...rest,
    });
  },
});

export const insertPowerplant = internalMutation({
  args: {
    formId: v.string(),
    entryNumber: v.number(),
    powerplantMake: v.optional(v.string()),
    powerplantModel: v.optional(v.string()),
    powerplantSeries: v.optional(v.string()),
    yearsExperience: v.optional(v.number()),
    monthsExperience: v.optional(v.number()),
    hotSectionInspection: v.optional(v.boolean()),
    hasFactoryTraining: v.optional(v.boolean()),
    selectedEmploymentIds: v.optional(v.any()),
    includeCurrentEmployment: v.optional(v.boolean()),
    useManualDuration: v.optional(v.boolean()),
    manualYears: v.optional(v.number()),
    manualMonths: v.optional(v.number()),
    calculatedDurationMonths: v.optional(v.number()),
    updatedAt: v.number(),
  },
  handler: async (ctx, { formId, ...rest }) => {
    return await ctx.db.insert("powerplantExperience", {
      formId: formId as any,
      ...rest,
    });
  },
});

export const insertAvionics = internalMutation({
  args: {
    formId: v.string(),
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
    selectedEmploymentIds: v.optional(v.any()),
    includeCurrentEmployment: v.optional(v.boolean()),
    useManualDuration: v.optional(v.boolean()),
    manualYears: v.optional(v.number()),
    manualMonths: v.optional(v.number()),
    calculatedDurationMonths: v.optional(v.number()),
    updatedAt: v.number(),
  },
  handler: async (ctx, { formId, ...rest }) => {
    return await ctx.db.insert("avionicsExperience", {
      formId: formId as any,
      ...rest,
    });
  },
});

export const insertChecklistTab = internalMutation({
  args: {
    checklistType: v.string(),
    name: v.string(),
    description: v.optional(v.string()),
    order: v.number(),
  },
  handler: async (ctx, { checklistType, ...rest }) => {
    return await ctx.db.insert("checklistTabs", {
      checklistType: checklistType as any,
      ...rest,
    });
  },
});

export const insertChecklistSection = internalMutation({
  args: {
    tabId: v.string(),
    name: v.string(),
    description: v.optional(v.string()),
    order: v.number(),
  },
  handler: async (ctx, { tabId, ...rest }) => {
    return await ctx.db.insert("checklistSections", {
      tabId: tabId as any,
      ...rest,
    });
  },
});

export const insertChecklistItem = internalMutation({
  args: {
    sectionId: v.string(),
    itemCode: v.optional(v.string()),
    content: v.string(),
    revisionNumber: v.optional(v.string()),
    date: v.optional(v.number()),
    rescinded: v.optional(v.boolean()),
    adminOnly: v.optional(v.boolean()),
    order: v.number(),
  },
  handler: async (ctx, { sectionId, ...rest }) => {
    return await ctx.db.insert("checklistItems", {
      sectionId: sectionId as any,
      ...rest,
    });
  },
});

export const insertCompletion = internalMutation({
  args: {
    userId: v.string(),
    itemId: v.string(),
    completed: v.boolean(),
    completedAt: v.optional(v.number()),
    completedByUserId: v.optional(v.string()),
    recurrentTrainingDue: v.optional(v.number()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, { userId, itemId, completedByUserId, ...rest }) => {
    return await ctx.db.insert("userChecklistCompletions", {
      userId: userId as any,
      itemId: itemId as any,
      completedByUserId: completedByUserId as any,
      ...rest,
    });
  },
});

export const insertAiPrompt = internalMutation({
  args: {
    promptType: v.string(),
    promptContent: v.string(),
    isActive: v.boolean(),
    createdBy: v.optional(v.string()),
    updatedAt: v.number(),
  },
  handler: async (ctx, { promptType, createdBy, ...rest }) => {
    return await ctx.db.insert("aiPrompts", {
      promptType: promptType as any,
      createdBy: createdBy as any,
      ...rest,
    });
  },
});
