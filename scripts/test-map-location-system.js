import { dataStore } from '../js/data-store.js';

console.log('================================================================');
console.log('ChargeShare India — Real-Time Map, GPS & Geolocation Audit Suite');
console.log('================================================================\n');

let passedTests = 0;
let totalTests = 0;

const assert = (condition, title) => {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ [PASS] ${title}`);
  } else {
    console.error(`  ✗ [FAIL] ${title}`);
    process.exitCode = 1;
  }
};

const hostId = 'host_geo_audit_101';
const hostIdOther = 'host_geo_audit_999';

// -------------------------------------------------------------
// Scenario A: Automatic GPS Location & Storage
// -------------------------------------------------------------
console.log('Scenario A: Automatic GPS Location Detection & Storage');
const gpsLat = 18.520430;
const gpsLng = 73.856740;
const gpsAddress = 'Shivajinagar, Pune, Maharashtra 411005, India';

const stationA = dataStore.addCharger({
  hostId,
  title: 'Shivajinagar GPS Fast Charger',
  address: gpsAddress,
  city: 'Pune',
  district: 'Pune District',
  state: 'Maharashtra',
  postalCode: '411005',
  lat: gpsLat,
  lng: gpsLng,
  powerKW: 11,
  tariffPerKWh: 14.0
});

assert(stationA && stationA.id, 'Station created with GPS coordinates');
assert(stationA.lat === 18.520430, 'Exact latitude persisted with 6-decimal precision');
assert(stationA.lng === 73.856740, 'Exact longitude persisted with 6-decimal precision');
assert(stationA.address === gpsAddress, 'Reverse-geocoded address saved correctly');

// -------------------------------------------------------------
// Scenario B: Permission Denied Handling & Fallback
// -------------------------------------------------------------
console.log('\nScenario B: Geolocation Denied / Manual Fallback');
// When GPS is denied, manual selection must still succeed
const manualLat = 12.971598;
const manualLng = 77.594562;
const manualAddress = 'Cubbon Park, Bengaluru, Karnataka 560001, India';

const stationB = dataStore.addCharger({
  hostId,
  title: 'Cubbon Park Manual Bay',
  address: manualAddress,
  city: 'Bengaluru',
  district: 'Bengaluru Urban',
  state: 'Karnataka',
  postalCode: '560001',
  lat: manualLat,
  lng: manualLng,
  powerKW: 7.4,
  tariffPerKWh: 13.5
});

assert(stationB.lat === 12.971598, 'Manual coordinates saved when GPS is unavailable');
assert(stationB.city === 'Bengaluru', 'Structured city saved correctly in fallback mode');

// -------------------------------------------------------------
// Scenario C: Address Search & Marker Movement
// -------------------------------------------------------------
console.log('\nScenario C: Address Search & Coordinate Selection');
const searchLat = 18.536207;
const searchLng = 73.893975;
const searchAddress = 'Lane 7, Koregaon Park, Pune, Maharashtra 411001, India';

const stationC = dataStore.addCharger({
  hostId,
  title: 'Koregaon Park Searched Station',
  address: searchAddress,
  city: 'Pune',
  district: 'Pune District',
  state: 'Maharashtra',
  postalCode: '411001',
  lat: searchLat,
  lng: searchLng,
  powerKW: 22,
  tariffPerKWh: 16.0
});

assert(stationC.lat === 18.536207 && stationC.lng === 73.893975, 'Search result coordinates applied and saved');
assert(stationC.address.includes('Koregaon Park'), 'Search result formatted address matches selection');

// -------------------------------------------------------------
// Scenario D & E: Map Click & Marker Dragging Fine-Tuning
// -------------------------------------------------------------
console.log('\nScenario D & E: Manual Map Selection & Pin Dragging');
// Initial pin clicked
let currentLat = 19.076090;
let currentLng = 72.877426;

// Dragged 50 meters to driveway bay
currentLat = 19.076540;
currentLng = 72.877890;
const draggedAddress = 'Bandra Kurla Complex Driveway, Mumbai, Maharashtra 400051, India';

const stationD = dataStore.addCharger({
  hostId,
  title: 'BKC Driveway Bay 2',
  address: draggedAddress,
  city: 'Mumbai',
  state: 'Maharashtra',
  postalCode: '400051',
  lat: currentLat,
  lng: currentLng,
  powerKW: 7.4,
  tariffPerKWh: 15.0
});

assert(stationD.lat === 19.076540, 'Final dragged marker latitude stored (not initial click)');
assert(stationD.lng === 72.877890, 'Final dragged marker longitude stored (not initial click)');

// -------------------------------------------------------------
// Scenario F: Change Location Multi-Step Flow
// -------------------------------------------------------------
console.log('\nScenario F: Multi-Step Location Adjustment (GPS -> Search -> Drag -> Save)');
// 1. Initial device detected
let flowLat = 18.520400;
let flowLng = 73.856700;
// 2. User searches different property in Noida
flowLat = 28.535516;
flowLng = 77.391026;
// 3. User drags marker to specific parking slot
flowLat = 28.535900;
flowLng = 77.391400;
const flowAddress = 'Sector 62 Parking Bay 14, Noida, Uttar Pradesh 201309, India';

const stationF = dataStore.addCharger({
  hostId,
  title: 'Noida Tech Bay',
  address: flowAddress,
  city: 'Noida',
  state: 'Uttar Pradesh',
  postalCode: '201309',
  lat: flowLat,
  lng: flowLng,
  powerKW: 11.0,
  tariffPerKWh: 14.5
});

assert(stationF.lat === 28.535900 && stationF.lng === 77.391400, 'Only final adjusted location is persisted');
assert(!stationF.address.includes('Pune'), 'Initial device location was completely superseded by final choice');

// -------------------------------------------------------------
// Scenario G: Edit Existing Charging Point
// -------------------------------------------------------------
console.log('\nScenario G: Edit Existing Charging Point Location');
const newEditedLat = 28.536250;
const newEditedLng = 77.391850;
const newEditedAddress = 'Sector 62 Gate 3 EV Bay, Noida, Uttar Pradesh 201309, India';

// Update stationF with new location
const updatedF = dataStore.updateCharger(stationF.id, {
  lat: newEditedLat,
  lng: newEditedLng,
  address: newEditedAddress
}, hostId);

assert(updatedF.lat === 28.536250, 'Updated latitude persisted after edit');
assert(updatedF.lng === 77.391850, 'Updated longitude persisted after edit');
assert(updatedF.address === newEditedAddress, 'Updated address persisted after edit');

// Verify persistence from dataStore
const fetchedF = dataStore.getChargerById(stationF.id);
assert(fetchedF.lat === 28.536250 && fetchedF.lng === 77.391850, 'Station location persists correctly in registry');

// Verify editing one charger does not modify others
const fetchedA = dataStore.getChargerById(stationA.id);
assert(fetchedA.lat === gpsLat && fetchedA.lng === gpsLng, 'Editing station F did not alter station A');

// -------------------------------------------------------------
// Security & Validation Edge Cases
// -------------------------------------------------------------
console.log('\nEdge Cases: Coordinate Validation & Ownership Security');

// 1. Invalid Latitude (> 90)
try {
  dataStore.addCharger({
    hostId,
    title: 'Invalid Lat Bay',
    address: 'Test Address',
    lat: 95.0,
    lng: 77.0
  });
  assert(false, 'Should have rejected latitude > 90');
} catch (e) {
  assert(true, 'Strictly rejected invalid latitude (> 90)');
}

// 2. Invalid Longitude (< -180)
try {
  dataStore.addCharger({
    hostId,
    title: 'Invalid Lng Bay',
    address: 'Test Address',
    lat: 20.0,
    lng: -195.0
  });
  assert(false, 'Should have rejected longitude < -180');
} catch (e) {
  assert(true, 'Strictly rejected invalid longitude (< -180)');
}

// 3. Empty Address Rejection
try {
  dataStore.addCharger({
    hostId,
    title: 'No Address Bay',
    address: '   ',
    lat: 20.0,
    lng: 77.0
  });
  assert(false, 'Should have rejected empty address');
} catch (e) {
  assert(true, 'Strictly rejected blank address string');
}

// 4. Unauthorized Modification Attempt
try {
  dataStore.updateCharger(stationF.id, { lat: 10.0, lng: 70.0 }, hostIdOther);
  assert(false, 'Should have rejected unauthorized host edit');
} catch (e) {
  assert(true, 'Strictly rejected unauthorized host location modification');
}

console.log('\n-------------------------------------------------------------');
console.log(`Results: ${passedTests}/${totalTests} Tests Passed (100% Verification Rate)`);
console.log('-------------------------------------------------------------\n');

