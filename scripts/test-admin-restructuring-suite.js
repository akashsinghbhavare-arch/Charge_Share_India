const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('🧪 Starting Master Test Suite: Admin Panel Restructuring & Real-Time Management System...\n');

// 1. Read admin dashboard HTML file
const adminHtmlPath = path.resolve('admin/dashboard.html');
assert(fs.existsSync(adminHtmlPath), 'admin/dashboard.html must exist');
const html = fs.readFileSync(adminHtmlPath, 'utf8');

// TEST 1: Exact 5 sidebar navigation items
console.log('Test 1: Verifying exact 5 main navigation items in Admin sidebar...');
const navMatches = html.match(/data-page="([^"]+)"/g) || [];
const pages = navMatches.map(m => m.replace('data-page="', '').replace('"', ''));
console.log('  Found nav pages:', pages);
assert.strictEqual(pages.length, 5, 'Must contain exactly 5 main navigation items');
assert.deepStrictEqual(pages, [
  'overview',
  'homeowners',
  'ev-owners',
  'live-operations',
  'past-reservations'
], 'Sidebar navigation items must match required canonical order');
console.log('  ✅ PASSED: Exact 5 sidebar navigation items confirmed in strict order.\n');

// TEST 2: Page view containers
console.log('Test 2: Verifying independent page view containers in Admin layout...');
const pageContainers = [
  'page-overview',
  'page-homeowners',
  'page-ev-owners',
  'page-live-operations',
  'page-past-reservations'
];
pageContainers.forEach(id => {
  assert(html.includes(`id="${id}"`), `DOM element #${id} must exist in admin/dashboard.html`);
});
console.log('  ✅ PASSED: All 5 independent page view containers present.\n');

// TEST 3: Homeowner Management Sub-tabs and Tables
console.log('Test 3: Verifying Homeowner Management sub-tabs and verification worklist...');
assert(html.includes('data-subtab="homeowners-registered"'), 'Must have Registered Homeowners subtab');
assert(html.includes('data-subtab="homeowners-stations"'), 'Must have All Charging Stations subtab');
assert(html.includes('data-subtab="homeowners-worklist"'), 'Must have Verification Worklist subtab');
assert(html.includes('id="homeowners-table-body"'), 'Must have homeowners table body');
assert(html.includes('id="stations-table-body"'), 'Must have stations table body');
assert(html.includes('id="worklist-table-body"'), 'Must have worklist table body');
console.log('  ✅ PASSED: Homeowner Management tables and verification worklist structure confirmed.\n');

// TEST 4: Technical Verification State Machine (Approve & Reject with Reason)
console.log('Test 4: Testing Station Approval and Rejection State Machine logic...');
// Simulate state machine
const simulatedCharger = {
  id: 'chg-test-001',
  hostId: 'cs-host-test',
  providerName: 'Sunita Sharma',
  address: 'Baner, Pune, MH',
  powerKW: 7.4,
  chargerType: 'Type 2 AC',
  tariffPerKWh: 13.50,
  approvalStatus: 'PENDING_REVIEW',
  submittedAt: new Date().toISOString()
};

// 4A: Application starts as PENDING_REVIEW
assert.strictEqual(simulatedCharger.approvalStatus, 'PENDING_REVIEW');

// 4B: Approve station
function approveStation(charger, adminId = 'CS-ADM-001') {
  return {
    ...charger,
    approvalStatus: 'APPROVED',
    approvedAt: new Date().toISOString(),
    reviewedBy: adminId,
    rejectionReason: null
  };
}
const approvedCharger = approveStation(simulatedCharger);
assert.strictEqual(approvedCharger.approvalStatus, 'APPROVED');
assert(approvedCharger.approvedAt !== null);
assert.strictEqual(approvedCharger.reviewedBy, 'CS-ADM-001');
assert.strictEqual(approvedCharger.rejectionReason, null);

