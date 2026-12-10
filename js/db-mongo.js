const fs = require('fs');
const path = require('path');

let MongoClient;
try {
  ({ MongoClient } = require('mongodb'));
} catch (_) {
  MongoClient = null;
}

function loadEnvFile() {
  try {
    const envPath = path.join(__dirname, '..', '.env');
    if (!fs.existsSync(envPath)) return;
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim();
      if (key && !process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch (_) {}
}

loadEnvFile();

const KEY_TO_COLLECTION = {
  cs_chargers_registry_v2: 'chargers',
  cs_bookings_registry_v2: 'bookings',
  cs_transactions_v2: 'transactions',
  cs_payout_requests_v2: 'payout_requests',
  cs_vehicles_v2: 'vehicles',
  cs_reviews_v2: 'reviews',
  cs_disputes_v2: 'disputes',
  cs_notifications_v2: 'notifications',
  cs_registered_users: 'users'
};

let client = null;
let db = null;
let lastError = null;
let connectingPromise = null;

async function connectMongo() {
  if (db) return db;
  if (connectingPromise) return connectingPromise;

  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB || 'chargeshare_india';

  if (!MongoClient) {
    lastError = 'mongodb npm package not installed';
    return null;
  }
  if (!uri) {
    lastError = 'MONGODB_URI is not configured in .env';
    return null;
  }

  connectingPromise = (async () => {
    try {
      client = new MongoClient(uri, {
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 8000
      });
      await client.connect();
      db = client.db(dbName);
      await db.command({ ping: 1 });
      await ensureCollections(db);
      lastError = null;
      console.log(`[MongoDB] Connected to database "${dbName}"`);
      return db;
    } catch (err) {
      lastError = err.message;
      db = null;
      console.warn(`[MongoDB] Connection unavailable: ${err.message}`);
      return null;
    } finally {
      connectingPromise = null;
    }
  })();

  return connectingPromise;
}

async function ensureCollections(database) {
  try {
    const existing = await database.listCollections({}, { nameOnly: true }).toArray();
    const existingNames = new Set(existing.map(c => c.name));
    for (const colName of Object.values(KEY_TO_COLLECTION)) {
      if (!existingNames.has(colName)) {
        await database.createCollection(colName);
      }
    }
    if (!existingNames.has('vehicle_specs')) {
      await database.createCollection('vehicle_specs');
    }
    await database.collection('vehicle_specs').createIndex(
      { companyNormalized: 1, modelNormalized: 1 },
      { unique: true, name: 'uniq_company_model' }
    );
  } catch (err) {
    console.warn(`[MongoDB] ensureCollections warning: ${err.message}`);
  }
}

async function getHealth() {
  const database = await connectMongo();
  if (!database) {
    return { connected: false, database: process.env.MONGODB_DB || 'chargeshare_india', error: lastError };
  }
  try {
    await database.command({ ping: 1 });
    return { connected: true, database: database.databaseName };
  } catch (err) {
    return { connected: false, database: database.databaseName, error: err.message };
  }
}

function enforceFixedConnectorPricing(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  const c2w = Array.isArray(doc.twoWheelerConnectors) ? doc.twoWheelerConnectors.filter(Boolean) : [];
  const c4w = Array.isArray(doc.fourWheelerConnectors) ? doc.fourWheelerConnectors.filter(Boolean) : [];
  if (c2w.length === 0 && c4w.length === 0) return doc;

  const fixedFor = (conn) => (/dc|ccs|chademo/i.test(String(conn || '')) ? 25 : 18);
  const p2w = c2w.length > 0 ? fixedFor(c2w[0]) : null;
  const p4w = c4w.length > 0 ? fixedFor(c4w[0]) : null;
  return {
    ...doc,
    pricingModel: 'per_kwh',
    twoWheelerPricePerKWh: p2w,
    fourWheelerPricePerKWh: p4w,
    tariffPerKWh: p4w || p2w || doc.tariffPerKWh
  };
}

async function syncCollectionKey(storageKey, data) {
  const colName = KEY_TO_COLLECTION[storageKey];
  if (!colName) throw new Error(`Unsupported storage key: ${storageKey}`);
  const database = await connectMongo();
  if (!database) {
    return { synced: false, reason: lastError || 'MongoDB unavailable' };
  }

  const col = database.collection(colName);
  if (Array.isArray(data)) {
    const bulkOps = data
      .filter(doc => doc && typeof doc === 'object')
      .map(rawDoc => {
        const doc = colName === 'chargers' ? enforceFixedConnectorPricing(rawDoc) : rawDoc;
        const docId = doc.id || doc.uid || doc.email;
        if (docId) {
          return {
            replaceOne: {
              filter: { _docKey: String(docId) },
              replacement: { ...doc, _docKey: String(docId), _syncedAt: new Date().toISOString() },
              upsert: true
            }
          };
        }
        return null;
      })
      .filter(Boolean);

    // Keep collection in sync with deleted items too when an array snapshot is synced
    const activeKeys = data.map(d => d && (d.id || d.uid || d.email)).filter(Boolean).map(String);
    await col.deleteMany({ _docKey: { $nin: activeKeys } });
    if (bulkOps.length > 0) {
      await col.bulkWrite(bulkOps, { ordered: false });
    }
    return { synced: true, collection: colName, count: activeKeys.length };
  }

  if (data && typeof data === 'object') {
    const entries = Object.entries(data);
    const bulkOps = entries.map(([k, v]) => ({
      replaceOne: {
        filter: { _docKey: String(k) },
        replacement: { ...(typeof v === 'object' ? v : { value: v }), _docKey: String(k), _syncedAt: new Date().toISOString() },
        upsert: true
      }
    }));
    if (bulkOps.length > 0) {
      await col.bulkWrite(bulkOps, { ordered: false });
    }
    return { synced: true, collection: colName, count: entries.length };
  }

  return { synced: false, reason: 'Invalid payload type' };
}

async function getAllState() {
  const database = await connectMongo();
  if (!database) {
    return { connected: false, error: lastError, collections: {} };
  }
  const collections = {};
  for (const [storageKey, colName] of Object.entries(KEY_TO_COLLECTION)) {
    const docs = await database.collection(colName).find({}, { projection: { _id: 0, _docKey: 0, _syncedAt: 0 } }).toArray();
    if (storageKey === 'cs_registered_users') {
      const obj = {};
      for (const d of docs) {
        const k = d.email || d.uid;
        if (k) obj[k] = d;
      }
      collections[storageKey] = obj;
    } else {
      collections[storageKey] = docs;
    }
  }
  return { connected: true, database: database.databaseName, collections };
}

async function updateChargerStatus(chargerId, operationalStatus, hostId) {
  const database = await connectMongo();
  if (!database) {
    throw new Error(lastError || 'MongoDB unavailable');
  }
  const normalized = String(operationalStatus || '').toLowerCase();
  if (normalized !== 'online' && normalized !== 'offline') {
    throw new Error('Operational status must be either "online" or "offline".');
  }

  const col = database.collection('chargers');
  const existing = await col.findOne({ $or: [{ id: chargerId }, { _docKey: chargerId }] });
  if (!existing) {
    const err = new Error('Charging station not found in database.');
    err.statusCode = 404;
    throw err;
  }
  if (hostId && existing.hostId !== hostId) {
    const err = new Error('Unauthorized: Only the station owner can change availability.');
    err.statusCode = 403;
    throw err;
  }

  const updatedFields = {
    operationalStatus: normalized,
    status: normalized === 'offline' ? 'offline' : 'available',
    updatedAt: new Date().toISOString(),
    _syncedAt: new Date().toISOString()
  };
  await col.updateOne({ _id: existing._id }, { $set: updatedFields });
  const { _id, _docKey, _syncedAt, ...cleanCharger } = { ...existing, ...updatedFields };
  return cleanCharger;
}

async function createProtectedBooking(bookingData) {
  const database = await connectMongo();
  if (!database) {
    throw new Error(lastError || 'MongoDB unavailable');
  }
  const chargersCol = database.collection('chargers');
  const bookingsCol = database.collection('bookings');
  const chargerId = bookingData.chargerId;
  const driverUid = String(bookingData.userId || bookingData.driverId || '').trim();
  if (!chargerId) {
    const err = new Error('chargerId is required.');
    err.statusCode = 400;
    throw err;
  }
  if (!driverUid) {
    const err = new Error('Authenticated EV Owner userId is required.');
    err.statusCode = 400;
    throw err;
  }

  const station = await chargersCol.findOne({ $or: [{ id: chargerId }, { _docKey: chargerId }] });

  if (!station) {
    const err = new Error('Charging station not found.');
    err.statusCode = 404;
    throw err;
  }
  if (!station.hostId) {
    const err = new Error('Charging station is missing a valid Homeowner owner ID.');
    err.statusCode = 400;
    throw err;
  }
  if (
    station.approvalStatus !== 'APPROVED' ||
    station.operationalStatus === 'offline' ||
    station.status === 'offline' ||
    station.status === 'suspended' ||
    station.status === 'paused'
  ) {
    const err = new Error('Station is not eligible for booking (must be Approved and Online).');
    err.statusCode = 403;
    throw err;
  }

  if (String(station.hostId) === driverUid) {
    const err = new Error('You cannot book your own charging station.');
    err.statusCode = 403;
    throw err;
  }

  if (bookingData.date && bookingData.slot) {
    const duplicateUserSlot = await bookingsCol.findOne({
      chargerId: station.id || chargerId,
      $or: [{ userId: driverUid }, { driverId: driverUid }],
      date: bookingData.date,
      slot: bookingData.slot,
      status: { $in: ['pending', 'confirmed', 'active'] }
    });
    if (duplicateUserSlot) {
      const err = new Error(`You already have an active or pending booking for ${bookingData.date} (${bookingData.slot}).`);
      err.statusCode = 409;
      throw err;
    }

    const maxVehicles = Math.max(1, Number(station.maxVehicles || 1));
    const conflicts = await bookingsCol.countDocuments({
      chargerId: station.id || chargerId,
      date: bookingData.date,
      slot: bookingData.slot,
      status: { $in: ['confirmed', 'active'] }
    });
    if (conflicts >= maxVehicles) {
      const err = new Error(`Scheduling Conflict: Station is at capacity for ${bookingData.date} (${bookingData.slot}).`);
      err.statusCode = 409;
      throw err;
    }
  }

  const newId = bookingData.id || `BK-${Math.floor(1000 + Math.random() * 9000)}`;
  const now = new Date().toISOString();
  const { hostPhone: _ignoredPhone, ...safeInput } = bookingData;
  const doc = {
    ...safeInput,
    id: newId,
    chargerId: station.id || chargerId,
    chargerTitle: station.title || station.providerName || bookingData.chargerTitle || 'Charging Station',
    chargerAddress: station.address || bookingData.chargerAddress || '',
    city: station.city || bookingData.city || '',
    stationLat: Number(station.lat ?? bookingData.stationLat ?? 0),
    stationLng: Number(station.lng ?? bookingData.stationLng ?? 0),
    hostId: String(station.hostId),
    hostName: station.providerName || station.hostName || bookingData.hostName || 'Homeowner Host',
    userId: driverUid,
    driverId: driverUid,
    status: 'pending',
    createdAt: bookingData.createdAt || now,
    _docKey: newId,
    _syncedAt: now
  };
  await bookingsCol.replaceOne({ _docKey: newId }, doc, { upsert: true });
  await insertNotification(database, {
    userId: String(station.hostId),
    bookingId: newId,
    type: 'booking_request',
    title: 'New Booking Request',
    message: `${doc.driverName || 'An EV Owner'} requested a slot on ${doc.date || 'upcoming date'} (${doc.slot || 'slot'}) at ${doc.chargerTitle}.`
  });
  const { _docKey, _syncedAt, ...cleanBooking } = doc;
  return cleanBooking;
}

function normalizeVehicleKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

async function getVehicleSpec(company, model) {
  const database = await connectMongo();
  if (!database) return null;
  const companyNormalized = normalizeVehicleKey(company);
  const modelNormalized = normalizeVehicleKey(model);
  if (!companyNormalized || !modelNormalized) return null;
  return database.collection('vehicle_specs').findOne(
    { companyNormalized, modelNormalized },
    { projection: { _id: 0 } }
  );
}

async function saveVehicleSpec(record) {
  const database = await connectMongo();
  if (!database) {
    return { saved: false, reason: lastError || 'MongoDB unavailable' };
  }

  const companyNormalized = normalizeVehicleKey(record.company);
  const modelNormalized = normalizeVehicleKey(record.model);
  if (!companyNormalized || !modelNormalized) {
    throw new Error('Both company and model are required to save vehicle specification.');
  }

  const col = database.collection('vehicle_specs');
  const existing = await col.findOne({ companyNormalized, modelNormalized });
  const now = new Date().toISOString();

  // Never overwrite an existing Verified record with conflicting or unverified data
  const incomingIsVerified = record.status === 'Verified' &&
    Array.isArray(record.batteryCapacities) &&
    record.batteryCapacities.some(b => b && b.status === 'Verified' && Number(b.batteryCapacityKwh) > 0);

  if (existing && existing.status === 'Verified' && !incomingIsVerified) {
    const historyEntry = {
      checkedAt: now,
      status: record.status || 'Needs Review',
      note: 'Preserved existing Verified record instead of overwriting with unverified result.'
    };
    await col.updateOne(
      { _id: existing._id },
      {
        $push: { verificationHistory: { $each: [historyEntry], $slice: -10 } },
        $set: { updatedAt: now }
      }
    );
    const { _id, ...cleanExisting } = existing;
    return { saved: false, protectedExistingVerified: true, record: cleanExisting };
  }

  const doc = {
    company: String(record.company).trim(),
    model: String(record.model).trim(),
    companyNormalized,
    modelNormalized,
    status: record.status || 'Not Verified',
    batteryCapacities: Array.isArray(record.batteryCapacities) ? record.batteryCapacities : [],
    sources: Array.isArray(record.sources) ? record.sources : [],
    lastVerifiedAt: incomingIsVerified ? now : (existing ? existing.lastVerifiedAt : null),
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now
  };

  if (existing && Array.isArray(existing.verificationHistory)) {
    doc.verificationHistory = existing.verificationHistory.slice(-9);
    doc.verificationHistory.push({
      checkedAt: now,
      status: doc.status,
      capacitiesCount: doc.batteryCapacities.length
    });
  } else {
    doc.verificationHistory = [{
      checkedAt: now,
      status: doc.status,
      capacitiesCount: doc.batteryCapacities.length
    }];
  }

  await col.replaceOne(
    { companyNormalized, modelNormalized },
    doc,
    { upsert: true }
  );

  return { saved: true, record: doc };
}

async function getPublicApprovedChargers(filters = {}) {
  const database = await connectMongo();
  if (!database) {
    return { connected: false, chargers: [] };
  }

  const allChargers = await database.collection('chargers').find({}, { projection: { _id: 0, _docKey: 0, _syncedAt: 0 } }).toArray();
  const completedBookings = await database.collection('bookings')
    .find({ status: 'completed' }, { projection: { _id: 0, chargerId: 1 } })
    .toArray();

  const completedMap = {};
  for (const b of completedBookings) {
    if (b && b.chargerId) {
      completedMap[b.chargerId] = (completedMap[b.chargerId] || 0) + 1;
    }
  }

  const isEligible = (c) => {
    if (!c || !c.id || !c.hostId) return false;
    if (c.approvalStatus !== 'APPROVED') return false;
    if (c.operationalStatus === 'offline') return false;
    const st = String(c.status || 'available').toLowerCase();
    if (['offline', 'paused', 'suspended', 'deleted', 'inactive'].includes(st)) return false;
    const lat = Number(c.lat);
    const lng = Number(c.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
    if (lat === 0 && lng === 0) return false;
    return true;
  };

  const haversineKm = (lat1, lon1, lat2, lon2) => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const excludeHostId = String(filters.excludeHostId || '').trim();
  const q = String(filters.q || '').trim().toLowerCase();
  const vehicleType = String(filters.vehicleType || 'all').trim();
  const connector = String(filters.connector || 'all').trim().toLowerCase();
  const chargeType = String(filters.type || 'all').trim().toLowerCase();
  const minPower = parseFloat(filters.minPower || '0') || 0;
  const userLat = filters.lat !== undefined && filters.lat !== '' ? Number(filters.lat) : null;
  const userLng = filters.lng !== undefined && filters.lng !== '' ? Number(filters.lng) : null;
  const radiusKm = filters.radiusKm && filters.radiusKm !== 'all' ? parseFloat(filters.radiusKm) : null;
  const sort = String(filters.sort || 'nearest').trim();

  let list = allChargers.filter(isEligible).map(c => {
    const completedSessionsCount = completedMap[c.id] || 0;
    const distanceKm = (Number.isFinite(userLat) && Number.isFinite(userLng))
      ? Number(haversineKm(userLat, userLng, Number(c.lat), Number(c.lng)).toFixed(2))
      : null;
    const { hostPhone, phone, ...publicCharger } = c;
    return { ...publicCharger, completedSessionsCount, _distanceKm: distanceKm };
  });

  list = list.filter(c => {
    if (excludeHostId && String(c.hostId) === excludeHostId) return false;
    if (q) {
      const hay = [c.providerName, c.hostName, c.title, c.address, c.city, c.district, c.postalCode]
        .filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (vehicleType && vehicleType !== 'all') {
      const vTypes = Array.isArray(c.supportedVehicleCategories) && c.supportedVehicleCategories.length
        ? c.supportedVehicleCategories
        : (Array.isArray(c.vehicleTypes) ? c.vehicleTypes : []);
      const vStr = String(c.vehicleType || '').toLowerCase();
      if (!vTypes.includes(vehicleType) && !vStr.includes(vehicleType.toLowerCase())) {
        if (vTypes.length > 0 || vStr.length > 0) return false;
      }
    }
    if (connector && connector !== 'all') {
      const allConns = [
        ...(Array.isArray(c.twoWheelerConnectors) ? c.twoWheelerConnectors : []),
        ...(Array.isArray(c.fourWheelerConnectors) ? c.fourWheelerConnectors : []),
        c.chargerType || ''
      ].join(' ').toLowerCase();
      if (!allConns.includes(connector)) return false;
    }
    if (chargeType === 'ac') {
      const acDc = String(c.acDcClassification || c.chargerType || '').toLowerCase();
      if (!acDc.includes('ac') && Number(c.powerKW || 0) > 22) return false;
    } else if (chargeType === 'dc') {
      const acDc = String(c.acDcClassification || c.chargerType || '').toLowerCase();
      if (!acDc.includes('dc') && Number(c.powerKW || 0) <= 22) return false;
    }
    if (minPower > 0 && Number(c.powerKW || 0) < minPower) return false;
    if (radiusKm && Number.isFinite(radiusKm) && c._distanceKm !== null && c._distanceKm > radiusKm) return false;
    return true;
  });

  if (sort === 'nearest' && Number.isFinite(userLat) && Number.isFinite(userLng)) {
    list.sort((a, b) => (a._distanceKm ?? 999999) - (b._distanceKm ?? 999999));
  } else if (sort === 'price_asc') {
    list.sort((a, b) => (Number(a.tariffPerKWh || a.hourlyFee || 0)) - (Number(b.tariffPerKWh || b.hourlyFee || 0)));
  } else if (sort === 'power_desc') {
    list.sort((a, b) => (Number(b.powerKW || 0)) - (Number(a.powerKW || 0)));
  } else if (sort === 'recommended') {
    list.sort((a, b) => (b.completedSessionsCount || 0) - (a.completedSessionsCount || 0));
  }

  return { connected: true, chargers: list };
}

function createHttpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function insertNotification(database, { userId, title, message, type = 'info', bookingId = null }) {
  if (!database || !userId) return;
  const id = `NTF-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  await database.collection('notifications').replaceOne(
    { _docKey: id },
    {
      id,
      userId,
      title,
      message,
      type,
      bookingId,
      read: false,
      createdAt: new Date().toISOString(),
      _docKey: id,
      _syncedAt: new Date().toISOString()
    },
    { upsert: true }
  );
}

async function acceptOrRejectBooking({ bookingId, hostId, action, reason = '' }) {
  const database = await connectMongo();
  if (!database) throw createHttpError(lastError || 'MongoDB unavailable', 503);

  const bookingsCol = database.collection('bookings');
  const booking = await bookingsCol.findOne({ $or: [{ id: bookingId }, { _docKey: bookingId }] });
  if (!booking) throw createHttpError('Booking not found.', 404);
  if (hostId && String(booking.hostId) !== String(hostId)) {
    throw createHttpError('Unauthorized: Only the station homeowner can manage this booking.', 403);
  }

  const now = new Date().toISOString();
  if (action === 'accept') {
    if (booking.status !== 'pending') {
      throw createHttpError(`Cannot accept booking in "${booking.status}" status.`, 409);
    }
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const otpExpiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();

    let hostPhone = booking.hostPhone || '';
    if (!hostPhone) {
      const hostUser = await database.collection('users').findOne(
        { $or: [{ uid: booking.hostId }, { id: booking.hostId }, { _docKey: booking.hostId }] },
        { projection: { phone: 1, mobile: 1 } }
      );
      const chargerDoc = await database.collection('chargers').findOne(
        { $or: [{ id: booking.chargerId }, { _docKey: booking.chargerId }] },
        { projection: { hostPhone: 1, phone: 1 } }
      );
      hostPhone = (hostUser && (hostUser.phone || hostUser.mobile)) ||
        (chargerDoc && (chargerDoc.hostPhone || chargerDoc.phone)) || '';
    }

    const updated = {
      ...booking,
      status: 'confirmed',
      otp,
      otpGeneratedAt: now,
      otpExpiresAt,
      otpUsed: false,
      otpAttempts: 0,
      acceptedAt: now,
      hostPhone,
      _syncedAt: now
    };
    await bookingsCol.replaceOne({ _docKey: booking._docKey || booking.id }, updated, { upsert: true });
    await insertNotification(database, {
      userId: booking.userId,
      bookingId: booking.id,
      type: 'success',
      title: 'Booking Confirmed!',
      message: `Your booking at ${booking.stationName || 'charging station'} is confirmed. OTP: ${otp}.`
    });
    const { _id, _docKey, _syncedAt, ...clean } = updated;
    return clean;
  }

  if (action === 'reject') {
    if (!['pending', 'confirmed'].includes(booking.status)) {
      throw createHttpError(`Cannot reject booking in "${booking.status}" status.`, 409);
    }
    const updated = {
      ...booking,
      status: 'rejected',
      rejectionReason: String(reason || '').trim(),
      rejectedAt: now,
      _syncedAt: now
    };
    await bookingsCol.replaceOne({ _docKey: booking._docKey || booking.id }, updated, { upsert: true });
    await insertNotification(database, {
      userId: booking.userId,
      bookingId: booking.id,
      type: 'warning',
      title: 'Booking Declined',
      message: `Your booking request at ${booking.stationName || 'charging station'} was declined.${reason ? ' Reason: ' + reason : ''}`
    });
    const { _id, _docKey, _syncedAt, ...clean } = updated;
    return clean;
  }

  throw createHttpError('Invalid action. Must be "accept" or "reject".', 400);
}

async function confirmBookingArrival({ bookingId, userId, lat, lng, accuracy }) {
  const database = await connectMongo();
  if (!database) throw createHttpError(lastError || 'MongoDB unavailable', 503);

  const bookingsCol = database.collection('bookings');
  const booking = await bookingsCol.findOne({ $or: [{ id: bookingId }, { _docKey: bookingId }] });
  if (!booking) throw createHttpError('Booking not found.', 404);
  if (userId && String(booking.userId) !== String(userId)) {
    throw createHttpError('Unauthorized: Only the booking EV Owner can confirm arrival.', 403);
  }
  if (booking.status !== 'confirmed') {
    throw createHttpError('Arrival can only be confirmed for confirmed bookings.', 409);
  }

  const uLat = Number(lat);
  const uLng = Number(lng);
  if (!Number.isFinite(uLat) || !Number.isFinite(uLng) || (uLat === 0 && uLng === 0)) {
    throw createHttpError('Valid live GPS coordinates are required to confirm arrival.', 400);
  }
  if (accuracy !== undefined && accuracy !== null && Number(accuracy) > 150) {
    throw createHttpError(`GPS accuracy is too low (${Math.round(Number(accuracy))}m). Please enable high-accuracy GPS.`, 400);
  }

  const charger = booking.chargerId
    ? await database.collection('chargers').findOne({ $or: [{ id: booking.chargerId }, { _docKey: booking.chargerId }] })
    : null;
  const sLat = Number(charger ? charger.lat : booking.stationLat);
  const sLng = Number(charger ? charger.lng : booking.stationLng);
  if (!Number.isFinite(sLat) || !Number.isFinite(sLng) || (sLat === 0 && sLng === 0)) {
    throw createHttpError('Station coordinates are unavailable.', 400);
  }

  const distanceMeters = haversineMeters(uLat, uLng, sLat, sLng);
  if (distanceMeters > 100) {
    throw createHttpError(
      `You are ${Math.round(distanceMeters)}m away from the station. Move within 100m to confirm arrival.`,
      403
    );
  }

  if (booking.arrivedAt) {
    const { _id, _docKey, _syncedAt, ...cleanExisting } = booking;
    return { alreadyConfirmed: true, distanceMeters: Math.round(distanceMeters), booking: cleanExisting };
  }

  const now = new Date().toISOString();
  const updated = {
    ...booking,
    arrivedAt: now,
    arrivalVerified: true,
    arrivalCoords: {
      lat: uLat,
      lng: uLng,
      accuracy: accuracy !== undefined ? Number(accuracy) : null,
      distanceMeters: Math.round(distanceMeters)
    },
    _syncedAt: now
  };
  await bookingsCol.replaceOne({ _docKey: booking._docKey || booking.id }, updated, { upsert: true });
  await insertNotification(database, {
    userId: booking.hostId,
    bookingId: booking.id,
    type: 'info',
    title: 'EV Driver Arrived!',
    message: `${booking.driverName || 'EV Owner'} has arrived at ${booking.stationName || 'your station'} (${Math.round(distanceMeters)}m away). Ready for OTP verification.`
  });
  const { _id, _docKey, _syncedAt, ...clean } = updated;
  return { alreadyConfirmed: false, distanceMeters: Math.round(distanceMeters), booking: clean };
}

async function verifyBookingOtpAndStart({ bookingId, hostId, otp, startBatteryPct, startMeterKWh }) {
  const database = await connectMongo();
  if (!database) throw createHttpError(lastError || 'MongoDB unavailable', 503);

  const bookingsCol = database.collection('bookings');
  const booking = await bookingsCol.findOne({ $or: [{ id: bookingId }, { _docKey: bookingId }] });
  if (!booking) throw createHttpError('Booking not found.', 404);
  if (hostId && String(booking.hostId) !== String(hostId)) {
    throw createHttpError('Unauthorized: Only the station homeowner can start this session.', 403);
  }
  if (booking.status !== 'confirmed') {
    throw createHttpError(`Cannot start session from "${booking.status}" status.`, 409);
  }
  if (booking.otpUsed) {
    throw createHttpError('This OTP has already been used.', 409);
  }
  if (booking.otpExpiresAt && Date.now() > Date.parse(booking.otpExpiresAt)) {
    throw createHttpError('OTP has expired. Ask the driver to request a new booking.', 410);
  }
  const attempts = Number(booking.otpAttempts || 0);
  if (attempts >= 5) {
    throw createHttpError('Maximum OTP verification attempts exceeded.', 429);
  }

  const submittedOtp = String(otp || '').trim();
  const expectedOtp = String(booking.otp || '').trim();
  if (!submittedOtp || submittedOtp !== expectedOtp) {
    const nextAttempts = attempts + 1;
    await bookingsCol.updateOne(
      { _docKey: booking._docKey || booking.id },
      { $set: { otpAttempts: nextAttempts, _syncedAt: new Date().toISOString() } }
    );
    throw createHttpError(`Invalid OTP. ${Math.max(0, 5 - nextAttempts)} attempts remaining.`, 401);
  }

  const sPct = Number(startBatteryPct);
  const sMeter = Number(startMeterKWh);
  if (!Number.isFinite(sPct) || sPct < 0 || sPct > 100) {
    throw createHttpError('Valid starting battery percentage (0-100%) is required.', 400);
  }
  if (!Number.isFinite(sMeter) || sMeter < 0) {
    throw createHttpError('Valid starting electricity meter reading (kWh >= 0) is required.', 400);
  }

  const now = new Date().toISOString();
  const updated = {
    ...booking,
    status: 'active',
    otpUsed: true,
    otpVerifiedAt: now,
    startedAt: now,
    startBatteryPct: sPct,
    startMeterKWh: sMeter,
    _syncedAt: now
  };
  await bookingsCol.replaceOne({ _docKey: booking._docKey || booking.id }, updated, { upsert: true });
  await insertNotification(database, {
    userId: booking.userId,
    bookingId: booking.id,
    type: 'success',
    title: 'Charging Session Started',
    message: `Session started at ${booking.stationName || 'station'} (Start SOC: ${sPct}%, Meter: ${sMeter} kWh).`
  });
  const { _id, _docKey, _syncedAt, ...clean } = updated;
  return clean;
}

async function getHostBookings(hostId) {
  const cleanHostId = String(hostId || '').trim();
  if (!cleanHostId) {
    throw createHttpError('hostId is required.', 400);
  }
  const database = await connectMongo();
  if (!database) {
    return { connected: false, bookings: [] };
  }
  const hostChargers = await database.collection('chargers')
    .find({ hostId: cleanHostId }, { projection: { _id: 0, id: 1 } })
    .toArray();
  const hostChargerIds = hostChargers.map(c => c.id).filter(Boolean);

  const query = hostChargerIds.length > 0
    ? { $or: [{ hostId: cleanHostId }, { chargerId: { $in: hostChargerIds } }] }
    : { hostId: cleanHostId };

  const bookings = await database.collection('bookings')
    .find(query, { projection: { _id: 0, _docKey: 0, _syncedAt: 0 } })
    .sort({ createdAt: -1 })
    .toArray();

  return { connected: true, bookings };
}

async function getDriverBookings(userId) {
  const cleanUserId = String(userId || '').trim();
  if (!cleanUserId) {
    throw createHttpError('userId is required.', 400);
  }
  const database = await connectMongo();
  if (!database) {
    return { connected: false, bookings: [] };
  }
  const rawBookings = await database.collection('bookings')
    .find({ $or: [{ userId: cleanUserId }, { driverId: cleanUserId }] }, { projection: { _id: 0, _docKey: 0, _syncedAt: 0 } })
    .sort({ createdAt: -1 })
    .toArray();

  const bookings = rawBookings.map(b => {
    if (!['confirmed', 'active'].includes(b.status)) {
      const { hostPhone, ...rest } = b;
      return rest;
    }
    return b;
  });

  return { connected: true, bookings };
}

async function completeChargingSessionWithInvoice({
  bookingId,
  hostId,
  endBatteryPct,
  endMeterKWh,
  startBatteryPct,
  startMeterKWh
}) {
  const database = await connectMongo();
  if (!database) throw createHttpError(lastError || 'MongoDB unavailable', 503);

  const bookingsCol = database.collection('bookings');
  const booking = await bookingsCol.findOne({ $or: [{ id: bookingId }, { _docKey: bookingId }] });
  if (!booking) throw createHttpError('Booking not found.', 404);
  if (hostId && String(booking.hostId) !== String(hostId)) {
    throw createHttpError('Unauthorized: Only the station homeowner can complete this session.', 403);
  }
  if (booking.status === 'completed' || booking.invoiceId) {
    throw createHttpError('Duplicate completion rejected: Session is already completed and invoiced.', 409);
  }
  if (!['active', 'confirmed'].includes(booking.status)) {
    throw createHttpError(`Cannot complete session in "${booking.status}" status.`, 409);
  }

  const sPct = startBatteryPct !== undefined && startBatteryPct !== null && startBatteryPct !== ''
    ? Number(startBatteryPct)
    : Number(booking.startBatteryPct);
  const ePct = Number(endBatteryPct);
  if (!Number.isFinite(sPct) || sPct < 0 || sPct > 100) {
    throw createHttpError('Valid starting battery percentage (0-100%) is required.', 400);
  }
  if (!Number.isFinite(ePct) || ePct < sPct || ePct > 100) {
    throw createHttpError('Ending battery percentage must be >= starting percentage and <= 100%.', 400);
  }

  const sMeter = startMeterKWh !== undefined && startMeterKWh !== null && startMeterKWh !== ''
    ? Number(startMeterKWh)
    : Number(booking.startMeterKWh);
  const eMeter = Number(endMeterKWh);
  if (!Number.isFinite(sMeter) || sMeter < 0) {
    throw createHttpError('Valid starting meter reading (kWh >= 0) is required.', 400);
  }
  if (!Number.isFinite(eMeter) || eMeter < sMeter) {
    throw createHttpError('Ending meter reading must be >= starting meter reading.', 400);
  }

  const actualUnits = Number((eMeter - sMeter).toFixed(2));
  const charger = booking.chargerId
    ? await database.collection('chargers').findOne({ $or: [{ id: booking.chargerId }, { _docKey: booking.chargerId }] })
    : null;
  const ratePerKWh = Number((charger && charger.tariffPerKWh) || booking.tariffPerKWh || booking.hourlyFee || 18);

  let vehicleBatteryKWh = Number(booking.vehicleBatteryKWh || 0);
  if (!vehicleBatteryKWh && booking.userId) {
    const vehs = await database.collection('vehicles').find({ userId: booking.userId }).toArray();
    const matched = vehs.find(v => v.id === booking.vehicleId) || vehs.find(v => v.isPreferred) || vehs[0];
    if (matched) vehicleBatteryKWh = Number(matched.batteryKWh || 0);
  }

  const batteryEnergyAddedKWh = vehicleBatteryKWh > 0
    ? Number(((vehicleBatteryKWh * (ePct - sPct)) / 100).toFixed(2))
    : null;

  const discrepancyKWh = batteryEnergyAddedKWh !== null
    ? Number(Math.abs(actualUnits - batteryEnergyAddedKWh).toFixed(2))
    : 0;
  const discrepancyFlagged = batteryEnergyAddedKWh !== null && actualUnits > 0
    ? discrepancyKWh > Math.max(3, batteryEnergyAddedKWh * 0.35)
    : false;

  const energyCharge = Math.round(actualUnits * ratePerKWh);
  const platformFee = Math.round(energyCharge * 0.10);
  const netEarnings = energyCharge - platformFee;
  const now = new Date().toISOString();
  const invoiceId = `INV-${String(booking.id || 'BK').replace(/^BK-/, '')}-${Date.now().toString().slice(-4)}`;
  const paymentStatus = 'Simulated / Settled';

  const updated = {
    ...booking,
    status: 'completed',
    completedAt: now,
    startBatteryPct: sPct,
    endBatteryPct: ePct,
    startMeterKWh: sMeter,
    endMeterKWh: eMeter,
    actualUnits,
    vehicleBatteryKWh: vehicleBatteryKWh || null,
    batteryEnergyAddedKWh,
    discrepancyKWh,
    discrepancyFlagged,
    tariffPerKWh: ratePerKWh,
    energyCharge,
    finalAmount: energyCharge,
    amount: energyCharge,
    platformFee,
    netEarnings,
    invoiceId,
    paymentStatus,
    _syncedAt: now
  };

  await bookingsCol.replaceOne({ _docKey: booking._docKey || booking.id }, updated, { upsert: true });

  const txId = `TXN-${Date.now()}`;
  await database.collection('transactions').replaceOne(
    { _docKey: txId },
    {
      id: txId,
      invoiceId,
      bookingId: booking.id,
      userId: booking.userId,
      hostId: booking.hostId,
      stationName: booking.stationName || 'Home Charging Point',
      amount: energyCharge,
      platformFee,
      netEarnings,
      unitsKWh: actualUnits,
      batteryEnergyAddedKWh,
      tariffPerKWh: ratePerKWh,
      paymentStatus,
      type: 'charging_session',
      status: 'settled',
      createdAt: now,
      _docKey: txId,
      _syncedAt: now
    },
    { upsert: true }
  );

  await insertNotification(database, {
    userId: booking.userId,
    bookingId: booking.id,
    type: 'success',
    title: 'Charging Completed & Invoice Ready',
    message: `Invoice ${invoiceId}: ${actualUnits} kWh metered @ ₹${ratePerKWh}/kWh = ₹${energyCharge}.`
  });

  const { _id, _docKey, _syncedAt, ...clean } = updated;
  return clean;
}

async function getHostBookings(hostId) {
  const cleanHostId = String(hostId || '').trim();
  if (!cleanHostId) {
    throw createHttpError('hostId is required.', 400);
  }
  const database = await connectMongo();
  if (!database) {
    return { connected: false, bookings: [] };
  }
  const hostChargers = await database.collection('chargers')
    .find({ hostId: cleanHostId }, { projection: { _id: 0, id: 1 } })
    .toArray();
  const hostChargerIds = hostChargers.map(c => c.id).filter(Boolean);

  const query = hostChargerIds.length > 0
    ? { $or: [{ hostId: cleanHostId }, { chargerId: { $in: hostChargerIds } }] }
    : { hostId: cleanHostId };

  const bookings = await database.collection('bookings')
    .find(query, { projection: { _id: 0, _docKey: 0, _syncedAt: 0 } })
    .sort({ createdAt: -1 })
    .toArray();

  return { connected: true, bookings };
}

async function getDriverBookings(userId) {
  const cleanUserId = String(userId || '').trim();
  if (!cleanUserId) {
    throw createHttpError('userId is required.', 400);
  }
  const database = await connectMongo();
  if (!database) {
    return { connected: false, bookings: [] };
  }
  const rawBookings = await database.collection('bookings')
    .find({ $or: [{ userId: cleanUserId }, { driverId: cleanUserId }] }, { projection: { _id: 0, _docKey: 0, _syncedAt: 0 } })
    .sort({ createdAt: -1 })
    .toArray();

  const bookings = rawBookings.map(b => {
    if (!['confirmed', 'active'].includes(b.status)) {
      const { hostPhone, ...rest } = b;
      return rest;
    }
    return b;
  });

  return { connected: true, bookings };
}

module.exports = {
  connectMongo,
  getHealth,
  syncCollectionKey,
  getAllState,
  updateChargerStatus,
  createProtectedBooking,
  getVehicleSpec,
  saveVehicleSpec,
  getPublicApprovedChargers,
  getHostBookings,
  getDriverBookings,
  acceptOrRejectBooking,
  confirmBookingArrival,
  verifyBookingOtpAndStart,
  completeChargingSessionWithInvoice,
  KEY_TO_COLLECTION
};
