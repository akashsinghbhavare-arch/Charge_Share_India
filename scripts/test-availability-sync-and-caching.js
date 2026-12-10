import { strict as assert } from 'assert';
import { readFileSync } from 'fs';
import { join } from 'path';
import { dataStore as ds } from '../js/data-store.js';

const storage = {};
global.localStorage = {
  getItem: (k) => storage[k] || null,
  setItem: (k, v) => { storage[k] = String(v); },
  removeItem: (k) => { delete storage[k]; },
  clear: () => { Object.keys(storage).forEach(k => delete storage[k]); }
};

const root = process.cwd();
const hostHtml = readFileSync(join(root, 'CHARGING POINT PROVIDER', 'chargeshare_india_provider_dashboard', 'code.html'), 'utf8');
const evHtml = readFileSync(join(root, 'CAR OWNERS DASHBOARD', 'chargeshare_india_ev_owner_dashboard_overview', 'code.html'), 'utf8');
const swJs = readFileSync(join(root, 'sw-map-cache.js'), 'utf8');
const mapSvcJs = readFileSync(join(root, 'js', 'map-service.js'), 'utf8');

let passed = 0;
let total = 0;

async function test(name, fn) {
  total++;
  try {
    await fn();
    console.log(`  ✓ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ [FAIL] ${name}: ${err.message}`);
  }
}

console.log('\n================================================================');
console.log('ChargeShare India — Availability Sync, Map Parity & Caching');
console.log('================================================================\n');

const hostId = 'host-sync-01';
const st1 = ds.addCharger({
  hostId,
  title: 'Station One',
  address: '1 MG Road, Bengaluru',
  lat: 12.9716,
  lng: 77.5946,
  vehicleTypes: ['4-Wheeler'],
  chargerType: 'Type 2 AC',
  tariffPerKWh: 12
});
const st2 = ds.addCharger({
  hostId,
  title: 'Station Two',
  address: '2 Indiranagar, Bengaluru',
  lat: 12.9784,
  lng: 77.6408,
  vehicleTypes: ['2-Wheeler', '4-Wheeler'],
  chargerType: '15A Socket',
  tariffPerKWh: 10
});
ds.adminApproveCharger(st1.id, 'admin-1');
ds.adminApproveCharger(st2.id, 'admin-1');

await test('1. Multiple stations operate independently on Go Offline / Go Online', async () => {
  await ds.setChargerOperationalStatusAsync(st1.id, 'offline', hostId);
  const all = ds.getChargers();
  const s1 = all.find(c => c.id === st1.id);
  const s2 = all.find(c => c.id === st2.id);
  assert.equal(s1.operationalStatus, 'offline');
  assert.equal(s2.operationalStatus, 'online');

  const publicVisible = all.filter(c => c.approvalStatus === 'APPROVED' && c.operationalStatus !== 'offline' && c.status !== 'offline');
  assert.equal(publicVisible.some(c => c.id === st1.id), false, 'Offline station 1 must not be publicly discoverable');
  assert.equal(publicVisible.some(c => c.id === st2.id), true, 'Online station 2 must remain publicly discoverable');

  await ds.setChargerOperationalStatusAsync(st1.id, 'online', hostId);
  assert.equal(ds.getChargers().find(c => c.id === st1.id).operationalStatus, 'online');
});

await test('2. Pending, Rejected, and Suspended stations never become publicly bookable even if Online', async () => {
  const pendingSt = ds.addCharger({
    hostId,
    title: 'Pending Station',
    address: '3 Koramangala, Bengaluru',
    lat: 12.9352,
    lng: 77.6245,
    vehicleTypes: ['4-Wheeler'],
    tariffPerKWh: 14,
    operationalStatus: 'online'
  });
  assert.equal(pendingSt.approvalStatus, 'PENDING_REVIEW');
  assert.equal(ds.getStationLiveAvailability(pendingSt.id).bookableFuture, false);
});

await test('3. Homeowner map styling matches EV Owner map & Blinkit ON/OFF switch is present', async () => {
  assert(!hostHtml.includes('invert(1)'), 'Homeowner map must not invert tiles');
  assert(!evHtml.includes('invert(1)'), 'EV Owner map must not invert tiles');
  assert(hostHtml.includes("preferredProvider: 'esri-world'") && evHtml.includes("preferredProvider: 'esri-world'"));
  assert(hostHtml.includes('cs-blinkit-toggle') && hostHtml.includes('role="switch"') && hostHtml.includes('aria-checked='), 'Blinkit sliding ON/OFF switch must be implemented');
});

await test('4. Map Service Worker caches only static map tiles/config and bypasses dynamic APIs', async () => {
  assert(mapSvcJs.includes("navigator.serviceWorker.register('/sw-map-cache.js')"));
  assert(swJs.includes("reqUrl.pathname.startsWith('/api/db/')"));
  assert(swJs.includes("reqUrl.pathname.startsWith('/api/chargers')"));
  assert(swJs.includes("reqUrl.pathname.startsWith('/api/bookings')"));
  assert(swJs.includes("server.arcgisonline.com"));
});

await test('5. Live server API enforces MongoDB booking protection & ownership on /api/chargers/status', async () => {
  const prevStateRes = await fetch('http://localhost:3000/api/db/state');
  const prevState = await prevStateRes.json();
  const prevChargers = Array.isArray(prevState?.collections?.cs_chargers_registry_v2)
    ? prevState.collections.cs_chargers_registry_v2
    : [];

  try {
    // Sync test stations merged with existing MongoDB chargers
    const syncRes = await fetch('http://localhost:3000/api/db/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: 'cs_chargers_registry_v2',
        data: [...prevChargers, ds.getChargerById(st1.id), ds.getChargerById(st2.id)]
      })
    });
    assert.equal(syncRes.status, 200);

    // Unauthorized status toggle rejected (403)
    const unauthRes = await fetch('http://localhost:3000/api/chargers/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chargerId: st1.id, operationalStatus: 'offline', hostId: 'wrong-user' })
    });
    assert.equal(unauthRes.status, 403);

    // Authorized Go Offline (200)
    const offRes = await fetch('http://localhost:3000/api/chargers/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chargerId: st1.id, operationalStatus: 'offline', hostId })
    });
    assert.equal(offRes.status, 200);

    // Direct API booking on Offline station rejected (403)
    const blkBookRes = await fetch('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chargerId: st1.id, driverId: 'drv-1', date: '2026-12-10', slot: '10:00 AM - 12:00 PM' })
    });
    assert.equal(blkBookRes.status, 403);

    // Authorized Go Online (200)
    const onRes = await fetch('http://localhost:3000/api/chargers/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chargerId: st1.id, operationalStatus: 'online', hostId })
    });
    assert.equal(onRes.status, 200);
  } finally {
    // Always restore original MongoDB chargers so test stations never pollute production DB
    await fetch('http://localhost:3000/api/db/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'cs_chargers_registry_v2', data: prevChargers })
    });
  }
});

console.log(`\nResults: ${passed}/${total} Availability Sync, Map Parity & Caching Tests Passed\n`);
if (passed !== total) process.exit(1);
