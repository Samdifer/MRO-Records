import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Enum-like validators (replacing pgEnum)
export const userRole = v.union(v.literal("admin"), v.literal("user"));

export const processingStatus = v.union(
  v.literal("draft"),
  v.literal("submitted"),
  v.literal("queued"),
  v.literal("processing"),
  v.literal("completed"),
  v.literal("failed")
);

export const documentType = v.union(v.literal("resume"), v.literal("training"));

export const matchStatus = v.union(
  v.literal("exact"),
  v.literal("fuzzy"),
  v.literal("multiple"),
  v.literal("no_match"),
  v.literal("manual_review")
);

export const iaStatus = v.union(
  v.literal("yes"),
  v.literal("no"),
  v.literal("past_not_current")
);

export const operationCategory = v.union(
  v.literal("part_145_repair_station"),
  v.literal("part_135_air_carrier"),
  v.literal("part_121_air_carrier"),
  v.literal("general_aviation"),
  v.literal("corporate_aviation"),
  v.literal("military_aviation"),
  v.literal("other")
);

export const promptType = v.union(v.literal("resume"), v.literal("training"), v.literal("company_research"), v.literal("company_enrichment"));

export const checklistType = v.union(
  v.literal("maintenance_pp"),
  v.literal("onboarding"),
  v.literal("repair_station")
);

