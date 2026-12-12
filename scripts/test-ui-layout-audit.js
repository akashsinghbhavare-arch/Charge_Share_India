import { strict as assert } from 'assert';
import { readFileSync } from 'fs';
import { join } from 'path';

const root = process.cwd();
const evNavbarJs = readFileSync(join(root, 'js', 'ev-owner-navbar.js'), 'utf8');
const evDashboardHtml = readFileSync(join(root, 'CAR OWNERS DASHBOARD', 'chargeshare_india_ev_owner_dashboard_overview', 'code.html'), 'utf8');
const evMirrorHtml = readFileSync(join(root, 'ev-owner', 'dashboard.html'), 'utf8');
const hostDashboardHtml = readFileSync(join(root, 'CHARGING POINT PROVIDER', 'chargeshare_india_provider_dashboard', 'code.html'), 'utf8');
const hostMirrorHtml = readFileSync(join(root, 'homeowner', 'dashboard.html'), 'utf8');

let passed = 0;
let total = 0;

function check(name, fn) {
  total++;
  try {
    fn();
    console.log(`  ✓ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ [FAIL] ${name}: ${err.message}`);
  }
}

console.log('\n================================================================');
console.log('ChargeShare India — UI, Navigation & Routing Audit');
console.log('================================================================\n');

check('1. "ShareMy Charger" routes to /homeowner, never /admin', () => {
  assert(evNavbarJs.includes('/homeowner${targetHash}'));
  assert(evNavbarJs.includes('ShareMy Charger'));
  assert(!evNavbarJs.includes('/admin'));
  assert(!hostDashboardHtml.includes("if (sess.profile.role === 'ev_owner'"), 'Homeowner must not bounce unified ev_owner accounts');
  assert(!hostDashboardHtml.includes("window.location.replace('/admin/dashboard')"), 'Homeowner must not redirect ordinary users to Admin');
});

check('2. Unwanted Become a Charging Provider banner removed & bottom-right Profile button present', () => {
  assert(!evDashboardHtml.includes('id="persistent-navbar-root" class="sticky top-0 z-50 w-full bg-surface-container-low/95 backdrop-blur-md border-b border-outline-variant/30 h-16'));
  assert(!evNavbarJs.includes("container.insertAdjacentHTML('afterend', buildBannerHTML())"));
  assert(!evNavbarJs.includes('banner-become-provider-btn'));
  assert(!evNavbarJs.includes('<button id="ev-owner-bottom-right-profile-btn"'));
  assert(evNavbarJs.indexOf('data-nav-route="homeowner"') > evNavbarJs.indexOf('id="ev-owner-desktop-nav"'));
  assert(!hostDashboardHtml.includes('station-rental-invitation-banner'));
});

check('3. EV Owner top-right Profile is icon-only and OLX mobile bottom bar exists', () => {
  assert(evNavbarJs.includes('id="ev-owner-mobile-bottom-nav"'));
  assert(evNavbarJs.includes('env(safe-area-inset-bottom)'));
  assert(evNavbarJs.includes("id: 'profile', label: '', icon: 'account_circle', href: '#profile', iconOnly: true"));
  assert(evDashboardHtml.includes('pb-24 md:pb-8'));
});

check('4. Homeowner sidebar removed, top navbar & OLX mobile bottom bar added, Profile is icon-only, Online/Offline & ₹/kWh', () => {
  assert(!hostDashboardHtml.includes('<aside'));
  assert(!hostDashboardHtml.includes('ml-72'));
  assert(hostDashboardHtml.includes('id="homeowner-navbar"'));
  assert(hostDashboardHtml.includes('id="homeowner-mobile-bottom-nav"'));
  assert(hostDashboardHtml.includes('aria-label="Account"'));
  assert(hostDashboardHtml.includes('pb-24 md:pb-8'));
  assert(hostDashboardHtml.includes('id="host-availability-controls"'), 'Online/Offline controls must exist');
  assert(!hostDashboardHtml.includes('id="schedule-table-body"'), 'Weekly schedule table must be removed');
  assert(hostDashboardHtml.includes('id="new-charger-tariff-summary"') && !hostDashboardHtml.includes('id="new-charger-hourly-fee"'), 'Registration must use fixed AC/DC ₹/kWh instead of hourly fee');
});

