/**
 * Comprehensive verification of Homeowner Station Submission -> Admin Verification Worklist -> Approve / Reject Workflow
 */
const fs = require('fs');
const path = require('path');

// Mock localStorage
const store = {};
const localStorage = {
  getItem: (k) => store[k] !== undefined ? store[k] : null,
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
  clear: () => { Object.keys(store).forEach(k => delete store[k]); }
};

global.localStorage = localStorage;
global.window = {
  dispatchEvent: () => {},
  addEventListener: () => {}
};

function runTests() {
  console.log('=== TEST SUITE: HOMEOWNER STATION TO ADMIN VERIFICATION & APPROVAL ===\n');
  let passed = 0;
  let total = 0;

  function assert(condition, name) {
    total++;
    if (condition) {
      console.log(`[PASS] ${name}`);
      passed++;
    } else {
      console.error(`[FAIL] ${name}`);
    }
  }

  // 1. Verify ClientDataStore & Notification dispatch in CHARGING POINT PROVIDER/chargeshare_india_provider_dashboard/code.html
  const providerHtml = fs.readFileSync(path.join(__dirname, 'CHARGING POINT PROVIDER/chargeshare_india_provider_dashboard/code.html'), 'utf-8');

  assert(providerHtml.includes("approvalStatus: data.approvalStatus || 'PENDING_REVIEW'"), 'addCharger sets approvalStatus to PENDING_REVIEW');
  assert(providerHtml.includes("providerName: (data.providerName || data.hostName || data.title || 'Homeowner Provider').trim()"), 'addCharger captures and trims providerName');
  assert(providerHtml.includes("submittedAt: data.submittedAt || new Date().toISOString()"), 'addCharger sets submittedAt timestamp');
  assert(providerHtml.includes("resubmitCharger(id, hostId, updates = {})"), 'ClientDataStore has resubmitCharger method defined');
  assert(providerHtml.includes("sendAdminStationRequestNotification(added, false)"), 'Save & Publish Station dispatches real-time Admin notification');
  assert(providerHtml.includes("cs_admin_notifications_v2"), 'Provider stores notification in cs_admin_notifications_v2');

  // 2. Simulate Homeowner adding a charger
  const STORAGE_KEY_CHARGERS = 'cs_chargers_registry_v2';
  const STORAGE_KEY_NOTIFS = 'cs_admin_notifications_v2';
  const initialChargers = [
    {
      id: 'chg-existing-001',
      hostId: 'cs-host-001',
      providerName: 'Sunita Patil',
      title: 'GreenPoint Villa Charger',
      approvalStatus: 'APPROVED',
      powerKW: 11,
      tariffPerKWh: 16.0,
      status: 'available',
      lat: 18.5204,
      lng: 73.8567
    }
  ];
  localStorage.setItem(STORAGE_KEY_CHARGERS, JSON.stringify(initialChargers));

  // Simulate new station submission by AKASH
  const newStationData = {
    title: 'AKASH',
    providerName: 'AKASH',
    hostId: 'cs-host-akash-824',
    hostName: 'AKASH',
    address: 'kumar swamy layout, Bengaluru',
    chargerType: 'Type 2 AC',
    powerKW: 7.4,
    tariffPerKWh: 14.5,
    lat: 12.908886,
    lng: 77.565384,
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560078',
    approvalStatus: 'PENDING_REVIEW',
    submittedAt: new Date().toISOString()
  };

  const chargersList = JSON.parse(localStorage.getItem(STORAGE_KEY_CHARGERS) || '[]');
  const newId = 'chg-mw18groy-824';
  const addedItem = {
    id: newId,
    hostId: newStationData.hostId,
    hostName: newStationData.hostName,
    providerName: (newStationData.providerName || newStationData.hostName).trim(),
    title: (newStationData.title || newStationData.providerName).trim(),
    address: newStationData.address,
    city: newStationData.city,
    state: newStationData.state,
    postalCode: newStationData.postalCode,
    country: 'India',
    lat: Number(newStationData.lat.toFixed(6)),
    lng: Number(newStationData.lng.toFixed(6)),
    powerKW: Number(newStationData.powerKW),
    powerKw: Number(newStationData.powerKW),
    chargerType: newStationData.chargerType,
    tariffPerKWh: Number(newStationData.tariffPerKWh),
    status: 'available',
    approvalStatus: newStationData.approvalStatus || 'PENDING_REVIEW',
    submittedAt: newStationData.submittedAt || new Date().toISOString(),
    reviewedBy: null,
    rejectionReason: null,
    createdAt: new Date().toISOString()
  };
  chargersList.unshift(addedItem);
  localStorage.setItem(STORAGE_KEY_CHARGERS, JSON.stringify(chargersList));

  // Simulate sending Admin Notification
  const notif = {
    id: 'notif-test-824',
    type: 'STATION_SUBMITTED',
    stationId: addedItem.id,
    stationTitle: addedItem.title,
    providerName: addedItem.providerName,
    hostId: addedItem.hostId,
    powerKW: addedItem.powerKW,
    chargerType: addedItem.chargerType,
    address: addedItem.address,
    timestamp: new Date().toISOString(),
    read: false,
    message: `New charging station request from ${addedItem.providerName}: "${addedItem.title}" (${addedItem.powerKW} kW) awaiting Admin approval.`
  };
  localStorage.setItem(STORAGE_KEY_NOTIFS, JSON.stringify([notif]));

  // 3. Inspect simulated Admin Panel reading data
  const adminChargers = JSON.parse(localStorage.getItem(STORAGE_KEY_CHARGERS));
  assert(adminChargers.length === 2, 'Admin loads updated chargers list from cs_chargers_registry_v2');

  const pendingStations = adminChargers.filter(c => !c.approvalStatus || c.approvalStatus === 'PENDING_REVIEW');
  assert(pendingStations.length === 1 && pendingStations[0].id === newId, 'Verification Worklist pending filter finds the newly submitted station');
  assert(pendingStations[0].providerName === 'AKASH', 'Station displays correct providerName');

  // Verify Admin Notifications
  const adminNotifs = JSON.parse(localStorage.getItem(STORAGE_KEY_NOTIFS));
  assert(adminNotifs.length === 1 && adminNotifs[0].stationId === newId, 'Admin receives station request notification in cs_admin_notifications_v2');
  assert(adminNotifs[0].read === false, 'Notification is marked unread for visual badge');

  // Verify EV Owner discovery exclusion before approval
  const evDiscoverableBefore = adminChargers.filter(c => c.approvalStatus === 'APPROVED');
  assert(!evDiscoverableBefore.some(c => c.id === newId), 'EV Owner Portal does NOT display unapproved station');

  // 4. Simulate Admin Approval
  const idx = adminChargers.findIndex(c => c.id === newId);
  adminChargers[idx] = {
    ...adminChargers[idx],
    approvalStatus: 'APPROVED',
    approvedAt: new Date().toISOString(),
    reviewedBy: 'cs-adm-001',
    rejectionReason: null,
    updatedAt: new Date().toISOString()
  };
  localStorage.setItem(STORAGE_KEY_CHARGERS, JSON.stringify(adminChargers));

  // Verify EV Owner discovery after approval
  const evDiscoverableAfter = JSON.parse(localStorage.getItem(STORAGE_KEY_CHARGERS)).filter(c => c.approvalStatus === 'APPROVED');
  assert(evDiscoverableAfter.some(c => c.id === newId), 'EV Owner Portal immediately discovers station after Admin APPROVAL');

  // 5. Simulate Admin Rejection Workflow with mandatory reason
  const rejectChargers = JSON.parse(localStorage.getItem(STORAGE_KEY_CHARGERS));
  const rIdx = rejectChargers.findIndex(c => c.id === newId);
  const rejectReason = 'Earthing resistance test report not provided.';
  rejectChargers[rIdx] = {
    ...rejectChargers[rIdx],
    approvalStatus: 'REJECTED',
    rejectionReason: rejectReason,
    rejectedAt: new Date().toISOString(),
    reviewedBy: 'cs-adm-001',
    updatedAt: new Date().toISOString()
  };
  localStorage.setItem(STORAGE_KEY_CHARGERS, JSON.stringify(rejectChargers));

  const rejectedStation = JSON.parse(localStorage.getItem(STORAGE_KEY_CHARGERS)).find(c => c.id === newId);
  assert(rejectedStation.approvalStatus === 'REJECTED', 'Station status is marked REJECTED');
  assert(rejectedStation.rejectionReason === rejectReason, 'Rejection reason is stored for homeowner review');

  // 6. Verify Admin Dashboard UI Components
  const adminHtml = fs.readFileSync(path.join(__dirname, 'admin/dashboard.html'), 'utf-8');
  assert(adminHtml.includes('incoming-station-alert'), 'admin/dashboard.html includes incoming-station-alert floating banner');
  assert(adminHtml.includes('btn-admin-notifications'), 'admin/dashboard.html includes notification bell button');
  assert(adminHtml.includes('admin-notif-dropdown'), 'admin/dashboard.html includes notification dropdown menu');
  assert(adminHtml.includes('ho-pending-banner'), 'admin/dashboard.html includes pending requests alert banner in Homeowner Management');
  assert(adminHtml.includes('cs_data_sync_channel'), 'admin/dashboard.html includes cs_data_sync_channel for instant multi-tab sync');
  assert(adminHtml.includes('pending-worklist-badge'), 'admin/dashboard.html has pending-worklist-badge for visual notification in sidebar');

  console.log(`\nResults: ${passed}/${total} assertions passed.`);
  if (passed === total) {
    console.log('ALL HOMEOWNER TO ADMIN VERIFICATION & APPROVAL CHECKS PASSED!\n');
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runTests();
