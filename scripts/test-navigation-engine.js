const fs = require('fs');
const path = require('path');

// Mock window and L for Node environment
global.window = global;
require('../js/navigation-service.js');

async function runTests() {
  console.log('--- TESTING CHARGESHARE NAVIGATION SERVICE ---');
  const nav = global.ChargeShareNavigation;
  if (!nav) {
    console.error('FAIL: ChargeShareNavigation not found on window');
    process.exit(1);
  }

  // Test 1: Hubli to Gadag Route
  console.log('Testing Route: Hubli -> Gadag...');
  const start = { lat: 15.364708, lng: 75.123955, name: 'Hubli Central, Karnataka' };
  const dest = {
    lat: 15.429715,
    lng: 75.626712,
    name: 'Gadag Community EV Bay',
    title: 'Veerendra Patil Home Charger',
    address: 'Pala Badami Road, Betageri, Gadag, Karnataka 582101',
    hostName: 'Veerendra Patil',
    powerKW: 7.4,
    tariffPerKWh: 12.0
  };

  const route = await nav.calculateRoute(start, dest);
  console.log('✓ Success:', route.success);
  console.log('✓ Distance:', route.distanceKm, 'km');
  console.log('✓ Duration:', route.durationMinutes, 'minutes (Formatted:', route.formattedDuration + ')');
  console.log('✓ Summary:', route.summary);
  console.log('✓ Coordinates Points Count:', route.coordinates.length);
  console.log('✓ Steps Count:', route.steps.length);
  console.log('✓ First Step:', route.steps[0].instruction, '(' + route.steps[0].distance + ')');
  console.log('✓ Google Maps URL:', route.googleMapsUrl);

  if (route.distanceKm < 40 || route.distanceKm > 75) {
    console.error('FAIL: Hubli to Gadag distance seems abnormal:', route.distanceKm);
    process.exit(1);
  }

  // Test 2: Search Gadag
  console.log('\nTesting Place Search: "Gadag"...');
  const gadag = await nav.searchPlace('Gadag');
  console.log('✓ Found:', gadag);
  if (!gadag || Math.abs(gadag.lat - 15.42) > 0.5) {
    console.error('FAIL: Gadag coordinates mismatch');
    process.exit(1);
  }

  // Test 3: Search Hubli
  console.log('\nTesting Place Search: "Hubli"...');
  const hubli = await nav.searchPlace('Hubli');
  console.log('✓ Found:', hubli);
  if (!hubli || Math.abs(hubli.lat - 15.36) > 0.5) {
    console.error('FAIL: Hubli coordinates mismatch');
    process.exit(1);
  }

  console.log('\n=== ALL NAVIGATION ENGINE TESTS PASSED! ===');
}

runTests().catch(err => {
  console.error('Test failed with error:', err);
  process.exit(1);
});
