import { strict as assert } from 'assert';
import { readFileSync } from 'fs';
import { join } from 'path';

class LocalStorageMock {
  constructor() { this.store = {}; }
  getItem(k) { return this.store[k] !== undefined ? this.store[k] : null; }
  setItem(k, v) { this.store[k] = String(v); }
  removeItem(k) { delete this.store[k]; }
  clear() { this.store = {}; }
}
global.localStorage = new LocalStorageMock();
global.sessionStorage = new LocalStorageMock();

const { dataStore } = await import('../js/data-store.js');

const root = process.cwd();
const hostHtml = readFileSync(join(root, 'CHARGING POINT PROVIDER', 'chargeshare_india_provider_dashboard', 'code.html'), 'utf8');
const hostMirror = readFileSync(join(root, 'homeowner', 'dashboard.html'), 'utf8');
const evHtml = readFileSync(join(root, 'CAR OWNERS DASHBOARD', 'chargeshare_india_ev_owner_dashboard_overview', 'code.html'), 'utf8');
const evMirror = readFileSync(join(root, 'ev-owner', 'dashboard.html'), 'utf8');
const adminHtml = readFileSync(join(root, 'admin', 'dashboard.html'), 'utf8');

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
console.log('ChargeShare India — Homeowner Cleanup, Vehicle Type & Hourly Fee');
console.log('================================================================\n');

test('1. Homeowner compliance & verification UI elements completely removed', () => {
  const forbidden = [
    'CEA Compliant',
    'Residential Grid-Tie Readiness Status',
    'IS 17017 Safety Validated',
    'Aadhaar & Utility KYC',
    'Digital Sub-meter Ready',
    'Direct Bank Payout VPA',
    'Earth Grounding',
    'Level 2 Verified Provider'
  ];
  for (const text of forbidden) {
    assert(!hostHtml.includes(text), `Must not contain "${text}"`);
  }
});

test('2. Station registration removes Power Output (kW) & Hourly Fee and uses Vehicle Type & Charging Price (₹/kWh)', () => {
  assert(!hostHtml.includes('id="new-charger-power"'), 'Power Output input must be removed');
  assert(!hostHtml.includes('id="new-charger-hourly-fee"'), 'Hourly fee input must be removed');
  assert(hostHtml.includes('id="station-vehicle-category"'), 'Vehicle Category dropdown must exist');
  assert(hostHtml.includes('2-Wheeler') && hostHtml.includes('4-Wheeler'), 'Both 2-Wheeler and 4-Wheeler must be selectable');
  assert(hostHtml.includes('id="new-charger-tariff-summary"'), 'System fixed AC/DC pricing summary must exist');
  assert(!hostHtml.includes('id="new-charger-tariff"'), 'Editable tariff input must be removed');
});

test('3. Vehicle Type & Hourly Fee validation on backend DataStore', () => {
  assert.throws(() => {
    dataStore.addCharger({
      hostId: 'h-1',
      address: '10 MG Road, Bengaluru',
      lat: 12.9716,
      lng: 77.5946,
      vehicleTypes: [],
      hourlyFee: 50
    });
  }, /vehicle type/i);

  assert.throws(() => {
    dataStore.addCharger({
      hostId: 'h-1',
      address: '10 MG Road, Bengaluru',
      lat: 12.9716,
      lng: 77.5946,
      vehicleTypes: ['2-Wheeler'],
      hourlyFee: 0
    });
  }, /positive/i);

  assert.throws(() => {
    dataStore.addCharger({
      hostId: 'h-1',
      address: '10 MG Road, Bengaluru',
      lat: 12.9716,
      lng: 77.5946,
      vehicleTypes: ['4-Wheeler'],
      hourlyFee: -25
    });
  }, /positive/i);
});

