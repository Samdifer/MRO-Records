// Based on javascript_auth_all_persistance blueprint
import { 
  type User, 
  type InsertUser,
  type WorkHistoryForm,
  type InsertWorkHistoryForm,
  type EmploymentEntry,
  type InsertEmploymentEntry,
  type AirframeExperience,
  type InsertAirframeExperience,
  type PowerplantExperience,
  type InsertPowerplantExperience,
  type AvionicsExperience,
  type InsertAvionicsExperience,
  type ResumeUpload,
  type InsertResumeUpload,
  type TrainingUpload,
  type InsertTrainingUpload,
  type ChecklistTab,
  type InsertChecklistTab,
  type ChecklistSection,
  type InsertChecklistSection,
  type ChecklistItem,
  type InsertChecklistItem,
  type UserChecklistCompletion,
  type InsertUserChecklistCompletion,
  type ProcessingQueue,
  type InsertProcessingQueue,
  type EmailVerification,
  type InsertEmailVerification,
  type AiPrompt,
  type InsertAiPrompt,
} from "@shared/schema";
import session from "express-session";
import createMemoryStore from "memorystore";
import { db } from "./db";
import { 
  users, 
  workHistoryForms,
  employmentEntries,
  airframeExperience,
  powerplantExperience,
  avionicsExperience,
  resumeUploads, 
  trainingUploads,
  checklistTabs,
  checklistSections,
  checklistItems,
  userChecklistCompletions,
  processingQueue,
  emailVerifications,
  passwordResetTokens,
  aiPrompts
} from "@shared/schema";
import { eq, desc, and, sql, lt } from "drizzle-orm";