export default defineSchema({
  // Users table with role-based access
  users: defineTable({
    password: v.string(),
    fullName: v.string(),
    email: v.string(),
    role: userRole,
    emailVerified: v.boolean(),
    verifiedAt: v.optional(v.number()), // timestamp ms

    // Admin-managed employee data
    roleTitle: v.optional(v.string()),
    technicianLevel: v.optional(v.string()),
    employeeNumber: v.optional(v.string()),
    dateOfHire: v.optional(v.string()),
    baseOfOperations: v.optional(v.string()),
    billable: v.boolean(),

    // Onboarding preferences
    onboardingCompleted: v.boolean(),
    skipOnboardingTour: v.boolean(),
  })
    .index("by_email", ["email"]),

  // Email verifications
  emailVerifications: defineTable({
    email: v.string(),
    code: v.string(),
    expiresAt: v.number(), // timestamp ms
    verified: v.boolean(),
  })
    .index("by_email", ["email"]),

  // Password reset tokens
  passwordResetTokens: defineTable({
    userId: v.id("users"),
    token: v.string(),
    expiresAt: v.number(), // timestamp ms
  })
    .index("by_token", ["token"])
    .index("by_userId", ["userId"]),

  // Sessions for custom auth
  sessions: defineTable({
    userId: v.id("users"),
    token: v.string(),
    impersonatedUserId: v.optional(v.id("users")),
    expiresAt: v.number(), // timestamp ms
  })
    .index("by_token", ["token"])
    .index("by_userId", ["userId"]),

  // Work history forms (KA-310/TR-1005)
  workHistoryForms: defineTable({
    userId: v.id("users"),
    status: processingStatus,
    isActive: v.boolean(),

    // Personal Information
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    email: v.optional(v.string()),
    roleTitle: v.optional(v.string()),
    dateOfHire: v.optional(v.string()),
    apCertificateNumber: v.optional(v.string()),
    iaStatus: v.optional(iaStatus),
    employmentScope: v.optional(v.string()),
    additionalDuties: v.optional(v.string()),

    // Legacy fields
    personalInfo: v.optional(v.any()),
    employmentHistory: v.optional(v.any()),
    certifications: v.optional(v.any()),
    education: v.optional(v.any()),
    skills: v.optional(v.array(v.string())),
    aiExtractedData: v.optional(v.any()),
    pdfUrl: v.optional(v.string()),

    updatedAt: v.number(), // timestamp ms
  })
    .index("by_userId", ["userId"])
    .index("by_userId_and_isActive", ["userId", "isActive"]),

  // Employment entries (linked to work history forms)
  employmentEntries: defineTable({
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
    countAsAviationExperience: v.boolean(),
    updatedAt: v.number(),
  })
    .index("by_formId", ["formId"]),

  // Airframe experience entries
  airframeExperience: defineTable({
    formId: v.id("workHistoryForms"),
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
    selectedEmploymentIds: v.optional(v.array(v.string())),
    includeCurrentEmployment: v.optional(v.boolean()),
    useManualDuration: v.optional(v.boolean()),
    manualYears: v.optional(v.number()),
    manualMonths: v.optional(v.number()),
    calculatedDurationMonths: v.optional(v.number()),
    isSuggested: v.optional(v.boolean()),
    suggestedFromCompany: v.optional(v.string()),
    suggestionStatus: v.optional(v.union(
      v.literal("pending"),
      v.literal("accepted"),
      v.literal("dismissed")
    )),
    updatedAt: v.number(),
  })
    .index("by_formId", ["formId"]),

  // Powerplant experience entries
  powerplantExperience: defineTable({
    formId: v.id("workHistoryForms"),
    entryNumber: v.number(),
    powerplantMake: v.optional(v.string()),
    powerplantModel: v.optional(v.string()),
    powerplantSeries: v.optional(v.string()),
    yearsExperience: v.optional(v.number()),
    monthsExperience: v.optional(v.number()),
    hotSectionInspection: v.optional(v.boolean()),
    hasFactoryTraining: v.optional(v.boolean()),
    selectedEmploymentIds: v.optional(v.array(v.string())),
    includeCurrentEmployment: v.optional(v.boolean()),
    useManualDuration: v.optional(v.boolean()),
    manualYears: v.optional(v.number()),
    manualMonths: v.optional(v.number()),
    calculatedDurationMonths: v.optional(v.number()),
    isSuggested: v.optional(v.boolean()),
    suggestedFromCompany: v.optional(v.string()),
    suggestionStatus: v.optional(v.union(
      v.literal("pending"),
      v.literal("accepted"),
      v.literal("dismissed")
    )),
    updatedAt: v.number(),
  })
    .index("by_formId", ["formId"]),

  // Avionics experience entries
  avionicsExperience: defineTable({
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
    suggestionStatus: v.optional(v.union(
      v.literal("pending"),
      v.literal("accepted"),
      v.literal("dismissed")
    )),
    updatedAt: v.number(),
  })
    .index("by_formId", ["formId"]),

  // Resume uploads
  resumeUploads: defineTable({
    userId: v.optional(v.id("users")),
    filename: v.string(),
    storageId: v.id("_storage"), // Convex file storage reference
    fileSize: v.number(),
    mimeType: v.string(),
    extractedText: v.optional(v.string()),
    processingStatus: processingStatus,
    processingProgress: v.optional(v.number()), // 0-100 progress tracking
    matchStatus: v.optional(matchStatus),
    matchScore: v.optional(v.number()),
    workHistoryFormId: v.optional(v.id("workHistoryForms")),
    errorMessage: v.optional(v.string()),
    processedAt: v.optional(v.number()),
  })
    .index("by_userId", ["userId"]),

  // Training uploads
  trainingUploads: defineTable({
    userId: v.optional(v.id("users")),
    filename: v.string(),
    storageId: v.id("_storage"), // Convex file storage reference
    fileSize: v.number(),
    mimeType: v.string(),
    extractedText: v.optional(v.string()),
    processingStatus: processingStatus,
    processingProgress: v.optional(v.number()),
    matchStatus: v.optional(matchStatus),
    matchScore: v.optional(v.number()),
    mappedChecklists: v.optional(v.any()), // Array of { tabId, sectionId, itemIds[] }
    errorMessage: v.optional(v.string()),
    processedAt: v.optional(v.number()),
  })
    .index("by_userId", ["userId"]),

  // Checklist structure - Tabs
  checklistTabs: defineTable({
    checklistType: checklistType,
    name: v.string(),
    description: v.optional(v.string()),
    order: v.number(),
  })
    .index("by_checklistType", ["checklistType"]),

  // Checklist structure - Sections
  checklistSections: defineTable({
    tabId: v.id("checklistTabs"),
    name: v.string(),
    description: v.optional(v.string()),
    order: v.number(),
  })
    .index("by_tabId", ["tabId"]),

  // Checklist structure - Items
  checklistItems: defineTable({
    sectionId: v.id("checklistSections"),
    itemCode: v.optional(v.string()),
    content: v.string(),
    revisionNumber: v.optional(v.string()),
    date: v.optional(v.number()), // timestamp ms
    rescinded: v.optional(v.boolean()),
    adminOnly: v.optional(v.boolean()),
    order: v.number(),
  })
    .index("by_sectionId", ["sectionId"]),

  // User checklist completions
  userChecklistCompletions: defineTable({
    userId: v.id("users"),
    itemId: v.id("checklistItems"),
    completed: v.boolean(),
    completedAt: v.optional(v.number()),
    completedByUserId: v.optional(v.id("users")),
    recurrentTrainingDue: v.optional(v.number()),
    notes: v.optional(v.string()),
  })
    .index("by_userId", ["userId"])
    .index("by_userId_and_itemId", ["userId", "itemId"]),

  // AI Prompts
  aiPrompts: defineTable({
    promptType: promptType,
    promptContent: v.string(),
    isActive: v.boolean(),
    createdBy: v.optional(v.id("users")),
    updatedAt: v.number(),
  })
    .index("by_promptType", ["promptType"]),

  // Company research results (audit trail)
  companyResearch: defineTable({
    formId: v.id("workHistoryForms"),
    companyName: v.string(),
    researchSource: v.union(v.literal("claude"), v.literal("firecrawl")),
    rawResponse: v.optional(v.string()),
    aircraftFound: v.array(v.object({
      make: v.string(),
      model: v.string(),
      category: v.union(
        v.literal("airframe"),
        v.literal("powerplant"),
        v.literal("avionics")
      ),
      confidence: v.union(
        v.literal("high"),
        v.literal("medium"),
        v.literal("low")
      ),
    })),
    researchedAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_formId", ["formId"])
    .index("by_companyName", ["companyName"]),
});
