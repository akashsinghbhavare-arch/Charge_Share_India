/**
 * Test Suite: One-Time Homeowner Registration, Provider Identity & Admin Station Approval Workflow
 * ChargeShare India Sovereign Network
 */

const assert = require('assert');

// Simulate browser localStorage & sessionStorage in Node
class StorageMock {
  constructor() {
    this.store = {};
  }
  getItem(key) {
    return this.store[key] || null;
  }
  setItem(key, value) {
    this.store[key] = String(value);
  }
  removeItem(key) {
    delete this.store[key];
  }
  clear() {
    this.store = {};
  }
}

global.localStorage = new StorageMock();
global.sessionStorage = new StorageMock();
global.window = {
  addEventListener: () => {},
  dispatchEvent: () => {}
};

async function runApprovalWorkflowTests() {
  console.log('⚡ Starting Master Prompt Approval Workflow & Registration Test Suite...\n');
  let passed = 0;
  let total = 0;

  const test = (desc, fn) => {
    total++;
    try {
      fn();
      console.log(`  ✅ [PASS] ${desc}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ [FAIL] ${desc}`);
      console.error(`     Error: ${err.message}`);
    }
  };

  // Import DataStore and AuthService
  const { dataStore } = await import('../js/data-store.js');
  const { authService } = await import('../js/auth-service.js');

  // Test 1: Username & Age Validation on Registration
  test('1. Registration rejects underage applicant (< 18 years)', async () => {
    let threw = false;
    try {
      await authService.register({
        fullName: 'Minor User',
        username: 'minor_user',
        email: 'minor@example.com',
        password: 'Password123!',
        phone: '9822000000',
        role: 'homeowner',
        dob: '2015-05-10', // 11 years old
        termsAccepted: true,
        privacyAccepted: true,
        otpVerified: true
      });
    } catch (e) {
      threw = true;
      assert.match(e.message, /18 years/);
    }
    assert.strictEqual(threw, true);
  });

  // Test 2: Registration rejects duplicate username
  test('2. Registration enforces unique username across the registry', async () => {
    // Register first user
    await authService.register({
      fullName: 'Aarav Patel',
      username: 'aarav_patel',
      email: 'aarav@chargeshare.in',
      password: 'Password123!',
      phone: '9822112233',
      role: 'homeowner',
      dob: '1990-04-12',
      termsAccepted: true,
      privacyAccepted: true,
      otpVerified: true
    });

    // Attempt second user with same username
    let duplicateThrew = false;
    try {
      await authService.register({
        fullName: 'Another Aarav',
        username: 'aarav_patel',
        email: 'different@chargeshare.in',
        password: 'Password123!',
        phone: '9822445566',
        role: 'homeowner',
        dob: '1992-06-15',
        termsAccepted: true,
        privacyAccepted: true,
        otpVerified: true
      });
    } catch (e) {
      duplicateThrew = true;
      assert.match(e.message, /already taken/);
    }
    assert.strictEqual(duplicateThrew, true);
  });

  // Test 3: OTP Verification workflow
  test('3. 6-digit Email OTP request and verification workflow', () => {
    const email = 'verify.test@chargeshare.in';
    const otpResult = authService.requestEmailOtp(email);
    assert.strictEqual(otpResult.success, true);
    assert.strictEqual(otpResult.code.length, 6);

    // Invalid OTP fails
    let failedThrew = false;
    try {
      authService.verifyEmailOtp(email, '000000');
    } catch (e) {
      failedThrew = true;
    }
    assert.strictEqual(failedThrew, true);

    // Correct OTP succeeds
    const verified = authService.verifyEmailOtp(email, otpResult.code);
    assert.strictEqual(verified.success, true);
  });

  // Test 4: One-Time Homeowner Registration marks completion and records versions
  test('4. Successful Homeowner Registration records versions and sets registrationCompleted: true', async () => {
    const regResult = await authService.register({
      fullName: 'Sunita Deshmukh',
      username: 'sunita_agro',
      email: 'sunita@chargeshare.in',
      password: 'Password123!',
      phone: '9822998877',
      role: 'homeowner',
      dob: '1985-08-20',
      termsAccepted: true,
      privacyAccepted: true,
      termsVersion: 'v2.4-2026',
      otpVerified: true
    });

    assert.strictEqual(regResult.profile.registrationCompleted, true);
    assert.strictEqual(regResult.profile.termsVersion, 'v2.4-2026');
    assert.strictEqual(regResult.profile.privacyVersion, 'v2.4-2026');
    assert.ok(regResult.profile.termsAcceptedAt);
    assert.ok(regResult.profile.registrationDate);
    assert.strictEqual(regResult.profile.role, 'homeowner');
  });

  // Test 5: Station Submission sets PENDING_REVIEW and records submittedAt
  let submittedStation = null;
  test('5. Homeowner submits station with Provider Name -> status is PENDING_REVIEW', () => {
    submittedStation = dataStore.addCharger({
      hostId: 'cs-host-sunita',
      hostName: 'Sunita Deshmukh',
      providerName: 'Sunita Deshmukh',
      address: 'Plot 42, Agro Energy Corridor, Yeola, Nashik, Maharashtra',
      lat: 20.0421,
      lng: 74.4892,
      powerKW: 11,
      chargerType: 'Type 2 AC',
      tariffPerKWh: 13.50
    });

    assert.strictEqual(submittedStation.providerName, 'Sunita Deshmukh');
    assert.strictEqual(submittedStation.title, 'Sunita Deshmukh');
    assert.strictEqual(submittedStation.approvalStatus, 'PENDING_REVIEW');
    assert.ok(submittedStation.submittedAt);
    assert.strictEqual(submittedStation.approvedAt, null);
    assert.strictEqual(submittedStation.rejectedAt, null);
  });

  // Test 6: Strict EV Owner Invisibility
  test('6. EV Owners Portal discovery STRICTLY excludes PENDING_REVIEW stations', () => {
    const approvedChargers = dataStore.getApprovedChargers();
    const found = approvedChargers.find(c => c.id === submittedStation.id);
    assert.strictEqual(found, undefined, 'Pending station must NEVER appear to EV owners');
  });

  // Test 7: Admin Rejection requires reason and updates status to REJECTED
  test('7. Admin rejects station -> Requires reason, updates status to REJECTED', () => {
    // Attempt rejection without reason should fail
    let noReasonThrew = false;
    try {
      dataStore.adminRejectCharger(submittedStation.id, '', 'CS-ADM-001');
    } catch (e) {
      noReasonThrew = true;
      assert.match(e.message, /rejection reason/);
    }
    assert.strictEqual(noReasonThrew, true);

    // Reject with compliant technical reason
    const rejectionReason = 'Earthing pit impedance measured at 3.4 Ohms exceeds safety limit (max 2.0Ω). Install secondary copper plate.';
    const rejected = dataStore.adminRejectCharger(submittedStation.id, rejectionReason, 'CS-ADM-001');

    assert.strictEqual(rejected.approvalStatus, 'REJECTED');
    assert.strictEqual(rejected.rejectionReason, rejectionReason);
    assert.strictEqual(rejected.reviewedBy, 'CS-ADM-001');
    assert.ok(rejected.rejectedAt);

    // Still invisible to EV owners
    const evDiscovery = dataStore.getApprovedChargers();
    assert.strictEqual(evDiscovery.find(c => c.id === submittedStation.id), undefined);
  });

  // Test 8: Homeowner Fixes Details & Resubmits -> transitions back to PENDING_REVIEW
  test('8. Homeowner resubmits rejected station -> status transitions back to PENDING_REVIEW', () => {
    const resubmitted = dataStore.resubmitCharger(submittedStation.id, 'cs-host-sunita', {
      tariffPerKWh: 12.80,
      clearance: 'Upgraded Earthing Pit (<1.2Ω) with Certified Contractor Stamp'
    });

    assert.strictEqual(resubmitted.approvalStatus, 'PENDING_REVIEW');
    assert.strictEqual(resubmitted.rejectionReason, null);
    assert.ok(resubmitted.submittedAt);
    assert.strictEqual(resubmitted.tariffPerKWh, 12.80);

    // Still invisible until Admin approval
    assert.strictEqual(dataStore.getApprovedChargers().find(c => c.id === submittedStation.id), undefined);
  });

  // Test 9: Admin Approves Station -> status is APPROVED & approvedAt recorded
  test('9. Admin approves station -> status is APPROVED and timestamps recorded', () => {
    const approved = dataStore.adminApproveCharger(submittedStation.id, 'CS-ADM-001');

    assert.strictEqual(approved.approvalStatus, 'APPROVED');
    assert.strictEqual(approved.reviewedBy, 'CS-ADM-001');
    assert.strictEqual(approved.rejectionReason, null);
    assert.ok(approved.approvedAt);
  });

  // Test 10: EV Owner Discovery & Booking after Approval
  test('10. EV Owners Portal now discovers approved station and can book charging slot', () => {
    const approvedChargers = dataStore.getApprovedChargers();
    const discovered = approvedChargers.find(c => c.id === submittedStation.id);

    assert.ok(discovered, 'Approved station MUST be discoverable by EV drivers');
    assert.strictEqual(discovered.providerName, 'Sunita Deshmukh');
    assert.strictEqual(discovered.tariffPerKWh, 12.80);

    // EV driver creates booking
    const booking = dataStore.createBooking({
      chargerId: discovered.id,
      chargerTitle: discovered.title,
      chargerAddress: discovered.address,
      hostId: discovered.hostId,
      hostName: discovered.providerName,
      driverId: 'cs-usr-1029',
      driverName: 'Demo EV Driver',
      date: '2026-11-20',
      slot: '14:00 - 16:00',
      estimatedUnits: 25,
      totalAmount: 25 * 12.80
    });

    assert.ok(booking.id);
    assert.strictEqual(booking.status, 'pending');
    assert.strictEqual(booking.totalAmount, 320);

    // Verify homeowner sees the booking in their queue
    const hostBookings = dataStore.getBookingsByHost('cs-host-sunita');
    const matched = hostBookings.find(b => b.id === booking.id);
    assert.ok(matched, 'Host must receive real-time synced booking request');
  });

  console.log(`\n========================================`);
  console.log(`Test Results: ${passed}/${total} passed (${((passed/total)*100).toFixed(0)}%)`);
  console.log(`========================================\n`);

  if (passed !== total) {
    process.exit(1);
  }
}

runApprovalWorkflowTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
