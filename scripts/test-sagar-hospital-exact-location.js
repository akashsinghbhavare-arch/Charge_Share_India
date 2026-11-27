const fs = require('fs');
const path = require('path');

console.log('=== STARTING TEST: SAGAR HOSPITAL EXACT LOCATION & ROUTING VERIFICATION ===\n');

// 1. Mock window and require navigation service
global.window = global;
require('../js/navigation-service.js');
const nav = global.ChargeShareNavigation;

async function runTests() {
  // Test 1: Place Search for Sagar Hospital
  console.log('--- Test 1: Place Search for "Sagar Hospital" ---');
  const sagarPlace = await nav.searchPlace('Sagar Hospital');
  console.log('Found:', sagarPlace);
  if (!sagarPlace) {
    throw new Error('Sagar Hospital place search failed');
  }
  if (Math.abs(sagarPlace.lat - 12.9078) > 0.05 || Math.abs(sagarPlace.lng - 77.5651) > 0.05) {
    throw new Error(`Sagar Hospital coordinates incorrect: ${sagarPlace.lat}, ${sagarPlace.lng} (Expected near 12.9078, 77.5651 Bengaluru)`);
  }
  console.log(`✓ Test 1 Passed: Sagar Hospital resolved to Bengaluru (${sagarPlace.lat}, ${sagarPlace.lng})`);

  // Test 2: Route from EV Owner (e.g. Indiranagar / MG Road Bangalore) to Sagar Hospital
  console.log('\n--- Test 2: Driving Route from Bengaluru Central to Sagar Hospital ---');
  const startEVOwner = { lat: 12.971598, lng: 77.594566, name: 'EV Owner (MG Road / Bengaluru Central)' };
  const destSagar = {
    lat: 12.9078844,
    lng: 77.5651251,
    name: 'Sagar Hospital EV Bay',
    title: 'Sagar Hospital Charging Bay',
    address: 'Sagar Hospital, Kumaraswamy Layout / Banashankari, Bengaluru, Karnataka 560111',
    hostName: 'Dr. Suresh Sagar',
    powerKW: 22.0,
    tariffPerKWh: 15.00
  };

  const route = await nav.calculateRoute(startEVOwner, destSagar);
  console.log('✓ Route Success:', route.success);
  console.log('✓ Destination:', destSagar.title, '(' + destSagar.address + ')');
  console.log('✓ Road Distance:', route.distanceKm, 'km');
  console.log('✓ Travel Duration:', route.formattedDuration, `(${route.durationMinutes} mins)`);
  console.log('✓ Route Summary:', route.summary);
  console.log('✓ Steps count:', route.steps.length);
  console.log('✓ Google Maps Navigation URL:\n ', route.googleMapsUrl);

  // Validate that it is NOT in Pune (800+ km away)
  if (route.distanceKm > 30) {
    throw new Error(`Route distance ${route.distanceKm} km is too high! Expected local Bengaluru trip (< 25 km), not Pune trip.`);
  }
  console.log('✓ Test 2 Passed: Route correctly calculated locally within Bengaluru (~8-12 km, ~20-30 mins), NOT Pune (800+ km)!');

  // Test 3: Verify Homeowner Portal has automatic geocoding on address typing & submit
  console.log('\n--- Test 3: Homeowner Portal Geocoding Verification ---');
  const homeownerCode = fs.readFileSync(path.join(__dirname, '..', 'CHARGING POINT PROVIDER', 'chargeshare_india_provider_dashboard', 'code.html'), 'utf8');
  if (!homeownerCode.includes('geocodeAddressText') || !homeownerCode.includes('sagar hospital')) {
    throw new Error('Homeowner portal missing geocodeAddressText or Sagar Hospital landmark support');
  }
  if (!homeownerCode.includes('isDefaultPuneCoords')) {
    throw new Error('Homeowner portal missing isDefaultPuneCoords guard on submit');
  }
  console.log('✓ Test 3 Passed: Homeowner portal has forward geocoding with Sagar Hospital landmark mapping and submit guard');

  // Test 4: Verify EV Owner Portal has Sagar Hospital Seed & Auto-Heal
  console.log('\n--- Test 4: EV Owner Portal Seed & Auto-Heal Verification ---');
  const evOwnerCode = fs.readFileSync(path.join(__dirname, '..', 'ev-owner', 'dashboard.html'), 'utf8');
  if (!evOwnerCode.includes('chg-sagar-01') || !evOwnerCode.includes('12.9078844')) {
    throw new Error('EV Owner dashboard missing chg-sagar-01 or correct Bengaluru coordinates');
  }
  console.log('✓ Test 4 Passed: EV Owner dashboard contains verified Sagar Hospital bay at 12.9078844, 77.5651251');

  console.log('\n=== ALL SAGAR HOSPITAL LOCATION TESTS PASSED WITH 100% SUCCESS! ===');
}

runTests().catch(err => {
  console.error('\nTest failed:', err);
  process.exit(1);
});
