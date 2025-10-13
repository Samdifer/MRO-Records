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

// Users table with role-based access
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull().unique(),
  role: userRoleEnum("role").notNull().default("user"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Work history forms (KA-310/TR-1005)
export const workHistoryForms = pgTable("work_history_forms", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  status: processingStatusEnum("status").notNull().default("draft"),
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

// Training checklist structure - Tabs
export const checklistTabs = pgTable("checklist_tabs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  order: integer("order").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Training checklist structure - Sections
export const checklistSections = pgTable("checklist_sections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tabId: varchar("tab_id").notNull().references(() => checklistTabs.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  order: integer("order").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Training checklist structure - Items
export const checklistItems = pgTable("checklist_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sectionId: varchar("section_id").notNull().references(() => checklistSections.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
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

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
}).extend({
  password: z.string().min(8, "Password must be at least 8 characters"),
  email: z.string().email("Invalid email address"),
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
