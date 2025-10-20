import { fileTypeFromBuffer } from 'file-type';

/**
 * Detect the actual file type from buffer content using magic bytes
 * Returns standardized MIME type regardless of file extension
 */
export async function detectFileType(buffer: Buffer): Promise<{
  detectedMimeType: string;
  detectedExtension: string;
  confidence: 'high' | 'medium' | 'low';
}> {
  try {
    const result = await fileTypeFromBuffer(buffer);
    
    if (result) {
      return {
        detectedMimeType: result.mime,
        detectedExtension: result.ext,
        confidence: 'high'
      };
    }
    
    // Fallback: Try to detect based on content patterns if file-type can't detect
    const textContent = buffer.toString('utf-8', 0, Math.min(buffer.length, 1000));
    
    // Check for RTF signature
    if (textContent.startsWith('{\\rtf')) {
      return {
        detectedMimeType: 'application/rtf',
        detectedExtension: 'rtf',
        confidence: 'medium'
      };
    }
    
    // Check for plain text (no binary characters in first 1000 bytes)
    const isBinary = buffer.slice(0, 1000).some(byte => byte === 0 || (byte < 32 && byte !== 9 && byte !== 10 && byte !== 13));
    if (!isBinary) {
      return {
        detectedMimeType: 'text/plain',
        detectedExtension: 'txt',
        confidence: 'medium'
      };
    }
    
    // Could not determine file type
    return {
      detectedMimeType: 'application/octet-stream',
      detectedExtension: 'bin',
      confidence: 'low'
    };
  } catch (error) {
    console.error('File type detection error:', error);
    throw new Error('Failed to detect file type from content');
  }
}

/**
 * Validate that the detected file type matches what we expect based on extension
 * Returns true if there's a mismatch (e.g., .doc file is actually a PDF)
 */
export function hasFileTypeMismatch(
  claimedExtension: string,
  detectedMimeType: string
): { mismatch: boolean; message?: string } {
  const ext = claimedExtension.toLowerCase().replace(/^\./, '');
  const mime = detectedMimeType.toLowerCase();
  
  // Map extensions to expected MIME types
  const expectedMimeTypes: Record<string, string[]> = {
    'pdf': ['application/pdf'],
    'docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip'],
    'doc': ['application/msword', 'application/x-msword'],
    'rtf': ['application/rtf', 'text/rtf'],
    'txt': ['text/plain']
  };
  
  const expected = expectedMimeTypes[ext];
  if (!expected) {
    return {
      mismatch: true,
      message: `Unsupported file extension: .${ext}`
    };
  }
  
  // Check if detected MIME type matches any expected type for this extension
  const matches = expected.some(expectedMime => mime.includes(expectedMime) || expectedMime.includes(mime));
  
  if (!matches) {
    // Provide helpful error message
    const detectedType = getFileTypeDescription(mime);
    const expectedType = getFileTypeDescription(expected[0]);
    
    return {
      mismatch: true,
      message: `File type mismatch: File named ".${ext}" is actually a ${detectedType}. Expected ${expectedType}. Please rename the file with the correct extension or re-save it in the proper format.`
    };
  }
  
  return { mismatch: false };
}

/**
 * Get human-readable description of file type from MIME type
 */
function getFileTypeDescription(mimeType: string): string {
  const descriptions: Record<string, string> = {
    'application/pdf': 'PDF document',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word document (.docx)',
    'application/msword': 'legacy Word document (.doc)',
    'application/rtf': 'RTF document',
    'text/rtf': 'RTF document',
    'text/plain': 'plain text file',
    'application/zip': 'ZIP archive'
  };
  
  for (const [mime, desc] of Object.entries(descriptions)) {
    if (mimeType.includes(mime) || mime.includes(mimeType)) {
      return desc;
    }
  }
  
  return 'unknown file type';
}

/**
 * Normalize MIME type for document processing
 * Handles cases like .docx files that may be detected as ZIP
 */
export function normalizeMimeType(detectedMimeType: string, filename: string): string {
  const mime = detectedMimeType.toLowerCase();
  const ext = filename.toLowerCase().split('.').pop() || '';
  
  // .docx files are ZIP archives internally, so file-type may detect them as application/zip
  if (mime.includes('zip') && ext === 'docx') {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  
  return detectedMimeType;
}
