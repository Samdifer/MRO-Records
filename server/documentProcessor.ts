// Note: pdf-parse is a CommonJS module, using dynamic import
export async function extractTextFromPDF(buffer: Buffer): Promise<string> {
  try {
    const pdfParseModule = await import("pdf-parse");
    // Handle both default and named exports
    const pdfParse = pdfParseModule.default || pdfParseModule;
    
    if (typeof pdfParse !== 'function') {
      throw new Error(`pdf-parse import failed - got ${typeof pdfParse}`);
    }
    
    const data = await pdfParse(buffer);
    return data.text;
  } catch (error: any) {
    throw new Error(`Failed to extract text from PDF: ${error.message}`);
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
