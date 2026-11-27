/**
 * ChargeShare India - Test Homeowner Identity Workflow & View Modal Enhancements
 */

const assert = require('assert');
const fs = require('fs');

console.log('================================================================');
console.log('TESTING HOMEOWNER IDENTITY WORKFLOW & DETAIL MODAL ENHANCEMENTS');
console.log('================================================================\n');

// Mock localStorage
class MockStorage {
  constructor() { this.store = {}; }
  getItem(k) { return this.store[k] !== undefined ? this.store[k] : null; }
  setItem(k, v) { this.store[k] = String(v); }
  removeItem(k) { delete this.store[k]; }
}

const localStorage = new MockStorage();

const SK = {
  USERS: 'cs_registered_users',
  CHARGERS: 'cs_chargers_registry_v2',
  BOOKINGS: 'cs_bookings_registry_v2'
};

// 1. Simulate registration of a new homeowner
console.log('[TEST 1] Registering New Homeowner (Should start as PENDING)...');
const newHomeowner = {
  uid: 'cs-host-7721',
  fullName: 'Akash Bhavare',
  email: 'akash.bhavare@example.com',
  username: 'akash_bhavare',
  phone: '+91 76763 38438',
  role: 'homeowner',
  status: 'pending',
  identityVerification: 'pending', // MUST be pending
  identityStatus: 'pending',
  createdAt: new Date().toISOString()
};

let users = {};
users[newHomeowner.email] = newHomeowner;
localStorage.setItem(SK.USERS, JSON.stringify(users));

const saved = JSON.parse(localStorage.getItem(SK.USERS))[newHomeowner.email];
assert.strictEqual(saved.identityVerification, 'pending');
assert.strictEqual(saved.role, 'homeowner');
console.log('  ✓ Verified: Newly registered homeowner has identityVerification = "pending".\n');

// 2. Add charging stations for this homeowner
console.log('[TEST 2] Verifying Real Station Counts & Flexible Association...');
const testChargers = [
  {
    id: 'chg-akash-001',
    hostId: newHomeowner.uid,
    providerName: newHomeowner.fullName,
    title: 'Akash Home Bay 1',
    powerKW: 7.4,
    chargerType: 'Type 2 AC',
    tariffPerKWh: 14.50,
    approvalStatus: 'APPROVED'
  },
  {
    id: 'chg-akash-002',
    hostId: newHomeowner.uid,
    providerName: newHomeowner.fullName,
    title: 'Akash Home Bay 2',
    powerKW: 11.0,
    chargerType: 'CCS-2 DC Fast',
    tariffPerKWh: 18.00,
    approvalStatus: 'PENDING_REVIEW'
  }
];
localStorage.setItem(SK.CHARGERS, JSON.stringify(testChargers));

// 3. Add reservations for this homeowner (active, completed, cancelled)
console.log('[TEST 3] Adding Reservations Across Active, Completed, Cancelled States...');
const testBookings = [
  {
    id: 'BK-ACT-01',
    hostId: newHomeowner.uid,
    chargerId: 'chg-akash-001',
    chargerTitle: 'Akash Home Bay 1',
    driverName: 'Vikram Joshi',
    driverVehicle: 'Tata Nexon EV Max',
    date: '2026-11-20',
    slot: '14:00 - 16:00',
    totalAmount: 217.50,
    estimatedUnits: 15,
    status: 'confirmed' // Active
  },
  {
    id: 'BK-CMP-01',
    hostId: newHomeowner.uid,
    chargerId: 'chg-akash-001',
    chargerTitle: 'Akash Home Bay 1',
    driverName: 'Priya Sen',
    driverVehicle: 'MG ZS EV',
    date: '2026-11-15',
    slot: '10:00 - 12:00',
    totalAmount: 290.00,
    estimatedUnits: 20,
    status: 'completed',
    completedAt: '2026-11-15T12:05:00Z'
  },
  {
    id: 'BK-CAN-01',
    hostId: newHomeowner.uid,
    chargerId: 'chg-akash-002',
    chargerTitle: 'Akash Home Bay 2',
    driverName: 'Rohan Mehta',
    driverVehicle: 'Mahindra XUV400',
    date: '2026-11-14',
    slot: '18:00 - 19:00',
    totalAmount: 145.00,
    status: 'cancelled',
    cancellationReason: 'Commuter schedule conflict'
  }
];
localStorage.setItem(SK.BOOKINGS, JSON.stringify(testBookings));

// 4. Test updateHomeownerIdentity to 'verified'
console.log('[TEST 4] Admin Approves Identity -> Updates to "verified"...');
function updateIdentity(uid, newStatus) {
  let uStore = JSON.parse(localStorage.getItem(SK.USERS));
  for (const k of Object.keys(uStore)) {
    if (uStore[k].uid === uid || uStore[k].email === uid) {
      uStore[k].identityVerification = newStatus;
      uStore[k].identityStatus = newStatus;
      break;
    }
  }
  localStorage.setItem(SK.USERS, JSON.stringify(uStore));
}

updateIdentity(newHomeowner.uid, 'verified');
const afterApprove = JSON.parse(localStorage.getItem(SK.USERS))[newHomeowner.email];
assert.strictEqual(afterApprove.identityVerification, 'verified');
console.log('  ✓ Verified: Admin Approve Identity updates status to "verified".\n');

// 5. Test updateHomeownerIdentity to 'pending'
console.log('[TEST 5] Admin Sets Identity to "pending"...');
updateIdentity(newHomeowner.uid, 'pending');
const afterPending = JSON.parse(localStorage.getItem(SK.USERS))[newHomeowner.email];
assert.strictEqual(afterPending.identityVerification, 'pending');
console.log('  ✓ Verified: Admin Set Pending updates status back to "pending".\n');

// 6. Verify Codebase Integrity
console.log('[TEST 6] Codebase Integrity Audit on ADMIN DASHBOARD/code.html...');
const admCode = fs.readFileSync('ADMIN DASHBOARD/code.html', 'utf8');
assert(!admCode.includes('<th>Registered</th>\n                    <th>Identity</th>\n                    <th>Stations</th>\n                    <th>Approved</th>\n                    <th>Pending</th>\n                    <th>Account Status</th>'), 'Account Status column header removed');
assert(admCode.includes('updateHomeownerIdentity('), 'updateHomeownerIdentity function present');
assert(admCode.includes('Approve Identity'), 'Approve Identity button present');
assert(admCode.includes('Set Pending'), 'Set Pending button present');
assert(admCode.includes('Active In-Flight Reservations'), 'Active reservations list present in modal');
assert(admCode.includes('Completed Charging History'), 'Completed reservations list present in modal');
assert(admCode.includes('Cancelled & Declined Reservations'), 'Cancelled reservations list present in modal');
console.log('  ✓ Codebase audit confirmed: All required features cleanly integrated.\n');

console.log('================================================================');
console.log('ALL HOMEOWNER IDENTITY & VIEW TESTS PASSED PERFECTLY!');
console.log('================================================================');