const MemoryStore = createMemoryStore(session);

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getAllUsers(): Promise<User[]>;
  updateUser(id: string, user: Partial<InsertUser> & { emailVerified?: boolean; verifiedAt?: Date }): Promise<User | undefined>;
  updateUserEmployeeData(id: string, data: { roleTitle?: string; technicianLevel?: string; employeeNumber?: string; dateOfHire?: string }): Promise<User | undefined>;
  deleteUser(id: string): Promise<void>;

  // Work History Form operations
  getWorkHistoryForm(id: string): Promise<WorkHistoryForm | undefined>;
  getWorkHistoryFormsByUser(userId: string): Promise<WorkHistoryForm[]>;
  getActiveWorkHistoryForm(userId: string): Promise<WorkHistoryForm | undefined>;
  createWorkHistoryForm(form: InsertWorkHistoryForm): Promise<WorkHistoryForm>;
  updateWorkHistoryForm(id: string, form: Partial<InsertWorkHistoryForm>): Promise<WorkHistoryForm | undefined>;
  deleteWorkHistoryForm(id: string): Promise<void>;
  deactivateAllFormsForUser(userId: string): Promise<void>;
  setFormAsActive(formId: string, userId: string): Promise<void>;

  // Employment Entry operations
  getEmploymentEntriesByForm(formId: string): Promise<EmploymentEntry[]>;
  createEmploymentEntry(entry: InsertEmploymentEntry): Promise<EmploymentEntry>;
  updateEmploymentEntry(id: string, entry: Partial<InsertEmploymentEntry>): Promise<EmploymentEntry | undefined>;
  deleteEmploymentEntry(id: string): Promise<void>;

  // Aircraft Experience operations
  getAirframeExperienceByForm(formId: string): Promise<AirframeExperience[]>;
  createAirframeExperience(entry: InsertAirframeExperience): Promise<AirframeExperience>;
  updateAirframeExperience(id: string, entry: Partial<InsertAirframeExperience>): Promise<AirframeExperience | undefined>;
  deleteAirframeExperience(id: string): Promise<void>;

  getPowerplantExperienceByForm(formId: string): Promise<PowerplantExperience[]>;
  createPowerplantExperience(entry: InsertPowerplantExperience): Promise<PowerplantExperience>;
  updatePowerplantExperience(id: string, entry: Partial<InsertPowerplantExperience>): Promise<PowerplantExperience | undefined>;
  deletePowerplantExperience(id: string): Promise<void>;

  getAvionicsExperienceByForm(formId: string): Promise<AvionicsExperience[]>;
  createAvionicsExperience(entry: InsertAvionicsExperience): Promise<AvionicsExperience>;
  updateAvionicsExperience(id: string, entry: Partial<InsertAvionicsExperience>): Promise<AvionicsExperience | undefined>;
  deleteAvionicsExperience(id: string): Promise<void>;

  // Resume Upload operations
  getResumeUpload(id: string): Promise<ResumeUpload | undefined>;
  getResumeUploadsByUser(userId: string): Promise<ResumeUpload[]>;
  createResumeUpload(upload: InsertResumeUpload): Promise<ResumeUpload>;
  updateResumeUpload(id: string, upload: Partial<InsertResumeUpload> & { processedAt?: Date }): Promise<ResumeUpload | undefined>;
  deleteResumeUpload(id: string): Promise<void>;

  // Training Upload operations
  getTrainingUpload(id: string): Promise<TrainingUpload | undefined>;
  getTrainingUploadsByUser(userId: string): Promise<TrainingUpload[]>;
  createTrainingUpload(upload: InsertTrainingUpload): Promise<TrainingUpload>;
  updateTrainingUpload(id: string, upload: Partial<InsertTrainingUpload> & { processedAt?: Date }): Promise<TrainingUpload | undefined>;
  deleteTrainingUpload(id: string): Promise<void>;

  // Checklist operations
  getAllChecklistTabs(): Promise<ChecklistTab[]>;
  getChecklistTabsByType(checklistType: "maintenance_pp" | "onboarding" | "repair_station"): Promise<ChecklistTab[]>;
  createChecklistTab(tab: InsertChecklistTab): Promise<ChecklistTab>;
  updateChecklistTab(id: string, tab: Partial<InsertChecklistTab>): Promise<ChecklistTab | undefined>;
  deleteChecklistTab(id: string): Promise<void>;
  
  getChecklistSectionsByTab(tabId: string): Promise<ChecklistSection[]>;
  createChecklistSection(section: InsertChecklistSection): Promise<ChecklistSection>;
  updateChecklistSection(id: string, section: Partial<InsertChecklistSection>): Promise<ChecklistSection | undefined>;
  deleteChecklistSection(id: string): Promise<void>;
  
  getChecklistItemsBySection(sectionId: string): Promise<ChecklistItem[]>;
  createChecklistItem(item: InsertChecklistItem): Promise<ChecklistItem>;
  updateChecklistItem(id: string, item: Partial<InsertChecklistItem>): Promise<ChecklistItem | undefined>;
  deleteChecklistItem(id: string): Promise<void>;
  
  getUserChecklistCompletions(userId: string, tabId?: string): Promise<UserChecklistCompletion[]>;
  getUserChecklistCompletionStats(userId: string, checklistType: "maintenance_pp" | "onboarding" | "repair_station"): Promise<{ totalItems: number; completedItems: number; percentComplete: number }>;
  updateChecklistCompletion(userId: string, itemId: string, completed: boolean, completedByUserId: string, isAdmin: boolean): Promise<UserChecklistCompletion>;
  
  // Admin dashboard operations
  getAllUsersChecklistStats(checklistType: "maintenance_pp" | "onboarding" | "repair_station"): Promise<Array<{ userId: string; userName: string; userEmail: string; totalItems: number; completedItems: number; percentComplete: number; lastUpdated: Date | null }>>;

  // Processing Queue operations
  getProcessingQueue(): Promise<ProcessingQueue[]>;
  getProcessingQueueByUser(userId: string): Promise<ProcessingQueue[]>;
  createProcessingTask(task: InsertProcessingQueue): Promise<ProcessingQueue>;
  updateProcessingTask(id: string, task: Partial<InsertProcessingQueue> & { startedAt?: Date; completedAt?: Date }): Promise<ProcessingQueue | undefined>;

  // Email Verification operations
  createEmailVerification(verification: InsertEmailVerification): Promise<EmailVerification>;
  getEmailVerification(email: string, code: string): Promise<EmailVerification | undefined>;
  markEmailAsVerified(userId: string): Promise<void>;
  cleanupExpiredVerifications(): Promise<void>;

  // Password Reset Token operations
  createPasswordResetToken(userId: string, token: string, expiresAt: Date): Promise<void>;
  getPasswordResetToken(token: string): Promise<{ id: string; userId: string; token: string; expiresAt: Date; createdAt: Date } | undefined>;
  deletePasswordResetToken(token: string): Promise<void>;
  deleteExpiredResetTokens(): Promise<void>;

  // AI Prompt operations
  getAiPrompt(promptType: "resume" | "training"): Promise<AiPrompt | undefined>;
  getAllAiPrompts(): Promise<AiPrompt[]>;
  createAiPrompt(prompt: InsertAiPrompt): Promise<AiPrompt>;
  updateAiPrompt(promptType: "resume" | "training", prompt: Partial<AiPrompt>): Promise<AiPrompt | undefined>;

  // Experience Summary operations
  getExperienceSummary(userId: string): Promise<{ airframeCount: number; powerplantCount: number; avionicsCount: number } | null>;

  sessionStore: session.SessionStore;
}

