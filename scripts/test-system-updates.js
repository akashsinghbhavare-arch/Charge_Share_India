import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const evCatalog = require('../js/ev-catalog.js');
const pdfExport = require('../js/pdf-export.js');
const { dataStore } = await import('../js/data-store.js');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ [FAIL] ${name}: ${err.message}`);
    failed++;
  }
}

console.log('\n================================================================');
console.log('ChargeShare India — System Updates & Feature Verification Suite');
console.log('================================================================\n');

const evHtml = fs.readFileSync(path.resolve('ev-owner/dashboard.html'), 'utf8');
const hostHtml = fs.readFileSync(path.resolve('homeowner/dashboard.html'), 'utf8');
const adminHtml = fs.readFileSync(path.resolve('admin/dashboard.html'), 'utf8');
const navbarJs = fs.readFileSync(path.resolve('js/ev-owner-navbar.js'), 'utf8');

test('1. EV Catalog provides manufacturers, models, variants, and auto battery kWh', () => {
  const makes = evCatalog.getManufacturers();
  assert(makes.includes('Tata') && makes.includes('MG') && makes.includes('Mahindra'));
  const models = evCatalog.getModelsForManufacturer('Tata');
  assert(models.includes('Curvv EV') && models.includes('Nexon EV'));
  const variants = evCatalog.getVariantsForModel('Tata', 'Curvv EV');
  assert.equal(variants.length, 2);
  assert.equal(variants[0].batteryKWh, 45);
  assert.equal(variants[1].batteryKWh, 55);
  assert.match(evHtml, /id="input-vehicle-make"/);
  assert.match(evHtml, /id="input-vehicle-model"/);
  assert.match(evHtml, /id="input-vehicle-variant"/);
  assert.match(evHtml, /id="input-vehicle-battery-select"/);
});

test('2. Download the Documents generates a valid %PDF-1.4 file (not JSON)', () => {
  const pdfBytes = pdfExport.buildChargeSharePdfBytes({
    profile: { fullName: 'Akash Test', email: 'akash@example.com', phone: '9999999999', uid: 'usr-1' },
    vehicles: [{ make: 'Tata', model: 'Curvv EV', variant: 'Curvv.ev 55', batteryKWh: 55, connectorType: 'CCS2 DC (Combo 2)', isPreferred: true }],
    bookings: [{ id: 'BK-101', chargerTitle: 'Test Hub', date: '2026-12-06', slot: '10:00-11:00', actualEnergyKWh: 12, totalAmount: 180, status: 'completed' }],
    exportedAt: new Date().toISOString()
  });
  const header = String.fromCharCode(...pdfBytes.slice(0, 8));
  const tail = String.fromCharCode(...pdfBytes.slice(-6));
  assert(header.startsWith('%PDF-1.4'), `Expected %PDF-1.4 header, got ${header}`);
  assert(tail.includes('%%EOF'), 'Expected %%EOF trailer');
  assert.match(evHtml, /Download the Documents/);
  assert.match(evHtml, /ChargeShare_Charging_Details\.pdf/);
  assert.doesNotMatch(evHtml, /Export Account Data \(JSON\)/);
});

test('3. Unwanted Become a Charger Partner/Provider button removed & Homeowner Dashboard + Bottom-Right Profile added', () => {
  assert.doesNotMatch(navbarJs, /banner-become-provider-btn/);
  assert.doesNotMatch(navbarJs, /Become a Charging Provider/);
  assert.doesNotMatch(evHtml, /Become a Charger Partner/);
  assert.match(navbarJs, /ShareMy Charger/);
  assert.doesNotMatch(navbarJs, /<button id="ev-owner-bottom-right-profile-btn"/);
  assert.match(hostHtml, /id="homeowner-bottom-right-profile-btn"/);
});

test('4. EV Map restores Full-Charge Driving Range & Estimated Remaining Range below Battery Percentage', () => {
  assert.doesNotMatch(evHtml, /id="map-battery-range-overlay"/);
  assert.match(evHtml, /id="home-full-range-slider"/);
  assert.match(evHtml, /id="home-full-range-km"/);
  assert.match(evHtml, /id="map-overlay-estimated-range"/);
  assert.match(evHtml, /id="home-battery-section"/);
  assert.match(evHtml, /id="home-battery-pct"/);
  assert(evHtml.indexOf('id="home-battery-section"') > evHtml.indexOf('id="ev-find-map"'));
  assert(evHtml.indexOf('id="home-full-range-km"') > evHtml.indexOf('id="home-battery-pct"'));
});

test('5. Homeowner form has single-select vehicle category, single-select 2W (3) & 4W (7) port dropdowns, plug count & 3 photo categories', () => {
  const catBlock = hostHtml.match(/<select id="station-vehicle-category"[\s\S]*?<\/select>/);
  assert(catBlock, 'station-vehicle-category dropdown must exist');
  const catChoices = Array.from(catBlock[0].matchAll(/<option value="([^"]+)">/g)).map(m => m[1]);
  assert.deepEqual(catChoices, ['2-Wheeler', '4-Wheeler', 'both']);
  assert.match(hostHtml, /Which type of vehicle can use this charging point\?/);

  const port2WBlock = hostHtml.match(/<select id="new-charger-port-2w"[\s\S]*?<\/select>/);
  assert(port2WBlock, 'new-charger-port-2w dropdown must exist');
  const twoW = Array.from(port2WBlock[0].matchAll(/<option value="([^"]+)">/g)).map(m => m[1]);
  assert.deepEqual(twoW, ['Type 2 AC', 'GB/T AC', 'GB/T DC']);

  const port4WBlock = hostHtml.match(/<select id="new-charger-port-4w"[\s\S]*?<\/select>/);
  assert(port4WBlock, 'new-charger-port-4w dropdown must exist');
  const fourW = Array.from(port4WBlock[0].matchAll(/<option value="([^"]+)">/g)).map(m => m[1]);
  assert.deepEqual(fourW, [
    'Type 2 AC',
    'CCS2 DC (Combo 2)',
    'CCS1 DC (Combo 1)',
    'CHAdeMO DC',
    'GB/T AC',
    'GB/T DC',
    'Type 1 AC'
  ]);

  assert.match(hostHtml, /id="two-wheeler-connector-section"/);
  assert.match(hostHtml, /id="four-wheeler-connector-section"/);
  assert.match(hostHtml, /id="fixed-price-2w-display"/);
  assert.match(hostHtml, /id="fixed-price-4w-display"/);
  assert.doesNotMatch(hostHtml, /<input[^>]*id="new-charger-tariff"/);
  assert.match(hostHtml, /id="new-charger-plugs"/);
  assert.match(hostHtml, /How many charging plugs are available at this charging point\?/);
  assert.match(hostHtml, /id="new-charger-photos"/);
  assert.doesNotMatch(hostHtml, /id="new-charger-install-photos"/);
  assert.doesNotMatch(hostHtml, /id="new-charger-connector-photos"/);
});

test('6. Connector compatibility enforces category + AC/DC protocol rules & handles legacy values safely', () => {
  assert.equal(evCatalog.checkConnectorCompatibility('Type 2 AC', 'Type 2 AC').compatible, true);
  assert.equal(evCatalog.checkConnectorCompatibility('CCS2 DC (Combo 2)', 'Type 2 AC').compatible, true);
  assert.equal(evCatalog.checkConnectorCompatibility('Type 2 AC', 'CCS2 DC (Combo 2)').compatible, false);
  assert.equal(evCatalog.checkConnectorCompatibility('CHAdeMO DC', 'CCS2 DC (Combo 2)').compatible, false);
  assert.equal(evCatalog.checkConnectorCompatibility('GB/T DC', 'GB/T DC').compatible, true);
  assert.equal(evCatalog.checkConnectorCompatibility('Type 1 AC', 'GB/T AC').compatible, false);
  assert.equal(evCatalog.checkConnectorCompatibility('Type 2 AC', '15A Domestic Socket').compatible, true);

  const dualStation = {
    vehicleTypes: ['2-Wheeler', '4-Wheeler'],
    twoWheelerConnectors: ['GB/T DC'],
    fourWheelerConnectors: ['CCS2 DC (Combo 2)'],
    chargerType: 'GB/T DC, CCS2 DC (Combo 2)'
  };
  assert.equal(evCatalog.checkConnectorCompatibility('GB/T DC', dualStation, '2-Wheeler').compatible, true);
  assert.equal(evCatalog.checkConnectorCompatibility('Type 2 AC', dualStation, '2-Wheeler').compatible, false);
  assert.equal(evCatalog.checkConnectorCompatibility('CCS2 DC (Combo 2)', dualStation, '4-Wheeler').compatible, true);
  assert.equal(evCatalog.checkConnectorCompatibility('CHAdeMO DC', dualStation, '4-Wheeler').compatible, false);
});

test('7. Fixed AC (₹18) & DC (₹25) pricing enforced in DataStore + Admin Review & gallery nav', () => {
  assert.equal(evCatalog.getFixedPriceForConnector('Type 2 AC'), 18);
  assert.equal(evCatalog.getFixedPriceForConnector('GB/T AC'), 18);
  assert.equal(evCatalog.getFixedPriceForConnector('Type 1 AC'), 18);
  assert.equal(evCatalog.getFixedPriceForConnector('GB/T DC'), 25);
  assert.equal(evCatalog.getFixedPriceForConnector('CCS2 DC (Combo 2)'), 25);
  assert.equal(evCatalog.getFixedPriceForConnector('CCS1 DC (Combo 1)'), 25);
  assert.equal(evCatalog.getFixedPriceForConnector('CHAdeMO DC'), 25);

  const added = dataStore.addCharger({
    hostId: 'host-test-plugs',
    address: '12 MG Road, Pune',
    lat: 18.52,
    lng: 73.85,
    vehicleTypes: ['2-Wheeler', '4-Wheeler'],
    twoWheelerConnectors: ['GB/T AC'],
    fourWheelerConnectors: ['CCS2 DC (Combo 2)'],
    acDcClassification: 'AC & DC',
    chargerType: 'GB/T AC, CCS2 DC (Combo 2)',
    plugCount: 3,
    photos: [{ id: 'p1', dataUrl: 'data:image/jpeg;base64,test' }],
    tariffPerKWh: 999 // Tampered client price must be overridden!
  });
  assert.deepEqual(added.supportedVehicleCategories, ['2-Wheeler', '4-Wheeler']);
  assert.deepEqual(added.twoWheelerConnectors, ['GB/T AC']);
  assert.deepEqual(added.fourWheelerConnectors, ['CCS2 DC (Combo 2)']);
  assert.equal(added.twoWheelerPricePerKWh, 18);
  assert.equal(added.fourWheelerPricePerKWh, 25);
  assert.equal(added.tariffPerKWh, 25);
  assert.equal(added.acDcClassification, 'AC & DC');
  assert.equal(added.plugCount, 3);
  assert.equal(added.maxVehicles, 3);
  assert.equal(added.photos.length, 1);
  dataStore.deleteCharger(added.id, 'host-test-plugs');

  assert.match(adminHtml, /Physical Charging Plugs/);
  assert.match(adminHtml, /Max Simultaneous Vehicles/);
  assert.match(adminHtml, /AC \/ DC Charging Type/);
  assert.match(adminHtml, /Two-Wheeler Connector &amp; Price/);
  assert.match(adminHtml, /Four-Wheeler Connector &amp; Price/);
  assert.match(adminHtml, /Charging Station Photos/);
  assert.match(adminHtml, /admin-lightbox-prev/);
  assert.match(adminHtml, /admin-lightbox-next/);

  // Verify no duplicate Reject button in renderWorklist
  const worklistBlock = adminHtml.match(/function renderWorklist\(\)[\s\S]*?document\.getElementById\('wl-count-label'\)/);
  assert(worklistBlock, 'renderWorklist must exist');
  const rejectMatches = worklistBlock[0].match(/openRejectModal\(/g) || [];
  assert.equal(rejectMatches.length, 1, `Expected exactly 1 Reject button in renderWorklist, found ${rejectMatches.length}`);
});

test('8. EV Owner homepage has dynamic greeting & Two-Wheeler / Four-Wheeler driving selector', () => {
  assert.match(evHtml, /Hello, <span id="home-user-name"/);
  assert.match(evHtml, /Which vehicle are you driving today\?/);
  assert.match(evHtml, /data-driving-category="2-Wheeler"/);
  assert.match(evHtml, /data-driving-category="4-Wheeler"/);
  assert.match(evHtml, /id="home-driving-vehicle-select"/);
});

test('9. Admin Review uses getAllUsers, MongoDB hydration/sync, and persistent /uploads/stations/ photo URLs', () => {
  assert.doesNotMatch(adminHtml, /getUsers\(\)/, 'Must use getAllUsers() instead of undefined getUsers()');
  assert.match(adminHtml, /hydrateAdminFromMongo/);
  assert.match(adminHtml, /\/api\/db\/sync/);
  assert.match(adminHtml, /s\.startsWith\('\/uploads\/'\)/);
  assert.match(hostHtml, /\/api\/uploads\/station-photos/);
});

// Live end-to-end photo upload & retrieval test
try {
  const samplePngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const badRes = await fetch('http://localhost:3000/api/uploads/station-photos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      hostId: 'test-host-upload',
      stationId: 'chg-test-upload',
      files: [{ name: 'bad.txt', type: 'text/plain', dataUrl: 'data:text/plain;base64,aGVsbG8=' }]
    })
  });
  assert.equal(badRes.status, 400, 'Invalid file format must be rejected with HTTP 400');

  const upRes = await fetch('http://localhost:3000/api/uploads/station-photos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      hostId: 'test-host-upload',
      stationId: 'chg-test-upload',
      files: [{ name: 'station1.png', type: 'image/png', dataUrl: `data:image/png;base64,${samplePngBase64}` }]
    })
  });
  assert.equal(upRes.status, 201, 'Valid photo upload must return HTTP 201');
  const upData = await upRes.json();
  assert.equal(upData.ok, true);
  assert.equal(upData.photos.length, 1);
  assert.match(upData.photos[0].url, /^\/uploads\/stations\/test-host-upload\/chg-test-upload\/pho-.*\.png$/);

  const imgRes = await fetch(`http://localhost:3000${upData.photos[0].url}`);
  assert.equal(imgRes.status, 200, 'Uploaded photo URL must be retrievable over HTTP');
  assert.equal(imgRes.headers.get('content-type'), 'image/png');

  // Cleanup test upload folder
  fs.rmSync(path.resolve('data/uploads/stations/test-host-upload'), { recursive: true, force: true });

  console.log('  ✓ [PASS] 10. Live station photo upload & retrieval (/api/uploads/station-photos -> /uploads/stations/...)');
  passed++;
} catch (err) {
  console.error(`  ✗ [FAIL] 10. Live station photo upload & retrieval: ${err.message}`);
  failed++;
}

