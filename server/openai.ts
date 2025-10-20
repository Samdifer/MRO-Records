// Based on javascript_openai blueprint
import OpenAI from "openai";
import { storage } from "./storage";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface ExtractedPersonalInfo {
  fullName: string;
  email?: string;
  phone?: string;
  address?: string;
}

interface ExtractedEmployment {
  company: string;
  position: string;
  startDate: string;
  endDate?: string;
  responsibilities: string;
  operationCategory?: "part_145_repair_station" | "part_135_air_carrier" | "part_121_air_carrier" | "general_aviation" | "corporate_aviation" | "military_aviation" | "other";
  workAddress?: string;
  isFullTime?: boolean;
}

interface ExtractedAircraftExperience {
  type: "airframe" | "powerplant" | "avionics";
  make: string;
  model: string;
  series?: string;
  yearsExperience?: number;
  monthsExperience?: number;
  // Employment reference for duration calculation
  employmentReferences?: string[]; // Array of company names where this experience was gained
  // Airframe-specific
  sheetMetalRepair?: boolean;
  engineRuns?: boolean;
  taxi?: boolean;
  // Powerplant-specific
  hotSectionInspection?: boolean;
  // Avionics-specific
  far91Checks?: boolean;
  rvsm?: boolean;
  installer?: boolean;
  lineMaintenance?: boolean;
  // Common
  hasFactoryTraining?: boolean;
}

interface ExtractedCertification {
  name: string;
  issuer: string;
  issueDate: string;
  expiryDate?: string;
  certificateNumber?: string;
}

interface ExtractedEducation {
  institution: string;
  degree: string;
  fieldOfStudy: string;
  graduationDate: string;
}

interface ResumeExtractionResult {
  personalInfo: ExtractedPersonalInfo;
  employmentHistory: ExtractedEmployment[];
  aircraftExperience: ExtractedAircraftExperience[];
  certifications: ExtractedCertification[];
  education: ExtractedEducation[];
  skills: string[];
  apCertificate?: string;
  iaAuthorization?: boolean;
  employmentScope?: string;
  roleTitle?: string;
  dateOfHire?: string;
  additionalDuties?: string;
}

