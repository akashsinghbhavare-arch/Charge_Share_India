const fs = require('fs');
const html = fs.readFileSync('A:/Community Project Clg/CHARGING POINT PROVIDER/chargeshare_india_provider_dashboard/code.html', 'utf8');

console.log('File size:', html.length);
console.log('Has type="module":', html.includes('type="module"'));
console.log('Has ClientDataStore:', html.includes('class ClientDataStore'));
console.log('Has Leaflet Map container:', html.includes('id="homeowner-leaflet-map"'));
console.log('Has Schedule table:', html.includes('id="schedule-table-body"'));
console.log('Has Locations list:', html.includes('id="locations-list"'));
console.log('Has Nominatim Reverse Geocoding:', html.includes('nominatim.openstreetmap.org/reverse'));
console.log('Has GPS Button:', html.includes('id="btn-detect-gps"'));