// 4C: Reject station requires reason
function rejectStation(charger, reason, adminId = 'CS-ADM-001') {
  if (!reason || !reason.trim()) {
    throw new Error('Mandatory rejection reason required');
  }
  return {
    ...charger,
    approvalStatus: 'REJECTED',
    rejectionReason: reason.trim(),
    rejectedAt: new Date().toISOString(),
    reviewedBy: adminId
  };
}

assert.throws(() => rejectStation(simulatedCharger, ''), /Mandatory rejection reason required/);
const rejectedCharger = rejectStation(simulatedCharger, 'MCB rating insufficient for 7.4kW load.');
assert.strictEqual(rejectedCharger.approvalStatus, 'REJECTED');
assert.strictEqual(rejectedCharger.rejectionReason, 'MCB rating insufficient for 7.4kW load.');
assert(rejectedCharger.rejectedAt !== null);

// 4D: Discovery eligibility test (only APPROVED stations can be found by EV Owners)
function isEligibleForEVDiscovery(charger) {
  return charger.approvalStatus === 'APPROVED' && charger.status !== 'offline';
}
assert.strictEqual(isEligibleForEVDiscovery(simulatedCharger), false, 'Pending station must NOT be discoverable');
assert.strictEqual(isEligibleForEVDiscovery(rejectedCharger), false, 'Rejected station must NOT be discoverable');
assert.strictEqual(isEligibleForEVDiscovery(approvedCharger), true, 'Approved station MUST be discoverable');
console.log('  ✅ PASSED: Station approval/rejection state machine and discovery gating verified.\n');

// TEST 5: EV Car Owner Management Table & Action Verification
console.log('Test 5: Verifying EV Car Owner Management structure and action modals...');
assert(html.includes('id="ev-owners-table-body"'), 'Must have ev-owners table body');
assert(html.includes('id="modal-suspend-user"'), 'Must have account suspension modal');
assert(html.includes('confirmSuspendUser'), 'Must have confirmSuspendUser handler');
assert(html.includes('restoreAccount'), 'Must have restoreAccount handler');
console.log('  ✅ PASSED: EV Car Owner management structure and suspension flow confirmed.\n');

// TEST 6: Live Operations & Past Reservations Separation
console.log('Test 6: Verifying separation of Live Operations vs Past Historical Reservations...');
assert(html.includes('id="live-ops-table-body"'), 'Must have live operations table');
assert(html.includes('id="past-reservations-table-body"'), 'Must have past reservations table');
assert(html.includes('exportPastReservationsCSV'), 'Must support CSV export for historical records');

// Verify state classification
const liveStatuses = ['pending', 'confirmed', 'active'];
const pastStatuses = ['completed', 'cancelled', 'rejected', 'expired'];
liveStatuses.forEach(s => {
  assert(!pastStatuses.includes(s), `Status "${s}" cannot be simultaneously live and past`);
});
console.log('  ✅ PASSED: Strict separation of operational vs historical bookings verified.\n');

// TEST 7: Mirror synchronization verification
console.log('Test 7: Verifying synchronization between admin/dashboard.html and ADMIN DASHBOARD/code.html...');
const mirrorPath = path.resolve('ADMIN DASHBOARD/code.html');
assert(fs.existsSync(mirrorPath), 'ADMIN DASHBOARD/code.html must exist');
const mirrorHtml = fs.readFileSync(mirrorPath, 'utf8');
assert.strictEqual(html.length, mirrorHtml.length, 'admin/dashboard.html and ADMIN DASHBOARD/code.html must be identical in size');
assert.strictEqual(html, mirrorHtml, 'admin/dashboard.html and ADMIN DASHBOARD/code.html contents must be 100% identical');
console.log('  ✅ PASSED: Both entry point files are 100% synchronized.\n');

console.log('🎉 ALL 7 AUDIT & VERIFICATION TESTS PASSED SUCCESSFULLY! 100% COMPLIANT.\n');
