const fs = require('fs');
const path = require('path');

console.log('=== STARTING TEST: NAVIGATION HUD MINIMIZE / EXPAND & COMPACT SIZE ===\n');

const targets = [
  path.join(__dirname, '..', 'ev-owner', 'dashboard.html'),
  path.join(__dirname, '..', 'CAR OWNERS DASHBOARD', 'chargeshare_india_find_chargers_map_listings', 'code.html'),
  path.join(__dirname, '..', 'CAR OWNERS DASHBOARD', 'chargeshare_india_ev_owner_dashboard_overview', 'code.html')
];

targets.forEach(target => {
  const content = fs.readFileSync(target, 'utf8');
  const fileLabel = `${path.basename(path.dirname(target))}/${path.basename(target)}`;

  // 1. Check compact sizing
  if (!content.includes('max-w-[340px] sm:max-w-[360px]')) {
    console.error(`FAIL: ${fileLabel} does not have compact width`);
    process.exit(1);
  }
  console.log(`✓ Check 1: ${fileLabel} has compact box width max-w-[340px] sm:max-w-[360px]`);

  // 2. Check toggle button and minimize summary
  if (!content.includes('btn-toggle-hud') || !content.includes('window.toggleNavHudMinimize')) {
    console.error(`FAIL: ${fileLabel} missing toggleNavHudMinimize button`);
    process.exit(1);
  }
  if (!content.includes('nav-minimized-summary') || !content.includes('nav-hud-body')) {
    console.error(`FAIL: ${fileLabel} missing nav-minimized-summary or nav-hud-body`);
    process.exit(1);
  }
  console.log(`✓ Check 2: ${fileLabel} has minimize/expand toggle button and collapsible body`);

  // 3. Check address truncation line-clamp-2
  if (!content.includes('line-clamp-2')) {
    console.error(`FAIL: ${fileLabel} missing line-clamp-2 on address`);
    process.exit(1);
  }
  console.log(`✓ Check 3: ${fileLabel} truncates long addresses to prevent huge box height`);
});

console.log('\n=== ALL HUD MINIMIZE & COMPACT TESTS PASSED! ===');
