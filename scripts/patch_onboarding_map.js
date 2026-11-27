const fs = require('fs');
const path = require('path');

const targetPath = path.resolve('A:/Community Project Clg/CHARGING POINT PROVIDER/chargeshare_india_add_charging_location_onboarding/code.html');
let code = fs.readFileSync(targetPath, 'utf8');

// 1. Add Leaflet CSS and JS to <head> if not present
if (!code.includes('leaflet.css')) {
  code = code.replace(
    '</head>',
    `  <!-- Leaflet CSS & JS for Real Geolocation & Map Pinning -->
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin=""/>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
  <style>
    .leaflet-tile {
      filter: brightness(0.6) invert(1) contrast(3) hue-rotate(200deg) saturate(0.3) brightness(0.7);
    }
    .leaflet-container {
      background: #0b0f11 !important;
      font-family: 'Inter', sans-serif;
    }
    .leaflet-popup-content-wrapper {
      background: #172124 !important;
      color: #f0f3f1 !important;
      border: 1px solid #2a3d42;
      border-radius: 8px;
    }
    .leaflet-popup-tip {
      background: #172124 !important;
    }
  </style>
</head>`
  );
}

// 2. Add Map & GPS UI into Section 0 under Pincode
const oldSection0End = `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">\n<div>\n<label class="font-label-md text-label-md text-on-surface block mb-1">Pincode</label>`;
if (code.includes(oldSection0End)) {
  const mapUiBlock = `<!-- Interactive Geolocation & Map Pin Selection Block -->
<div class="space-y-3 pt-2">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
    <div class="flex items-center gap-2">
      <button type="button" id="btn-onboarding-gps" class="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/60 hover:border-primary text-xs font-semibold text-on-surface flex items-center gap-1.5 transition-all shadow-sm">
        <span class="material-symbols-outlined text-primary text-sm">my_location</span>
        <span>Use Current GPS Location</span>
      </button>
      <span id="onboarding-geo-status" class="text-[11px] text-outline">Click map or drag pin to adjust coordinates</span>
    </div>
    <span id="onboarding-coords-display" class="font-mono text-[11px] text-primary px-2 py-0.5 rounded bg-surface-container border border-outline-variant/40">
      Lat: 18.520400 | Lng: 73.856700
    </span>
  </div>

  <div id="onboarding-leaflet-map" style="height: 260px;" class="w-full rounded-lg border border-outline-variant/40 z-10"></div>
  
  <input type="hidden" id="station-lat" value="18.5204"/>
  <input type="hidden" id="station-lng" value="73.8567"/>
</div>\n` + oldSection0End;

  code = code.replace(oldSection0End, mapUiBlock);
}

// 3. Update the script at the bottom to initialize map, GPS, reverse geocoding, and save exact coords
const oldScriptTarget = `      const newCharger = dataStore.addCharger({
        hostId: profile.uid,
        hostName: profile.fullName || profile.email,
        hostPhone: profile.phone || '+91 98000 00000',
        title,
        address: \`\${address}, \${city} (PIN \${pincode})\`,
        city,
        pincode,
        powerKW,
        feedType: powerKW > 11 ? 'Three Phase 415V' : 'Single Phase 230V 32A',
        chargerType: 'Type 2 AC (Tethered)',
        tariffPerKWh,
        parkingIncluded: true,
        solarBacked: true,
        status: 'available',
        clearance: '2.4m Covered Bay',
        availability,
        safetyCertified: true
      });`;

const newScriptReplacement = `      const lat = parseFloat(document.getElementById('station-lat').value) || 18.5204;
      const lng = parseFloat(document.getElementById('station-lng').value) || 73.8567;

      const newCharger = dataStore.addCharger({
        hostId: profile.uid,
        hostName: profile.fullName || profile.email,
        hostPhone: profile.phone || '+91 98000 00000',
        title,
        address: \`\${address}, \${city} (PIN \${pincode})\`,
        city,
        pincode,
        lat,
        lng,
        powerKW,
        feedType: powerKW > 11 ? 'Three Phase 415V' : 'Single Phase 230V 32A',
        chargerType: 'Type 2 AC (Tethered)',
        tariffPerKWh,
        parkingIncluded: true,
        solarBacked: true,
        status: 'available',
        clearance: '2.4m Covered Bay',
        availability,
        safetyCertified: true
      });`;