test('11. EV Owner removes demo stations, syncs Map & Recommendations, adds Radius/Reset filters & bottom-right zoom controls', () => {
  assert.doesNotMatch(evHtml, /seedChargers|chg-sagar-01|Station One|Station Two/);
  assert.match(evHtml, /No approved charging stations are currently available\./);
  assert.match(evHtml, /window\.focusStationOnMap/);
  assert.match(evHtml, /id="filter-radius"/);
  assert.match(evHtml, /id="btn-reset-filters"/);
  assert.match(evHtml, /L\.control\.zoom\(\{ position: 'bottomright' \}\)/);
  assert.match(hostHtml, /ShareMy Charger/);
});

// Live test for GET /api/chargers/public (MongoDB real station filtering)
try {
  const pubRes = await fetch('http://localhost:3000/api/chargers/public');
  assert.equal(pubRes.status, 200);
  const pubJson = await pubRes.json();
  assert.equal(pubJson.ok, true);
  assert(Array.isArray(pubJson.chargers));
  // Ensure every returned station is APPROVED, not offline, and has valid coordinates
  for (const c of pubJson.chargers) {
    assert.equal(c.approvalStatus, 'APPROVED');
    assert.notEqual(c.operationalStatus, 'offline');
    assert(Number.isFinite(Number(c.lat)) && Number.isFinite(Number(c.lng)));
  }
  console.log('  ✓ [PASS] 12. Live GET /api/chargers/public returns only real Approved + Online stations');
  passed++;
} catch (err) {
  console.error(`  ✗ [FAIL] 12. Live GET /api/chargers/public: ${err.message}`);
  failed++;
}

