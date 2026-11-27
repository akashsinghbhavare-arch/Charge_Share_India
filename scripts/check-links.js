const fs = require('fs');

function checkFile(f) {
  const content = fs.readFileSync(f, 'utf8');
  const lines = content.split('\n');
  lines.forEach((l, i) => {
    if (l.includes('href="/') || l.includes("href='/")) {
      console.log(f + ':' + (i+1) + ': ' + l.trim());
    }
  });
}

const files = ['login.html', 'admin/login.html', 'register.html', 'index.html', 'forgot-password.html'];
files.forEach(checkFile);
