"use node";

import { v } from "convex/values";
import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import Anthropic from "@anthropic-ai/sdk";

function getAnthropic() {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

// ===== Resume Processing =====

export const processResume = internalAction({
  args: { uploadId: v.id("resumeUploads") },
  handler: async (ctx, { uploadId }) => {
    try {
      // Update status to processing
      await ctx.runMutation(internal.uploads.updateResumeStatus, {
        uploadId,
        processingStatus: "processing",
        processingProgress: 10,
      });

      // Get the upload record
      const upload = await ctx.runQuery(internal.processingQueries.getResumeUpload, {
        uploadId,
      });
      if (!upload) throw new Error("Upload not found");

      // Download and extract text from file
      const fileBlob = await ctx.storage.get(upload.storageId);
      if (!fileBlob) throw new Error("File not found in storage");

      const buffer = Buffer.from(await fileBlob.arrayBuffer());
      const extractedText = await extractTextFromDocument(
        buffer,
        upload.mimeType,
        upload.filename
      );

      await ctx.runMutation(internal.uploads.updateResumeStatus, {
        uploadId,
        processingStatus: "processing",
        processingProgress: 30,
        extractedText,
      });

      // Get AI prompt
      const aiPrompt = await ctx.runQuery(
        internal.processingQueries.getAiPrompt,
        { promptType: "resume" }
      );

      // Call Claude for extraction
      const extractionResult = await extractResumeData(
        extractedText,
        aiPrompt?.promptContent
      );

      await ctx.runMutation(internal.uploads.updateResumeStatus, {
        uploadId,
        processingStatus: "processing",
        processingProgress: 50,
      });

      // Create work history form with extracted data
      if (upload.userId) {
        const formId = await ctx.runMutation(
          internal.processingMutations.createWorkHistoryFromResume,
          {
            userId: upload.userId,
            extractionResult,
            uploadId,
          }
        );

        await ctx.runMutation(internal.uploads.updateResumeStatus, {
          uploadId,
          processingStatus: "processing",
          processingProgress: 60,
        });

        // ===== Company Research Phase =====
        try {
          const employmentHistory = extractionResult.employmentHistory;
          if (employmentHistory && Array.isArray(employmentHistory) && employmentHistory.length > 0) {
            const companies = employmentHistory.map((emp: any) => ({
              company: emp.company || "",
              jobTitle: emp.position || "",
            })).filter((c: any) => c.company);

            if (companies.length > 0) {
              // Step 2: Research via Claude
              await ctx.runMutation(internal.uploads.updateResumeStatus, {
                uploadId,
                processingStatus: "processing",
                processingProgress: 65,
              });

              const researchPrompt = await ctx.runQuery(
                internal.processingQueries.getAiPrompt,
                { promptType: "company_research" }
              );

              const claudeResults = await researchCompanyAircraft(
                companies,
                researchPrompt?.promptContent
              );

              await ctx.runMutation(internal.uploads.updateResumeStatus, {
                uploadId,
                processingStatus: "processing",
                processingProgress: 75,
              });

              // Step 3: Firecrawl enrichment for low-confidence companies
              const enrichmentPrompt = await ctx.runQuery(
                internal.processingQueries.getAiPrompt,
                { promptType: "company_enrichment" }
              );

              const lowConfidence = claudeResults.filter(
                (r) => r.confidence === "low" || r.aircraft.length === 0
              );
              const enrichedResults: CompanyResearchResult[] = [];
              let firecrawlCount = 0;
              const researchStartTime = Date.now();
              const MAX_RESEARCH_MS = 8 * 60 * 1000; // 8 minutes — bail before 10min Convex timeout

              for (const company of lowConfidence) {
                if (firecrawlCount >= 5) break; // Max 5 Firecrawl searches
                if (Date.now() - researchStartTime > MAX_RESEARCH_MS) {
                  console.warn("Company research approaching timeout, skipping remaining Firecrawl calls");
                  break;
                }
                const originalCompany = companies.find(
                  (c: any) => c.company.toLowerCase() === company.companyName.toLowerCase()
                );
                const enriched = await enrichWithFirecrawl(
                  company.companyName,
                  originalCompany?.jobTitle || "",
                  enrichmentPrompt?.promptContent
                );
                if (enriched) {
                  enrichedResults.push(enriched);
                }
                firecrawlCount++;
              }

              await ctx.runMutation(internal.uploads.updateResumeStatus, {
                uploadId,
                processingStatus: "processing",
                processingProgress: 80,
              });

              // Step 4: Build research results for storage
              const allResearchResults = [];

              // Add Claude results (for companies NOT enriched by Firecrawl)
              const enrichedCompanyNames = new Set(
                enrichedResults.map((r) => r.companyName.toLowerCase())
              );
              for (const r of claudeResults) {
                if (!enrichedCompanyNames.has(r.companyName.toLowerCase())) {
                  allResearchResults.push({
                    companyName: r.companyName,
                    researchSource: "claude" as const,
                    rawResponse: JSON.stringify(r),
                    aircraft: r.aircraft.map((a) => ({
                      make: a.make,
                      model: a.model,
                      category: a.category,
                      confidence: r.confidence,
                    })),
                  });
                }
              }

              // Add Firecrawl-enriched results
              for (const r of enrichedResults) {
                allResearchResults.push({
                  companyName: r.companyName,
                  researchSource: "firecrawl" as const,
                  rawResponse: JSON.stringify(r),
                  aircraft: r.aircraft.map((a) => ({
                    make: a.make,
                    model: a.model,
                    category: a.category,
                    confidence: r.confidence,
                  })),
                });
              }

              if (allResearchResults.length > 0) {
                await ctx.runMutation(
                  internal.processingMutations.createSuggestedExperience,
                  { formId, researchResults: allResearchResults }
                );
              }
            }
          }
        } catch (researchError: any) {
          // Research failure is non-fatal — log and continue
          console.error("Company research failed (non-fatal):", researchError);
        }

        await ctx.runMutation(internal.uploads.updateResumeStatus, {
          uploadId,
          processingStatus: "processing",
          processingProgress: 90,
        });

        await ctx.runMutation(internal.uploads.updateResumeStatus, {
          uploadId,
          processingStatus: "completed",
          processingProgress: 100,
          matchStatus: "exact",
          matchScore: 100,
          workHistoryFormId: formId,
          processedAt: Date.now(),
        });
      } else {
        await ctx.runMutation(internal.uploads.updateResumeStatus, {
          uploadId,
          processingStatus: "completed",
          processingProgress: 100,
          matchStatus: "no_match",
          processedAt: Date.now(),
        });
      }
    } catch (error: any) {
      console.error("Resume processing failed:", error);
      await ctx.runMutation(internal.uploads.updateResumeStatus, {
        uploadId,
        processingStatus: "failed",
        errorMessage: error.message || "Processing failed",
      });
    }
  },
});

// ===== Training Processing =====

export const processTraining = internalAction({
  args: { uploadId: v.id("trainingUploads") },
  handler: async (ctx, { uploadId }) => {
    try {
      await ctx.runMutation(internal.uploads.updateTrainingStatus, {
        uploadId,
        processingStatus: "processing",
        processingProgress: 10,
      });

      const upload = await ctx.runQuery(
        internal.processingQueries.getTrainingUpload,
        { uploadId }
      );
      if (!upload) throw new Error("Upload not found");

      // Download and extract text
      const fileBlob = await ctx.storage.get(upload.storageId);
      if (!fileBlob) throw new Error("File not found in storage");

      const buffer = Buffer.from(await fileBlob.arrayBuffer());
      const extractedText = await extractTextFromDocument(
        buffer,
        upload.mimeType,
        upload.filename
      );

      await ctx.runMutation(internal.uploads.updateTrainingStatus, {
        uploadId,
        processingStatus: "processing",
        processingProgress: 30,
        extractedText,
      });

      // Get checklist structure for mapping
      const checklistStructure = await ctx.runQuery(
        internal.processingQueries.getChecklistStructure,
        {}
      );

      // Get AI prompt
      const aiPrompt = await ctx.runQuery(
        internal.processingQueries.getAiPrompt,
        { promptType: "training" }
      );

      // Call Claude for mapping
      const mappings = await mapTrainingDocument(
        extractedText,
        checklistStructure,
        aiPrompt?.promptContent
      );

      await ctx.runMutation(internal.uploads.updateTrainingStatus, {
        uploadId,
        processingStatus: "processing",
        processingProgress: 70,
      });

      // Auto-complete matched checklist items
      if (upload.userId && mappings.length > 0) {
        await ctx.runMutation(
          internal.processingMutations.autoCompleteChecklistItems,
          {
            userId: upload.userId,
            mappings,
          }
        );
      }

      await ctx.runMutation(internal.uploads.updateTrainingStatus, {
        uploadId,
        processingStatus: "completed",
        processingProgress: 100,
        mappedChecklists: mappings,
        matchStatus: mappings.length > 0 ? "exact" : "no_match",
        matchScore: mappings.length > 0 ? 100 : 0,
        processedAt: Date.now(),
      });
    } catch (error: any) {
      console.error("Training processing failed:", error);
      await ctx.runMutation(internal.uploads.updateTrainingStatus, {
        uploadId,
        processingStatus: "failed",
        errorMessage: error.message || "Processing failed",
      });
    }
  },
});

// ===== Text Extraction =====

async function extractTextFromDocument(
  buffer: Buffer,
  mimeType: string,
  filename: string
): Promise<string> {
  const ext = filename.split(".").pop()?.toLowerCase();

  if (mimeType === "application/pdf" || ext === "pdf") {
    const pdfParse = require("pdf-parse");
    const data = await pdfParse(buffer);
    return data.text;
  }

  if (
    mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    ext === "docx"
  ) {
    const mammoth = require("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  }

  if (mimeType === "application/msword" || ext === "doc") {
    const WordExtractor = require("word-extractor");
    const extractor = new WordExtractor();
    const doc = await extractor.extract(buffer);
    return doc.getBody();
  }

  if (mimeType === "application/rtf" || ext === "rtf") {
    return buffer.toString("utf-8");
  }

  if (mimeType === "text/plain" || ext === "txt") {
    return buffer.toString("utf-8");
  }

  throw new Error(`Unsupported file type: ${mimeType}`);
}

// ===== Claude AI Integration =====

async function extractResumeData(
  text: string,
  customPrompt?: string
): Promise<any> {
  const defaultPrompt = `Extract structured employment and aircraft experience data from this aviation maintenance resume. Return JSON with: personalInfo (fullName, email, phone, address), employmentHistory (array of: company, position, startDate YYYY-MM-DD, endDate, responsibilities, operationCategory, workAddress, isFullTime), aircraftExperience (array of: type airframe|powerplant|avionics, make, model, series, yearsExperience, monthsExperience, employmentReferences, capabilities), certifications, education, skills. Respond with ONLY valid JSON, no other text.`;

  const prompt = customPrompt || defaultPrompt;

  const response = await getAnthropic().messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    system: prompt,
    messages: [
      { role: "user", content: text },
      { role: "assistant", content: "{" },
    ],
    temperature: 0.1,
  });

  const content = response.content[0];
  if (content.type !== "text") throw new Error("No text response from Claude");

  // Prepend the "{" we used as prefill
  const jsonStr = "{" + content.text;
  return JSON.parse(jsonStr);
}

// ===== Company Research =====

interface CompanyResearchResult {
  companyName: string;
  confidence: "high" | "medium" | "low";
  aircraft: Array<{
    make: string;
    model: string;
    category: "airframe" | "powerplant" | "avionics";
    reasoning: string;
  }>;
}

async function researchCompanyAircraft(
  companies: Array<{ company: string; jobTitle: string }>,
  customPrompt?: string
): Promise<CompanyResearchResult[]> {
  const defaultPrompt = `You are an aviation industry expert. Given the following employment history from an aircraft maintenance technician's resume, identify the aircraft (make and model) each company is known to work on.

For each company, consider:
- The company's known fleet, MRO capabilities, and service offerings
- The employee's job title to determine if their experience is airframe, powerplant, or avionics focused

Return JSON: {
  "companies": [{
    "companyName": "string",
    "confidence": "high" | "medium" | "low",
    "aircraft": [{
      "make": "string",
      "model": "string",
      "category": "airframe" | "powerplant" | "avionics",
      "reasoning": "brief explanation"
    }]
  }]
}

Employment history:`;

  const prompt = customPrompt || defaultPrompt;
  const companiesText = companies
    .map((c) => `- ${c.company} (Role: ${c.jobTitle})`)
    .join("\n");

  const response = await getAnthropic().messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    system: prompt,
    messages: [
      { role: "user", content: companiesText },
      { role: "assistant", content: "{" },
    ],
    temperature: 0.1,
  });

  const content = response.content[0];
  if (content.type !== "text") throw new Error("No text response from Claude");

  const jsonStr = "{" + content.text;
  const result = JSON.parse(jsonStr);
  return result.companies || [];
}