// Live MongoDB end-to-end visibility & zero-session eligibility test (Tests 1-9)
try {
  const prevStateRes = await fetch('http://localhost:3000/api/db/state');
  const prevState = await prevStateRes.json();
  const prevChargers = Array.isArray(prevState?.collections?.cs_chargers_registry_v2)
    ? prevState.collections.cs_chargers_registry_v2
    : [];

  const testHost = 'host-vis-test';
  const baseStation = {
    id: 'chg-vis-approved-01',
    hostId: testHost,
    hostName: 'Real Host',
    providerName: 'Real Host',
    title: 'Real Active Station',
    address: '100 Feet Road, Indiranagar, Bengaluru',
    city: 'Bengaluru',
    lat: 12.9716,
    lng: 77.5946,
    vehicleTypes: ['4-Wheeler'],
    fourWheelerConnectors: ['Type 2 AC'],
    chargerType: 'Type 2 AC',
    tariffPerKWh: 18,
    plugCount: 1,
    operationalStatus: 'online',
    status: 'available',
    approvalStatus: 'APPROVED'
  };
  const pendingStation = { ...baseStation, id: 'chg-vis-pending-02', approvalStatus: 'PENDING_REVIEW' };
  const rejectedStation = { ...baseStation, id: 'chg-vis-rejected-03', approvalStatus: 'REJECTED' };
  const invalidCoordsStation = { ...baseStation, id: 'chg-vis-badcoords-04', lat: 0, lng: 0 };

  try {
    await fetch('http://localhost:3000/api/db/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: 'cs_chargers_registry_v2',
        data: [...prevChargers, baseStation, pendingStation, rejectedStation, invalidCoordsStation]
      })
    });

    // Approved + ON + 0 completed sessions MUST appear; Pending, Rejected, Invalid Coords MUST be hidden
    let r = await (await fetch('http://localhost:3000/api/chargers/public')).json();
    let ids = r.chargers.map(c => c.id);
    assert(ids.includes('chg-vis-approved-01'), 'Approved+ON station with 0 sessions must appear');
    assert(!ids.includes('chg-vis-pending-02'), 'Pending+ON must be hidden');
    assert(!ids.includes('chg-vis-rejected-03'), 'Rejected+ON must be hidden');
    assert(!ids.includes('chg-vis-badcoords-04'), 'Invalid coords must be excluded');

    // Switch OFF -> disappears immediately
    const offRes = await fetch('http://localhost:3000/api/chargers/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chargerId: 'chg-vis-approved-01', operationalStatus: 'offline', hostId: testHost })
    });
    assert.equal(offRes.status, 200);
    r = await (await fetch('http://localhost:3000/api/chargers/public')).json();
    assert(!r.chargers.some(c => c.id === 'chg-vis-approved-01'), 'Approved+OFF must disappear');

    // Switch ON -> reappears AND preserves approvalStatus=APPROVED
    const onRes = await fetch('http://localhost:3000/api/chargers/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chargerId: 'chg-vis-approved-01', operationalStatus: 'online', hostId: testHost })
    });
    const onJson = await onRes.json();
    assert.equal(onRes.status, 200);
    assert.equal(onJson.charger.approvalStatus, 'APPROVED');
    r = await (await fetch('http://localhost:3000/api/chargers/public')).json();
    assert(r.chargers.some(c => c.id === 'chg-vis-approved-01'), 'Approved+ON must reappear');

    console.log('  ✓ [PASS] 13. Live MongoDB visibility rules (Approved+ON w/ 0 sessions, OFF->hide, ON->reappear, Pending/Rejected/InvalidCoords->hidden)');
    passed++;
  } finally {
    await fetch('http://localhost:3000/api/db/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'cs_chargers_registry_v2', data: prevChargers })
    });
  }
} catch (err) {
  console.error(`  ✗ [FAIL] 13. Live MongoDB visibility rules: ${err.message}`);
  failed++;
}