export class DatabaseStorage implements IStorage {
  sessionStore: session.SessionStore;

  constructor() {
    // Using MemoryStore for sessions (can be switched to connect-pg-simple for PostgreSQL sessions)
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000, // 24 hours
    });
  }

  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async updateUser(id: string, user: Partial<InsertUser>): Promise<User | undefined> {
    const [updated] = await db.update(users)
      .set(user)
      .where(eq(users.id, id))
      .returning();
    return updated;
  }

  async updateUserEmployeeData(id: string, data: { roleTitle?: string; technicianLevel?: string; employeeNumber?: string; dateOfHire?: string }): Promise<User | undefined> {
    const [updated] = await db.update(users)
      .set(data)
      .where(eq(users.id, id))
      .returning();
    return updated;
  }

  async deleteUser(id: string): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
  }

  // Work History Form operations
  async getWorkHistoryForm(id: string): Promise<WorkHistoryForm | undefined> {
    const [form] = await db.select().from(workHistoryForms).where(eq(workHistoryForms.id, id));
    return form;
  }

  async getWorkHistoryFormsByUser(userId: string): Promise<WorkHistoryForm[]> {
    return await db.select().from(workHistoryForms)
      .where(eq(workHistoryForms.userId, userId))
      .orderBy(desc(workHistoryForms.updatedAt));
  }

  async createWorkHistoryForm(form: InsertWorkHistoryForm): Promise<WorkHistoryForm> {
    const [created] = await db.insert(workHistoryForms).values(form).returning();
    return created;
  }

  async updateWorkHistoryForm(id: string, form: Partial<InsertWorkHistoryForm>): Promise<WorkHistoryForm | undefined> {
    const [updated] = await db.update(workHistoryForms)
      .set({ ...form, updatedAt: new Date() })
      .where(eq(workHistoryForms.id, id))
      .returning();
    return updated;
  }

  async deleteWorkHistoryForm(id: string): Promise<void> {
    await db.delete(workHistoryForms).where(eq(workHistoryForms.id, id));
  }

  async getActiveWorkHistoryForm(userId: string): Promise<WorkHistoryForm | undefined> {
    const [form] = await db.select().from(workHistoryForms)
      .where(and(
        eq(workHistoryForms.userId, userId),
        eq(workHistoryForms.isActive, true)
      ));
    return form;
  }

  async deactivateAllFormsForUser(userId: string): Promise<void> {
    await db.update(workHistoryForms)
      .set({ isActive: false })
      .where(eq(workHistoryForms.userId, userId));
  }

  async setFormAsActive(formId: string, userId: string): Promise<void> {
    await this.deactivateAllFormsForUser(userId);
    await db.update(workHistoryForms)
      .set({ isActive: true })
      .where(eq(workHistoryForms.id, formId));
  }

  // Employment Entry operations
  async getEmploymentEntriesByForm(formId: string): Promise<EmploymentEntry[]> {
    return await db.select().from(employmentEntries)
      .where(eq(employmentEntries.formId, formId))
      .orderBy(employmentEntries.entryNumber);
  }

  async createEmploymentEntry(entry: InsertEmploymentEntry): Promise<EmploymentEntry> {
    const [created] = await db.insert(employmentEntries).values(entry).returning();
    return created;
  }

  async updateEmploymentEntry(id: string, entry: Partial<InsertEmploymentEntry>): Promise<EmploymentEntry | undefined> {
    const [updated] = await db.update(employmentEntries)
      .set({ ...entry, updatedAt: new Date() })
      .where(eq(employmentEntries.id, id))
      .returning();
    return updated;
  }

  async deleteEmploymentEntry(id: string): Promise<void> {
    await db.delete(employmentEntries).where(eq(employmentEntries.id, id));
  }

  // Airframe Experience operations
  async getAirframeExperienceByForm(formId: string): Promise<AirframeExperience[]> {
    return await db.select().from(airframeExperience)
      .where(eq(airframeExperience.formId, formId))
      .orderBy(airframeExperience.entryNumber);
  }

  async createAirframeExperience(entry: InsertAirframeExperience): Promise<AirframeExperience> {
    const [created] = await db.insert(airframeExperience).values(entry).returning();
    return created;
  }

  async updateAirframeExperience(id: string, entry: Partial<InsertAirframeExperience>): Promise<AirframeExperience | undefined> {
    const [updated] = await db.update(airframeExperience)
      .set({ ...entry, updatedAt: new Date() })
      .where(eq(airframeExperience.id, id))
      .returning();
    return updated;
  }

  async deleteAirframeExperience(id: string): Promise<void> {
    await db.delete(airframeExperience).where(eq(airframeExperience.id, id));
  }

  // Powerplant Experience operations
  async getPowerplantExperienceByForm(formId: string): Promise<PowerplantExperience[]> {
    return await db.select().from(powerplantExperience)
      .where(eq(powerplantExperience.formId, formId))
      .orderBy(powerplantExperience.entryNumber);
  }

  async createPowerplantExperience(entry: InsertPowerplantExperience): Promise<PowerplantExperience> {
    const [created] = await db.insert(powerplantExperience).values(entry).returning();
    return created;
  }

  async updatePowerplantExperience(id: string, entry: Partial<InsertPowerplantExperience>): Promise<PowerplantExperience | undefined> {
    const [updated] = await db.update(powerplantExperience)
      .set({ ...entry, updatedAt: new Date() })
      .where(eq(powerplantExperience.id, id))
      .returning();
    return updated;
  }

  async deletePowerplantExperience(id: string): Promise<void> {
    await db.delete(powerplantExperience).where(eq(powerplantExperience.id, id));
  }

  // Avionics Experience operations
  async getAvionicsExperienceByForm(formId: string): Promise<AvionicsExperience[]> {
    return await db.select().from(avionicsExperience)
      .where(eq(avionicsExperience.formId, formId))
      .orderBy(avionicsExperience.entryNumber);
  }

  async createAvionicsExperience(entry: InsertAvionicsExperience): Promise<AvionicsExperience> {
    const [created] = await db.insert(avionicsExperience).values(entry).returning();
    return created;
  }

  async updateAvionicsExperience(id: string, entry: Partial<InsertAvionicsExperience>): Promise<AvionicsExperience | undefined> {
    const [updated] = await db.update(avionicsExperience)
      .set({ ...entry, updatedAt: new Date() })
      .where(eq(avionicsExperience.id, id))
      .returning();
    return updated;
  }

  async deleteAvionicsExperience(id: string): Promise<void> {
    await db.delete(avionicsExperience).where(eq(avionicsExperience.id, id));
  }

  // Resume Upload operations
  async getResumeUpload(id: string): Promise<ResumeUpload | undefined> {
    const [upload] = await db.select().from(resumeUploads).where(eq(resumeUploads.id, id));
    return upload;
  }

  async getResumeUploadsByUser(userId: string): Promise<ResumeUpload[]> {
    return await db.select().from(resumeUploads)
      .where(eq(resumeUploads.userId, userId))
      .orderBy(desc(resumeUploads.uploadedAt));
  }

  async createResumeUpload(upload: InsertResumeUpload): Promise<ResumeUpload> {
    const [created] = await db.insert(resumeUploads).values(upload).returning();
    return created;
  }

  async updateResumeUpload(id: string, upload: Partial<InsertResumeUpload>): Promise<ResumeUpload | undefined> {
    const [updated] = await db.update(resumeUploads)
      .set(upload)
      .where(eq(resumeUploads.id, id))
      .returning();
    return updated;
  }

  async deleteResumeUpload(id: string): Promise<void> {
    await db.delete(resumeUploads).where(eq(resumeUploads.id, id));
  }

  // Training Upload operations
  async getTrainingUpload(id: string): Promise<TrainingUpload | undefined> {
    const [upload] = await db.select().from(trainingUploads).where(eq(trainingUploads.id, id));
    return upload;
  }

  async getTrainingUploadsByUser(userId: string): Promise<TrainingUpload[]> {
    return await db.select().from(trainingUploads)
      .where(eq(trainingUploads.userId, userId))
      .orderBy(desc(trainingUploads.uploadedAt));
  }

  async createTrainingUpload(upload: InsertTrainingUpload): Promise<TrainingUpload> {
    const [created] = await db.insert(trainingUploads).values(upload).returning();
    return created;
  }

  async updateTrainingUpload(id: string, upload: Partial<InsertTrainingUpload>): Promise<TrainingUpload | undefined> {
    const [updated] = await db.update(trainingUploads)
      .set(upload)
      .where(eq(trainingUploads.id, id))
      .returning();
    return updated;
  }

  async deleteTrainingUpload(id: string): Promise<void> {
    await db.delete(trainingUploads).where(eq(trainingUploads.id, id));
  }

  // Checklist operations
  async getAllChecklistTabs(): Promise<ChecklistTab[]> {
    return await db.select().from(checklistTabs).orderBy(checklistTabs.order);
  }

  async getChecklistSectionsByTab(tabId: string): Promise<ChecklistSection[]> {
    return await db.select().from(checklistSections)
      .where(eq(checklistSections.tabId, tabId))
      .orderBy(checklistSections.order);
  }

  async getChecklistItemsBySection(sectionId: string): Promise<ChecklistItem[]> {
    return await db.select().from(checklistItems)
      .where(eq(checklistItems.sectionId, sectionId))
      .orderBy(checklistItems.order);
  }

  async getUserChecklistCompletions(userId: string): Promise<UserChecklistCompletion[]> {
    return await db.select().from(userChecklistCompletions)
      .where(eq(userChecklistCompletions.userId, userId));
  }

  async getChecklistTabsByType(checklistType: "maintenance_pp" | "onboarding" | "repair_station"): Promise<ChecklistTab[]> {
    return await db.select().from(checklistTabs)
      .where(eq(checklistTabs.checklistType, checklistType))
      .orderBy(checklistTabs.order);
  }

  async createChecklistTab(tab: InsertChecklistTab): Promise<ChecklistTab> {
    const [created] = await db.insert(checklistTabs).values(tab).returning();
    return created;
  }

  async updateChecklistTab(id: string, tab: Partial<InsertChecklistTab>): Promise<ChecklistTab | undefined> {
    const [updated] = await db.update(checklistTabs)
      .set(tab)
      .where(eq(checklistTabs.id, id))
      .returning();
    return updated;
  }

  async deleteChecklistTab(id: string): Promise<void> {
    await db.delete(checklistTabs).where(eq(checklistTabs.id, id));
  }

  async createChecklistSection(section: InsertChecklistSection): Promise<ChecklistSection> {
    const [created] = await db.insert(checklistSections).values(section).returning();
    return created;
  }

  async updateChecklistSection(id: string, section: Partial<InsertChecklistSection>): Promise<ChecklistSection | undefined> {
    const [updated] = await db.update(checklistSections)
      .set(section)
      .where(eq(checklistSections.id, id))
      .returning();
    return updated;
  }

  async deleteChecklistSection(id: string): Promise<void> {
    await db.delete(checklistSections).where(eq(checklistSections.id, id));
  }

  async createChecklistItem(item: InsertChecklistItem): Promise<ChecklistItem> {
    const [created] = await db.insert(checklistItems).values(item).returning();
    return created;
  }

  async updateChecklistItem(id: string, item: Partial<InsertChecklistItem>): Promise<ChecklistItem | undefined> {
    const [updated] = await db.update(checklistItems)
      .set(item)
      .where(eq(checklistItems.id, id))
      .returning();
    return updated;
  }

  async deleteChecklistItem(id: string): Promise<void> {
    await db.delete(checklistItems).where(eq(checklistItems.id, id));
  }

  async getUserChecklistCompletionStats(userId: string, checklistType: "maintenance_pp" | "onboarding" | "repair_station"): Promise<{ totalItems: number; completedItems: number; percentComplete: number }> {
    // Get all items for this checklist type
    const result = await db
      .select({
        totalItems: sql<number>`COUNT(DISTINCT ${checklistItems.id})`,
        completedItems: sql<number>`COUNT(DISTINCT CASE WHEN ${userChecklistCompletions.completed} = true THEN ${checklistItems.id} END)`,
      })
      .from(checklistItems)
      .innerJoin(checklistSections, eq(checklistItems.sectionId, checklistSections.id))
      .innerJoin(checklistTabs, eq(checklistSections.tabId, checklistTabs.id))
      .leftJoin(
        userChecklistCompletions,
        and(
          eq(userChecklistCompletions.itemId, checklistItems.id),
          eq(userChecklistCompletions.userId, userId)
        )
      )
      .where(eq(checklistTabs.checklistType, checklistType));

    const stats = result[0];
    const totalItems = stats?.totalItems || 0;
    const completedItems = stats?.completedItems || 0;
    const percentComplete = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

    return { totalItems, completedItems, percentComplete };
  }

  async updateChecklistCompletion(userId: string, itemId: string, completed: boolean, completedByUserId: string, isAdmin: boolean): Promise<UserChecklistCompletion> {
    // Check if this is an admin-only item
    const [item] = await db.select().from(checklistItems).where(eq(checklistItems.id, itemId));
    if (!item) {
      throw new Error("Checklist item not found");
    }
    
    if (item.adminOnly && !isAdmin) {
      throw new Error("Only admins can complete this item");
    }

    const [existing] = await db.select().from(userChecklistCompletions)
      .where(
        and(
          eq(userChecklistCompletions.userId, userId),
          eq(userChecklistCompletions.itemId, itemId)
        )
      );

    const now = new Date();
    const recurrentTrainingDue = completed ? new Date(now.setMonth(now.getMonth() + 12)) : null;

    if (existing) {
      const [updated] = await db.update(userChecklistCompletions)
        .set({ 
          completed, 
          completedAt: completed ? new Date() : null,
          completedByUserId: completed ? completedByUserId : null,
          recurrentTrainingDue,
        })
        .where(
          and(
            eq(userChecklistCompletions.userId, userId),
            eq(userChecklistCompletions.itemId, itemId)
          )
        )
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(userChecklistCompletions).values({
        userId,
        itemId,
        completed,
        completedAt: completed ? new Date() : null,
        completedByUserId: completed ? completedByUserId : null,
        recurrentTrainingDue,
      }).returning();
      return created;
    }
  }

  async getAllUsersChecklistStats(checklistType: "maintenance_pp" | "onboarding" | "repair_station"): Promise<Array<{ userId: string; userName: string; userEmail: string; totalItems: number; completedItems: number; percentComplete: number; lastUpdated: Date | null }>> {
    // Get all users
    const allUsers = await db.select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
    }).from(users);

    // Get total items for this checklist type
    const totalItemsResult = await db
      .select({
        total: sql<number>`COUNT(DISTINCT ${checklistItems.id})`,
      })
      .from(checklistItems)
      .innerJoin(checklistSections, eq(checklistItems.sectionId, checklistSections.id))
      .innerJoin(checklistTabs, eq(checklistSections.tabId, checklistTabs.id))
      .where(and(
        eq(checklistTabs.checklistType, checklistType),
        eq(checklistItems.rescinded, false)
      ));

    const totalItems = totalItemsResult[0]?.total || 0;

    // Get completion stats for each user
    const results = await Promise.all(allUsers.map(async (user) => {
      const completionResult = await db
        .select({
          completedItems: sql<number>`COUNT(DISTINCT ${userChecklistCompletions.itemId})`,
          lastUpdated: sql<Date | null>`MAX(${userChecklistCompletions.completedAt})`,
        })
        .from(userChecklistCompletions)
        .innerJoin(checklistItems, eq(userChecklistCompletions.itemId, checklistItems.id))
        .innerJoin(checklistSections, eq(checklistItems.sectionId, checklistSections.id))
        .innerJoin(checklistTabs, eq(checklistSections.tabId, checklistTabs.id))
        .where(and(
          eq(userChecklistCompletions.userId, user.id),
          eq(userChecklistCompletions.completed, true),
          eq(checklistTabs.checklistType, checklistType),
          eq(checklistItems.rescinded, false)
        ));

      const completedItems = completionResult[0]?.completedItems || 0;
      const lastUpdated = completionResult[0]?.lastUpdated || null;
      const percentComplete = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

      return {
        userId: user.id,
        userName: user.fullName,
        userEmail: user.email,
        totalItems,
        completedItems,
        percentComplete,
        lastUpdated,
      };
    }));

    return results;
  }

  // Processing Queue operations
  async getProcessingQueue(): Promise<ProcessingQueue[]> {
    return await db.select().from(processingQueue)
      .orderBy(desc(processingQueue.createdAt));
  }

  async getProcessingQueueByUser(userId: string): Promise<ProcessingQueue[]> {
    return await db.select().from(processingQueue)
      .where(eq(processingQueue.userId, userId))
      .orderBy(desc(processingQueue.createdAt));
  }

  async createProcessingTask(task: InsertProcessingQueue): Promise<ProcessingQueue> {
    const [created] = await db.insert(processingQueue).values(task).returning();
    return created;
  }

  async updateProcessingTask(id: string, task: Partial<InsertProcessingQueue>): Promise<ProcessingQueue | undefined> {
    const [updated] = await db.update(processingQueue)
      .set(task)
      .where(eq(processingQueue.id, id))
      .returning();
    return updated;
  }

  // Email Verification operations
  async createEmailVerification(verification: InsertEmailVerification): Promise<EmailVerification> {
    const [created] = await db.insert(emailVerifications).values(verification).returning();
    return created;
  }

  async getEmailVerification(email: string, code: string): Promise<EmailVerification | undefined> {
    const [verification] = await db.select().from(emailVerifications)
      .where(
        and(
          eq(emailVerifications.email, email),
          eq(emailVerifications.code, code),
          eq(emailVerifications.verified, false)
        )
      );
    return verification;
  }

  async markEmailAsVerified(userId: string): Promise<void> {
    await db.update(users)
      .set({ 
        emailVerified: true, 
        verifiedAt: new Date() 
      })
      .where(eq(users.id, userId));
  }

  async cleanupExpiredVerifications(): Promise<void> {
    // Delete expired and unverified codes
    await db.delete(emailVerifications)
      .where(
        and(
          eq(emailVerifications.verified, false),
          lt(emailVerifications.expiresAt, sql`NOW()`)
        )
      );
  }

  // Password Reset Token operations
  async createPasswordResetToken(userId: string, token: string, expiresAt: Date): Promise<void> {
    await db.insert(passwordResetTokens).values({
      userId,
      token,
      expiresAt,
    });
  }

  async getPasswordResetToken(token: string): Promise<{ id: string; userId: string; token: string; expiresAt: Date; createdAt: Date } | undefined> {
    const result = await db.select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.token, token))
      .limit(1);
    return result[0];
  }

  async deletePasswordResetToken(token: string): Promise<void> {
    await db.delete(passwordResetTokens)
      .where(eq(passwordResetTokens.token, token));
  }

  async deleteExpiredResetTokens(): Promise<void> {
    await db.delete(passwordResetTokens)
      .where(lt(passwordResetTokens.expiresAt, sql`NOW()`));
  }

  // AI Prompt operations
  async getAiPrompt(promptType: "resume" | "training"): Promise<AiPrompt | undefined> {
    const [prompt] = await db.select().from(aiPrompts)
      .where(eq(aiPrompts.promptType, promptType));
    return prompt;
  }

  async getAllAiPrompts(): Promise<AiPrompt[]> {
    return await db.select().from(aiPrompts);
  }

  async createAiPrompt(prompt: InsertAiPrompt): Promise<AiPrompt> {
    const [created] = await db.insert(aiPrompts).values(prompt).returning();
    return created;
  }

  async updateAiPrompt(promptType: "resume" | "training", prompt: Partial<AiPrompt>): Promise<AiPrompt | undefined> {
    const [updated] = await db.update(aiPrompts)
      .set({ ...prompt, updatedAt: new Date() })
      .where(eq(aiPrompts.promptType, promptType))
      .returning();
    return updated;
  }

  // Experience Summary operations
  async getExperienceSummary(userId: string): Promise<{ airframeCount: number; powerplantCount: number; avionicsCount: number } | null> {
    // Get the active work history form for the user
    const activeForm = await this.getActiveWorkHistoryForm(userId);
    if (!activeForm) {
      return null;
    }

    // Get all aircraft experience entries for the active form
    const [airframeEntries, powerplantEntries, avionicsEntries] = await Promise.all([
      this.getAirframeExperienceByForm(activeForm.id),
      this.getPowerplantExperienceByForm(activeForm.id),
      this.getAvionicsExperienceByForm(activeForm.id),
    ]);

    // Count the number of entries for each category
    const airframeCount = airframeEntries.length;
    const powerplantCount = powerplantEntries.length;
    const avionicsCount = avionicsEntries.length;

    return {
      airframeCount,
      powerplantCount,
      avionicsCount,
    };
  }
}

export const storage = new DatabaseStorage();
