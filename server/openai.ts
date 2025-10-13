// Based on javascript_openai blueprint
import OpenAI from "openai";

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
  certifications: ExtractedCertification[];
  education: ExtractedEducation[];
  skills: string[];
}

export async function extractResumeData(text: string): Promise<ResumeExtractionResult> {
  const prompt = `You are a professional resume parser specializing in aviation maintenance technician resumes. 
Extract structured data from the following resume text. Only extract factual information that is explicitly stated in the text.

IMPORTANT: 
- Do not make assumptions or add information not present in the text
- If a field is not found, omit it from the response
- Dates should be in YYYY-MM-DD format or YYYY-MM if only month/year is available
- For employment history, extract ALL positions mentioned
- For skills, extract technical skills related to aviation maintenance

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
  "employmentHistory": [
    {
      "company": "string",
      "position": "string",
      "startDate": "string",
      "endDate": "string (optional)",
      "responsibilities": "string"
    }
  ],
  "certifications": [
    {
      "name": "string",
      "issuer": "string",
      "issueDate": "string",
      "expiryDate": "string (optional)",
      "certificateNumber": "string (optional)"
    }
  ],
  "education": [
    {
      "institution": "string",
      "degree": "string",
      "fieldOfStudy": "string",
      "graduationDate": "string"
    }
  ],
  "skills": ["string array of technical skills"]
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5",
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
      max_completion_tokens: 8192,
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");
    return result as ResumeExtractionResult;
  } catch (error: any) {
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
  const prompt = `You are an expert at analyzing aviation maintenance training documents and mapping them to training checklists.

Given the following training document, identify which checklist items have been completed based on the training content.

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
    const response = await openai.chat.completions.create({
      model: "gpt-5",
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
      max_completion_tokens: 8192,
    });

    const result = JSON.parse(response.choices[0].message.content || '{"mappings": []}');
    return result.mappings || [];
  } catch (error: any) {
    throw new Error(`Failed to map training document: ${error.message}`);
  }
}