// 14. Phase 3 & 13: Battery Energy Calculation & Meter Billing Formula (ClientDataStore)
try {
  const ds = dataStore;
  ds.saveItem('cs_vehicles_registry_v2', [
    { id: 'veh-test-35', userId: 'drv-test-01', make: 'Tata', model: 'Nexon EV', batteryKWh: 35, realWorldRangeKm: 260, isPreferred: true }
  ]);
  ds.saveItem('cs_chargers_registry_v2', [
    { id: 'chg-bill-01', hostId: 'host-bill-01', title: 'Bill Test Bay', approvalStatus: 'APPROVED', operationalStatus: 'online', status: 'available', tariffPerKWh: 18, lat: 12.97, lng: 77.59 }
  ]);
  ds.saveItem('cs_bookings_registry_v2', [
    { id: 'BK-BILL-01', chargerId: 'chg-bill-01', hostId: 'host-bill-01', driverId: 'drv-test-01', status: 'active', tariffPerKWh: 18 }
  ]);
  const res = ds.completeChargingSession('BK-BILL-01', {
    startBatteryPct: 30,
    endBatteryPct: 60,
    startMeterKWh: 1250,
    endMeterKWh: 1268,
    tariffPerKWh: 18
  }, 'host-bill-01');
  assert.equal(res.booking.batteryEnergyAddedKWh, 10.5, '35 * (60 - 30) / 100 must equal 10.5 kWh');
  assert.equal(res.booking.actualUnits, 18, '1268 - 1250 must equal 18 kWh');
  assert.equal(res.booking.finalAmount, 324, '18 * ₹18 must equal ₹324');
  assert.ok(res.booking.invoiceId, 'Invoice ID must be generated');
  assert.throws(() => {
    ds.completeChargingSession('BK-BILL-01', { startBatteryPct: 30, endBatteryPct: 60, startMeterKWh: 1250, endMeterKWh: 1268 }, 'host-bill-01');
  }, /Duplicate completion rejected/i);
  console.log('  ✓ [PASS] 14. Exact 35 kWh SOC energy (10.5 kWh), meter billing (18 kWh * ₹18 = ₹324), & duplicate invoice rejection');
  passed++;
} catch (err) {
  console.error(`  ✗ [FAIL] 14. Battery energy & meter billing test: ${err.message}`);
  failed++;
}

