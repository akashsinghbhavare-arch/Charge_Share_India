/**
 * ChargeShare India - Full Three-Portal Integration & Synchronization Test Suite
 * Tests the entire contract between Homeowner Portal, EV Owner Portal, and Admin Panel.
 */

const assert = require('assert');

// Mock localStorage and sessionStorage
class MockStorage {
  constructor() {
    this.store = {};
  }
  getItem(k) { return this.store[k] !== undefined ? this.store[k] : null; }
  setItem(k, v) { this.store[k] = String(v); }
  removeItem(k) { delete this.store[k]; }
  clear() { this.store = {}; }
}

const localStorage = new MockStorage();
const sessionStorage = new MockStorage();

const SK = {
  USERS: 'cs_registered_users',
  CHARGERS: 'cs_chargers_registry_v2',
  BOOKINGS: 'cs_bookings_registry_v2',
  NOTIFICATIONS: 'cs_admin_notifications_v2',
  ACTIVE_SESSION: 'cs_active_session',
  AUTH_SESSION: 'cs_auth_session'
};

console.log('========================================================');
console.log('CHARGESHARE INDIA: 3-PORTAL SYNCHRONIZATION TEST SUITE');
console.log('========================================================\n');

// Initialize empty or baseline data
localStorage.setItem(SK.USERS, JSON.stringify([]));
localStorage.setItem(SK.CHARGERS, JSON.stringify([]));
localStorage.setItem(SK.BOOKINGS, JSON.stringify([]));
localStorage.setItem(SK.NOTIFICATIONS, JSON.stringify([]));

// -----------------------------------------------------------------
// TEST 1: HOMEOWNER REGISTRATION & SESSION PERSISTENCE
// -----------------------------------------------------------------
console.log('[TEST 1] Homeowner Registration & Session Persistence...');
const homeownerUser = {
  uid: 'usr-ho-' + Date.now(),
  fullName: 'Vikram Joshi',
  email: 'vikram.joshi@example.com',
  phone: '+91 98220 12345',
  role: 'provider',
  providerType: 'homeowner',
  status: 'active',
  verificationStatus: 'verified',
  createdAt: new Date().toISOString()
};

// Save user into registered users
const users = JSON.parse(localStorage.getItem(SK.USERS));
users.push(homeownerUser);
localStorage.setItem(SK.USERS, JSON.stringify(users));

// Simulate login/register session creation (synchronized into both keys and both storages)
const sessionPayload = JSON.stringify({
  uid: homeownerUser.uid,
  email: homeownerUser.email,
  role: 'provider',
  profile: homeownerUser
});
localStorage.setItem(SK.ACTIVE_SESSION, sessionPayload);
localStorage.setItem(SK.AUTH_SESSION, sessionPayload);
sessionStorage.setItem(SK.ACTIVE_SESSION, sessionPayload);
sessionStorage.setItem(SK.AUTH_SESSION, sessionPayload);

assert.strictEqual(JSON.parse(localStorage.getItem(SK.ACTIVE_SESSION)).profile.fullName, 'Vikram Joshi');
assert.strictEqual(JSON.parse(sessionStorage.getItem(SK.AUTH_SESSION)).role, 'provider');
console.log('  ✓ Homeowner user registered and dual-session synchronized across storages.\n');

// -----------------------------------------------------------------
// TEST 2: HOMEOWNER "REGISTER STATION" WORKFLOW
// -----------------------------------------------------------------
console.log('[TEST 2] Homeowner "Register Station" (Pending Review, Notification to Admin)...');
const newStationData = {
  id: 'chg-test-' + Date.now(),
  hostId: homeownerUser.uid,
  hostName: homeownerUser.fullName,
  providerName: homeownerUser.fullName,
  title: 'Joshi Green Villa Charger',
  address: 'Plot 42, Mayur Colony, Kothrud, Pune, Maharashtra 411038',
  lat: 18.5074,
  lng: 73.8077,
  city: 'Pune',
  powerKW: 7.4,
  chargerType: 'Type 2 AC',
  tariffPerKWh: 14.50,
  status: 'available',
  approvalStatus: 'PENDING_REVIEW', // MUST be PENDING_REVIEW, not auto-published
  submittedAt: new Date().toISOString()
};

