// Import pdf-parse using createRequire for CommonJS compatibility
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const pdfModule = require("pdf-parse");

// Import mammoth for Word documents
import mammoth from "mammoth";

// Import word-extractor for legacy .doc files
const WordExtractor = require("word-extractor");

// Import rtf-stream-parser for RTF files
const { deEncapsulate } = require("rtf-stream-parser");

export async function extractTextFromPDF(buffer: Buffer): Promise<string> {
  try {
    // Convert Buffer to Uint8Array as pdf-parse requires
    const uint8Array = new Uint8Array(buffer);
    const parser = new pdfModule.PDFParse(uint8Array);
    const result = await parser.getText();
    await parser.destroy(); // Cleanup
    return result.text;
  } catch (error: any) {
    throw new Error(`Failed to extract text from PDF: ${error.message}`);
  }
}

export async function extractTextFromWord(buffer: Buffer): Promise<string> {
  try {
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  } catch (error: any) {
    throw new Error(`Failed to extract text from Word document: ${error.message}`);
  }
}

export async function extractTextFromPlainText(buffer: Buffer): Promise<string> {
  try {
    return buffer.toString('utf-8');
  } catch (error: any) {
    throw new Error(`Failed to extract text from plain text file: ${error.message}`);
  }
}

export async function extractTextFromLegacyDoc(buffer: Buffer): Promise<string> {
  try {
    const extractor = new WordExtractor();
    const extracted = await extractor.extract(buffer);
    return extracted.getBody();
  } catch (error: any) {
    throw new Error(`Failed to extract text from legacy Word document (.doc): ${error.message}`);
  }
}

export async function extractTextFromRTF(buffer: Buffer): Promise<string> {
  try {
    const result = deEncapsulate(buffer);
    if (result.mode === 'html') {
      const htmlText = result.text;
      const plainText = htmlText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      return plainText;
    }
    return result.text;
  } catch (error: any) {
    throw new Error(`Failed to extract text from RTF document: ${error.message}`);
  }
}

export async function extractTextFromDocument(buffer: Buffer, mimeType: string): Promise<string> {
  // Normalize MIME type by extracting base type (remove parameters like charset)
  const baseMimeType = mimeType.split(';')[0].trim().toLowerCase();
  
  // Determine extraction method based on MIME type
  if (baseMimeType === 'application/pdf') {
    return extractTextFromPDF(buffer);
  } else if (baseMimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    // Modern .docx files (Office Open XML format)
    return extractTextFromWord(buffer);
  } else if (baseMimeType === 'application/msword') {
    // Legacy .doc files (Microsoft Word 97-2003)
    return extractTextFromLegacyDoc(buffer);
  } else if (baseMimeType === 'application/rtf' || baseMimeType === 'text/rtf') {
    // Rich Text Format files
    return extractTextFromRTF(buffer);
  } else if (baseMimeType === 'text/plain') {
    return extractTextFromPlainText(buffer);
  } else {
    throw new Error(`Unsupported file type: ${baseMimeType}. Supported types are: PDF (.pdf), Word (.doc, .docx), RTF (.rtf), and plain text (.txt). Please ensure your file has the correct extension.`);
  }
}

export function calculateFuzzyMatchScore(name1: string, name2: string): number {
  const normalize = (str: string) => str.toLowerCase().trim().replace(/\s+/g, ' ');
  const s1 = normalize(name1);
  const s2 = normalize(name2);

  if (s1 === s2) return 100;

  // Levenshtein distance
  const matrix: number[][] = [];
  
  for (let i = 0; i <= s2.length; i++) {
    matrix[i] = [i];
  }
  
  for (let j = 0; j <= s1.length; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= s2.length; i++) {
    for (let j = 1; j <= s1.length; j++) {
      if (s2.charAt(i - 1) === s1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  
  const distance = matrix[s2.length][s1.length];
  const maxLength = Math.max(s1.length, s2.length);
  const similarity = ((maxLength - distance) / maxLength) * 100;
  
  return Math.round(similarity);
}

export async function findMatchingUser(
  extractedName: string,
  allUsers: any[]
): Promise<{ matchStatus: string; matchScore: number; matchedUserId?: string; possibleMatches?: any[] }> {
  const matches = allUsers.map(user => ({
    user,
    score: calculateFuzzyMatchScore(extractedName, user.fullName)
  })).filter(m => m.score >= 70).sort((a, b) => b.score - a.score);

  if (matches.length === 0) {
    return { matchStatus: "no_match", matchScore: 0 };
  }

  if (matches.length === 1 && matches[0].score === 100) {
    return { matchStatus: "exact", matchScore: 100, matchedUserId: matches[0].user.id };
  }

  if (matches.length === 1 && matches[0].score >= 85) {
    return { matchStatus: "fuzzy", matchScore: matches[0].score, matchedUserId: matches[0].user.id };
  }

  if (matches.length > 1) {
    return {
      matchStatus: "multiple",
      matchScore: matches[0].score,
      possibleMatches: matches.slice(0, 5).map(m => ({
        userId: m.user.id,
        fullName: m.user.fullName,
        email: m.user.email,
        score: m.score
      }))
    };
  }

  return {
    matchStatus: "manual_review",
    matchScore: matches[0].score,
    possibleMatches: matches.slice(0, 5).map(m => ({
      userId: m.user.id,
      fullName: m.user.fullName,
      email: m.user.email,
      score: m.score
    }))
  };
}