test('4. Hourly pricing calculations (₹50x1h, ₹50x2h, ₹75x3h, ₹100x4h, fractional 1.5h)', () => {
  const cases = [
    { fee: 50, hrs: 1, expected: 50 },
    { fee: 50, hrs: 2, expected: 100 },
    { fee: 75, hrs: 3, expected: 225 },
    { fee: 100, hrs: 4, expected: 400 },
    { fee: 50, hrs: 1.5, expected: 75 }
  ];

  for (const c of cases) {
    const st = dataStore.addCharger({
      hostId: 'host-hourly-1',
      providerName: 'AKASH',
      address: '22 Indiranagar, Bengaluru',
      lat: 12.9784,
      lng: 77.6408,
      vehicleTypes: ['2-Wheeler', '4-Wheeler'],
      chargerType: 'Type 2 AC',
      hourlyFee: c.fee,
      approvalStatus: 'APPROVED'
    });
    const bk = dataStore.createBooking({
      chargerId: st.id,
      hostId: 'host-hourly-1',
      driverId: 'drv-1',
      durationHours: c.hrs,
      date: '2026-11-29',
      slot: '10:00 AM - 12:00 PM'
    });
    assert.equal(bk.pricingModel, 'hourly');
    assert.equal(bk.hourlyFee, c.fee);
    assert.equal(bk.durationHours, c.hrs);
    assert.equal(bk.totalAmount, c.expected, `₹${c.fee} x ${c.hrs}h must equal ₹${c.expected}`);
  }
});

test('5. Booking price snapshot protects existing reservations when station hourlyFee changes', () => {
  const st = dataStore.addCharger({
    hostId: 'host-snap',
    providerName: 'AKASH',
    address: '5 Koramangala, Bengaluru',
    lat: 12.9352,
    lng: 77.6245,
    vehicleTypes: ['4-Wheeler'],
    chargerType: 'Type 2 AC',
    hourlyFee: 50,
    approvalStatus: 'APPROVED'
  });

  const bk = dataStore.createBooking({
    chargerId: st.id,
    hostId: 'host-snap',
    driverId: 'drv-snap',
    durationHours: 2,
    date: '2026-11-30',
    slot: '02:00 PM - 04:00 PM'
  });
  assert.equal(bk.totalAmount, 100);

  // Host changes station hourlyFee to ₹120 AFTER booking was created
  dataStore.updateCharger(st.id, { hourlyFee: 120 }, 'host-snap');

  dataStore.acceptBooking(bk.id, 'host-snap');
  const res = dataStore.completeChargingSession(bk.id, 2, 'host-snap');
  assert.equal(res.booking.finalAmount, 100, 'Completed total must use ₹50 snapshot, not ₹120');
  assert.equal(res.transaction.platformFee, 10, '10% fee on ₹100 = ₹10');
  assert.equal(res.transaction.netEarnings, 90, '90% host payout on ₹100 = ₹90');

  const pay = dataStore.processPayment(bk.id, 'UPI');
  assert.equal(pay.booking.finalAmount, 100);
});

test('6. Vehicle type compatibility check (2-Wheeler vs 4-Wheeler)', () => {
  const twoWheelerOnlyStation = { vehicleTypes: ['2-Wheeler'], chargerType: '15A Domestic Socket' };
  const fourWheelerVeh = { vehicleType: '4-Wheeler', connectorType: '15A Socket' };
  const twoWheelerVeh = { vehicleType: '2-Wheeler', connectorType: '15A Socket' };

  assert.equal(dataStore.checkCompatibility(fourWheelerVeh, twoWheelerOnlyStation).compatible, false);
  assert.equal(dataStore.checkCompatibility(twoWheelerVeh, twoWheelerOnlyStation).compatible, true);
});

test('7. Legacy per-kWh station & booking preserved without corruption', () => {
  const legacyStation = dataStore.addCharger({
    hostId: 'host-legacy',
    address: '1 Old Road, Pune',
    lat: 18.5204,
    lng: 73.8567,
    tariffPerKWh: 14.5,
    approvalStatus: 'APPROVED'
  });
  assert.equal(legacyStation.pricingModel, 'per_kwh');
  assert.equal(legacyStation.tariffPerKWh, 14.5);
  assert.equal(legacyStation.hourlyFee, null);
});

test('8. EV Owner, Homeowner, and Admin UI updated to Hourly Fee & Vehicle Type', () => {
  assert(evHtml.includes('id="booking-duration"'));
  assert(evHtml.includes('id="filter-vehicle-type"'));
  assert(adminHtml.includes('<th>Hourly Fee</th>'));
  assert(adminHtml.includes('<th>Vehicle Type</th>'));
  assert.equal(hostHtml, hostMirror, 'homeowner/dashboard.html must be synced');
  assert.equal(evHtml, evMirror, 'ev-owner/dashboard.html must be synced');
});

console.log(`\nResults: ${passed}/${total} Hourly Pricing & Cleanup Tests Passed\n`);
if (passed !== total) process.exit(1);
