import { drizzle } from "drizzle-orm/neon-serverless";
import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";
import * as schema from "@shared/schema";
import { eq } from "drizzle-orm";

neonConfig.webSocketConstructor = ws;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });
export const db = drizzle({ client: pool, schema });

const DEFAULT_RESUME_PROMPT = `You are a professional resume parser specializing in aviation maintenance technician resumes (KA-310/TR-1005 forms).
Extract structured data from the following resume text. Only extract factual information that is explicitly stated in the text.

IMPORTANT: 
- Do not make assumptions or add information not present in the text
- If a field is not found, omit it from the response
- Dates should be in YYYY-MM-DD format or YYYY-MM if only month/year is available
- For employment history, extract ALL positions mentioned with complete details
- Extract aircraft experience (airframe/powerplant/avionics) separately from employment
- For operation category, classify as: part_145_repair_station, part_135_air_carrier, part_121_air_carrier, general_aviation, corporate_aviation, military_aviation, or other
- For aircraft experience type, use: airframe, powerplant, or avionics
- For maintenance types, use: Inspection, Repair, Overhaul, Modification, Preventive Maintenance, Troubleshooting

Please extract this information from the following resume:`;

const DEFAULT_TRAINING_PROMPT = `You are an expert at analyzing aviation maintenance training documents and mapping them to training checklists.

Given the following training document, identify which checklist items have been completed based on the training content.

Please analyze the following training documentation:`;

export async function seedDefaultPrompts() {
  try {
    // Check if resume prompt exists
    const resumePrompt = await db.query.aiPrompts.findFirst({
      where: eq(schema.aiPrompts.promptType, "resume"),
    });

    if (!resumePrompt) {
      await db.insert(schema.aiPrompts).values({
        promptType: "resume",
        promptContent: DEFAULT_RESUME_PROMPT,
        isActive: true,
      });
      console.log("✓ Seeded default resume prompt");
    }

    // Check if training prompt exists
    const trainingPrompt = await db.query.aiPrompts.findFirst({
      where: eq(schema.aiPrompts.promptType, "training"),
    });

    if (!trainingPrompt) {
      await db.insert(schema.aiPrompts).values({
        promptType: "training",
        promptContent: DEFAULT_TRAINING_PROMPT,
        isActive: true,
      });
      console.log("✓ Seeded default training prompt");
    }
  } catch (error) {
    console.error("Failed to seed default prompts:", error);
  }
}
