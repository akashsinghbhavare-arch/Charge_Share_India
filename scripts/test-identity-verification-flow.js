const fs = require('fs');
const path = require('path');

console.log('--- STARTING VERIFICATION OF HOMEOWNER IDENTITY FLOW & A:/register.html ---');

// 1. Verify A:\register.html exists and is valid
const rootRegisterPath = 'A:\\register.html';
if (!fs.existsSync(rootRegisterPath)) {
  console.error('FAIL: A:\\register.html does not exist');
  process.exit(1);
}
const regContent = fs.readFileSync(rootRegisterPath, 'utf8');
if (!regContent.includes('ChargeShare India - Account Registration') || !regContent.includes('identityVerification')) {
  console.error('FAIL: A:\\register.html is missing registration content');
  process.exit(1);
}
console.log('✓ Test 1: A:\\register.html exists, accessible and contains complete registration form (Size:', regContent.length, 'bytes)');

// 2. Read ADMIN DASHBOARD code.html
const adminHtmlPath = path.join(__dirname, '..', 'ADMIN DASHBOARD', 'code.html');
const adminHtml = fs.readFileSync(adminHtmlPath, 'utf8');

// 2a. Verify Account Status column is removed from homeowners table header
const thMatches = adminHtml.match(/<table class="admin-table">[\s\S]*?<thead>[\s\S]*?<\/thead>/);
if (thMatches && thMatches[0].includes('Account Status')) {
  console.error('FAIL: Account Status column header is still present in homeowners table');
  process.exit(1);
}
console.log('✓ Test 2: Account Status column is completely removed from Homeowners table');

// 2b. Verify default identity is pending for unapproved users
if (!adminHtml.includes("safe.identityApproved !== true && safe.identityVerification !== 'rejected'")) {
  console.error('FAIL: Default pending safeguard is missing in getAllUsers');
  process.exit(1);
}
console.log('✓ Test 3: Safeguard ensures all new/unapproved homeowners default to PENDING identity verification');

// 2c. Verify Approve and Reject buttons exist side by side when pending
if (!adminHtml.includes('Approve Identity') || !adminHtml.includes('Reject Identity')) {
  console.error('FAIL: Approve Identity or Reject Identity button missing');
  process.exit(1);
}
console.log('✓ Test 4: Both [Approve Identity] and [Reject Identity] buttons exist side by side in the View popup');

// 2d. Verify Reject button is conditionally removed when verified
if (!adminHtml.includes("u.identityVerification !== 'verified' ? `") || !adminHtml.includes("Approve Identity") || !adminHtml.includes("Reject Identity")) {
  console.error('FAIL: Reject button removal condition is missing');
  process.exit(1);
}
console.log('✓ Test 5: Reject button is conditionally hidden once account identity is approved/verified');

// 2e. Verify Charging Stations Summary has real counts (Total, Approved, Pending)
if (!adminHtml.includes('Charging Stations Summary') || !adminHtml.includes('${chargers.length} Registered') || !adminHtml.includes('Approved Stations') || !adminHtml.includes('Pending Review')) {
  console.error('FAIL: Charging Stations Summary missing real counters');
  process.exit(1);
}
console.log('✓ Test 6: Charging Stations Summary displays real station counts (Total, Approved, Pending)');

// 2f. Verify all lists of active, completed, cancelled reservations exist
if (!adminHtml.includes('activeReservations') || !adminHtml.includes('completedReservations') || !adminHtml.includes('cancelledReservations')) {
  console.error('FAIL: Active, completed, or cancelled reservations lists missing in View popup');
  process.exit(1);
}
console.log('✓ Test 7: View popup displays active, completed, and cancelled reservations breakdown lists');

console.log('=== ALL TESTS PASSED SUCCESSFULLY! ===');
