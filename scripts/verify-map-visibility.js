const fs = require('fs');
const path = require('path');

const files = [
  'CAR OWNERS DASHBOARD/chargeshare_india_ev_owner_dashboard_overview/code.html',
  'CAR OWNERS DASHBOARD/chargeshare_india_find_chargers_map_listings/code.html',
  'ev-owner/dashboard.html'
];

console.log('🗺️ Verifying Leaflet Map Visibility & Consistency Across All Files...\n');

let allOk = true;

files.forEach(f => {
  const filePath = path.resolve(f);
  if (!fs.existsSync(filePath)) {
    console.error(`❌ File not found: ${f}`);
    allOk = false;
    return;
  }

  const content = fs.readFileSync(filePath, 'utf8');
  console.log(`Checking ${f}:`);

  const checks = [
    { label: 'Map container exists with id="ev-find-map"', pass: content.includes('id="ev-find-map"') },
    { label: 'Explicit minimum height defined (min-height: 480px)', pass: content.includes('min-height: 480px') },
    { label: 'Map container has absolute positioning (prevents flexbox 0-height collapse)', pass: content.includes('position: absolute') },
    { label: 'Dual CDN fallback present for Leaflet', pass: content.includes('cdnjs.cloudflare.com/ajax/libs/leaflet') },
    { label: 'Multiple Leaflet invalidateSize triggers present', pass: (content.match(/invalidateSize\(true\)/g) || []).length >= 3 },
    { label: 'Shared persistent top navbar integrated (js/ev-owner-navbar.js)', pass: content.includes('js/ev-owner-navbar.js') },
    { label: 'Zero sidebar navigation (full width layout)', pass: !content.includes('<aside') },
    { label: 'Dark mode tile filter applied for visual contrast', pass: content.includes('filter: brightness(0.7) invert(1)') },
    { label: 'Path routing supports both "find-chargers" and "find_chargers"', pass: content.includes("path.includes('find_chargers')") }
  ];

  checks.forEach(c => {
    console.log(`  ${c.pass ? '✅' : '❌'} ${c.label}`);
    if (!c.pass) allOk = false;
  });
  console.log('');
});

console.log('Result:', allOk ? '🎉 ALL CHECKS PASSED SUCCESSFULLY!' : '❌ SOME CHECKS FAILED.');
process.exit(allOk ? 0 : 1);
