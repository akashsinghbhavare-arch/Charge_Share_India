const fs = require('fs');

console.log('=== FIXING FILE PROTOCOL LINKS ACROSS ALL PAGES ===');

// 1. Fix login.html
let loginCode = fs.readFileSync('login.html', 'utf8');
loginCode = loginCode.replace(/href="\/register\.html"/g, 'href="register.html"');
loginCode = loginCode.replace(/href="\/"/g, 'href="index.html"');
loginCode = loginCode.replace(/href="\/forgot-password\.html"/g, 'href="forgot-password.html"');
if (!loginCode.includes('fixFileProtocolLinks')) {
  loginCode = loginCode.replace('</body>', `  <script>
    (function fixFileProtocolLinks() {
      if (window.location.protocol === 'file:') {
        document.querySelectorAll('a[href^="/"]').forEach(a => {
          const raw = a.getAttribute('href');
          a.setAttribute('href', raw === '/' ? 'index.html' : raw.replace(/^\\//, ''));
        });
      }
    })();
  </script>
</body>`);
}
fs.writeFileSync('login.html', loginCode, 'utf8');
console.log('Updated login.html');

// 2. Fix admin/login.html
let adminLoginCode = fs.readFileSync('admin/login.html', 'utf8');
adminLoginCode = adminLoginCode.replace(/href="\/register\.html"/g, 'href="../register.html"');
adminLoginCode = adminLoginCode.replace(/href="\/"/g, 'href="../index.html"');
adminLoginCode = adminLoginCode.replace(/href="\/forgot-password\.html"/g, 'href="../forgot-password.html"');
if (!adminLoginCode.includes('fixFileProtocolLinks')) {
  adminLoginCode = adminLoginCode.replace('</body>', `  <script>
    (function fixFileProtocolLinks() {
      if (window.location.protocol === 'file:') {
        document.querySelectorAll('a[href^="/"]').forEach(a => {
          const raw = a.getAttribute('href');
          a.setAttribute('href', raw === '/' ? '../index.html' : '../' + raw.replace(/^\\//, ''));
        });
      }
    })();
  </script>
</body>`);
}
fs.writeFileSync('admin/login.html', adminLoginCode, 'utf8');
console.log('Updated admin/login.html');

// 3. Fix register.html
let regCode = fs.readFileSync('register.html', 'utf8');
regCode = regCode.replace(/href="\/login\.html"/g, 'href="login.html"');
regCode = regCode.replace(/href="\/"/g, 'href="index.html"');
if (!regCode.includes('fixFileProtocolLinks')) {
  regCode = regCode.replace('</body>', `  <script>
    (function fixFileProtocolLinks() {
      if (window.location.protocol === 'file:') {
        document.querySelectorAll('a[href^="/"]').forEach(a => {
          const raw = a.getAttribute('href');
          a.setAttribute('href', raw === '/' ? 'index.html' : raw.replace(/^\\//, ''));
        });
      }
    })();
  </script>
</body>`);
}
fs.writeFileSync('register.html', regCode, 'utf8');
console.log('Updated register.html');

// 4. Fix index.html
let indexCode = fs.readFileSync('index.html', 'utf8');
indexCode = indexCode.replace(/href="\/register\.html"/g, 'href="register.html"');
indexCode = indexCode.replace(/href="\/login\.html"/g, 'href="login.html"');
indexCode = indexCode.replace(/href="\/CHARGING POINT PROVIDER/g, 'href="CHARGING POINT PROVIDER');
if (!indexCode.includes('fixFileProtocolLinks')) {
  indexCode = indexCode.replace('</body>', `  <script>
    (function fixFileProtocolLinks() {
      if (window.location.protocol === 'file:') {
        document.querySelectorAll('a[href^="/"]').forEach(a => {
          const raw = a.getAttribute('href');
          a.setAttribute('href', raw === '/' ? 'index.html' : raw.replace(/^\\//, ''));
        });
      }
    })();
  </script>
</body>`);
}
fs.writeFileSync('index.html', indexCode, 'utf8');
console.log('Updated index.html');

// 5. Fix forgot-password.html
let forgotCode = fs.readFileSync('forgot-password.html', 'utf8');
forgotCode = forgotCode.replace(/href="\/login\.html"/g, 'href="login.html"');
forgotCode = forgotCode.replace(/href="\/"/g, 'href="index.html"');
if (!forgotCode.includes('fixFileProtocolLinks')) {
  forgotCode = forgotCode.replace('</body>', `  <script>
    (function fixFileProtocolLinks() {
      if (window.location.protocol === 'file:') {
        document.querySelectorAll('a[href^="/"]').forEach(a => {
          const raw = a.getAttribute('href');
          a.setAttribute('href', raw === '/' ? 'index.html' : raw.replace(/^\\//, ''));
        });
      }
    })();
  </script>
</body>`);
}
fs.writeFileSync('forgot-password.html', forgotCode, 'utf8');
console.log('Updated forgot-password.html');

console.log('=== ALL FILES FIXED SUCCESSFULLY ===');