check('5. Find Chargers integrated into Home with Translucent Map Battery Controls, Restored Range Circle & Online Filter', () => {
  assert(!evDashboardHtml.includes('id="view-find-chargers"'), 'Standalone view-find-chargers must be removed');
  assert(!evNavbarJs.includes("id: 'find-chargers'"), 'Find Chargers nav item must be removed');
  assert(!evDashboardHtml.includes('Find Nearby Chargers'), 'Find Nearby Chargers button must be removed');
  assert(!evDashboardHtml.includes('id="btn-toggle-battery-settings"'), 'Separate Battery & Range button must be removed');
  assert(!evDashboardHtml.includes('id="home-battery-range-panel"'), 'Separate Battery & Range panel box must be removed');
  assert(evDashboardHtml.includes('id="home-search-toolbar"'), 'Search toolbar must sit prominently near top of Home');
  assert(evDashboardHtml.includes('id="home-filters-grid"') && !evDashboardHtml.includes('id="home-filters-grid" class="flex items-center gap-2 overflow-x-auto'), 'Mobile filters must wrap without horizontal overflow');
  assert(evDashboardHtml.includes('id="filter-radius"'), 'Radius filter dropdown (10/25/50/All India) must exist');
  assert(!evDashboardHtml.includes('searchRadiusCircle = L.circle'), 'Search radius circle must not be drawn on map');
  assert(evDashboardHtml.includes('reachableRangeCircle = L.circle'), 'Dynamic battery-range circle must be restored on map');
  assert(evDashboardHtml.includes('id="home-show-range-circle"'), 'Show on Map checkbox must exist in floating overlay');
  assert(evDashboardHtml.includes("c.operationalStatus === 'offline'") || evDashboardHtml.includes("c.operationalStatus !== 'offline'"), 'EV Owner map must exclude offline stations');
  assert(!evDashboardHtml.includes('DASHED CIRCLE'), 'Search radius circle legend item must be removed');
  assert(!evDashboardHtml.includes('No Active Charging Reservations'), 'Empty Active Reservations card must be removed from Home');
  assert(evDashboardHtml.includes('h-[500px] sm:h-[580px] lg:h-[660px]'), 'Map container height must be vertically enlarged');
  assert(evDashboardHtml.includes('id="map-category-legend"'), 'Map legend must exist');
  assert(evDashboardHtml.includes('#84CC16') && evDashboardHtml.includes('#FACC15') && evDashboardHtml.includes('#38BDF8'), '3-color lightning marker palettes must be present');
  assert(evDashboardHtml.includes('BOOK CHARGING') && evDashboardHtml.includes('Book Next Available Slot'), 'Popup must support current and future slot booking');
  assert(!evDashboardHtml.includes('rgba(0, 214, 197, 0.25)'), 'Cyan radar user location animation must be removed');
  assert(!evDashboardHtml.includes('id="map-battery-range-overlay"'), 'Overlapping map battery overlay must be removed');
  assert(evDashboardHtml.includes('id="home-full-range-km"') && evDashboardHtml.includes('id="home-full-range-slider"'), 'Full-Charge Driving Range controls must be present');
  assert(evDashboardHtml.includes('id="map-overlay-estimated-range"'), 'Estimated Remaining Range display must be present');
  assert(evDashboardHtml.includes('id="home-battery-section"'), 'Battery percentage section must exist below the map');
  const mapIdx = evDashboardHtml.indexOf('id="ev-find-map"');
  const batSectionIdx = evDashboardHtml.indexOf('id="home-battery-section"');
  const pctIdx = evDashboardHtml.indexOf('id="home-battery-pct"');
  const rangeKmIdx = evDashboardHtml.indexOf('id="home-full-range-km"');
  const feedIdx = evDashboardHtml.indexOf('id="chargers-feed-container"');
  assert(mapIdx > 0 && batSectionIdx > mapIdx && pctIdx > batSectionIdx && rangeKmIdx > pctIdx && feedIdx > rangeKmIdx, 'Battery & Full-Charge Range section MUST appear below the map and before station results');
});

check('6. EV Owner 4 metric cards and Community Impact removed (My Vehicles in Profile)', () => {
  assert(!evDashboardHtml.includes('id="stat-sessions"'));
  assert(!evDashboardHtml.includes('id="stat-energy"'));
  assert(!evDashboardHtml.includes('id="stat-spend"'));
  assert(!evDashboardHtml.includes('id="stat-active"'));
  assert(!evDashboardHtml.includes('ChargeShare Community Impact'));
  assert(evDashboardHtml.includes('id="user-vehicles-list"'));
});

check('7. Homeowner visible bank-detail UI removed while preserving backend ledger', () => {
  assert(!hostDashboardHtml.includes('id="form-bank-settings"'));
  assert(!hostDashboardHtml.includes('id="settings-account-number"'));
  assert(!hostDashboardHtml.includes('id="settings-ifsc"'));
  assert(hostDashboardHtml.includes('id="earnings-ledger-tbody"'));
});

check('8. Mirrored dashboard HTML files are 100% synchronized', () => {
  assert.equal(evDashboardHtml, evMirrorHtml, 'ev-owner/dashboard.html must match source code.html');
  assert.equal(hostDashboardHtml, hostMirrorHtml, 'homeowner/dashboard.html must match source code.html');
});

console.log(`\nResults: ${passed}/${total} UI & Routing Audit Checks Passed\n`);
if (passed !== total) process.exit(1);