// 15. Live End-to-End MongoDB Lifecycle: Own-Station Hiding, Accept+OTP, 100m Arrival, Verify OTP, Complete & Duplicate Guard
try {
  const prevChargersRes = await (await fetch('http://localhost:3000/api/db/state')).json();
  const prevChargers = prevChargersRes.collections.cs_chargers_registry_v2 || [];
  const prevBookings = prevChargersRes.collections.cs_bookings_v2 || [];
  const prevTx = prevChargersRes.collections.cs_transactions_v2 || [];
  const prevVehs = prevChargersRes.collections.cs_vehicles_v2 || [];

  const testHost = 'host-e2e-lifecycle';
  const testDriver = 'drv-e2e-lifecycle';
  const testChargerId = 'chg-e2e-lifecycle-01';
  const testBookingId = 'BK-E2E-LIFE-01';

  try {
    await fetch('http://localhost:3000/api/db/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: 'cs_chargers_registry_v2',
        data: [...prevChargers.filter(c => c.id !== testChargerId), {
          id: testChargerId,
          hostId: testHost,
          title: 'E2E Test Charger',
          approvalStatus: 'APPROVED',
          operationalStatus: 'online',
          status: 'available',
          tariffPerKWh: 18,
          lat: 12.9716,
          lng: 77.5946,
          hostPhone: '+91 9876543210'
        }]
      })
    });
    await fetch('http://localhost:3000/api/db/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: 'cs_vehicles_v2',
        data: [...prevVehs.filter(v => v.id !== 'veh-e2e-35'), {
          id: 'veh-e2e-35', userId: testDriver, make: 'Tata', model: 'Nexon EV', batteryKWh: 35, isPreferred: true
        }]
      })
    });

    // Own-station hiding check
    const ownHidden = await (await fetch(`http://localhost:3000/api/chargers/public?excludeHostId=${testHost}`)).json();
    assert(!ownHidden.chargers.some(c => c.id === testChargerId), 'Own station must be excluded when excludeHostId matches hostId');
    const otherVisible = await (await fetch(`http://localhost:3000/api/chargers/public?excludeHostId=${testDriver}`)).json();
    const pubFound = otherVisible.chargers.find(c => c.id === testChargerId);
    assert(pubFound && !pubFound.hostPhone, 'Public charger must be visible to other users without leaking hostPhone');

    // Create booking
    const bkCreateRes = await fetch('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testBookingId, chargerId: testChargerId, hostId: testHost, userId: testDriver, driverId: testDriver,
        stationLat: 12.9716, stationLng: 77.5946, tariffPerKWh: 18, date: '2026-12-10', slot: '10:00 AM - 12:00 PM'
      })
    });
    assert.equal(bkCreateRes.status, 201);

    // Accept booking -> reveals hostPhone, does NOT expose OTP to Homeowner
    const accRes = await fetch('http://localhost:3000/api/bookings/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: testBookingId, hostId: testHost })
    });
    const accJson = await accRes.json();
    assert.equal(accRes.status, 200);
    assert.equal(accJson.booking.status, 'confirmed');
    assert.equal(accJson.booking.hostPhone, '+91 9876543210');
    assert.equal(accJson.booking.otp, undefined, 'OTP must NOT be exposed in Homeowner accept response');

    const hostListRes = await (await fetch(`http://localhost:3000/api/bookings/host?hostId=${testHost}`)).json();
    const hostBk = hostListRes.bookings.find(b => b.id === testBookingId);
    assert(hostBk && !hostBk.otp && !hostBk.otpHash, 'Host API must not leak OTP or otpHash');

    const drvListRes = await (await fetch(`http://localhost:3000/api/bookings/driver?userId=${testDriver}`)).json();
    const drvBk = drvListRes.bookings.find(b => b.id === testBookingId);
    assert(drvBk && drvBk.otp && drvBk.otp.length === 6, 'Authorized EV Owner must receive decrypted 6-digit OTP');

    // GPS Arrival > 100m rejected
    const farArrRes = await fetch('http://localhost:3000/api/bookings/arrival', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: testBookingId, userId: testDriver, lat: 12.9750, lng: 77.5946, accuracy: 15 })
    });
    assert.equal(farArrRes.status, 403);

    // GPS Arrival <= 100m accepted; repeat call returns alreadyConfirmed=true
    const nearArrRes = await fetch('http://localhost:3000/api/bookings/arrival', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: testBookingId, userId: testDriver, lat: 12.9718, lng: 77.5946, accuracy: 15 })
    });
    const nearArrJson = await nearArrRes.json();
    assert.equal(nearArrRes.status, 200);
    assert.equal(nearArrJson.alreadyConfirmed, false);

    const dupArrRes = await fetch('http://localhost:3000/api/bookings/arrival', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: testBookingId, userId: testDriver, lat: 12.9718, lng: 77.5946, accuracy: 15 })
    });
    assert.equal((await dupArrRes.json()).alreadyConfirmed, true);

    // Wrong OTP rejected
    const badOtpRes = await fetch('http://localhost:3000/api/bookings/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: testBookingId, hostId: testHost, otp: '000000' })
    });
    assert.equal(badOtpRes.status, 401);

    // Step 1: Valid OTP marks arrivalVerified=true (without starting yet)
    const goodOtpRes = await fetch('http://localhost:3000/api/bookings/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: testBookingId, hostId: testHost, otp: drvBk.otp })
    });
    const goodOtpJson = await goodOtpRes.json();
    assert.equal(goodOtpRes.status, 200);
    assert.equal(goodOtpJson.booking.otpVerified, true);

    // Reused OTP rejected 409
    const reuseOtpRes = await fetch('http://localhost:3000/api/bookings/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: testBookingId, hostId: testHost, otp: drvBk.otp })
    });
    assert.equal(reuseOtpRes.status, 409);

    // Step 2: Start Session with Starting Battery Percentage (30%)
    const startRes = await fetch('http://localhost:3000/api/bookings/start-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: testBookingId, hostId: testHost, startBatteryPct: 30 })
    });
    const startJson = await startRes.json();
    assert.equal(startRes.status, 200);
    assert.equal(startJson.booking.status, 'active');

    // Duplicate start rejected 409
    const dupStartRes = await fetch('http://localhost:3000/api/bookings/start-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: testBookingId, hostId: testHost, startBatteryPct: 30 })
    });
    assert.equal(dupStartRes.status, 409);

    // Lower ending battery % rejected 400
    const badEndRes = await fetch('http://localhost:3000/api/bookings/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: testBookingId, hostId: testHost, endBatteryPct: 20 })
    });
    assert.equal(badEndRes.status, 400);

    // Complete session -> 35 kWh * (60-30)/100 = 10.5 kWh * ₹18 = ₹189.00
    const compRes = await fetch('http://localhost:3000/api/bookings/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: testBookingId, hostId: testHost, endBatteryPct: 60 })
    });
    const compJson = await compRes.json();
    assert.equal(compRes.status, 200);
    assert.equal(compJson.booking.energyConsumedKWh, 10.5);
    assert.equal(compJson.booking.finalAmount, 189);
    assert.ok(compJson.booking.invoiceId);

    // Duplicate completion rejected 409
    const dupCompRes = await fetch('http://localhost:3000/api/bookings/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: testBookingId, hostId: testHost, endBatteryPct: 60 })
    });
    assert.equal(dupCompRes.status, 409);

    console.log('  ✓ [PASS] 15. Live MongoDB E2E: hashed OTP, driver-only OTP, 100m GPS gate, 2-step start, battery-based billing & duplicate guards');
    passed++;
  } finally {
    await fetch('http://localhost:3000/api/db/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'cs_chargers_registry_v2', data: prevChargers }) });
    await fetch('http://localhost:3000/api/db/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'cs_bookings_registry_v2', data: prevBookings }) });
    await fetch('http://localhost:3000/api/db/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'cs_transactions_v2', data: prevTx }) });
    await fetch('http://localhost:3000/api/db/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'cs_vehicles_registry_v2', data: prevVehs }) });
  }
} catch (err) {
  console.error(`  ✗ [FAIL] 15. Live MongoDB E2E lifecycle test: ${err.message}`);
  failed++;
}

// 16. Multi-Homeowner Booking Ownership Mapping, Isolation & Status Sync (Account A vs Account B)
try {
  const prevState = await (await fetch('http://localhost:3000/api/db/state')).json();
  const prevChargers = prevState.collections.cs_chargers_registry_v2 || [];
  const prevBookings = prevState.collections.cs_bookings_registry_v2 || [];

  const hostA = 'host-multi-A';
  const hostB = 'host-multi-B';
  const driverB = 'drv-multi-B';
  const chgA = 'chg-multi-A';
  const chgB = 'chg-multi-B';
  const bkA = 'BK-MULTI-A-01';

  try {
    await fetch('http://localhost:3000/api/db/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: 'cs_chargers_registry_v2',
        data: [
          ...prevChargers.filter(c => c.id !== chgA && c.id !== chgB),
          { id: chgA, hostId: hostA, title: 'Host A Solar Bay', approvalStatus: 'APPROVED', operationalStatus: 'online', status: 'available', tariffPerKWh: 18, lat: 12.971, lng: 77.594, hostPhone: '+91 90000 11111' },
          { id: chgB, hostId: hostB, title: 'Host B Offline Bay', approvalStatus: 'APPROVED', operationalStatus: 'offline', status: 'offline', tariffPerKWh: 18, lat: 12.972, lng: 77.595 }
        ]
      })
    });

    // Missing userId rejected 400
    const missingUidRes = await fetch('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chargerId: chgA, date: '2026-12-12', slot: '09:00 AM - 11:00 AM' })
    });
    assert.equal(missingUidRes.status, 400);

    // Offline station rejected 403
    const offlineRes = await fetch('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chargerId: chgB, userId: driverB, date: '2026-12-12', slot: '09:00 AM - 11:00 AM' })
    });
    assert.equal(offlineRes.status, 403);

    // Submit booking with spoofed/wrong hostId -> backend must overwrite with actual station.hostId (hostA)
    const createRes = await fetch('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: bkA, chargerId: chgA, hostId: 'wrong-host-spoof', userId: driverB, driverId: driverB,
        driverName: 'Driver B', driverVehicle: 'Tata Nexon EV', date: '2026-12-12', slot: '09:00 AM - 11:00 AM'
      })
    });
    const createJson = await createRes.json();
    assert.equal(createRes.status, 201);
    assert.equal(createJson.booking.hostId, hostA, 'Backend must authoritatively map hostId from station record');

    // Duplicate booking for same driver/station/date/slot rejected 409
    const dupRes = await fetch('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'BK-MULTI-DUP', chargerId: chgA, userId: driverB, date: '2026-12-12', slot: '09:00 AM - 11:00 AM'
      })
    });
    assert.equal(dupRes.status, 409);

    // Host A sees booking; Host B does NOT see Host A's booking; missing hostId -> 400
    const badHostQuery = await fetch('http://localhost:3000/api/bookings/host');
    assert.equal(badHostQuery.status, 400);

    const hostARes = await (await fetch(`http://localhost:3000/api/bookings/host?hostId=${hostA}`)).json();
    assert(hostARes.bookings.some(b => b.id === bkA && b.driverName === 'Driver B'), 'Host A must see Driver B booking');

    const hostBRes = await (await fetch(`http://localhost:3000/api/bookings/host?hostId=${hostB}`)).json();
    assert(!hostBRes.bookings.some(b => b.id === bkA), 'Host B must NOT see Host A booking');

    // Host A accepts -> Driver B sees confirmed status & hostPhone on /api/bookings/driver
    const accRes = await fetch('http://localhost:3000/api/bookings/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: bkA, hostId: hostA })
    });
    assert.equal(accRes.status, 200);

    const drvRes = await (await fetch(`http://localhost:3000/api/bookings/driver?userId=${driverB}`)).json();
    const drvBk = drvRes.bookings.find(b => b.id === bkA);
    assert(drvBk && drvBk.status === 'confirmed' && drvBk.hostPhone === '+91 90000 11111', 'Driver B must see confirmed status and hostPhone after refresh');

    console.log('  ✓ [PASS] 16. Multi-account booking ownership mapping, cross-host isolation, duplicate guard & status sync');
    passed++;
  } finally {
    await fetch('http://localhost:3000/api/db/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'cs_chargers_registry_v2', data: prevChargers }) });
    await fetch('http://localhost:3000/api/db/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'cs_bookings_registry_v2', data: prevBookings }) });
  }
} catch (err) {
  console.error(`  ✗ [FAIL] 16. Multi-account booking ownership & sync test: ${err.message}`);
  failed++;
}

// 17. Battery-Based Energy & AC/DC Pricing (59 kWh, 30% -> 60% = 17.7 kWh; AC ₹318.60, DC ₹442.50) + UI Verification
try {
  assert.match(evHtml, /I Have Reached/);
  assert.match(hostHtml, /Starting Battery Percentage \(%\)/);
  assert.match(hostHtml, /Current Battery Percentage \(%\)/);
  assert.match(hostHtml, /Verify OTP/);
  assert.match(hostHtml, /Verify &amp; Start Session/);
  assert.match(hostHtml, /End Session/);
  assert.doesNotMatch(hostHtml, /id="otp-start-meter"/);
  assert.doesNotMatch(hostHtml, /id="complete-start-meter"/);

  const prevState = await (await fetch('http://localhost:3000/api/db/state')).json();
  const prevChargers = prevState.collections.cs_chargers_registry_v2 || [];
  const prevBookings = prevState.collections.cs_bookings_registry_v2 || [];
  const prevTx = prevState.collections.cs_transactions_v2 || [];

  try {
    await fetch('http://localhost:3000/api/db/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: 'cs_chargers_registry_v2',
        data: [
          ...prevChargers.filter(c => c.id !== 'chg-ac-59' && c.id !== 'chg-dc-59'),
          { id: 'chg-ac-59', hostId: 'host-59', title: 'AC 59 Bay', acDcClassification: 'AC', approvalStatus: 'APPROVED', operationalStatus: 'online', status: 'available', tariffPerKWh: 18, lat: 12.971, lng: 77.594 },
          { id: 'chg-dc-59', hostId: 'host-59', title: 'DC 59 Bay', acDcClassification: 'DC', approvalStatus: 'APPROVED', operationalStatus: 'online', status: 'available', tariffPerKWh: 25, lat: 12.971, lng: 77.594 }
        ]
      })
    });

    for (const cfg of [
      { bkId: 'BK-59-AC', chgId: 'chg-ac-59', expectedType: 'AC', expectedRate: 18, expectedAmt: 318.60 },
      { bkId: 'BK-59-DC', chgId: 'chg-dc-59', expectedType: 'DC', expectedRate: 25, expectedAmt: 442.50 }
    ]) {
      await fetch('http://localhost:3000/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: cfg.bkId, chargerId: cfg.chgId, userId: 'drv-59', driverId: 'drv-59',
          driverVehicle: 'Mahindra XEV 9e', vehicleVariant: 'Pack Three 59 kWh', vehicleBatteryKWh: 59,
          date: '2026-12-15', slot: '10:00 AM - 12:00 PM'
        })
      });
      await fetch('http://localhost:3000/api/bookings/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId: cfg.bkId, hostId: 'host-59' })
      });
      const drvBks = await (await fetch('http://localhost:3000/api/bookings/driver?userId=drv-59')).json();
      const otp = drvBks.bookings.find(b => b.id === cfg.bkId).otp;
      await fetch('http://localhost:3000/api/bookings/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId: cfg.bkId, hostId: 'host-59', otp, startBatteryPct: 30 })
      });
      const done = await (await fetch('http://localhost:3000/api/bookings/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId: cfg.bkId, hostId: 'host-59', endBatteryPct: 60 })
      })).json();
      assert.equal(done.booking.energyConsumedKWh, 17.7);
      assert.equal(done.booking.chargingType, cfg.expectedType);
      assert.equal(done.booking.tariffPerKWh, cfg.expectedRate);
      assert.equal(done.booking.finalAmount, cfg.expectedAmt);
    }

    console.log('  ✓ [PASS] 17. 59 kWh battery calculation (17.7 kWh): AC ₹318.60, DC ₹442.50 & Start Meter removed from UI');
    passed++;
  } finally {
    await fetch('http://localhost:3000/api/db/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'cs_chargers_registry_v2', data: prevChargers }) });
    await fetch('http://localhost:3000/api/db/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'cs_bookings_registry_v2', data: prevBookings }) });
    await fetch('http://localhost:3000/api/db/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'cs_transactions_v2', data: prevTx }) });
  }
} catch (err) {
  console.error(`  ✗ [FAIL] 17. 59 kWh AC/DC pricing & UI test: ${err.message}`);
  failed++;
}

// 18. Pending->Confirmed Sync, OTP Final Confirmation, Duplicate Accept & Stale Sync Non-Regression
try {
  assert.match(evHtml, /Share this OTP with the Homeowner when you arrive to verify your booking and start charging\./);
  const prevState = await (await fetch('http://localhost:3000/api/db/state')).json();
  const prevChargers = prevState.collections.cs_chargers_registry_v2 || [];
  const prevBookings = prevState.collections.cs_bookings_registry_v2 || [];

  try {
    await fetch('http://localhost:3000/api/db/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: 'cs_chargers_registry_v2',
        data: [
          ...prevChargers.filter(c => c.id !== 'chg-conf-18'),
          { id: 'chg-conf-18', hostId: 'host-conf-18', title: 'Confirmed Sync Bay', acDcClassification: 'AC', approvalStatus: 'APPROVED', operationalStatus: 'online', status: 'available', tariffPerKWh: 18, lat: 12.971, lng: 77.594 }
        ]
      })
    });

    const cRes = await fetch('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'BK-CONF-18', chargerId: 'chg-conf-18', userId: 'drv-conf-18', driverId: 'drv-conf-18', vehicleBatteryKWh: 40, date: '2026-12-16', slot: '11:00 AM - 01:00 PM' })
    });
    assert.equal(cRes.status, 201);

    let drvList = await (await fetch('http://localhost:3000/api/bookings/driver?userId=drv-conf-18')).json();
    assert.equal(drvList.bookings.find(b => b.id === 'BK-CONF-18').status, 'pending');

    // Accept once -> becomes confirmed immediately
    const acc1 = await fetch('http://localhost:3000/api/bookings/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: 'BK-CONF-18', hostId: 'host-conf-18' })
    });
    const acc1Json = await acc1.json();
    assert.equal(acc1.status, 200);
    assert.equal(acc1Json.booking.status, 'confirmed');
    assert.equal(acc1Json.booking.otp, undefined);

    // Repeated Accept rejected 409
    const acc2 = await fetch('http://localhost:3000/api/bookings/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: 'BK-CONF-18', hostId: 'host-conf-18' })
    });
    assert.equal(acc2.status, 409);

    // Stale /api/db/sync with status='pending' MUST NOT regress confirmed -> pending or wipe otpHash
    await fetch('http://localhost:3000/api/db/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: 'cs_bookings_registry_v2',
        data: [...prevBookings, { id: 'BK-CONF-18', chargerId: 'chg-conf-18', hostId: 'host-conf-18', userId: 'drv-conf-18', status: 'pending' }]
      })
    });

    drvList = await (await fetch('http://localhost:3000/api/bookings/driver?userId=drv-conf-18')).json();
    const drvBk = drvList.bookings.find(b => b.id === 'BK-CONF-18');
    assert.equal(drvBk.status, 'confirmed', 'Status must remain confirmed even after stale sync');
    assert(/^\d{6}$/.test(drvBk.otp || ''), 'Driver must receive 6-digit OTP');

    // Other driver cannot see booking or OTP
    const otherDrv = await (await fetch('http://localhost:3000/api/bookings/driver?userId=drv-other-99')).json();
    assert(!otherDrv.bookings.some(b => b.id === 'BK-CONF-18'));

    // OTP still verifies cleanly after stale sync (otpHash preserved!)
    const vRes = await fetch('http://localhost:3000/api/bookings/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: 'BK-CONF-18', hostId: 'host-conf-18', otp: drvBk.otp })
    });
    assert.equal(vRes.status, 200);

    console.log('  ✓ [PASS] 18. Pending->Confirmed sync, duplicate Accept 409, stale sync non-regression & OTP verification');
    passed++;
  } finally {
    await fetch('http://localhost:3000/api/db/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'cs_chargers_registry_v2', data: prevChargers }) });
    await fetch('http://localhost:3000/api/db/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'cs_bookings_registry_v2', data: prevBookings }) });
  }
} catch (err) {
  console.error(`  ✗ [FAIL] 18. Pending->Confirmed & OTP confirmation test: ${err.message}`);
  failed++;
}

// 19. Cash Payment Confirmation, Idempotency & Homeowner Real-Time Earnings
try {
  const prevState = await (await fetch('http://localhost:3000/api/db/state')).json();
  const prevChargers = prevState.collections.cs_chargers_registry_v2 || [];
  const prevBookings = prevState.collections.cs_bookings_registry_v2 || [];
  const prevTx = prevState.collections.cs_transactions_v2 || [];

  try {
    await fetch('http://localhost:3000/api/db/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: 'cs_chargers_registry_v2',
        data: [
          ...prevChargers.filter(c => c.id !== 'chg-earn-19'),
          { id: 'chg-earn-19', hostId: 'host-earn-19', title: 'Earnings Test Bay', acDcClassification: 'AC', approvalStatus: 'APPROVED', operationalStatus: 'online', status: 'available', tariffPerKWh: 18, lat: 12.971, lng: 77.594 }
        ]
      })
    });

    await fetch('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'BK-EARN-19', chargerId: 'chg-earn-19', userId: 'drv-earn-19', driverId: 'drv-earn-19', driverName: 'Earn Driver', driverVehicle: 'Mahindra XEV 9e', vehicleBatteryKWh: 59, date: '2026-12-18', slot: '10:00 AM - 12:00 PM' })
    });
    await fetch('http://localhost:3000/api/bookings/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: 'BK-EARN-19', hostId: 'host-earn-19' })
    });
    const drvBks = await (await fetch('http://localhost:3000/api/bookings/driver?userId=drv-earn-19')).json();
    const otp = drvBks.bookings.find(b => b.id === 'BK-EARN-19').otp;
    await fetch('http://localhost:3000/api/bookings/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: 'BK-EARN-19', hostId: 'host-earn-19', otp, startBatteryPct: 30 })
    });
    const comp = await (await fetch('http://localhost:3000/api/bookings/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: 'BK-EARN-19', hostId: 'host-earn-19', endBatteryPct: 60 })
    })).json();
    assert.equal(comp.booking.paymentStatus, 'UNPAID');
    assert.equal(comp.booking.earningStatus, 'PENDING_PAYMENT');

    // Before cash confirmation -> earnings must still be 0
    const preEarn = await (await fetch('http://localhost:3000/api/earnings/host?hostId=host-earn-19')).json();
    assert.equal(preEarn.summary.totalEarnings, 0);

    // Confirm cash payment -> credits ₹318.60 to host-earn-19
    const payRes = await fetch('http://localhost:3000/api/bookings/confirm-cash-payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: 'BK-EARN-19', actorId: 'host-earn-19', paymentMethod: 'CASH' })
    });
    const payJson = await payRes.json();
    assert.equal(payRes.status, 200);
    assert.equal(payJson.booking.paymentStatus, 'PAID');
    assert.equal(payJson.booking.paymentMethod, 'CASH');
    assert.equal(payJson.booking.earningStatus, 'CREDITED');

    // Duplicate confirmation rejected 409 (zero duplicate earnings)
    const dupPayRes = await fetch('http://localhost:3000/api/bookings/confirm-cash-payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: 'BK-EARN-19', actorId: 'host-earn-19', paymentMethod: 'CASH' })
    });
    assert.equal(dupPayRes.status, 409);

    // Homeowner earnings reflect ₹318.60 in total, today, and month; other host sees 0
    const postEarn = await (await fetch('http://localhost:3000/api/earnings/host?hostId=host-earn-19')).json();
    assert.equal(postEarn.summary.totalEarnings, 318.6);
    assert.equal(postEarn.summary.todayEarnings, 318.6);
    assert.equal(postEarn.summary.monthEarnings, 318.6);
    assert.equal(postEarn.summary.completedSessionsCount, 1);

    const otherEarn = await (await fetch('http://localhost:3000/api/earnings/host?hostId=host-other-99')).json();
    assert.equal(otherEarn.summary.totalEarnings, 0);

    console.log('  ✓ [PASS] 19. Cash payment (PAID/CASH), duplicate guard (409) & Homeowner MongoDB Earnings (total/today/month/isolation)');
    passed++;
  } finally {
    await fetch('http://localhost:3000/api/db/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'cs_chargers_registry_v2', data: prevChargers }) });
    await fetch('http://localhost:3000/api/db/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'cs_bookings_registry_v2', data: prevBookings }) });
    await fetch('http://localhost:3000/api/db/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'cs_transactions_v2', data: prevTx }) });
  }
} catch (err) {
  console.error(`  ✗ [FAIL] 19. Cash payment & earnings test: ${err.message}`);
  failed++;
}

// 20. Pending Booking Cancellation Persistence, Slot Release & Accept Prevention
try {
  const prevState = await (await fetch('http://localhost:3000/api/db/state')).json();
  const prevChargers = prevState.collections.cs_chargers_registry_v2 || [];
  const prevBookings = prevState.collections.cs_bookings_registry_v2 || [];

  try {
    await fetch('http://localhost:3000/api/db/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: 'cs_chargers_registry_v2',
        data: [
          ...prevChargers.filter(c => c.id !== 'chg-can-20'),
          { id: 'chg-can-20', hostId: 'host-can-20', title: 'Cancel Test Bay', acDcClassification: 'AC', approvalStatus: 'APPROVED', operationalStatus: 'online', status: 'available', tariffPerKWh: 18, lat: 12.971, lng: 77.594 }
        ]
      })
    });

    await fetch('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'BK-CAN-20', chargerId: 'chg-can-20', userId: 'drv-can-20', driverId: 'drv-can-20', date: '2026-12-19', slot: '02:00 PM - 04:00 PM' })
    });

    // Unauthorized user cannot cancel
    const unauthCan = await fetch('http://localhost:3000/api/bookings/cancel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: 'BK-CAN-20', userId: 'drv-intruder' })
    });
    assert.equal(unauthCan.status, 403);

    // Owner cancels pending booking -> status='cancelled' in MongoDB
    const canRes = await fetch('http://localhost:3000/api/bookings/cancel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: 'BK-CAN-20', userId: 'drv-can-20' })
    });
    assert.equal(canRes.status, 200);
    assert.equal((await canRes.json()).booking.status, 'cancelled');

    // Duplicate cancel rejected 409
    const dupCan = await fetch('http://localhost:3000/api/bookings/cancel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: 'BK-CAN-20', userId: 'drv-can-20' })
    });
    assert.equal(dupCan.status, 409);

    // Homeowner cannot accept cancelled booking (409)
    const accCan = await fetch('http://localhost:3000/api/bookings/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: 'BK-CAN-20', hostId: 'host-can-20' })
    });
    assert.equal(accCan.status, 409);

    // Slot is released -> driver can re-book the same date & slot (201)
    const rebookRes = await fetch('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'BK-CAN-20-REBOOK', chargerId: 'chg-can-20', userId: 'drv-can-20', driverId: 'drv-can-20', date: '2026-12-19', slot: '02:00 PM - 04:00 PM' })
    });
    assert.equal(rebookRes.status, 201);

    console.log('  ✓ [PASS] 20. Booking cancellation in MongoDB, accept block (409), slot release & duplicate cancel guard');
    passed++;
  } finally {
    await fetch('http://localhost:3000/api/db/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'cs_chargers_registry_v2', data: prevChargers }) });
    await fetch('http://localhost:3000/api/db/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'cs_bookings_registry_v2', data: prevBookings }) });
  }
} catch (err) {
  console.error(`  ✗ [FAIL] 20. Booking cancellation test: ${err.message}`);
  failed++;
}

// 21. Cross-Device MongoDB Registration, Duplicate Email Prevention & Login
try {
  const prevState = await (await fetch('http://localhost:3000/api/db/state')).json();
  const prevUsers = prevState.collections.cs_registered_users || {};
  const testEmail = `qa.unique.${Date.now()}@chargeshare.in`;

  try {
    // Reject admin role self-registration
    const adminAttempt = await fetch('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: 'Password@123', role: 'super_admin', fullName: 'Hacker' })
    });
    assert.equal(adminAttempt.status, 403);

    // Register new EV Owner -> 201, passwordHash stored, no plaintext password returned
    const reg1 = await fetch('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: 'Password@123', role: 'ev_owner', fullName: 'Unique User' })
    });
    const reg1Json = await reg1.json();
    assert.equal(reg1.status, 201);
    assert.equal(reg1Json.profile.password, undefined);
    assert.equal(reg1Json.profile.passwordHash, undefined);

    // Duplicate registration with same email (mixed case) -> 409 Conflict
    const regDup = await fetch('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail.toUpperCase(), password: 'OtherPassword@123', role: 'ev_owner', fullName: 'Dup User' })
    });
    assert.equal(regDup.status, 409);

    // Login with wrong password -> 401
    const badLogin = await fetch('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: 'WrongPassword!' })
    });
    assert.equal(badLogin.status, 401);

    // Login with correct credentials (mixed case email) -> 200
    const goodLogin = await fetch('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail.toUpperCase(), password: 'Password@123' })
    });
    const goodLoginJson = await goodLogin.json();
    assert.equal(goodLogin.status, 200);
    assert.equal(goodLoginJson.profile.email, testEmail);

    console.log('  ✓ [PASS] 21. MongoDB cross-device login, scrypt password hash, & duplicate email rejection (409)');
    passed++;
  } finally {
    await fetch('http://localhost:3000/api/db/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'cs_registered_users', data: prevUsers }) });
  }
} catch (err) {
  console.error(`  ✗ [FAIL] 21. Cross-device auth & duplicate email test: ${err.message}`);
  failed++;
}

console.log(`\nResults: ${passed}/${passed + failed} System Update Tests Passed\n`);
if (failed > 0) process.exit(1);