export async function extractResumeData(text: string): Promise<ResumeExtractionResult> {
  // Fetch the resume prompt from database
  const resumePrompt = await storage.getAiPrompt("resume");
  const basePrompt = resumePrompt?.promptContent || `You are a professional resume parser specializing in aviation maintenance technician resumes (KA-310/TR-1005 forms).
Extract structured data from the following resume text. Only extract factual information that is explicitly stated in the text.

IMPORTANT: 
- The document may contain a cover letter followed by a resume, or just a resume. Focus on extracting information from the RESUME portion
- ALWAYS extract the person's full name from either the cover letter signature or resume header - this is REQUIRED
- Do not make assumptions or add information not present in the text
- If a field is not found, omit it from the response
- CRITICAL DATE FORMATTING:
  * If a date includes day, month, and year: use YYYY-MM-DD format
  * If a date only includes month and year (e.g., "June 2020" or "06/2020"): use YYYY-MM format (e.g., "2020-06")
  * NEVER leave employment dates blank if month and year are available - always extract them as YYYY-MM
  * The system will automatically convert YYYY-MM dates to the first day of the month (YYYY-MM-01) for storage
  * Only omit dates if they are completely absent from the document
- For employment history, extract ALL positions mentioned with complete details
- If you find contact information (email, phone, address) in a cover letter header, use that for the personal information

CRITICAL: AIRCRAFT EXPERIENCE EXTRACTION
You MUST extract aircraft experience separately from employment history. Aircraft are typically mentioned in the job responsibilities/duties sections. Here's how to extract them:

1. Read each employment entry's responsibilities carefully
2. Identify ALL aircraft makes and models mentioned (e.g., "Boeing 737", "C-26E Metroliner", "EMB170")
3. Create a SEPARATE aircraft experience entry for EACH distinct aircraft mentioned
4. Classify each aircraft as "airframe", "powerplant", or "avionics" based on context:
   - If responsibilities mention airframe/structural work, inspections, or general maintenance → "airframe"
   - If responsibilities mention engines, powerplants, or engine-specific work → "powerplant"  
   - If responsibilities mention avionics, electronics, or instruments → "avionics"
   - If unclear or general maintenance mentioned → "airframe" (most common)

EXAMPLES:
- Responsibility says: "Maintain C-26E Metroliner aircraft at Buckley Air Force Base"
  → Extract: {type: "airframe", make: "Fairchild", model: "C-26E Metroliner", employmentReferences: ["Amentum"]}

- Responsibility says: "Completed maintenance and repairs on Q400, EMB170, and EMB190"
  → Extract THREE entries:
    {type: "airframe", make: "Bombardier", model: "Q400", employmentReferences: ["Lynx Aviation / Frontier Airlines"]}
    {type: "airframe", make: "Embraer", model: "EMB170", employmentReferences: ["Lynx Aviation / Frontier Airlines"]}
    {type: "airframe", make: "Embraer", model: "EMB190", employmentReferences: ["Lynx Aviation / Frontier Airlines"]}

- Responsibility says: "Performed aircraft maintenance on Fairchild Merlin Aircraft, Piper Chieftains PA31-350, and Piper PA32R-300"
  → Extract THREE entries:
    {type: "airframe", make: "Fairchild", model: "Merlin", employmentReferences: ["Wester Aviators"]}
    {type: "airframe", make: "Piper", model: "PA31-350", employmentReferences: ["Wester Aviators"]}
    {type: "airframe", make: "Piper", model: "PA32R-300", employmentReferences: ["Wester Aviators"]}

The aircraftExperience array should contain one entry per unique aircraft mentioned anywhere in the resume.

- For operation category, classify as: part_145_repair_station, part_135_air_carrier, part_121_air_carrier, general_aviation, corporate_aviation, military_aviation, or other

CAPABILITY DETECTION - For each aircraft experience entry, analyze the resume text to identify specific capabilities:

AIRFRAME CAPABILITIES:
- sheetMetalRepair (boolean): Set to true if the resume mentions: sheet metal repair, structural repair, composite repair, skin repair, corrosion repair, metal fabrication, or riveting work
- engineRuns (boolean): Set to true if the resume mentions: engine runs, engine run-ups, ground runs, post-maintenance runs, operational checks involving engines, or run-up procedures
- taxi (boolean): Set to true if the resume mentions: taxi operations, taxi testing, aircraft taxi, ground taxi, or operational taxi checks

POWERPLANT CAPABILITIES:
- hotSectionInspection (boolean): Set to true if the resume mentions: hot section inspection, HSI, turbine inspection, combustion section inspection, or hot section overhaul

AVIONICS CAPABILITIES:
- far91Checks (boolean): Set to true if the resume mentions: FAR 91, Part 91 checks, FAR Part 91 inspections, or 91.413/91.411 checks
- rvsm (boolean): Set to true if the resume mentions: RVSM, reduced vertical separation minimum, RVSM certification, or RVSM inspections
- installer (boolean): Set to true if the resume mentions: avionics installation, systems installation, equipment installation, new equipment install, or avionics installer
- lineMaintenance (boolean): Set to true if the resume mentions: line maintenance, on-wing maintenance, flight line work, ramp maintenance, or quick-turn maintenance

COMMON CAPABILITY:
- hasFactoryTraining (boolean): Set to true if the resume mentions: factory training, OEM training, manufacturer training, certified by [manufacturer], or factory-authorized training

IMPORTANT: For each capability checkbox:
- Set to true ONLY if there is explicit evidence in the resume text
- Set to false if the capability is clearly not applicable or not mentioned
- When in doubt, set to false rather than omitting the field

EMPLOYMENT MAPPING - For each aircraft experience entry, identify which employment period(s) this experience was gained:

- employmentReferences (array of strings): List the company names from the employmentHistory where this aircraft experience was gained
- Example: If the resume says "worked on Boeing 737 at Delta Airlines from 2018-2020", include ["Delta Airlines"] in employmentReferences
- If the aircraft experience spans multiple employers, include all relevant company names
- If the employment context is unclear or not explicitly stated, you may omit this field or provide your best inference based on date overlap
- Use the EXACT company names as they appear in the employmentHistory entries you extracted

IMPORTANT: Employment mapping helps automatically calculate experience duration:
- Match aircraft experience to the employment period(s) where it was gained
- If a resume mentions "5 years of Boeing 737 experience at United Airlines", link that aircraft to the United Airlines employment entry
- If dates suggest overlap between employment and aircraft experience, include that employer
- This field should contain an array of company names (strings), not IDs

Please extract this information from the following document (which may include both a cover letter and resume):`;

  const prompt = `${basePrompt}

Resume text:
${text}

Respond with a JSON object in this exact format:
{
  "personalInfo": {
    "fullName": "string (required)",
    "email": "string (optional)",
    "phone": "string (optional)",
    "address": "string (optional)"
  },
  "apCertificate": "string (A&P certificate number, optional)",
  "iaAuthorization": "boolean (IA authorization status, optional)",
  "roleTitle": "string (current or most recent job title, optional)",
  "dateOfHire": "string (start date of current/most recent position in YYYY-MM-DD format, optional)",
  "employmentScope": "string (employment scope description, optional)",
  "additionalDuties": "string (additional responsibilities beyond main role, optional)",
  "employmentHistory": [
    {
      "company": "string",
      "position": "string",
      "startDate": "string (YYYY-MM-DD or YYYY-MM format - never leave blank if month/year are available)",
      "endDate": "string (YYYY-MM-DD or YYYY-MM format - optional, use 'Present' or omit if currently employed)",
      "responsibilities": "string",
      "operationCategory": "string (optional)",
      "workAddress": "string (optional)",
      "isFullTime": "boolean (optional)"
    }
  ],
  "aircraftExperience": [
    {
      "type": "airframe|powerplant|avionics",
      "make": "string",
      "model": "string",
      "series": "string (optional)",
      "yearsExperience": "number (optional)",
      "monthsExperience": "number (optional)",
      "employmentReferences": "array of strings (optional - company names from employmentHistory where this experience was gained)",
      "sheetMetalRepair": "boolean (airframe only, optional - set to true if mentioned)",
      "engineRuns": "boolean (airframe only, optional - set to true if mentioned)",
      "taxi": "boolean (airframe only, optional - set to true if mentioned)",
      "hotSectionInspection": "boolean (powerplant only, optional - set to true if mentioned)",
      "far91Checks": "boolean (avionics only, optional - set to true if mentioned)",
      "rvsm": "boolean (avionics only, optional - set to true if mentioned)",
      "installer": "boolean (avionics only, optional - set to true if mentioned)",
      "lineMaintenance": "boolean (avionics only, optional - set to true if mentioned)",
      "hasFactoryTraining": "boolean (optional - set to true if factory/OEM training is mentioned)"
    }
  ],
  "certifications": [
    {
      "name": "string",
      "issuer": "string",
      "issueDate": "string (YYYY-MM-DD or YYYY-MM format - never leave blank if month/year are available)",
      "expiryDate": "string (YYYY-MM-DD or YYYY-MM format - optional)",
      "certificateNumber": "string (optional)"
    }
  ],
  "education": [
    {
      "institution": "string",
      "degree": "string",
      "fieldOfStudy": "string",
      "graduationDate": "string (YYYY-MM-DD or YYYY-MM format - never leave blank if month/year are available)"
    }
  ],
  "skills": ["string array of technical skills"]
}`;

  try {
    // Try gpt-4-turbo as a fallback if gpt-5 has issues
    const model = "gpt-4-turbo";
    console.log(`Calling OpenAI API with model: ${model}`);
    const response = await openai.chat.completions.create({
      model: model,
      messages: [
        {
          role: "system",
          content: "You are an expert at extracting structured data from aviation maintenance technician resumes. Only extract factual information explicitly stated in the text. Respond only with valid JSON.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 4096,
    });

    console.log('OpenAI API response received. Finish reason:', response.choices[0].finish_reason);
    const rawContent = response.choices[0].message.content || "{}";
    console.log('Raw response preview (first 200 chars):', rawContent.substring(0, 200));
    
    const result = JSON.parse(rawContent);
    
    // Enhanced logging to diagnose extraction issues
    console.log('OpenAI extraction raw response length:', rawContent.length);
    console.log('OpenAI extraction parsed keys:', Object.keys(result));
    
    // Check if personalInfo exists and has required fields
    if (!result.personalInfo) {
      console.error('OpenAI extraction error: Missing personalInfo in response');
      console.error('Response structure:', JSON.stringify(result, null, 2).substring(0, 500));
    } else if (!result.personalInfo.fullName) {
      console.error('OpenAI extraction error: personalInfo exists but missing fullName');
      console.error('personalInfo content:', JSON.stringify(result.personalInfo, null, 2));
    }
    
    // Validate and provide defaults for missing fields (except personalInfo which is required)
    const validatedResult: ResumeExtractionResult = {
      personalInfo: result.personalInfo, // No default - this is required and will be validated by worker
      employmentHistory: Array.isArray(result.employmentHistory) ? result.employmentHistory : [],
      aircraftExperience: Array.isArray(result.aircraftExperience) ? result.aircraftExperience : [],
      certifications: Array.isArray(result.certifications) ? result.certifications : [],
      education: Array.isArray(result.education) ? result.education : [],
      skills: Array.isArray(result.skills) ? result.skills : [],
      apCertificate: result.apCertificate,
      iaAuthorization: result.iaAuthorization,
      employmentScope: result.employmentScope,
      roleTitle: result.roleTitle,
      dateOfHire: result.dateOfHire,
      additionalDuties: result.additionalDuties,
    };
    
    // Log summary of extraction (no PII)
    console.log('OpenAI extraction summary:', {
      hasPersonalInfo: !!result.personalInfo,
      hasFullName: !!(result.personalInfo?.fullName),
      employmentCount: validatedResult.employmentHistory.length,
      aircraftCount: validatedResult.aircraftExperience.length,
      certificationCount: validatedResult.certifications.length
    });
    
    return validatedResult;
  } catch (error: any) {
    console.error('OpenAI extraction error:', error);
    throw new Error(`Failed to extract resume data: ${error.message}`);
  }
}

interface TrainingMapping {
  tabId: string;
  sectionId: string;
  itemIds: string[];
}

export async function mapTrainingDocument(
  text: string,
  checklistStructure: any[]
): Promise<TrainingMapping[]> {
  // Fetch the training prompt from database
  const trainingPrompt = await storage.getAiPrompt("training");
  const basePrompt = trainingPrompt?.promptContent || `You are an expert at analyzing aviation maintenance training documents and mapping them to training checklists.

Given the following training document, identify which checklist items have been completed based on the training content.

Please analyze the following training documentation:`;

  const prompt = `${basePrompt}

Training Document:
${text}

Available Checklist Structure:
${JSON.stringify(checklistStructure, null, 2)}

Respond with a JSON array of mappings in this format:
[
  {
    "tabId": "string (tab ID)",
    "sectionId": "string (section ID)",
    "itemIds": ["array of item IDs that were completed"]
  }
]

Only include items that are explicitly mentioned or clearly indicated as completed in the training document.`;

  try {
    const model = "gpt-4-turbo";
    const response = await openai.chat.completions.create({
      model: model,
      messages: [
        {
          role: "system",
          content: "You are an expert at mapping training documents to checklist items. Only map items that are explicitly mentioned or clearly completed in the training document. Respond only with valid JSON.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 4096,
    });

    const result = JSON.parse(response.choices[0].message.content || '{"mappings": []}');
    return result.mappings || [];
  } catch (error: any) {
    throw new Error(`Failed to map training document: ${error.message}`);
  }
}
