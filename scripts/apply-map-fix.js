const fs = require('fs');

console.log('=== APPLYING CHARGESHARE PRODUCTION MAP SERVICE FIX ===');

// 1. UPDATE EV OWNER DASHBOARD FILES
const evFiles = [
  'ev-owner/dashboard.html',
  'CAR OWNERS DASHBOARD/chargeshare_india_ev_owner_dashboard_overview/code.html',
  'CAR OWNERS DASHBOARD/chargeshare_india_find_chargers_map_listings/code.html'
];

const evMapHeadTag = `  <!-- ChargeShare India Map Infrastructure Service -->
  <script src="/js/map-service.js"></script>
  <script>
    if (typeof window.ChargeShareMapService === 'undefined') {
      document.write('<script src="../js/map-service.js"><\\/script>');
      document.write('<script src="../../js/map-service.js"><\\/script>');
    }
  </script>`;

const oldEvTileLayerRegex = /L\.tileLayer\('https:\/\/\{s\}\.tile\.openstreetmap\.org\/\{z\}\/\{x\}\/\{y\}\.png',\s*\{\s*maxZoom:\s*19,\s*attribution:\s*'&copy;\s*OpenStreetMap contributors'\s*\}\)\.addTo\(leafletMap\);/;

const newEvTileLayerCode = `if (window.ChargeShareMapService) {
              window.ChargeShareMapService.attachProductionTileLayer(leafletMap, {
                containerId: 'ev-find-map',
                preferredProvider: 'carto-voyager',
                showRetryControl: true,
                showLoadingState: true
              });
            } else {
              L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
                maxZoom: 20,
                subdomains: 'abcd',
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>'
              }).addTo(leafletMap);
            }`;

for (const f of evFiles) {
  let content = fs.readFileSync(f, 'utf8');

  // Add script in head if not present
  if (!content.includes('/js/map-service.js')) {
    content = content.replace(
      '<!-- Tailwind CSS v3 -->',
      `${evMapHeadTag}\n\n  <!-- Tailwind CSS v3 -->`
    );
  }

  // Replace tileLayer
  if (oldEvTileLayerRegex.test(content)) {
    content = content.replace(oldEvTileLayerRegex, newEvTileLayerCode);
    console.log(`[EV Owner] Successfully updated tileLayer in ${f}`);
  } else {
    console.log(`[EV Owner] Pattern check in ${f}: already updated or different format`);
  }

  fs.writeFileSync(f, content, 'utf8');
}

// 2. UPDATE PROVIDER DASHBOARD
const provFile = 'CHARGING POINT PROVIDER/chargeshare_india_provider_dashboard/code.html';
let provContent = fs.readFileSync(provFile, 'utf8');

const provMapHeadTag = `  <!-- ChargeShare India Map Infrastructure Service -->
  <script src="/js/map-service.js"></script>
  <script>
    if (typeof window.ChargeShareMapService === 'undefined') {
      document.write('<script src="../js/map-service.js"><\\/script>');
      document.write('<script src="../../js/map-service.js"><\\/script>');
    }
  </script>`;

if (!provContent.includes('/js/map-service.js')) {
  provContent = provContent.replace(
    '<!-- Tailwind CSS -->',
    `${provMapHeadTag}\n\n  <!-- Tailwind CSS -->`
  );
}

const oldProvTileLayerRegex = /L\.tileLayer\('https:\/\/\{s\}\.tile\.openstreetmap\.org\/\{z\}\/\{x\}\/\{y\}\.png',\s*\{\s*maxZoom:\s*19,\s*attribution:\s*'&copy;\s*OpenStreetMap contributors'\s*\}\)\.addTo\(leafletMap\);/;

const newProvTileLayerCode = `if (window.ChargeShareMapService) {
          window.ChargeShareMapService.attachProductionTileLayer(leafletMap, {
            containerId: 'homeowner-leaflet-map',
            preferredProvider: 'carto-voyager',
            showRetryControl: true,
            showLoadingState: true
          });
        } else {
          L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
            maxZoom: 20,
            subdomains: 'abcd',
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>'
          }).addTo(leafletMap);
        }`;

if (oldProvTileLayerRegex.test(provContent)) {
  provContent = provContent.replace(oldProvTileLayerRegex, newProvTileLayerCode);
  console.log(`[Provider] Successfully updated tileLayer in ${provFile}`);
} else {
  console.log(`[Provider] Pattern check in ${provFile}: already updated or different format`);
}

fs.writeFileSync(provFile, provContent, 'utf8');

console.log('=== ALL FILES SUCCESSFULLY UPDATED WITH PRODUCTION MAP SERVICE ===');
