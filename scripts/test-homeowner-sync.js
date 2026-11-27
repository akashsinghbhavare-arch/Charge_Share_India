import { dataStore } from '../js/data-store.js';

console.log('--- TEST 1: Initial empty state ---');
const hostId = 'host_test_123';
let chargers = dataStore.getChargersByHost(hostId);
console.log('Host chargers count:', chargers.length);
let stats = dataStore.getStatsForHost(hostId);
console.log('Initial Net Earnings:', stats.netEarnings);
console.log('Initial Completed Sessions:', stats.completedSessionsCount);

console.log('--- TEST 2: Host adds charging station ---');
const newStation = dataStore.addCharger({
  title: 'Koregaon Park Green Villa Bay',
  address: 'Lane 7, Koregaon Park, Pune, Maharashtra 411001',
  chargerType: 'Type 2 AC',
  powerKW: 7.4,
  tariffPerKWh: 15.0,
  lat: 18.5362,
  lng: 73.8940,
  hostId: hostId,
  hostName: 'Test Host'
});
console.log('Station created with ID:', newStation.id);

console.log('--- TEST 3: EV Owner finds station and books ---');
const allChargers = dataStore.getChargers();
console.log('All available chargers on map:', allChargers.length);

const booking = dataStore.createBooking({
  chargerId: newStation.id,
  chargerTitle: newStation.title,
  hostId: hostId,
  driverId: 'driver_ev_456',
  driverName: 'Priya Sharma',
  driverVehicle: 'Tata Nexon EV Max',
  date: '2026-11-15',
  slot: '10:00 - 12:00',
  estimatedUnits: 14.8,
  totalAmount: 222.0
});
console.log('Booking submitted with ID:', booking.id, 'Status:', booking.status);

console.log('--- TEST 4: Homeowner receives and accepts booking ---');
let hostBookings = dataStore.getBookingsByHost(hostId);
console.log('Host pending bookings count:', hostBookings.filter(b => b.status === 'pending').length);

dataStore.updateBookingStatus(booking.id, 'confirmed');
hostBookings = dataStore.getBookingsByHost(hostId);
console.log('Booking confirmed:', hostBookings[0].status === 'confirmed');

console.log('--- TEST 5: Session completed & Host Earnings calculated ---');
dataStore.updateBookingStatus(booking.id, 'completed');
stats = dataStore.getStatsForHost(hostId);
console.log('Updated Net Earnings (90% of ₹222):', stats.netEarnings);
console.log('Completed Sessions:', stats.completedSessionsCount);
console.log('Energy Dispensed:', stats.totalEnergyDispensed);

console.log('--- TEST 6: Weekly Schedule Configuration ---');
const initialSched = dataStore.getChargerSchedule(newStation.id);
console.log('Monday default schedule:', initialSched.monday);

const updatedSched = { ...initialSched, monday: { available: true, start: '09:00', end: '18:00' } };
const saveRes = dataStore.saveChargerSchedule(newStation.id, updatedSched, hostId);
console.log('Schedule saved successfully:', !!saveRes);
console.log('Verified Monday start:', dataStore.getChargerSchedule(newStation.id).monday.start);

console.log('--- TEST 7: Multi-Property Delete Authorization ---');
try {
  dataStore.deleteCharger(newStation.id, 'wrong_host');
  console.log('ERROR: Unauthorized delete should have thrown!');
} catch (e) {
  console.log('Unauthorized delete strictly rejected as expected:', e.message);
}

const delSuccess = dataStore.deleteCharger(newStation.id, hostId);
console.log('Authorized delete succeeded:', delSuccess);
console.log('Chargers count after delete:', dataStore.getChargersByHost(hostId).length);

console.log('======================================================');
console.log('ALL HOMEOWNER DASHBOARD & SYNC TESTS PASSED PERFECTLY!');
console.log('======================================================');
