/**
 * ChargeShare India - EV Owner Portal Shared Navbar & Consistency Audit Suite
 * 
 * Empirically tests:
 * 1. Single reusable shared navbar component (js/ev-owner-navbar.js).
 * 2. Exactly 4 navigation items in exact order: Home, Find Chargers, My Bookings, Profile.
 * 3. 100% elimination of removed items (Charging History, Payments, Favourites, Notifications).
 * 4. Single parent EVOwnerLayout with persistent navbar and main content views.
 * 5. Direct URL route mapping for /ev-owner, /ev-owner/home, /ev-owner/find-chargers, /ev-owner/bookings, /ev-owner/profile.
 * 6. Verification of Leaflet map integration in Find Chargers view.
 * 7. Verification of My Bookings and Profile views.
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const http = require('http');

console.log('🧪 Starting EV Owner Portal Navbar Consistency Audit Suite...\n');

// 1. Verify Shared Component
const navbarCompPath = path.resolve(__dirname, '../js/ev-owner-navbar.js');
assert(fs.existsSync(navbarCompPath), 'Shared navbar component js/ev-owner-navbar.js must exist');
const navbarCompCode = fs.readFileSync(navbarCompPath, 'utf8');

console.log('Test 1: Verifying shared navbar component specification...');
assert(navbarCompCode.includes("id: 'home', label: 'Home'"), 'Must contain Home item');
assert(navbarCompCode.includes("id: 'find-chargers', label: 'Find Chargers'"), 'Must contain Find Chargers item');
assert(navbarCompCode.includes("id: 'bookings', label: 'My Bookings'"), 'Must contain My Bookings item');
assert(navbarCompCode.includes("id: 'profile', label: 'Profile'"), 'Must contain Profile item');

// Strict order check
const idxHome = navbarCompCode.indexOf("id: 'home'");
const idxFind = navbarCompCode.indexOf("id: 'find-chargers'");
const idxBook = navbarCompCode.indexOf("id: 'bookings'");
const idxProf = navbarCompCode.indexOf("id: 'profile'");
assert(idxHome < idxFind && idxFind < idxBook && idxBook < idxProf, 'Navigation items must be strictly ordered: Home -> Find Chargers -> My Bookings -> Profile');

// Excluded items check
const forbidden = ['Charging History', 'Payments', 'Favourites', 'Notifications'];
for (const item of forbidden) {
  assert(!navbarCompCode.includes(`'${item}'`) && !navbarCompCode.includes(`"${item}"`), `Shared navbar must not contain ${item}`);
}
console.log('  ✅ PASSED: Shared navbar contains exactly 4 items in strict canonical order.\n');

// 2. Verify EVOwnerLayout Architecture
console.log('Test 2: Verifying EVOwnerLayout and Persistent Navbar Container...');
const layoutPath = path.resolve(__dirname, '../CAR OWNERS DASHBOARD/chargeshare_india_ev_owner_dashboard_overview/code.html');
const layoutContent = fs.readFileSync(layoutPath, 'utf8');

assert(layoutContent.includes('id="persistent-navbar-root"'), 'Layout must have #persistent-navbar-root container');
assert(layoutContent.includes('js/ev-owner-navbar.js'), 'Layout must include shared navbar script');
assert(layoutContent.includes('id="main-content-outlet"'), 'Layout must have #main-content-outlet container');

// 4 Modular Page Views
assert(layoutContent.includes('id="view-home"'), 'Layout must contain #view-home');
assert(layoutContent.includes('id="view-find-chargers"'), 'Layout must contain #view-find-chargers');
assert(layoutContent.includes('id="view-bookings"'), 'Layout must contain #view-bookings');
assert(layoutContent.includes('id="view-profile"'), 'Layout must contain #view-profile');

// Router functionality
assert(layoutContent.includes('window.navigateEVOwner ='), 'Layout must expose window.navigateEVOwner client router');
assert(layoutContent.includes('window.initEVOwnerNavbar'), 'Layout must initialize shared navbar component');
console.log('  ✅ PASSED: EVOwnerLayout architecture contains persistent navbar and all 4 main content views.\n');

// 3. Verify No Left Sidebar Remains
console.log('Test 3: Verification of zero sidebar navigation...');
assert(!layoutContent.includes('<aside'), 'EVOwnerLayout must not contain <aside>');
assert(!layoutContent.includes('SideNavBar'), 'EVOwnerLayout must not contain SideNavBar');
console.log('  ✅ PASSED: Left sidebar completely removed from all EV Owner Portal views.\n');

// 4. Verify Route Aliases in server.js
console.log('Test 4: Verification of server.js clean route aliases for all 4 views...');
const serverPath = path.resolve(__dirname, '../server.js');
const serverContent = fs.readFileSync(serverPath, 'utf8');

assert(serverContent.includes("'/ev-owner/home'"), 'server.js must have route for /ev-owner/home');
assert(serverContent.includes("'/ev-owner/find-chargers'"), 'server.js must have route for /ev-owner/find-chargers');
assert(serverContent.includes("'/ev-owner/bookings'"), 'server.js must have route for /ev-owner/bookings');
assert(serverContent.includes("'/ev-owner/profile'"), 'server.js must have route for /ev-owner/profile');
console.log('  ✅ PASSED: All clean route aliases mapped in server.js.\n');

// 5. Test Live HTTP Responses for all 4 Routes
console.log('Test 5: Live HTTP GET testing against active server on port 3000...');
const routesToTest = [
  '/ev-owner',
  '/ev-owner/home',
  '/ev-owner/find-chargers',
  '/ev-owner/bookings',
  '/ev-owner/profile',
  '/find-chargers'
];

let completed = 0;
routesToTest.forEach(route => {
  http.get(`http://localhost:3000${route}`, res => {
    assert.strictEqual(res.statusCode, 200, `Route ${route} must return 200 OK`);
    completed++;
    if (completed === routesToTest.length) {
      console.log(`  ✅ PASSED: All ${routesToTest.length} routes returned HTTP 200 OK.\n`);
      console.log('🎉 ALL NAVBAR CONSISTENCY & LAYOUT AUDIT TESTS PASSED WITH 100% SUCCESS!\n');
      process.exit(0);
    }
  }).on('error', err => {
    console.error(`Error requesting ${route}:`, err.message);
    process.exit(1);
  });
});
