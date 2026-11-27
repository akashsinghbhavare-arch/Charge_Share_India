const fs = require('fs');
const path = require('path');
const http = require('http');

console.log('=== STARTING COMPLETE VERIFICATION OF EV OWNER ROUTE NAVIGATION ===\n');

// 1. Check navigation-service.js
const navServicePath = path.join(__dirname, '..', 'js', 'navigation-service.js');
if (!fs.existsSync(navServicePath)) {
  console.error('FAIL: js/navigation-service.js not found');
  process.exit(1);
}
const navServiceCode = fs.readFileSync(navServicePath, 'utf8');
if (!navServiceCode.includes('ChargeShareNavigationService') || !navServiceCode.includes('calculateRoute')) {
  console.error('FAIL: ChargeShareNavigationService missing core functions');
  process.exit(1);
}
console.log('✓ Check 1: js/navigation-service.js is valid and contains routing engine');

// 2. Check HTML files contain Navigation HUD and scripts
const htmlTargets = [
  path.join(__dirname, '..', 'ev-owner', 'dashboard.html'),
  path.join(__dirname, '..', 'CAR OWNERS DASHBOARD', 'chargeshare_india_find_chargers_map_listings', 'code.html'),
  path.join(__dirname, '..', 'CAR OWNERS DASHBOARD', 'chargeshare_india_ev_owner_dashboard_overview', 'code.html')
];

htmlTargets.forEach(target => {
  const content = fs.readFileSync(target, 'utf8');
  if (!content.includes('navigation-service.js')) {
    console.error('FAIL: Missing navigation-service.js script tag in', target);
    process.exit(1);
  }
  if (!content.includes('nav-hud-panel')) {
    console.error('FAIL: Missing nav-hud-panel in', target);
    process.exit(1);
  }
  if (!content.includes('startNavigationToStation') || !content.includes('viewBookingOnMap')) {
    console.error('FAIL: Missing startNavigationToStation or viewBookingOnMap in', target);
    process.exit(1);
  }
  if (!content.includes('chg-gadag-01') || !content.includes('Gadag')) {
    console.error('FAIL: Missing Gadag charging station in', target);
    process.exit(1);
  }
  console.log(`✓ Check 2: ${path.basename(path.dirname(target))}/${path.basename(target)} has full navigation HUD & methods`);
});

// 3. Test Routing Engine directly
global.window = global;
require('../js/navigation-service.js');
const nav = global.ChargeShareNavigation;

async function testEngine() {
  console.log('\n--- Testing Route to Gadag ---');
  const startHubli = { lat: 15.364708, lng: 75.123955, name: 'Hubli Central, Karnataka' };
  const destGadag = {
    lat: 15.429715,
    lng: 75.626712,
    name: 'Gadag Community EV Bay',
    title: 'Veerendra Patil Home Charger Bay',
    address: 'Pala Badami Road, Betageri, Gadag, Karnataka 582101',
    hostName: 'Veerendra Patil',
    powerKW: 7.4,
    tariffPerKWh: 12.00
  };

  const route = await nav.calculateRoute(startHubli, destGadag);
  console.log('✓ Route Success:', route.success);
  console.log('✓ Destination:', destGadag.title, '(' + destGadag.address + ')');
  console.log('✓ Estimated Time (ETA):', route.formattedDuration, `(${route.durationMinutes} mins)`);
  console.log('✓ Road Distance:', route.distanceKm, 'km');
  console.log('✓ Route Summary:', route.summary);
  console.log('✓ Road Waypoints Plotted:', route.coordinates.length);
  console.log('✓ Turn-by-Turn Steps:', route.steps.length, 'maneuvers');
  console.log('✓ Sample Step 1:', route.steps[0].instruction, `[${route.steps[0].distance}]`);
  console.log('✓ Sample Step 2:', route.steps[1].instruction, `[${route.steps[1].distance}]`);
  console.log('✓ Google Maps Navigation Intent URL:\n ', route.googleMapsUrl);

  // Verify ETA & Distance sanity
  if (route.distanceKm < 45 || route.distanceKm > 70) {
    throw new Error('Distance outside expected 45-70km range: ' + route.distanceKm);
  }
  if (route.durationMinutes < 30 || route.durationMinutes > 90) {
    throw new Error('Duration outside expected 30-90min range: ' + route.durationMinutes);
  }

  // 4. Test HTTP Server Endpoints
  console.log('\n--- Testing Server Endpoints ---');
  await new Promise((resolve, reject) => {
    http.get('http://localhost:3000/api/route?start=75.123955,15.364708&dest=75.626712,15.429715', res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => {
        if (res.statusCode === 200) {
          const parsed = JSON.parse(d);
          console.log('✓ Server /api/route endpoint returned HTTP 200 (Code:', parsed.code, ')');
          resolve();
        } else {
          reject(new Error('Server returned ' + res.statusCode));
        }
      });
    }).on('error', reject);
  });

  await new Promise((resolve, reject) => {
    http.get('http://localhost:3000/js/navigation-service.js', res => {
      if (res.statusCode === 200) {
        console.log('✓ Server /js/navigation-service.js served successfully (HTTP 200)');
        resolve();
      } else {
        reject(new Error('Failed to serve navigation-service.js: ' + res.statusCode));
      }
    }).on('error', reject);
  });

  console.log('\n=== ALL NAVIGATION CHECKS AND VERIFICATIONS PASSED SUCCESSFULLY! ===');
}

testEngine().catch(err => {
  console.error('\nVerification failed:', err);
  process.exit(1);
});
