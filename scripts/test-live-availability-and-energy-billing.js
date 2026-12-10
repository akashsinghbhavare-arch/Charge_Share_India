import { strict as assert } from 'assert';
import { dataStore as ds } from '../js/data-store.js';

// Mock localStorage for Node execution
const storage = {};
global.localStorage = {
  getItem: (k) => storage[k] || null,
  setItem: (k, v) => { storage[k] = String(v); },
  removeItem: (k) => { delete storage[k]; },
  clear: () => { Object.keys(storage).forEach(k => delete storage[k]); }
};

let passed = 0;
let total = 0;

function test(name, fn) {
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
console.log('ChargeShare India — Live Availability & Energy kWh Billing Suite');
console.log('================================================================\n');

const hostId = 'host-avail-01';
const driverId = 'drv-avail-01';
const driver2Id = 'drv-avail-02';

const st = ds.addCharger({
  hostId,
  title: 'Community Charger 01',
  providerName: 'Test Host',
  address: '12 MG Road, Bengaluru',
  city: 'Bengaluru',
  lat: 12.9716,
  lng: 77.5946,
  vehicleTypes: ['4-Wheeler'],
  chargerType: 'Type 2 AC',
  tariffPerKWh: 12,
  hourlyFee: 50,
  maxVehicles: 1
}, hostId);
ds.adminApproveCharger(st.id, 'admin-1');

test('1. Available approved station reports Available and bookableNow=true', () => {
  const avail = ds.getStationLiveAvailability(st.id);
  assert.equal(avail.status, 'Available');
  assert.equal(avail.bookableNow, true);
  assert.equal(avail.isOccupied, false);
});

let activeBk;
test('2. Active session with known expectedEndAt reports Currently Charging & real remainingMinutes', () => {
  activeBk = ds.createBooking({
    chargerId: st.id,
    chargerTitle: st.title,
    hostId,
    driverId,
    driverName: 'Private Driver',
    date: '2026-12-01',
    slot: '06:00 PM - 08:00 PM',
    durationHours: 1,
    tariffPerKWh: 12
  });
  ds.acceptBooking(activeBk.id, hostId);
  const targetEnd = new Date(Date.now() + 18 * 60000).toISOString();
  ds.startChargingSession(activeBk.id, hostId, { startMeterKWh: 100, expectedEndAt: targetEnd });

  const avail = ds.getStationLiveAvailability(st.id);
  assert.equal(avail.status, 'Currently Charging');
  assert.equal(avail.isOccupied, true);
  assert.equal(avail.bookableNow, false);
  assert.equal(avail.bookableFuture, true);
  assert(avail.remainingMinutes >= 17 && avail.remainingMinutes <= 19, `Expected ~18 mins, got ${avail.remainingMinutes}`);
  assert.equal(avail.driverName, undefined, 'Must not expose private driver details');
});

test('3. Future slot booking succeeds on occupied station, overlapping confirmed slot is rejected', () => {
  const futureBk = ds.createBooking({
    chargerId: st.id,
    chargerTitle: st.title,
    hostId,
    driverId: driver2Id,
    date: '2026-12-01',
    slot: '08:00 PM - 10:00 PM',
    durationHours: 1,
    tariffPerKWh: 12
  });
  ds.acceptBooking(futureBk.id, hostId);
  assert.equal(ds.getBookings().find(b => b.id === futureBk.id).status, 'confirmed');

  assert.throws(() => {
    ds.createBooking({
      chargerId: st.id,
      chargerTitle: st.title,
      hostId,
      driverId: 'drv-overlap',
      date: '2026-12-01',
      slot: '08:00 PM - 10:00 PM',
      durationHours: 1,
      tariffPerKWh: 12
    });
  }, /Scheduling Conflict/);
});

test('4. Extending active session updates expectedEndAt and notifies future reservation', () => {
  const extendedEnd = new Date(Date.now() + 45 * 60000).toISOString();
  const updated = ds.extendChargingSession(activeBk.id, extendedEnd, hostId);
  assert.equal(updated.expectedEndAt, extendedEnd);
  const notifs = ds.getNotifications(driver2Id);
  assert(notifs.some(n => n.title.includes('Session Extended')), 'Impacted future booking must be notified');
});

test('5. Energy billing: 8 kWh x ₹12 = ₹96, 5 kWh x ₹10 = ₹50, 0 kWh = ₹0', () => {
  const res1 = ds.completeChargingSession(activeBk.id, { startMeterKWh: 100, endMeterKWh: 108, tariffPerKWh: 12 }, hostId);
  assert.equal(res1.booking.actualUnits, 8);
  assert.equal(res1.booking.energyCharge, 96);
  assert.equal(res1.booking.finalAmount, 96);

  const bk2 = ds.createBooking({
    chargerId: st.id, chargerTitle: st.title, hostId, driverId,
    date: '2026-12-02', slot: '10:00 AM - 12:00 PM', durationHours: 1, tariffPerKWh: 10
  });
  ds.acceptBooking(bk2.id, hostId);
  ds.startChargingSession(bk2.id, hostId, { startMeterKWh: 50 });
  const res2 = ds.completeChargingSession(bk2.id, { startMeterKWh: 50, endMeterKWh: 55, tariffPerKWh: 10 }, hostId);
  assert.equal(res2.booking.actualUnits, 5);
  assert.equal(res2.booking.finalAmount, 50);

  const bk3 = ds.createBooking({
    chargerId: st.id, chargerTitle: st.title, hostId, driverId,
    date: '2026-12-03', slot: '10:00 AM - 12:00 PM', durationHours: 1, tariffPerKWh: 12
  });
  ds.acceptBooking(bk3.id, hostId);
  ds.startChargingSession(bk3.id, hostId, { startMeterKWh: 20 });
  const res3 = ds.completeChargingSession(bk3.id, { startMeterKWh: 20, endMeterKWh: 20, tariffPerKWh: 12 }, hostId);
  assert.equal(res3.booking.actualUnits, 0);
  assert.equal(res3.booking.energyCharge, 0);
  assert.equal(res3.booking.finalAmount, 0);
});

test('6. Negative or invalid meter readings are strictly rejected', () => {
  const bkErr = ds.createBooking({
    chargerId: st.id, chargerTitle: st.title, hostId, driverId,
    date: '2026-12-04', slot: '10:00 AM - 12:00 PM', durationHours: 1, tariffPerKWh: 12
  });
  ds.acceptBooking(bkErr.id, hostId);
  ds.startChargingSession(bkErr.id, hostId, { startMeterKWh: 40 });

  assert.throws(() => {
    ds.completeChargingSession(bkErr.id, { startMeterKWh: 40, endMeterKWh: 35, tariffPerKWh: 12 }, hostId);
  }, /negative energy rejected/i);

  assert.throws(() => {
    ds.completeChargingSession(bkErr.id, { startMeterKWh: -5, endMeterKWh: 10, tariffPerKWh: 12 }, hostId);
  }, /non-negative/i);
});

test('7. Offline station via setChargerOperationalStatus enforces ownership, blocks booking, and restores online', () => {
  assert.throws(() => {
    ds.setChargerOperationalStatus(st.id, 'offline', 'unauthorized-host');
  }, /Unauthorized/);

  const off = ds.setChargerOperationalStatus(st.id, 'offline', hostId);
  assert.equal(off.operationalStatus, 'offline');
  assert.equal(off.status, 'offline');

  const avail = ds.getStationLiveAvailability(st.id);
  assert.equal(avail.status, 'Offline');
  assert.equal(avail.bookableFuture, false);
  assert.throws(() => {
    ds.createBooking({
      chargerId: st.id, chargerTitle: st.title, hostId, driverId,
      date: '2026-12-05', slot: '10:00 AM - 12:00 PM', durationHours: 1
    });
  }, /not currently eligible/);

  const on = ds.setChargerOperationalStatus(st.id, 'online', hostId);
  assert.equal(on.operationalStatus, 'online');
  assert.equal(on.status, 'available');
  assert.equal(ds.getStationLiveAvailability(st.id).status, 'Currently Charging');
});

console.log(`\nResults: ${passed}/${total} Live Availability & Energy Billing Tests Passed\n`);
if (passed !== total) process.exit(1);