code = code.replace(oldScriptTarget, newScriptReplacement);

// 4. Add map initialization and reverse geocoding logic to script
if (!code.includes('initOnboardingMap')) {
  const scriptInitTarget = `  const profile = await protectRoute(['homeowner']);`;
  const scriptInitReplacement = `  const profile = await protectRoute(['homeowner']);

  // Onboarding Map & GPS State
  let onboardingMap = null;
  let onboardingMarker = null;
  let onboardingRevTimer = null;

  const updateOnboardingCoords = (lat, lng, doReverse = true) => {
    const fixedLat = Number(Number(lat).toFixed(6));
    const fixedLng = Number(Number(lng).toFixed(6));

    const latInput = document.getElementById('station-lat');
    const lngInput = document.getElementById('station-lng');
    const disp = document.getElementById('onboarding-coords-display');

    if (latInput) latInput.value = fixedLat;
    if (lngInput) lngInput.value = fixedLng;
    if (disp) disp.textContent = \`Lat: \${fixedLat.toFixed(6)} | Lng: \${fixedLng.toFixed(6)}\`;

    if (onboardingMarker) onboardingMarker.setLatLng([fixedLat, fixedLng]);

    if (doReverse) {
      clearTimeout(onboardingRevTimer);
      onboardingRevTimer = setTimeout(async () => {
        const statusEl = document.getElementById('onboarding-geo-status');
        if (statusEl) statusEl.textContent = 'Resolving address from pin...';

        try {
          const resp = await fetch(\`https://nominatim.openstreetmap.org/reverse?format=json&lat=\${fixedLat}&lon=\${fixedLng}&addressdetails=1\`, {
            headers: { 'Accept': 'application/json' }
          });
          const data = await resp.json();
          if (data && data.display_name) {
            const addrInput = document.getElementById('station-address');
            const cityInput = document.getElementById('station-city');
            const pinInput = document.getElementById('station-pincode');

            if (addrInput) addrInput.value = data.display_name.split(',').slice(0, 3).join(',').trim();
            if (cityInput) cityInput.value = data.address?.city || data.address?.town || data.address?.suburb || 'Pune';
            if (pinInput && data.address?.postcode) pinInput.value = data.address.postcode;

            if (statusEl) statusEl.textContent = 'Address resolved from map pin';
            if (onboardingMarker) {
              onboardingMarker.bindPopup(\`<b>Selected Location</b><br>\${data.display_name}\`).openPopup();
            }
          }
        } catch (e) {
          if (statusEl) statusEl.textContent = 'Coordinates captured';
        }
      }, 400);
    }
  };

  const initOnboardingMap = (lat = 18.5204, lng = 73.8567) => {
    const el = document.getElementById('onboarding-leaflet-map');
    if (!el || onboardingMap) return;

    onboardingMap = L.map('onboarding-leaflet-map', {
      zoomControl: true,
      attributionControl: false
    }).setView([lat, lng], 13);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(onboardingMap);

    onboardingMarker = L.marker([lat, lng], { draggable: true }).addTo(onboardingMap);
    onboardingMarker.bindPopup('<b>Selected Parking Bay</b><br>Drag pin to fine-tune location.').openPopup();

    onboardingMarker.on('dragend', (e) => {
      const pos = e.target.getLatLng();
      updateOnboardingCoords(pos.lat, pos.lng, true);
    });

    onboardingMap.on('click', (e) => {
      updateOnboardingCoords(e.latlng.lat, e.latlng.lng, true);
    });
  };

  initOnboardingMap(18.5204, 73.8567);

  // GPS Button Handler
  document.getElementById('btn-onboarding-gps')?.addEventListener('click', () => {
    if (!navigator.geolocation) {
      showToast('Geolocation is not supported by your browser.', 'warning');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        if (onboardingMap) onboardingMap.setView([lat, lng], 16);
        updateOnboardingCoords(lat, lng, true);
        showToast('Device GPS coordinates applied.', 'success');
      },
      (err) => {
        showToast('Could not retrieve device location. Please select on the map.', 'warning');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });`;

  code = code.replace(scriptInitTarget, scriptInitReplacement);
}

fs.writeFileSync(targetPath, code, 'utf8');
console.log('Successfully updated onboarding page with Leaflet map, GPS detection & reverse geocoding!');

