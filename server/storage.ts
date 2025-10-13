// Based on javascript_auth_all_persistance blueprint
import { 
  type User, 
  type InsertUser,
  type WorkHistoryForm,
  type InsertWorkHistoryForm,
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
} from "@shared/schema";
import session from "express-session";
import createMemoryStore from "memorystore";
import { db } from "./db";
import { 
  users, 
  workHistoryForms, 
  resumeUploads, 
  trainingUploads,
  checklistTabs,
  checklistSections,
  checklistItems,
  userChecklistCompletions,
  processingQueue
} from "@shared/schema";
import { eq, desc, and } from "drizzle-orm";

const MemoryStore = createMemoryStore(session);

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getAllUsers(): Promise<User[]>;

  // Work History Form operations
  getWorkHistoryForm(id: string): Promise<WorkHistoryForm | undefined>;
  getWorkHistoryFormsByUser(userId: string): Promise<WorkHistoryForm[]>;
  createWorkHistoryForm(form: InsertWorkHistoryForm): Promise<WorkHistoryForm>;
  updateWorkHistoryForm(id: string, form: Partial<InsertWorkHistoryForm>): Promise<WorkHistoryForm | undefined>;
  deleteWorkHistoryForm(id: string): Promise<void>;

  // Resume Upload operations
  getResumeUpload(id: string): Promise<ResumeUpload | undefined>;
  getResumeUploadsByUser(userId: string): Promise<ResumeUpload[]>;
  createResumeUpload(upload: InsertResumeUpload): Promise<ResumeUpload>;
  updateResumeUpload(id: string, upload: Partial<InsertResumeUpload>): Promise<ResumeUpload | undefined>;

  // Training Upload operations
  getTrainingUpload(id: string): Promise<TrainingUpload | undefined>;
  getTrainingUploadsByUser(userId: string): Promise<TrainingUpload[]>;
  createTrainingUpload(upload: InsertTrainingUpload): Promise<TrainingUpload>;
  updateTrainingUpload(id: string, upload: Partial<InsertTrainingUpload>): Promise<TrainingUpload | undefined>;

  // Checklist operations
  getAllChecklistTabs(): Promise<ChecklistTab[]>;
  getChecklistSectionsByTab(tabId: string): Promise<ChecklistSection[]>;
  getChecklistItemsBySection(sectionId: string): Promise<ChecklistItem[]>;
  getUserChecklistCompletions(userId: string): Promise<UserChecklistCompletion[]>;
  updateChecklistCompletion(userId: string, itemId: string, completed: boolean): Promise<void>;

  // Processing Queue operations
  getProcessingQueue(): Promise<ProcessingQueue[]>;
  createProcessingTask(task: InsertProcessingQueue): Promise<ProcessingQueue>;
  updateProcessingTask(id: string, task: Partial<InsertProcessingQueue>): Promise<ProcessingQueue | undefined>;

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

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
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

  async updateChecklistCompletion(userId: string, itemId: string, completed: boolean): Promise<void> {
    const [existing] = await db.select().from(userChecklistCompletions)
      .where(
        and(
          eq(userChecklistCompletions.userId, userId),
          eq(userChecklistCompletions.itemId, itemId)
        )
      );

    if (existing) {
      await db.update(userChecklistCompletions)
        .set({ completed, completedAt: completed ? new Date() : null })
        .where(
          and(
            eq(userChecklistCompletions.userId, userId),
            eq(userChecklistCompletions.itemId, itemId)
          )
        );
    } else {
      await db.insert(userChecklistCompletions).values({
        userId,
        itemId,
        completed,
        completedAt: completed ? new Date() : null,
      });
    }
  }

  // Processing Queue operations
  async getProcessingQueue(): Promise<ProcessingQueue[]> {
    return await db.select().from(processingQueue)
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
}

export const storage = new DatabaseStorage();
