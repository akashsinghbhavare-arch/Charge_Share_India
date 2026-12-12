const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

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
    await database.collection('users').createIndex(
      { emailNormalized: 1 },
      { unique: true, sparse: true, name: 'uniq_user_email' }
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
    let existingBookingsMap = null;
    if (colName === 'bookings') {
      const existingDocs = await col.find({}, { projection: { _id: 0 } }).toArray();
      existingBookingsMap = new Map(existingDocs.map(d => [String(d._docKey || d.id), d]));
    }
    const STATUS_RANK = { pending: 1, confirmed: 2, active: 3, completed: 4, rejected: 4, cancelled: 4, expired: 4 };

    const bulkOps = data
      .filter(doc => doc && typeof doc === 'object')
      .map(rawDoc => {
        let doc = colName === 'chargers' ? enforceFixedConnectorPricing(rawDoc) : rawDoc;
        const docId = doc.id || doc.uid || doc.email;
        if (docId) {
          if (colName === 'bookings' && existingBookingsMap && existingBookingsMap.has(String(docId))) {
            const prev = existingBookingsMap.get(String(docId));
            const prevRank = STATUS_RANK[prev.status] || 0;
            const nextRank = STATUS_RANK[doc.status] || 0;
            doc = {
              ...prev,
              ...doc,
              status: prevRank > nextRank ? prev.status : (doc.status || prev.status),
              otpHash: prev.otpHash || doc.otpHash,
              otpSalt: prev.otpSalt || doc.otpSalt,
              otpEncryptedForDriver: prev.otpEncryptedForDriver || doc.otpEncryptedForDriver,
              otpGeneratedAt: prev.otpGeneratedAt || doc.otpGeneratedAt,
              otpExpiresAt: prev.otpExpiresAt || doc.otpExpiresAt,
              otpUsed: prev.otpUsed ?? doc.otpUsed,
              otpVerified: prev.otpVerified ?? doc.otpVerified,
              otpAttempts: Math.max(Number(prev.otpAttempts || 0), Number(doc.otpAttempts || 0))
            };
            delete doc.otp;
            delete doc.checkInOtp;
          }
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
    let existingUsersMap = null;
    if (colName === 'users') {
      const existingUsers = await col.find({}, { projection: { _id: 0 } }).toArray();
      existingUsersMap = new Map();
      for (const u of existingUsers) {
        if (u._docKey) existingUsersMap.set(String(u._docKey), u);
        if (u.email) existingUsersMap.set(String(u.email).toLowerCase(), u);
      }
    }
    const bulkOps = entries.map(([k, v]) => {
      let replacement = { ...(typeof v === 'object' ? v : { value: v }), _docKey: String(k), _syncedAt: new Date().toISOString() };
      if (colName === 'users' && existingUsersMap) {
        const prev = existingUsersMap.get(String(k)) || existingUsersMap.get(String(k).toLowerCase());
        if (prev) {
          replacement = {
            ...prev,
            ...replacement,
            emailNormalized: prev.emailNormalized || (replacement.email ? String(replacement.email).toLowerCase() : undefined),
            passwordHash: prev.passwordHash || replacement.passwordHash,
            passwordSalt: prev.passwordSalt || replacement.passwordSalt
          };
        }
      }
      return {
        replaceOne: {
          filter: { _docKey: String(k) },
          replacement,
          upsert: true
        }
      };
    });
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
    } else if (colName === 'bookings') {
      collections[storageKey] = docs.map(sanitizeBookingForHost);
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

function getOtpSecret() {
  return process.env.OTP_ENCRYPTION_SECRET || process.env.JWT_SECRET || 'chargeshare-india-secure-otp-secret-v1';
}

function generateSecureOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtp(bookingId, otp, salt) {
  return crypto
    .createHmac('sha256', getOtpSecret())
    .update(`${String(bookingId)}:${String(salt)}:${String(otp)}`)
    .digest('hex');
}

function verifyOtpHash(bookingId, otp, salt, expectedHash) {
  if (!otp || !salt || !expectedHash) return false;
  const actualHex = hashOtp(bookingId, otp, salt);
  const a = Buffer.from(actualHex, 'hex');
  const b = Buffer.from(String(expectedHash), 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function encryptOtpForDriver(otp) {
  const key = crypto.createHash('sha256').update(getOtpSecret()).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(String(otp), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

function decryptOtpForDriver(token) {
  try {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split(':');
    if (parts.length !== 3) return null;
    const key = crypto.createHash('sha256').update(getOtpSecret()).digest();
    const iv = Buffer.from(parts[0], 'hex');
    const tag = Buffer.from(parts[1], 'hex');
    const enc = Buffer.from(parts[2], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
  } catch (_) {
    return null;
  }
}

function sanitizeBookingForHost(doc) {
  if (!doc) return doc;
  const { _id, _docKey, _syncedAt, otp, checkInOtp, otpHash, otpSalt, otpEncryptedForDriver, ...clean } = doc;
  return clean;
}

function sanitizeBookingForDriver(doc) {
  if (!doc) return doc;
  const { _id, _docKey, _syncedAt, otpHash, otpSalt, otpEncryptedForDriver, ...rest } = doc;
  if (!['confirmed', 'active'].includes(rest.status)) {
    delete rest.hostPhone;
  }
  if (rest.status === 'confirmed' && !rest.otpUsed && otpEncryptedForDriver) {
    const plainOtp = decryptOtpForDriver(otpEncryptedForDriver);
    if (plainOtp) rest.otp = plainOtp;
  } else if (rest.status !== 'confirmed' || rest.otpUsed) {
    delete rest.otp;
    delete rest.checkInOtp;
  }
  return rest;
}

function determineStationChargingType(station, booking) {
  const raw = [
    station && station.acDcClassification,
    station && station.chargerType,
    booking && booking.chargingType,
    Array.isArray(station && station.fourWheelerConnectors) ? station.fourWheelerConnectors.join(' ') : '',
    Array.isArray(station && station.twoWheelerConnectors) ? station.twoWheelerConnectors.join(' ') : ''
  ].filter(Boolean).join(' ').toLowerCase();

  if (raw.includes('dc') || raw.includes('ccs') || raw.includes('chademo')) {
    return { chargingType: 'DC', ratePerKWh: 25 };
  }
  return { chargingType: 'AC', ratePerKWh: 18 };
}

async function resolveVerifiedVehicleDetails(database, booking) {
  let vehicleBatteryKWh = Number(booking.vehicleBatteryKWh || 0);
  let vehicleVariant = booking.vehicleVariant || '';
  let vehicleModel = booking.driverVehicle || '';

  if (booking.userId || booking.driverId) {
    const uid = String(booking.userId || booking.driverId);
    const vehs = await database.collection('vehicles').find({ userId: uid }).toArray();
    const matched = vehs.find(v => v.id === booking.vehicleId) || vehs.find(v => v.isPreferred) || vehs[0];
    if (matched) {
      if (!vehicleBatteryKWh && Number(matched.batteryKWh) > 0) {
        vehicleBatteryKWh = Number(matched.batteryKWh);
      }
      if (!vehicleVariant && matched.variant) {
        vehicleVariant = matched.variant;
      }
      if (!vehicleModel && matched.make) {
        vehicleModel = `${matched.make} ${matched.model || ''}`.trim();
      }
    }
  }
  return { vehicleBatteryKWh, vehicleVariant, vehicleModel };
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
    const otp = generateSecureOtp();
    const otpSalt = crypto.randomBytes(16).toString('hex');
    const otpHash = hashOtp(booking.id, otp, otpSalt);
    const otpEncryptedForDriver = encryptOtpForDriver(otp);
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
      otpHash,
      otpSalt,
      otpEncryptedForDriver,
      otpGeneratedAt: now,
      otpExpiresAt,
      otpUsed: false,
      otpVerified: false,
      otpAttempts: 0,
      acceptedAt: now,
      hostPhone,
      _syncedAt: now
    };
    delete updated.otp;
    delete updated.checkInOtp;

    await bookingsCol.replaceOne({ _docKey: booking._docKey || booking.id }, updated, { upsert: true });
    await insertNotification(database, {
      userId: booking.userId || booking.driverId,
      bookingId: booking.id,
      type: 'success',
      title: 'Booking Confirmed!',
      message: `Your booking at ${booking.chargerTitle || booking.stationName || 'charging station'} is confirmed. View your check-in OTP in My Bookings.`
    });
    return sanitizeBookingForHost(updated);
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

  const proximityThresholdMeters = Math.max(10, Number(process.env.ARRIVAL_PROXIMITY_METERS || 100));
  const distanceMeters = haversineMeters(uLat, uLng, sLat, sLng);
  if (distanceMeters > proximityThresholdMeters) {
    throw createHttpError(
      `You are ${Math.round(distanceMeters)}m away from the station. Move within ${proximityThresholdMeters}m to confirm arrival.`,
      403
    );
  }

  if (booking.arrivedAt) {
    return { alreadyConfirmed: true, distanceMeters: Math.round(distanceMeters), booking: sanitizeBookingForDriver(booking) };
  }

  const now = new Date().toISOString();
  const updated = {
    ...booking,
    arrivedAt: now,
    arrivalStatus: 'arrived',
    arrivalVerified: false,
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
    message: `${booking.driverName || 'EV Owner'} has reached ${booking.chargerTitle || booking.stationName || 'your station'} (${Math.round(distanceMeters)}m away) and is ready for OTP verification.`
  });
  return { alreadyConfirmed: false, distanceMeters: Math.round(distanceMeters), booking: sanitizeBookingForDriver(updated) };
}

async function verifyBookingOtp({ bookingId, hostId, otp }) {
  const database = await connectMongo();
  if (!database) throw createHttpError(lastError || 'MongoDB unavailable', 503);

  const bookingsCol = database.collection('bookings');
  const booking = await bookingsCol.findOne({ $or: [{ id: bookingId }, { _docKey: bookingId }] });
  if (!booking) throw createHttpError('Booking not found.', 404);
  if (!hostId || String(booking.hostId) !== String(hostId)) {
    throw createHttpError('Unauthorized: Only the authorized Homeowner can verify this reservation OTP.', 403);
  }
  if (booking.status !== 'confirmed') {
    throw createHttpError(`Cannot verify OTP for reservation in "${booking.status}" status.`, 409);
  }
  if (booking.otpUsed || booking.otpVerified) {
    throw createHttpError('This OTP has already been used.', 409);
  }
  if (booking.otpExpiresAt && Date.now() > Date.parse(booking.otpExpiresAt)) {
    throw createHttpError('OTP has expired. Ask the EV Owner to request a new booking.', 410);
  }
  const attempts = Number(booking.otpAttempts || 0);
  if (attempts >= 5) {
    throw createHttpError('Maximum OTP verification attempts exceeded.', 429);
  }

  const submittedOtp = String(otp || '').trim();
  const isHashMatch = booking.otpHash && booking.otpSalt
    ? verifyOtpHash(booking.id, submittedOtp, booking.otpSalt, booking.otpHash)
    : (booking.otp && submittedOtp === String(booking.otp).trim());

  if (!submittedOtp || !isHashMatch) {
    const nextAttempts = attempts + 1;
    await bookingsCol.updateOne(
      { _docKey: booking._docKey || booking.id },
      { $set: { otpAttempts: nextAttempts, _syncedAt: new Date().toISOString() } }
    );
    throw createHttpError(`Invalid OTP. ${Math.max(0, 5 - nextAttempts)} attempts remaining.`, 401);
  }

  const now = new Date().toISOString();
  const updated = {
    ...booking,
    otpUsed: true,
    otpVerified: true,
    arrivalVerified: true,
    otpVerifiedAt: now,
    _syncedAt: now
  };
  await bookingsCol.replaceOne({ _docKey: booking._docKey || booking.id }, updated, { upsert: true });
  return sanitizeBookingForHost(updated);
}

async function startChargingSession({ bookingId, hostId, startBatteryPct }) {
  const database = await connectMongo();
  if (!database) throw createHttpError(lastError || 'MongoDB unavailable', 503);

  const bookingsCol = database.collection('bookings');
  const booking = await bookingsCol.findOne({ $or: [{ id: bookingId }, { _docKey: bookingId }] });
  if (!booking) throw createHttpError('Booking not found.', 404);
  if (!hostId || String(booking.hostId) !== String(hostId)) {
    throw createHttpError('Unauthorized: Only the station Homeowner can start this session.', 403);
  }
  if (booking.status === 'active' || booking.startedAt) {
    throw createHttpError('An active charging session already exists for this reservation.', 409);
  }
  if (booking.status !== 'confirmed') {
    throw createHttpError(`Cannot start session from "${booking.status}" status.`, 409);
  }
  if (!booking.otpVerified) {
    throw createHttpError('OTP must be verified before starting the charging session.', 403);
  }

  const sPct = Number(startBatteryPct);
  if (startBatteryPct === undefined || startBatteryPct === null || startBatteryPct === '' || !Number.isFinite(sPct) || sPct < 0 || sPct > 100) {
    throw createHttpError('Valid Starting Battery Percentage (0-100%) is required.', 400);
  }

  const { vehicleBatteryKWh, vehicleVariant, vehicleModel } = await resolveVerifiedVehicleDetails(database, booking);
  if (!Number.isFinite(vehicleBatteryKWh) || vehicleBatteryKWh <= 0) {
    throw createHttpError('Verified vehicle battery capacity (kWh) is missing for the selected EV.', 400);
  }

  const charger = booking.chargerId
    ? await database.collection('chargers').findOne({ $or: [{ id: booking.chargerId }, { _docKey: booking.chargerId }] })
    : null;
  const { chargingType, ratePerKWh } = determineStationChargingType(charger, booking);

  const now = new Date().toISOString();
  const updated = {
    ...booking,
    status: 'active',
    startedAt: now,
    sessionStartedAt: now,
    startBatteryPct: sPct,
    vehicleBatteryKWh,
    vehicleVariant: vehicleVariant || booking.vehicleVariant || '',
    driverVehicle: booking.driverVehicle || vehicleModel,
    chargingType,
    tariffPerKWh: ratePerKWh,
    _syncedAt: now
  };
  await bookingsCol.replaceOne({ _docKey: booking._docKey || booking.id }, updated, { upsert: true });
  await insertNotification(database, {
    userId: booking.userId || booking.driverId,
    bookingId: booking.id,
    type: 'success',
    title: 'Charging Session Started',
    message: `Session started at ${booking.chargerTitle || booking.stationName || 'station'} (Start Battery: ${sPct}%, ${chargingType} @ ₹${ratePerKWh}/kWh).`
  });
  return sanitizeBookingForHost(updated);
}

async function verifyBookingOtpAndStart({ bookingId, hostId, otp, startBatteryPct }) {
  const verified = await verifyBookingOtp({ bookingId, hostId, otp });
  if (startBatteryPct === undefined || startBatteryPct === null || startBatteryPct === '') {
    return verified;
  }
  return startChargingSession({ bookingId, hostId, startBatteryPct });
}

async function completeChargingSessionWithInvoice({
  bookingId,
  hostId,
  endBatteryPct,
  startBatteryPct
}) {
  const database = await connectMongo();
  if (!database) throw createHttpError(lastError || 'MongoDB unavailable', 503);

  const bookingsCol = database.collection('bookings');
  const booking = await bookingsCol.findOne({ $or: [{ id: bookingId }, { _docKey: bookingId }] });
  if (!booking) throw createHttpError('Booking not found.', 404);
  if (!hostId || String(booking.hostId) !== String(hostId)) {
    throw createHttpError('Unauthorized: Only the station homeowner can complete this session.', 403);
  }
  if (booking.status === 'completed' || booking.invoiceId) {
    throw createHttpError('Duplicate completion rejected: Session is already completed and invoiced.', 409);
  }
  if (booking.status !== 'active') {
    throw createHttpError(`Cannot complete session in "${booking.status}" status. Session must be active.`, 409);
  }

  const sPct = startBatteryPct !== undefined && startBatteryPct !== null && startBatteryPct !== ''
    ? Number(startBatteryPct)
    : Number(booking.startBatteryPct);
  const ePct = Number(endBatteryPct);
  if (!Number.isFinite(sPct) || sPct < 0 || sPct > 100) {
    throw createHttpError('Valid starting battery percentage (0-100%) is required.', 400);
  }
  if (endBatteryPct === undefined || endBatteryPct === null || endBatteryPct === '' || !Number.isFinite(ePct) || ePct < 0 || ePct > 100) {
    throw createHttpError('Valid Current Battery Percentage (0-100%) is required.', 400);
  }
  if (ePct < sPct) {
    throw createHttpError('Ending battery percentage cannot be lower than starting battery percentage.', 400);
  }

  const { vehicleBatteryKWh, vehicleVariant, vehicleModel } = await resolveVerifiedVehicleDetails(database, booking);
  if (!Number.isFinite(vehicleBatteryKWh) || vehicleBatteryKWh <= 0) {
    throw createHttpError('Verified vehicle battery capacity (kWh) is missing. Cannot calculate energy.', 400);
  }

  const charger = booking.chargerId
    ? await database.collection('chargers').findOne({ $or: [{ id: booking.chargerId }, { _docKey: booking.chargerId }] })
    : null;
  const { chargingType, ratePerKWh } = determineStationChargingType(charger, booking);

  const batteryPercentageIncreased = Number((ePct - sPct).toFixed(2));
  const energyConsumedKWh = Number(((vehicleBatteryKWh * (ePct - sPct)) / 100).toFixed(2));
  const energyCharge = Number((energyConsumedKWh * ratePerKWh).toFixed(2));
  const platformFee = Number((energyCharge * 0.10).toFixed(2));
  const netEarnings = Number((energyCharge - platformFee).toFixed(2));
  const now = new Date().toISOString();
  const invoiceId = `INV-${String(booking.id || 'BK').replace(/^BK-/, '')}-${Date.now().toString().slice(-4)}`;
  const paymentStatus = 'UNPAID';

  const updated = {
    ...booking,
    status: 'completed',
    sessionStatus: 'COMPLETED',
    completedAt: now,
    sessionEndedAt: now,
    startBatteryPct: sPct,
    endBatteryPct: ePct,
    batteryPercentageIncreased,
    vehicleBatteryKWh,
    vehicleVariant: vehicleVariant || booking.vehicleVariant || '',
    driverVehicle: booking.driverVehicle || vehicleModel,
    chargingType,
    tariffPerKWh: ratePerKWh,
    energyConsumedKWh,
    actualUnits: energyConsumedKWh,
    batteryEnergyAddedKWh: energyConsumedKWh,
    isEstimatedBatteryCalculation: true,
    energyCharge,
    finalAmount: energyCharge,
    amount: energyCharge,
    platformFee,
    netEarnings,
    invoiceId,
    paymentStatus,
    earningStatus: 'PENDING_PAYMENT',
    _syncedAt: now
  };

  await bookingsCol.replaceOne({ _docKey: booking._docKey || booking.id }, updated, { upsert: true });

  await insertNotification(database, {
    userId: booking.userId || booking.driverId,
    bookingId: booking.id,
    type: 'success',
    title: 'Charging Session Completed & Bill Ready',
    message: `Invoice ${invoiceId}: ${energyConsumedKWh} kWh (${sPct}% -> ${ePct}%) @ ₹${ratePerKWh}/kWh (${chargingType}) = ₹${energyCharge.toFixed(2)}. Please settle in cash.`
  });

  await insertNotification(database, {
    userId: booking.hostId,
    bookingId: booking.id,
    type: 'info',
    title: 'Session Ended — Collect Cash Payment',
    message: `Session ${booking.id} ended (${energyConsumedKWh} kWh, ${chargingType}). Final bill: ₹${energyCharge.toFixed(2)}. Confirm cash payment to credit earnings.`
  });

  return sanitizeBookingForHost(updated);
}

async function confirmCashPayment({ bookingId, actorId, paymentMethod = 'CASH' }) {
  const database = await connectMongo();
  if (!database) throw createHttpError(lastError || 'MongoDB unavailable', 503);

  const bookingsCol = database.collection('bookings');
  const booking = await bookingsCol.findOne({ $or: [{ id: bookingId }, { _docKey: bookingId }] });
  if (!booking) throw createHttpError('Booking not found.', 404);

  const cleanActor = String(actorId || '').trim();
  if (!cleanActor || (String(booking.hostId) !== cleanActor && String(booking.userId || booking.driverId) !== cleanActor)) {
    throw createHttpError('Unauthorized: Only the booking Homeowner or EV Owner can confirm payment.', 403);
  }

  if (booking.status !== 'completed') {
    throw createHttpError(`Payment can only be confirmed after charging session completion (current status: "${booking.status}").`, 409);
  }

  const curPay = String(booking.paymentStatus || '').toUpperCase();
  const txKey = `TXN-${booking.id}`;
  const existingTx = await database.collection('transactions').findOne({ $or: [{ _docKey: txKey }, { bookingId: booking.id }] });
  if (curPay === 'PAID' || existingTx) {
    throw createHttpError('Duplicate payment rejected: Payment has already been confirmed and credited.', 409);
  }

  const finalAmount = Number(Number(booking.finalAmount || booking.amount || booking.totalAmount || 0).toFixed(2));
  const platformFee = Number(Number(booking.platformFee ?? (finalAmount * 0.10)).toFixed(2));
  const netEarnings = Number(Number(booking.netEarnings ?? (finalAmount - platformFee)).toFixed(2));
  const method = String(paymentMethod || 'CASH').trim().toUpperCase();
  const now = new Date().toISOString();

  const updated = {
    ...booking,
    status: 'completed',
    sessionStatus: 'COMPLETED',
    paymentStatus: 'PAID',
    paymentMethod: method,
    earningStatus: 'CREDITED',
    paidAt: now,
    transactionId: txKey,
    _syncedAt: now
  };
  await bookingsCol.replaceOne({ _docKey: booking._docKey || booking.id }, updated, { upsert: true });

  const txDoc = {
    id: txKey,
    invoiceId: booking.invoiceId || `INV-${booking.id}`,
    bookingId: booking.id,
    sessionId: booking.id,
    userId: booking.userId || booking.driverId,
    hostId: String(booking.hostId),
    driverName: booking.driverName || 'EV Owner',
    driverVehicle: booking.driverVehicle || 'EV',
    vehicleVariant: booking.vehicleVariant || '',
    stationName: booking.chargerTitle || booking.stationName || 'Home Charging Point',
    amount: finalAmount,
    grossAmount: finalAmount,
    platformFee,
    netEarnings,
    unitsKWh: Number(booking.energyConsumedKWh || booking.actualUnits || 0),
    chargingType: booking.chargingType || 'AC',
    tariffPerKWh: Number(booking.tariffPerKWh || 18),
    paymentStatus: 'PAID',
    paymentMethod: method,
    earningStatus: 'CREDITED',
    type: 'charging_session',
    status: 'settled',
    createdAt: now,
    _docKey: txKey,
    _syncedAt: now
  };
  await database.collection('transactions').replaceOne({ _docKey: txKey }, txDoc, { upsert: true });

  await insertNotification(database, {
    userId: booking.hostId,
    bookingId: booking.id,
    type: 'success',
    title: 'Cash Payment Confirmed & Earnings Credited',
    message: `₹${finalAmount.toFixed(2)} (${method}) confirmed for ${booking.id}. Net ₹${netEarnings.toFixed(2)} credited to your Earnings.`
  });
  await insertNotification(database, {
    userId: booking.userId || booking.driverId,
    bookingId: booking.id,
    type: 'success',
    title: 'Payment Confirmed',
    message: `Payment of ₹${finalAmount.toFixed(2)} (${method}) for booking ${booking.id} is confirmed as PAID.`
  });

  const { _id, _docKey, _syncedAt, ...cleanTx } = txDoc;
  return { booking: sanitizeBookingForHost(updated), transaction: cleanTx };
}

async function getHostEarnings(hostId) {
  const cleanHostId = String(hostId || '').trim();
  if (!cleanHostId) {
    throw createHttpError('hostId is required.', 400);
  }
  const database = await connectMongo();
  if (!database) {
    return { connected: false, summary: null, transactions: [] };
  }

  const rawTxs = await database.collection('transactions')
    .find(
      {
        hostId: cleanHostId,
        paymentStatus: { $in: ['PAID', 'paid', 'CREDITED', 'Simulated / Settled'] }
      },
      { projection: { _id: 0, _docKey: 0, _syncedAt: 0 } }
    )
    .sort({ createdAt: -1 })
    .toArray();

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const monthPrefix = now.toISOString().slice(0, 7);

  let totalEarnings = 0;
  let totalNetEarnings = 0;
  let totalPlatformFees = 0;
  let todayEarnings = 0;
  let monthEarnings = 0;
  let totalEnergyKWh = 0;

  for (const tx of rawTxs) {
    const gross = Number(tx.amount || tx.grossAmount || 0);
    const fee = Number(tx.platformFee || 0);
    const net = Number(tx.netEarnings ?? (gross - fee));
    const units = Number(tx.unitsKWh || tx.energyKWh || 0);
    const dStr = String(tx.createdAt || tx.timestamp || '');

    totalEarnings += gross;
    totalNetEarnings += net;
    totalPlatformFees += fee;
    totalEnergyKWh += units;
    if (dStr.slice(0, 10) === todayStr) todayEarnings += gross;
    if (dStr.slice(0, 7) === monthPrefix) monthEarnings += gross;
  }

  return {
    connected: true,
    summary: {
      totalEarnings: Number(totalEarnings.toFixed(2)),
      totalNetEarnings: Number(totalNetEarnings.toFixed(2)),
      totalPlatformFees: Number(totalPlatformFees.toFixed(2)),
      todayEarnings: Number(todayEarnings.toFixed(2)),
      monthEarnings: Number(monthEarnings.toFixed(2)),
      completedSessionsCount: rawTxs.length,
      totalEnergyKWh: Number(totalEnergyKWh.toFixed(2))
    },
    transactions: rawTxs
  };
}

async function cancelBooking({ bookingId, userId, reason = '' }) {
  const cleanUserId = String(userId || '').trim();
  if (!bookingId || !cleanUserId) {
    throw createHttpError('bookingId and authenticated userId are required.', 400);
  }
  const database = await connectMongo();
  if (!database) throw createHttpError(lastError || 'MongoDB unavailable', 503);

  const bookingsCol = database.collection('bookings');
  const booking = await bookingsCol.findOne({ $or: [{ id: bookingId }, { _docKey: bookingId }] });
  if (!booking) throw createHttpError('Booking not found.', 404);

  if (String(booking.userId || booking.driverId) !== cleanUserId) {
    throw createHttpError('Unauthorized: Only the booking EV Owner can cancel this reservation.', 403);
  }

  if (booking.status === 'cancelled') {
    throw createHttpError('This booking has already been cancelled.', 409);
  }
  if (booking.status === 'completed') {
    throw createHttpError('Completed reservations cannot be cancelled.', 409);
  }
  if (booking.status === 'active') {
    throw createHttpError('Active charging sessions cannot be cancelled.', 409);
  }
  if (booking.status !== 'pending') {
    throw createHttpError(`Cannot cancel reservation in "${booking.status}" status.`, 409);
  }

  const now = new Date().toISOString();
  const updated = {
    ...booking,
    status: 'cancelled',
    cancelledAt: now,
    cancellationReason: String(reason || 'Cancelled by EV Owner').trim(),
    _syncedAt: now
  };
  await bookingsCol.replaceOne({ _docKey: booking._docKey || booking.id }, updated, { upsert: true });

  await insertNotification(database, {
    userId: booking.hostId,
    bookingId: booking.id,
    type: 'warning',
    title: 'Booking Cancelled by EV Owner',
    message: `${booking.driverName || 'EV Owner'} cancelled pending booking ${booking.id} (${booking.date} • ${booking.slot}).`
  });

  return sanitizeBookingForDriver(updated);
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

  const rawBookings = await database.collection('bookings')
    .find(query)
    .sort({ createdAt: -1 })
    .toArray();

  return { connected: true, bookings: rawBookings.map(sanitizeBookingForHost) };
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
    .find({ $or: [{ userId: cleanUserId }, { driverId: cleanUserId }] })
    .sort({ createdAt: -1 })
    .toArray();

  return { connected: true, bookings: rawBookings.map(sanitizeBookingForDriver) };
}

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), String(salt), 64).toString('hex');
}

function verifyPasswordHash(password, salt, expectedHash) {
  if (!password || !salt || !expectedHash) return false;
  const actualBuf = Buffer.from(hashPassword(password, salt), 'hex');
  const expectedBuf = Buffer.from(String(expectedHash), 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function sanitizeUserProfile(doc) {
  if (!doc) return doc;
  const { _id, _docKey, _syncedAt, password, passwordHash, passwordSalt, ...clean } = doc;
  return clean;
}

async function registerUserInMongo(userData) {
  const database = await connectMongo();
  if (!database) throw createHttpError(lastError || 'MongoDB unavailable', 503);

  const cleanEmail = String(userData.email || '').trim().toLowerCase();
  const password = String(userData.password || '');
  const role = String(userData.role || 'ev_owner').trim();

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw createHttpError('Please enter a valid email address.', 400);
  }
  if (!password || password.length < 8) {
    throw createHttpError('Password must be at least 8 characters long.', 400);
  }
  if (userData.phone !== undefined && String(userData.phone).trim() !== '') {
    const rawDigits = String(userData.phone).replace(/\D/g, '');
    const tenDigits = rawDigits.length === 12 && rawDigits.startsWith('91') ? rawDigits.slice(2) : rawDigits;
    if (tenDigits.length !== 10) {
      throw createHttpError('Mobile number must be exactly 10 digits.', 400);
    }
  }
  if (!['ev_owner', 'homeowner'].includes(role)) {
    throw createHttpError('Invalid role: Self-registration is only permitted for EV Owners and Homeowners.', 403);
  }

  const usersCol = database.collection('users');
  const existing = await usersCol.findOne({ $or: [{ emailNormalized: cleanEmail }, { email: cleanEmail }] });
  if (existing) {
    throw createHttpError('An account with this email already exists. Please log in instead.', 409);
  }

  const uid = String(userData.uid || `cs-usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
  const now = new Date().toISOString();
  const passwordSalt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, passwordSalt);

  const doc = {
    ...userData,
    uid,
    email: cleanEmail,
    emailNormalized: cleanEmail,
    role,
    status: userData.status || (role === 'homeowner' ? 'pending' : 'active'),
    passwordHash,
    passwordSalt,
    createdAt: userData.createdAt || now,
    _docKey: uid,
    _syncedAt: now
  };
  delete doc.password;

  try {
    await usersCol.insertOne(doc);
  } catch (err) {
    if (err && err.code === 11000) {
      throw createHttpError('An account with this email already exists. Please log in instead.', 409);
    }
    throw err;
  }

  return { profile: sanitizeUserProfile(doc) };
}

async function loginUserInMongo({ email, password }) {
  const database = await connectMongo();
  if (!database) throw createHttpError(lastError || 'MongoDB unavailable', 503);

  const cleanEmail = String(email || '').trim().toLowerCase();
  const pwd = String(password || '');
  if (!cleanEmail || !pwd) {
    throw createHttpError('Email and password are required.', 400);
  }

  const usersCol = database.collection('users');
  const user = await usersCol.findOne({ $or: [{ emailNormalized: cleanEmail }, { email: cleanEmail }] });
  if (!user) {
    throw createHttpError('Invalid email or password. Please verify credentials.', 401);
  }

  let isMatch = false;
  if (user.passwordHash && user.passwordSalt) {
    isMatch = verifyPasswordHash(pwd, user.passwordSalt, user.passwordHash);
  } else if (user.password !== undefined) {
    isMatch = String(user.password) === pwd;
  }

  if (!isMatch) {
    throw createHttpError('Invalid email or password. Please verify credentials.', 401);
  }

  if (user.status === 'suspended') {
    throw createHttpError('Account Suspended: Access restricted due to compliance flag. Please contact support.', 403);
  }
  if (user.role === 'super_admin' || user.role === 'staff_admin') {
    throw createHttpError('Invalid portal. Please use the designated portal for your role.', 403);
  }

  return { profile: sanitizeUserProfile(user) };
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
  verifyBookingOtp,
  startChargingSession,
  verifyBookingOtpAndStart,
  completeChargingSessionWithInvoice,
  confirmCashPayment,
  getHostEarnings,
  cancelBooking,
  registerUserInMongo,
  loginUserInMongo,
  KEY_TO_COLLECTION
};
