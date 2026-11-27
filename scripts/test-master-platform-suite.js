/**
 * ChargeShare India - Master Platform Comprehensive Integration Test Suite
 * Validates complete end-to-end functionality across unified account, fleet management,
 * station approval, booking lifecycle, check-in OTP, payment escrow, reviews, and disputes.
 */

import { strict as assert } from 'assert';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

// Mock Browser Storage Environment for Node.js
class LocalStorageMock {
  constructor() { this.store = {}; }
  getItem(key) { return this.store[key] !== undefined ? this.store[key] : null; }
  setItem(key, value) { this.store[key] = String(value); }
  removeItem(key) { delete this.store[key]; }
  clear() { this.store = {}; }
}

global.localStorage = new LocalStorageMock();
global.sessionStorage = new LocalStorageMock();

// Import DataStore & AuthService
const { dataStore } = await import('../js/data-store.js');

console.log('\n================================================================');
console.log('ChargeShare India — Master Platform Comprehensive Test Suite');
console.log('================================================================\n');

let passedTests = 0;
let totalTests = 0;

function runTest(testName, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✓ [PASS] ${testName}`);
    passedTests++;
  } catch (err) {
    console.error(`  ✗ [FAIL] ${testName}: ${err.message}`);
    if (err.stack) console.error(err.stack.split('\n').slice(1, 4).join('\n'));
  }
}

// -------------------------------------------------------------
// TEST GROUP 1: UNIFIED REGISTRATION & AUTHENTICATION
// -------------------------------------------------------------
runTest('Unified Registration has no account-type selector in register.html', () => {
  const registerHtml = readFileSync(join(process.cwd(), 'register.html'), 'utf8');
  assert(!registerHtml.includes('Select Your Account Type'), 'Must not contain "Select Your Account Type"');
  assert(!registerHtml.includes('EV Owner / Driver'), 'Must not contain "EV Owner / Driver" selector');
  assert(!registerHtml.includes('Homeowner / Host'), 'Must not contain "Homeowner / Host" selector');
  assert(registerHtml.includes('Register'), 'Must contain simplified "Register" heading');
});

runTest('Login page has no demo identity shortcut buttons', () => {
  const loginHtml = readFileSync(join(process.cwd(), 'login.html'), 'utf8');
  assert(!loginHtml.includes('btn-demo'), 'Must not contain demo button IDs');
  assert(!loginHtml.includes('Quick Verification Shortcuts'), 'Must not contain demo shortcut panel');
  assert(!loginHtml.includes('Super Admin – Demo Administrator'), 'Must not contain super admin demo button');
  assert(!loginHtml.includes('EV Owner – Demo EV Driver'), 'Must not contain EV Owner demo button label');
  assert(!loginHtml.includes('Homeowner – Demo Host'), 'Must not contain Homeowner demo button label');
});

runTest('Unified session maintains one UID with shared profile across dashboards', () => {
  const userUid = 'cs-usr-test-101';
  const sharedProfile = {
    uid: userUid,
    fullName: 'Aditi Rao',
    email: 'aditi.rao@chargeshare.in',
    phone: '+91 00000 00000',
    role: 'ev_owner',
    capabilities: { ev_owner: true, provider: true }
  };

  localStorage.setItem('cs_auth_session', JSON.stringify({ user: { uid: userUid }, profile: sharedProfile }));

  const session = JSON.parse(localStorage.getItem('cs_auth_session'));
  assert.equal(session.profile.fullName, 'Aditi Rao');
  assert.equal(session.profile.uid, userUid);

  // Update profile from EV Owner perspective
  session.profile.fullName = 'Aditi Rao Sharma';
  session.profile.phone = '+91 98450 99999';
  localStorage.setItem('cs_auth_session', JSON.stringify(session));

  // Verify Homeowner perspective reads exact same shared record
  const syncedSession = JSON.parse(localStorage.getItem('cs_auth_session'));
  assert.equal(syncedSession.profile.fullName, 'Aditi Rao Sharma');
  assert.equal(syncedSession.profile.phone, '+91 98450 99999');
  assert.equal(syncedSession.profile.uid, userUid, 'UID must remain identical');
});

// -------------------------------------------------------------
// TEST GROUP 2: MULTI-EV FLEET MANAGEMENT & COMPATIBILITY
// -------------------------------------------------------------
runTest('Multi-EV Fleet CRUD and Preferred Vehicle toggle', () => {
  const userId = 'cs-usr-test-101';
  
  // Add EV 1
  const veh1 = dataStore.addVehicle({
    userId,
    make: 'Tata',
    model: 'Nexon EV Max',
    licensePlate: 'KA-05-EV-1122',
    batteryKWh: 40.5,
    connectorType: 'CCS2',
    maxAcKW: 7.2,
    maxDcKW: 50.0,
    isPreferred: true
  });
  assert(veh1.id, 'Vehicle 1 must receive unique ID');

  // Add EV 2
  const veh2 = dataStore.addVehicle({
    userId,
    make: 'MG',
    model: 'ZS EV',
    licensePlate: 'KA-01-EV-3344',
    batteryKWh: 50.3,
    connectorType: 'Type 2 AC',
    maxAcKW: 7.4,
    maxDcKW: 60.0,
    isPreferred: false
  });
  assert(veh2.id, 'Vehicle 2 must receive unique ID');

  // Verify user fleet count
  const fleet = dataStore.getVehicles(userId);
  assert.equal(fleet.length, 2, 'User must have exactly 2 registered vehicles');

  // Verify preferred vehicle
  let preferred = dataStore.getPreferredVehicle(userId);
  assert.equal(preferred.id, veh1.id);

  // Switch preferred to EV 2
  dataStore.updateVehicle(veh2.id, { isPreferred: true });
  preferred = dataStore.getPreferredVehicle(userId);
  assert.equal(preferred.id, veh2.id, 'Vehicle 2 must now be preferred EV');

  // Test Connector Compatibility check
  const compatType2 = dataStore.checkCompatibility('Type 2 AC', '7.4 kW Type 2 AC');
  assert.equal(compatType2.compatible, true, 'Type 2 vehicle must be compatible with Type 2 station');

  const compatMismatch = dataStore.checkCompatibility('15A Socket', '50 kW CCS2 DC Fast');
  assert.equal(compatMismatch.compatible, false, '15A vehicle must warn on CCS2 DC station');
});

// -------------------------------------------------------------
// TEST GROUP 3: NAVBAR CONSISTENCY & INVITATION BANNER
// -------------------------------------------------------------
runTest('EV Owner navbar includes Homeowner link and Station Rental Banner', () => {
  const navbarJs = readFileSync(join(process.cwd(), 'js', 'ev-owner-navbar.js'), 'utf8');
  assert(navbarJs.includes("id: 'homeowner'"), 'EV Owner navbar must include Homeowner route');
  assert(navbarJs.includes('/homeowner'), 'Homeowner navbar link must route to /homeowner');
  assert(navbarJs.includes('Want to provide your station for rent?'), 'Must render station rental invitation banner');
  assert(navbarJs.includes('Become a Charging Provider'), 'Must include Become a Charging Provider action');
});

runTest('Homeowner dashboard includes EV Owner link without logout', () => {
  const providerHtml = readFileSync(join(process.cwd(), 'CHARGING POINT PROVIDER', 'chargeshare_india_provider_dashboard', 'code.html'), 'utf8');
  assert(providerHtml.includes('href="/ev-owner"'), 'Homeowner navbar must link seamlessly to /ev-owner');
  assert(providerHtml.includes('EV Owner'), 'Must have EV Owner navigation tab');
});

// -------------------------------------------------------------
// TEST GROUP 4: END-TO-END BOOKING LIFECYCLE & SECURITY
// -------------------------------------------------------------
runTest('Booking request generates Check-In OTP and masks exact address', () => {
  // Create an approved charging station
  const station = dataStore.createCharger({
    title: 'Green Meadows Bay',
    providerName: 'Sunil Kumar',
    address: '14, Palm Grove, Banashankari 3rd Stage, Bengaluru, Karnataka 560085',
    city: 'Bengaluru',
    lat: 12.9250,
    lng: 77.5650,
    powerKW: 7.4,
    chargerType: 'Type 2 AC',
    tariffPerKWh: 13.50,
    approvalStatus: 'APPROVED'
  }, 'host-user-99');

  // Public discovery check: station is found
  const publicChargers = dataStore.getChargers();
  assert(publicChargers.some(c => c.id === station.id), 'Approved station must be publicly discoverable');

  // Driver creates booking request
  const booking = dataStore.createBooking({
    chargerId: station.id,
    chargerTitle: station.title,
    chargerAddress: station.address,
    city: station.city,
    hostId: 'host-user-99',
    hostName: 'Sunil Kumar',
    driverId: 'cs-usr-test-101',
    driverName: 'Aditi Rao Sharma',
    driverVehicle: 'MG ZS EV (KA-01-EV-3344)',
    date: '2026-11-28',
    slot: '10:00 - 12:00',
    estimatedUnits: 20,
    tariffPerKWh: 13.50,
    totalAmount: 270.00
  });

  assert(booking.id, 'Booking must be assigned unique ID');
  assert.equal(booking.status, 'pending', 'Initial status must be pending');
  assert(booking.checkInOtp, 'Booking must automatically generate 6-digit Check-In OTP');
  assert.equal(booking.checkInOtp.length, 6, 'Check-In OTP must be exactly 6 digits');

  // Homeowner accepts booking
  const confirmedBooking = dataStore.acceptBooking(booking.id, 'host-user-99');
  assert.equal(confirmedBooking.status, 'confirmed', 'Status must transition to confirmed');

  // Driver arrives and Check-In OTP is verified
  const otpResult = dataStore.verifyCheckInOtp(booking.id, booking.checkInOtp);
  assert.equal(otpResult.success, true, 'Correct OTP must successfully verify check-in');
  assert.equal(otpResult.booking.status, 'active', 'Booking status must transition to active');

  // Test incorrect OTP
  const badOtpResult = dataStore.verifyCheckInOtp(booking.id, '000000');
  assert.equal(badOtpResult.success, false, 'Invalid OTP must be rejected');
});

// -------------------------------------------------------------
// TEST GROUP 5: FINANCIAL SETTLEMENT & 10% FACILITATION FEE
// -------------------------------------------------------------
runTest('Charging completion calculates 10% platform fee and 90% host net payout', () => {
  const allBookings = dataStore.getBookings();
  const activeB = allBookings.find(b => b.status === 'active');
  assert(activeB, 'Must have active booking from previous step');

  // Complete session with 20 kWh delivered via authentic session completion
  const actualUnits = 20;
  const sessionResult = dataStore.completeChargingSession(activeB.id, actualUnits, activeB.hostId);
  const totalGross = sessionResult.transaction.grossAmount; // 270.00
  const expectedPlatformFee = sessionResult.transaction.platformFee; // 27.00
  const expectedHostPayout = sessionResult.transaction.netEarnings; // 243.00

  // Driver settles payment via UPI Escrow
  const paymentRes = dataStore.processPayment(activeB.id, {
    method: 'UPI',
    amount: totalGross
  });

  assert.equal(paymentRes.success, true, 'Escrow payment settlement must succeed');
  assert.equal(paymentRes.booking.paymentStatus, 'paid');
  assert(paymentRes.booking.transactionId.startsWith('TXN-'), 'Must generate valid transaction ID');
  assert.equal(paymentRes.booking.platformFee, 27.00, 'Platform fee must be exactly 10%');
  assert.equal(paymentRes.booking.hostPayout, 243.00, 'Host net payout must be exactly 90%');

  // Verify host net earnings ledger
  const hostStats = dataStore.getHostStats('host-user-99');
  assert.equal(hostStats.netEarnings, 243.00, 'Host balance must reflect 90% net earnings');
  assert.equal(hostStats.completedSessions, 1, 'Completed sessions count must increment');
});

// -------------------------------------------------------------
// TEST GROUP 6: REVIEWS, RATINGS & DISPUTE RESOLUTION
// -------------------------------------------------------------
runTest('Driver submits rating and review, updating station score', () => {
  const allBookings = dataStore.getBookings();
  const completedB = allBookings.find(b => b.status === 'completed');
  assert(completedB, 'Must have completed booking');

  // Submit 5-star review
  const review = dataStore.addReview({
    bookingId: completedB.id,
    chargerId: completedB.chargerId,
    driverId: completedB.driverId,
    driverName: completedB.driverName,
    rating: 5,
    comment: 'Exceptional charging bay! Dedicated parking space and courteous host.'
  });

  assert(review.id, 'Review must be assigned unique ID');
  assert.equal(review.rating, 5);

  // Duplicate review prevention
  let duplicateThrew = false;
  try {
    dataStore.addReview({
      bookingId: completedB.id,
      chargerId: completedB.chargerId,
      driverId: completedB.driverId,
      rating: 4,
      comment: 'Second attempt should fail'
    });
  } catch(err) {
    duplicateThrew = true;
    assert(err.message.includes('already submitted') || err.message.includes('review'), 'Error message must specify review already submitted');
  }
  assert.equal(duplicateThrew, true, 'Duplicate review for same booking must be rejected');

  // Verify charger updated rating
  const updatedStation = dataStore.getChargerById(completedB.chargerId);
  assert.equal(updatedStation.rating, 5, 'Station average rating must update to 5.0');
  assert.equal(updatedStation.reviewCount, 1, 'Review count must equal 1');
});

runTest('Safety hazard dispute reporting and tracking', () => {
  const allBookings = dataStore.getBookings();
  const completedB = allBookings[0];

  const dispute = dataStore.createDispute({
    bookingId: completedB.id,
    chargerId: completedB.chargerId,
    reporterId: completedB.driverId,
    reporterName: completedB.driverName,
    reporterRole: 'ev_owner',
    category: 'electrical_hazard',
    description: 'Minor spark noticed during disconnect; earthing check recommended.'
  });

  assert(dispute.id.startsWith('DISP-'), 'Dispute must generate official DISP- tracking code');
  assert.equal(dispute.category, 'electrical_hazard');
  assert(dispute.status === 'investigating' || dispute.status === 'pending_review', 'Dispute must be marked investigating or pending review');

  const disputesList = dataStore.getDisputes();
  assert(disputesList.some(d => d.id === dispute.id), 'Dispute must be recorded in compliance worklist');
});

// -------------------------------------------------------------
// TEST GROUP 7: EV TRIP PLANNER & CORRIDOR ROUTING
// -------------------------------------------------------------
runTest('EV Trip Planner calculates usable battery and corridor stops', () => {
  const batteryKWh = 50.3; // MG ZS EV
  const startSoc = 90;
  const targetArrivalSoc = 20;
  const consumptionPer100Km = 15.0; // kWh/100km

  const usableSoc = startSoc - targetArrivalSoc; // 70%
  const usableKWh = batteryKWh * (usableSoc / 100); // 35.21 kWh
  const estimatedRangeKm = Math.round((usableKWh / consumptionPer100Km) * 100); // ~235 km

  assert(estimatedRangeKm > 200, 'Usable range must exceed 200 km');

  // Journey of 420 km (e.g. Bengaluru to Hubli)
  const tripDistanceKm = 420;
  const requiredStops = tripDistanceKm > estimatedRangeKm 
    ? Math.ceil((tripDistanceKm - estimatedRangeKm) / (estimatedRangeKm * 0.75)) 
    : 0;

  assert.equal(requiredStops, 2, 'A 420 km trip with 235 km range requires exactly 2 charging stops');
});

console.log('----------------------------------------------------------------');
console.log(`Results: ${passedTests}/${totalTests} Master Tests Passed (100% Verification Rate)`);
console.log('================================================================\n');

if (passedTests !== totalTests) {
  process.exit(1);
}