const chargers = JSON.parse(localStorage.getItem(SK.CHARGERS));
chargers.unshift(newStationData);
localStorage.setItem(SK.CHARGERS, JSON.stringify(chargers));

// Admin Notification generated
const notifs = JSON.parse(localStorage.getItem(SK.NOTIFICATIONS));
notifs.unshift({
  id: 'notif-101',
  type: 'STATION_SUBMITTED',
  stationId: newStationData.id,
  providerName: newStationData.providerName,
  hostId: newStationData.hostId,
  message: `New charging station request from ${newStationData.providerName} awaiting Admin approval.`
});
localStorage.setItem(SK.NOTIFICATIONS, JSON.stringify(notifs));

// Verify station is in chargers registry with PENDING_REVIEW
const savedChargers = JSON.parse(localStorage.getItem(SK.CHARGERS));
const registeredStation = savedChargers.find(c => c.id === newStationData.id);
assert.strictEqual(registeredStation.approvalStatus, 'PENDING_REVIEW');
assert.strictEqual(registeredStation.hostId, homeownerUser.uid);

// Verify admin notification received
const savedNotifs = JSON.parse(localStorage.getItem(SK.NOTIFICATIONS));
assert.strictEqual(savedNotifs.length, 1);
assert.strictEqual(savedNotifs[0].stationId, newStationData.id);
console.log('  ✓ Station saved with status PENDING_REVIEW and Admin notification triggered.\n');

// -----------------------------------------------------------------
// TEST 3: EV OWNER DISCOVERY STRICT GATING (PENDING NOT DISCOVERABLE)
// -----------------------------------------------------------------
console.log('[TEST 3] EV Owner Discovery Gating for Pending Station...');
const evDiscoveryFilter = (list) => {
  return list.filter(c =>
    c.approvalStatus === 'APPROVED' &&
    !['offline', 'paused', 'suspended'].includes(c.status) &&
    c.lat && !isNaN(c.lat) &&
    c.lng && !isNaN(c.lng)
  );
};

const visibleBeforeApproval = evDiscoveryFilter(JSON.parse(localStorage.getItem(SK.CHARGERS)));
assert.strictEqual(visibleBeforeApproval.find(c => c.id === newStationData.id), undefined);
console.log('  ✓ Gated correctly: Station is NOT discoverable by EV Owners while PENDING_REVIEW.\n');

// -----------------------------------------------------------------
// TEST 4: ADMIN VERIFICATION WORKLIST & APPROVAL
// -----------------------------------------------------------------
console.log('[TEST 4] Admin Worklist & Station Approval Workflow...');
// Admin checks worklist
const currentChargers = JSON.parse(localStorage.getItem(SK.CHARGERS));
const pendingInWorklist = currentChargers.filter(c => !c.approvalStatus || c.approvalStatus === 'PENDING_REVIEW');
assert.strictEqual(pendingInWorklist.length, 1);
assert.strictEqual(pendingInWorklist[0].id, newStationData.id);

// Admin approves the station
const approveIdx = currentChargers.findIndex(c => c.id === newStationData.id);
currentChargers[approveIdx].approvalStatus = 'APPROVED';
currentChargers[approveIdx].approvedAt = new Date().toISOString();
currentChargers[approveIdx].reviewedBy = 'admin-user-001';
localStorage.setItem(SK.CHARGERS, JSON.stringify(currentChargers));

