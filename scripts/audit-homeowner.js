const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'CHARGING POINT PROVIDER', 'chargeshare_india_provider_dashboard', 'code.html');
const content = fs.readFileSync(filePath, 'utf-8');

console.log('File size:', content.length, 'bytes');

// Check script tags
const scriptRegex = /<script(?:\s+[^>]*)?>([\s\S]*?)<\/script>/gi;
let match;
let count = 0;
while ((match = scriptRegex.exec(content)) !== null) {
  count++;
  const scriptContent = match[1];
  console.log(`Script ${count}: length = ${scriptContent.length}`);
  if (scriptContent.trim().length > 100) {
    // Try syntax check by wrapping in Function
    try {
      new Function(scriptContent);
      console.log(`Script ${count} syntax check: PASSED`);
    } catch (err) {
      console.error(`Script ${count} syntax error:`, err.message);
    }
  }
}