async function enrichWithFirecrawl(
  company: string,
  jobTitle: string,
  customPrompt?: string
): Promise<CompanyResearchResult | null> {
  const apiKey = process.env.FIRECRAWL_API_KEY;
  if (!apiKey) {
    console.warn("FIRECRAWL_API_KEY not set, skipping web enrichment");
    return null;
  }

  try {
    const searchResponse = await fetch("https://api.firecrawl.dev/v1/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        query: `${company} aviation MRO aircraft fleet maintenance capabilities`,
        limit: 3,
      }),
    });

    if (!searchResponse.ok) {
      console.error(`Firecrawl search failed: ${searchResponse.status}`);
      return null;
    }

    const searchData = await searchResponse.json();
    const markdownResults = (searchData.data || [])
      .map((r: any) => r.markdown || r.content || "")
      .filter(Boolean)
      .join("\n\n---\n\n");

    if (!markdownResults) return null;

    const defaultEnrichPrompt = `Given the following web research about an aviation company, extract the aircraft (make and model) this company is known to maintain, repair, or overhaul. Categorize each as airframe, powerplant, or avionics.

The employee's job title was: ${jobTitle}

Return JSON: {
  "companyName": "string",
  "confidence": "high" | "medium" | "low",
  "aircraft": [{
    "make": "string",
    "model": "string",
    "category": "airframe" | "powerplant" | "avionics",
    "reasoning": "brief explanation"
  }]
}

Web research results:`;

    const prompt = customPrompt
      ? customPrompt.replace("{jobTitle}", jobTitle)
      : defaultEnrichPrompt;

    const response = await getAnthropic().messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4096,
      system: prompt,
      messages: [
        { role: "user", content: markdownResults },
        { role: "assistant", content: "{" },
      ],
      temperature: 0.1,
    });

    const content = response.content[0];
    if (content.type !== "text") return null;

    const jsonStr = "{" + content.text;
    const result = JSON.parse(jsonStr);
    return {
      companyName: result.companyName || company,
      confidence: result.confidence || "medium",
      aircraft: result.aircraft || [],
    };
  } catch (error) {
    console.error(`Firecrawl enrichment failed for ${company}:`, error);
    return null;
  }
}

async function mapTrainingDocument(
  text: string,
  checklistStructure: any[],
  customPrompt?: string
): Promise<Array<{ tabId: string; sectionId: string; itemIds: string[] }>> {
  const defaultPrompt = `Given this training document and checklist structure, identify which checklist items are covered by the training. Return a JSON object with a "mappings" key containing an array of objects with tabId, sectionId, and itemIds fields. Respond with ONLY valid JSON, no other text.`;

  const prompt = customPrompt || defaultPrompt;

  const structureStr = JSON.stringify(checklistStructure);

  const response = await getAnthropic().messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    system: prompt,
    messages: [
      {
        role: "user",
        content: `TRAINING DOCUMENT:\n${text}\n\nCHECKLIST STRUCTURE:\n${structureStr}`,
      },
      { role: "assistant", content: "{" },
    ],
    temperature: 0.1,
  });

  const content = response.content[0];
  if (content.type !== "text") throw new Error("No text response from Claude");

  const jsonStr = "{" + content.text;
  const result = JSON.parse(jsonStr);
  return result.mappings || result.items || [];
}
