const fs = require('fs');

console.log('=== UPDATING TO ESRI WORLD STREET MAP (100% FREE, ZERO API KEY) ===');

const files = [
  'ev-owner/dashboard.html',
  'CAR OWNERS DASHBOARD/chargeshare_india_ev_owner_dashboard_overview/code.html',
  'CAR OWNERS DASHBOARD/chargeshare_india_find_chargers_map_listings/code.html',
  'CHARGING POINT PROVIDER/chargeshare_india_provider_dashboard/code.html'
];

for (const f of files) {
  let content = fs.readFileSync(f, 'utf8');

  // Replace preferredProvider
  content = content.replace("preferredProvider: 'carto-voyager'", "preferredProvider: 'esri-world'");

  // Replace fallback tileLayer
  content = content.replace(
    /L\.tileLayer\('https:\/\/\{s\}\.basemaps\.cartocdn\.com\/rastertiles\/voyager\/\{z\}\/\{x\}\/\{y\}\{r\}\.png'[\s\S]*?\}\)\.addTo\(leafletMap\);/,
    `L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
                maxZoom: 19,
                attribution: 'Tiles &copy; <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> &mdash; Source: Esri, USGS, METI, TomTom'
              }).addTo(leafletMap);`
  );

  fs.writeFileSync(f, content, 'utf8');
  console.log('Updated:', f);
}

console.log('=== ALL FILES UPDATED TO ESRI WORLD STREET MAP ===');
