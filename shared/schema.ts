import { sql } from "drizzle-orm";
import { 
  pgTable, 
  text, 
  varchar, 
  timestamp, 
  boolean, 
  integer,
  jsonb,
  pgEnum
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enums
export const userRoleEnum = pgEnum("user_role", ["admin", "user"]);
export const processingStatusEnum = pgEnum("processing_status", [
  "draft",
  "submitted", 
  "queued",
  "processing",
  "completed",
  "failed"
]);
export const documentTypeEnum = pgEnum("document_type", ["resume", "training"]);
export const matchStatusEnum = pgEnum("match_status", [
  "exact",
  "fuzzy",
  "multiple",
  "no_match",
  "manual_review"
]);
export const iaStatusEnum = pgEnum("ia_status", [
  "yes",
  "no",
  "past_not_current"
]);
export const operationCategoryEnum = pgEnum("operation_category", [
  "part_145_repair_station",
  "part_135_air_carrier",
  "part_121_air_carrier",
  "general_aviation",
  "corporate_aviation",
  "military_aviation",
  "other"
]);
export const promptTypeEnum = pgEnum("prompt_type", ["resume", "training"]);
export const checklistTypeEnum = pgEnum("checklist_type", [
  "maintenance_pp", 
  "onboarding", 
  "repair_station"
]);

// Users table with role-based access
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  password: text("password").notNull(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull().unique(),
  role: userRoleEnum("role").notNull().default("user"),
  emailVerified: boolean("email_verified").notNull().default(false),
  verifiedAt: timestamp("verified_at"),
  
  // Admin-managed employee data
  roleTitle: text("role_title"),
  technicianLevel: text("technician_level"),
  employeeNumber: text("employee_number"),
  dateOfHire: text("date_of_hire"),
  baseOfOperations: text("base_of_operations"),
  billable: boolean("billable").notNull().default(true),
  
  // Onboarding preferences
  onboardingCompleted: boolean("onboarding_completed").notNull().default(false),
  skipOnboardingTour: boolean("skip_onboarding_tour").notNull().default(false),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Email verifications table
export const emailVerifications = pgTable("email_verifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull(),
  code: text("code").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  verified: boolean("verified").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Password reset tokens table
export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Work history forms (KA-310/TR-1005)
export const workHistoryForms = pgTable("work_history_forms", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  status: processingStatusEnum("status").notNull().default("draft"),
  isActive: boolean("is_active").notNull().default(false),
  
  // Personal Information
  firstName: text("first_name"),
  lastName: text("last_name"),
  email: text("email"),
  roleTitle: text("role_title"),
  dateOfHire: text("date_of_hire"),
  apCertificateNumber: text("ap_certificate_number"),
  iaStatus: iaStatusEnum("ia_status"),
  employmentScope: text("employment_scope"),
  additionalDuties: text("additional_duties"),
  
  // Legacy fields for backwards compatibility
  personalInfo: jsonb("personal_info").$type<{
    fullName: string;
    email: string;
    phone?: string;
    address?: string;
  }>(),
  employmentHistory: jsonb("employment_history").$type<Array<{
    company: string;
    position: string;
    startDate: string;
    endDate?: string;
    responsibilities: string;
  }>>(),
  certifications: jsonb("certifications").$type<Array<{
    name: string;
    issuer: string;
    issueDate: string;
    expiryDate?: string;
    certificateNumber?: string;
  }>>(),
  education: jsonb("education").$type<Array<{
    institution: string;
    degree: string;
    fieldOfStudy: string;
    graduationDate: string;
  }>>(),
  skills: text("skills").array(),
  aiExtractedData: jsonb("ai_extracted_data"),
  pdfUrl: text("pdf_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Employment entries (linked to work history forms)
export const employmentEntries = pgTable("employment_entries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id").notNull().references(() => workHistoryForms.id, { onDelete: "cascade" }),
  entryNumber: integer("entry_number").notNull(),
  companyName: text("company_name"),
  positionTitle: text("position_title"),
  operationCategory: operationCategoryEnum("operation_category"),
  workAddress: text("work_address"),
  startDate: text("start_date"),
  endDate: text("end_date"),
  responsibilities: text("responsibilities"),
  isFullTime: boolean("is_full_time").default(false),
  countAsAviationExperience: boolean("count_as_aviation_experience").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Airframe experience entries
export const airframeExperience = pgTable("airframe_experience", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id").notNull().references(() => workHistoryForms.id, { onDelete: "cascade" }),
  entryNumber: integer("entry_number").notNull(),
  aircraftMake: text("aircraft_make"),
  aircraftModel: text("aircraft_model"),
  aircraftSeries: text("aircraft_series"),
  yearsExperience: integer("years_experience").default(0),
  monthsExperience: integer("months_experience").default(0),
  sheetMetalRepair: boolean("sheet_metal_repair").default(false),
  engineRuns: boolean("engine_runs").default(false),
  taxi: boolean("taxi").default(false),
  hasFactoryTraining: boolean("has_factory_training").default(false),
  selectedEmploymentIds: text("selected_employment_ids").array(),
  includeCurrentEmployment: boolean("include_current_employment").default(false),
  useManualDuration: boolean("use_manual_duration").default(false),
  manualYears: integer("manual_years").default(0),
  manualMonths: integer("manual_months").default(0),
  calculatedDurationMonths: integer("calculated_duration_months").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Powerplant experience entries
export const powerplantExperience = pgTable("powerplant_experience", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id").notNull().references(() => workHistoryForms.id, { onDelete: "cascade" }),
  entryNumber: integer("entry_number").notNull(),
  powerplantMake: text("powerplant_make"),
  powerplantModel: text("powerplant_model"),
  powerplantSeries: text("powerplant_series"),
  yearsExperience: integer("years_experience").default(0),
  monthsExperience: integer("months_experience").default(0),
  hotSectionInspection: boolean("hot_section_inspection").default(false),
  hasFactoryTraining: boolean("has_factory_training").default(false),
  selectedEmploymentIds: text("selected_employment_ids").array(),
  includeCurrentEmployment: boolean("include_current_employment").default(false),
  useManualDuration: boolean("use_manual_duration").default(false),
  manualYears: integer("manual_years").default(0),
  manualMonths: integer("manual_months").default(0),
  calculatedDurationMonths: integer("calculated_duration_months").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Avionics experience entries
export const avionicsExperience = pgTable("avionics_experience", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id").notNull().references(() => workHistoryForms.id, { onDelete: "cascade" }),
  entryNumber: integer("entry_number").notNull(),
  avionicsMake: text("avionics_make"),
  avionicsModel: text("avionics_model"),
  avionicsSeries: text("avionics_series"),
  yearsExperience: integer("years_experience").default(0),
  monthsExperience: integer("months_experience").default(0),
  far91Checks: boolean("far_91_checks").default(false),
  rvsm: boolean("rvsm").default(false),
  installer: boolean("installer").default(false),
  lineMaintenance: boolean("line_maintenance").default(false),
  hasFactoryTraining: boolean("has_factory_training").default(false),
  selectedEmploymentIds: text("selected_employment_ids").array(),
  includeCurrentEmployment: boolean("include_current_employment").default(false),
  useManualDuration: boolean("use_manual_duration").default(false),
  manualYears: integer("manual_years").default(0),
  manualMonths: integer("manual_months").default(0),
  calculatedDurationMonths: integer("calculated_duration_months").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Resume uploads
export const resumeUploads = pgTable("resume_uploads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  fileUrl: text("file_url").notNull(),
  fileSize: integer("file_size").notNull(),
  mimeType: text("mime_type").notNull(),
  extractedText: text("extracted_text"),
  processingStatus: processingStatusEnum("processing_status").notNull().default("queued"),
  matchStatus: matchStatusEnum("match_status"),
  matchScore: integer("match_score"),
  workHistoryFormId: varchar("work_history_form_id").references(() => workHistoryForms.id),
  errorMessage: text("error_message"),
  uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
  processedAt: timestamp("processed_at"),
});

// Training uploads
export const trainingUploads = pgTable("training_uploads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  fileUrl: text("file_url").notNull(),
  fileSize: integer("file_size").notNull(),
  mimeType: text("mime_type").notNull(),
  extractedText: text("extracted_text"),
  processingStatus: processingStatusEnum("processing_status").notNull().default("queued"),
  matchStatus: matchStatusEnum("match_status"),
  matchScore: integer("match_score"),
  mappedChecklists: jsonb("mapped_checklists").$type<Array<{
    tabId: string;
    sectionId: string;
    itemIds: string[];
  }>>(),
  errorMessage: text("error_message"),
  uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
  processedAt: timestamp("processed_at"),
});

// Checklist structure - Tabs (represents different checklist types)
export const checklistTabs = pgTable("checklist_tabs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  checklistType: checklistTypeEnum("checklist_type").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  order: integer("order").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Checklist structure - Sections (chapters within each checklist type)
export const checklistSections = pgTable("checklist_sections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tabId: varchar("tab_id").notNull().references(() => checklistTabs.id, { onDelete: "cascade" }),
  name: text("name").notNull(), // e.g., "Chapter 1 - Job Descriptions", "Identification"
  description: text("description"),
  order: integer("order").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Checklist structure - Items (individual entries within sections)
export const checklistItems = pgTable("checklist_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sectionId: varchar("section_id").notNull().references(() => checklistSections.id, { onDelete: "cascade" }),
  itemCode: text("item_code"), // e.g., "MMP-001", "RSM", "1", "2"
  content: text("content").notNull(), // Main description
  revisionNumber: text("revision_number"), // e.g., "2", "Original", "N/A"
  date: timestamp("date", { mode: "date" }), // Date of the policy/item (using date mode for Date objects)
  rescinded: boolean("rescinded").default(false), // For grayed-out items
  adminOnly: boolean("admin_only").default(false), // For onboarding checklist items
  order: integer("order").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// User checklist completions
export const userChecklistCompletions = pgTable("user_checklist_completions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  itemId: varchar("item_id").notNull().references(() => checklistItems.id, { onDelete: "cascade" }),
  completed: boolean("completed").notNull().default(false),
  completedAt: timestamp("completed_at"),
  completedByUserId: varchar("completed_by_user_id").references(() => users.id), // Track who marked it (for admin override)
  recurrentTrainingDue: timestamp("recurrent_training_due"), // Auto-calculated as 12 months from completedAt
  notes: text("notes"),
});

// Background processing queue
export const processingQueue = pgTable("processing_queue", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  documentType: documentTypeEnum("document_type").notNull(),
  documentId: varchar("document_id").notNull(),
  status: processingStatusEnum("status").notNull().default("queued"),
  progress: integer("progress").notNull().default(0),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
});

// AI Prompts
export const aiPrompts = pgTable("ai_prompts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  promptType: promptTypeEnum("prompt_type").notNull().unique(),
  promptContent: text("prompt_content").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdBy: varchar("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  emailVerified: true,
  verifiedAt: true,
}).extend({
  password: z.string().min(8, "Password must be at least 8 characters"),
  email: z.string().email("Invalid email address"),
});

export const insertEmailVerificationSchema = createInsertSchema(emailVerifications).omit({
  id: true,
  createdAt: true,
});

export const insertWorkHistoryFormSchema = createInsertSchema(workHistoryForms).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertResumeUploadSchema = createInsertSchema(resumeUploads).omit({
  id: true,
  uploadedAt: true,
  processedAt: true,
});

export const insertTrainingUploadSchema = createInsertSchema(trainingUploads).omit({
  id: true,
  uploadedAt: true,
  processedAt: true,
});

export const insertChecklistTabSchema = createInsertSchema(checklistTabs).omit({
  id: true,
  createdAt: true,
});

export const insertChecklistSectionSchema = createInsertSchema(checklistSections).omit({
  id: true,
  createdAt: true,
});

export const insertChecklistItemSchema = createInsertSchema(checklistItems).omit({
  id: true,
  createdAt: true,
}).extend({
  content: z.string().min(1, "Content is required"),
  itemCode: z.string().max(50).optional(),
  revisionNumber: z.string().max(20).optional(),
});

export const insertUserChecklistCompletionSchema = createInsertSchema(userChecklistCompletions).omit({
  id: true,
});

export const insertProcessingQueueSchema = createInsertSchema(processingQueue).omit({
  id: true,
  createdAt: true,
  startedAt: true,
  completedAt: true,
});

export const insertEmploymentEntrySchema = createInsertSchema(employmentEntries).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAirframeExperienceSchema = createInsertSchema(airframeExperience).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPowerplantExperienceSchema = createInsertSchema(powerplantExperience).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAvionicsExperienceSchema = createInsertSchema(avionicsExperience).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAiPromptSchema = createInsertSchema(aiPrompts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Select types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type WorkHistoryForm = typeof workHistoryForms.$inferSelect;
export type InsertWorkHistoryForm = z.infer<typeof insertWorkHistoryFormSchema>;

export type ResumeUpload = typeof resumeUploads.$inferSelect;
export type InsertResumeUpload = z.infer<typeof insertResumeUploadSchema>;

export type TrainingUpload = typeof trainingUploads.$inferSelect;
export type InsertTrainingUpload = z.infer<typeof insertTrainingUploadSchema>;

export type ChecklistTab = typeof checklistTabs.$inferSelect;
export type InsertChecklistTab = z.infer<typeof insertChecklistTabSchema>;

export type ChecklistSection = typeof checklistSections.$inferSelect;
export type InsertChecklistSection = z.infer<typeof insertChecklistSectionSchema>;

export type ChecklistItem = typeof checklistItems.$inferSelect;
export type InsertChecklistItem = z.infer<typeof insertChecklistItemSchema>;

export type UserChecklistCompletion = typeof userChecklistCompletions.$inferSelect;
export type InsertUserChecklistCompletion = z.infer<typeof insertUserChecklistCompletionSchema>;

export type ProcessingQueue = typeof processingQueue.$inferSelect;
export type InsertProcessingQueue = z.infer<typeof insertProcessingQueueSchema>;

export type EmploymentEntry = typeof employmentEntries.$inferSelect;
export type InsertEmploymentEntry = z.infer<typeof insertEmploymentEntrySchema>;

export type AirframeExperience = typeof airframeExperience.$inferSelect;
export type InsertAirframeExperience = z.infer<typeof insertAirframeExperienceSchema>;

export type PowerplantExperience = typeof powerplantExperience.$inferSelect;
export type InsertPowerplantExperience = z.infer<typeof insertPowerplantExperienceSchema>;

export type AvionicsExperience = typeof avionicsExperience.$inferSelect;
export type InsertAvionicsExperience = z.infer<typeof insertAvionicsExperienceSchema>;

export type EmailVerification = typeof emailVerifications.$inferSelect;
export type InsertEmailVerification = z.infer<typeof insertEmailVerificationSchema>;

export type AiPrompt = typeof aiPrompts.$inferSelect;
export type InsertAiPrompt = z.infer<typeof insertAiPromptSchema>;