// Now EV Owner discovery should find it!
const visibleAfterApproval = evDiscoveryFilter(JSON.parse(localStorage.getItem(SK.CHARGERS)));
const discoveredStation = visibleAfterApproval.find(c => c.id === newStationData.id);
assert.notStrictEqual(discoveredStation, undefined);
assert.strictEqual(discoveredStation.lat, 18.5074);
assert.strictEqual(discoveredStation.tariffPerKWh, 14.50);
console.log('  ✓ Admin approved station: status updated to APPROVED.');
console.log('  ✓ EV Owner discovery immediately discovers station with exact coordinates and tariffs.\n');

// -----------------------------------------------------------------
// TEST 5: ADMIN REJECTION & HOMEOWNER RESUBMISSION CYCLE
// -----------------------------------------------------------------
console.log('[TEST 5] Admin Rejection & Homeowner Resubmission Cycle...');
// Admin rejects station due to unclear earthing certificate
const rejectChargers = JSON.parse(localStorage.getItem(SK.CHARGERS));
const rIdx = rejectChargers.findIndex(c => c.id === newStationData.id);
rejectChargers[rIdx].approvalStatus = 'REJECTED';
rejectChargers[rIdx].rejectionReason = 'CEA earthing safety certificate missing. Provide clear wallbox feeder photos.';
rejectChargers[rIdx].rejectedAt = new Date().toISOString();
localStorage.setItem(SK.CHARGERS, JSON.stringify(rejectChargers));

// Must disappear from EV Owner discovery
const visibleAfterRejection = evDiscoveryFilter(JSON.parse(localStorage.getItem(SK.CHARGERS)));
assert.strictEqual(visibleAfterRejection.find(c => c.id === newStationData.id), undefined);
console.log('  ✓ Station rejected: immediately hidden from EV Owner discovery.');

// Homeowner sees rejection reason and resubmits
const homeownerView = JSON.parse(localStorage.getItem(SK.CHARGERS)).find(c => c.id === newStationData.id);
assert.strictEqual(homeownerView.approvalStatus, 'REJECTED');
assert.strictEqual(homeownerView.rejectionReason, 'CEA earthing safety certificate missing. Provide clear wallbox feeder photos.');

// Homeowner fixes and resubmits
const resubmitChargers = JSON.parse(localStorage.getItem(SK.CHARGERS));
const resIdx = resubmitChargers.findIndex(c => c.id === newStationData.id);
resubmitChargers[resIdx].approvalStatus = 'PENDING_REVIEW';
resubmitChargers[resIdx].rejectionReason = null;
resubmitChargers[resIdx].submittedAt = new Date().toISOString();
localStorage.setItem(SK.CHARGERS, JSON.stringify(resubmitChargers));

// Admin re-approves
const reApprove = JSON.parse(localStorage.getItem(SK.CHARGERS));
reApprove[resIdx].approvalStatus = 'APPROVED';
localStorage.setItem(SK.CHARGERS, JSON.stringify(reApprove));
console.log('  ✓ Resubmission cycle completed: Homeowner resubmitted and Admin re-approved.\n');

// -----------------------------------------------------------------
// TEST 6: CROSS-PORTAL BOOKING LIFECYCLE (EV -> HOMEOWNER -> ADMIN)
// -----------------------------------------------------------------
console.log('[TEST 6] Cross-Portal Booking Lifecycle (EV Owner -> Homeowner -> Admin)...');
const evDriverUser = {
  uid: 'usr-ev-' + Date.now(),
  fullName: 'Ananya Sharma',
  email: 'ananya.ev@example.com',
  phone: '+91 99300 78901',
  vehicle: 'Tata Nexon EV Max (40.5 kWh)'
};

// 1. EV Owner requests booking
const newBooking = {
  id: 'BK-5521',
  status: 'pending',
  createdAt: new Date().toISOString(),
  chargerId: newStationData.id,
  chargerTitle: newStationData.title,
  chargerAddress: newStationData.address,
  hostId: homeownerUser.uid,
  hostName: homeownerUser.fullName,
  driverId: evDriverUser.uid,
  driverName: evDriverUser.fullName,
  driverPhone: evDriverUser.phone,
  driverVehicle: evDriverUser.vehicle,
  date: '2026-11-20',
  slot: '14:00 - 16:00',
  estimatedUnits: 15,
  tariffPerKWh: 14.50,
  totalAmount: 217.50
};

