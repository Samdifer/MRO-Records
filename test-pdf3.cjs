const pdf = require('pdf-parse');
const fs = require('fs');

// Create a minimal PDF for testing
const testBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<<\n/Type /Catalog\n/Pages 2 0 R\n>>\nendobj\n2 0 obj\n<<\n/Type /Pages\n/Kids [3 0 R]\n/Count 1\n>>\nendobj\n3 0 obj\n<<\n/Type /Page\n/Parent 2 0 R\n/Resources <<\n/Font <<\n/F1 4 0 R\n>>\n>>\n/MediaBox [0 0 612 792]\n/Contents 5 0 R\n>>\nendobj\n4 0 obj\n<<\n/Type /Font\n/Subtype /Type1\n/BaseFont /Helvetica\n>>\nendobj\n5 0 obj\n<<\n/Length 44\n>>\nstream\nBT\n/F1 12 Tf\n100 700 Td\n(Test PDF) Tj\nET\nendstream\nendobj\nxref\n0 6\n0000000000 65535 f\n0000000015 00000 n\n0000000074 00000 n\n0000000131 00000 n\n0000000291 00000 n\n0000000368 00000 n\ntrailer\n<<\n/Size 6\n/Root 1 0 R\n>>\nstartxref\n460\n%%EOF');

console.log('Module keys:', Object.keys(pdf));
console.log('Module type:', typeof pdf);
console.log('PDFParse type:', typeof pdf.PDFParse);

// Try using it as a function
if (typeof pdf === 'function') {
  console.log('Module is a function');
  pdf(testBuffer).then(data => {
    console.log('Success! Text:', data.text);
  }).catch(err => {
    console.error('Error:', err.message);
  });
}

// Try using PDFParse
if (typeof pdf.PDFParse === 'function') {
  console.log('PDFParse is a function/class');
  try {
    const parser = new pdf.PDFParse();
    console.log('Parser created:', parser);
  } catch (err) {
    console.error('PDFParse error:', err.message);
  }
}