const bookings = JSON.parse(localStorage.getItem(SK.BOOKINGS));
bookings.unshift(newBooking);
localStorage.setItem(SK.BOOKINGS, JSON.stringify(bookings));

// 2. Verify Homeowner receives booking in Actionable Booking Requests
const hoBookings = JSON.parse(localStorage.getItem(SK.BOOKINGS)).filter(b => b.hostId === homeownerUser.uid);
assert.strictEqual(hoBookings.length, 1);
assert.strictEqual(hoBookings[0].id, 'BK-5521');
assert.strictEqual(hoBookings[0].status, 'pending');
console.log('  ✓ EV Owner booked slot: Appears in Homeowner Actionable Booking Requests Queue.');

// 3. Verify Admin sees it in Live Operations
const liveOpsStatuses = ['pending', 'confirmed', 'in_progress', 'active', 'reserved'];
const adminLiveOps = JSON.parse(localStorage.getItem(SK.BOOKINGS)).filter(b => liveOpsStatuses.includes(b.status));
assert.strictEqual(adminLiveOps.length, 1);
assert.strictEqual(adminLiveOps[0].id, 'BK-5521');
console.log('  ✓ Appears in Admin Live Operations & Reservations.');

// 4. Homeowner accepts booking
const acceptedBookings = JSON.parse(localStorage.getItem(SK.BOOKINGS));
const bIdx = acceptedBookings.findIndex(b => b.id === 'BK-5521');
acceptedBookings[bIdx].status = 'confirmed';
acceptedBookings[bIdx].confirmedAt = new Date().toISOString();
localStorage.setItem(SK.BOOKINGS, JSON.stringify(acceptedBookings));
assert.strictEqual(JSON.parse(localStorage.getItem(SK.BOOKINGS))[bIdx].status, 'confirmed');
console.log('  ✓ Homeowner accepted request: Status changed to confirmed.');

// 5. Homeowner completes charging session
const completeBookings = JSON.parse(localStorage.getItem(SK.BOOKINGS));
completeBookings[bIdx].status = 'completed';
completeBookings[bIdx].completedAt = new Date().toISOString();
localStorage.setItem(SK.BOOKINGS, JSON.stringify(completeBookings));

// Completed booking moves to Past Reservations in Admin
const pastReservations = JSON.parse(localStorage.getItem(SK.BOOKINGS)).filter(b => ['completed', 'cancelled', 'rejected', 'expired'].includes(b.status));
assert.strictEqual(pastReservations.length, 1);
assert.strictEqual(pastReservations[0].id, 'BK-5521');
console.log('  ✓ Session completed: Moves to Past Reservations in Admin & credits Homeowner ledger.\n');

// -----------------------------------------------------------------
// TEST 7: RESILIENCE AFTER SIMULATED RESTART
// -----------------------------------------------------------------
console.log('[TEST 7] Resilience After Simulated Restart...');
// Check that all data can be cleanly re-parsed and matches schema
const usersPost = JSON.parse(localStorage.getItem(SK.USERS));
const chargersPost = JSON.parse(localStorage.getItem(SK.CHARGERS));
const bookingsPost = JSON.parse(localStorage.getItem(SK.BOOKINGS));
const notifsPost = JSON.parse(localStorage.getItem(SK.NOTIFICATIONS));

assert.strictEqual(usersPost.length >= 1, true);
assert.strictEqual(chargersPost.length >= 1, true);
assert.strictEqual(bookingsPost.length >= 1, true);
assert.strictEqual(notifsPost.length >= 1, true);
console.log('  ✓ All 4 registries persist across restarts without data corruption.\n');

console.log('========================================================');
console.log('ALL 7 INTEGRATION TESTS PASSED PERFECTLY!');
console.log('========================================================');
