const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');
const mongoDb = require('./js/db-mongo');
const vehicleResearch = require('./js/vehicle-research');

const PORT = process.env.PORT || 3000;
const ROOT_DIR = path.resolve(__dirname);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
};

// Aliases for friendly clean URLs
const ROUTE_ALIASES = {
  '/login': '/login.html',
  '/register': '/register.html',
  '/forgot-password': '/forgot-password.html',
  '/admin': '/admin/login.html',
  '/admin/login': '/admin/login.html',
  '/admin/dashboard': '/admin/dashboard.html',
  // Admin panel structured routes — all serve the same SPA with hash routing
  '/admin/overview': '/admin/dashboard.html',
  '/admin/homeowners': '/admin/dashboard.html',
  '/admin/ev-owners': '/admin/dashboard.html',
  '/admin/live-operations': '/admin/dashboard.html',
  '/admin/past-reservations': '/admin/dashboard.html',
  '/homeowner': '/CHARGING POINT PROVIDER/chargeshare_india_provider_dashboard/code.html',
  '/homeowner/dashboard': '/CHARGING POINT PROVIDER/chargeshare_india_provider_dashboard/code.html',
  '/homeowner/dashboard.html': '/CHARGING POINT PROVIDER/chargeshare_india_provider_dashboard/code.html',
  '/host': '/CHARGING POINT PROVIDER/chargeshare_india_provider_dashboard/code.html',
  '/ev-owner': '/CAR OWNERS DASHBOARD/chargeshare_india_ev_owner_dashboard_overview/code.html',
  '/ev-owner/home': '/CAR OWNERS DASHBOARD/chargeshare_india_ev_owner_dashboard_overview/code.html',
  '/ev-owner/find-chargers': '/CAR OWNERS DASHBOARD/chargeshare_india_ev_owner_dashboard_overview/code.html',
  '/ev-owner/bookings': '/CAR OWNERS DASHBOARD/chargeshare_india_ev_owner_dashboard_overview/code.html',
  '/ev-owner/profile': '/CAR OWNERS DASHBOARD/chargeshare_india_ev_owner_dashboard_overview/code.html',
  '/ev-owner/dashboard': '/CAR OWNERS DASHBOARD/chargeshare_india_ev_owner_dashboard_overview/code.html',
  '/ev-owner/dashboard.html': '/CAR OWNERS DASHBOARD/chargeshare_india_ev_owner_dashboard_overview/code.html',
  '/find-chargers': '/CAR OWNERS DASHBOARD/chargeshare_india_find_chargers_map_listings/code.html',
  '/access-denied': '/access-denied.html',
  '/account-suspended': '/account-suspended.html'
};

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  try {
    const parsedUrl = url.parse(req.url, true);
    let pathname = decodeURIComponent(parsedUrl.pathname);

    // Remove trailing slash if not root
    if (pathname.length > 1 && pathname.endsWith('/')) {
      pathname = pathname.slice(0, -1);
    }

    // Default to index.html if root requested
    if (pathname === '/' || pathname === '') {
      pathname = '/index.html';
    }

    // API Route: MongoDB Health, State & Collection Sync
    if (pathname === '/api/db/health' && req.method === 'GET') {
      mongoDb.getHealth().then(status => {
        res.writeHead(status.connected ? 200 : 503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(status));
      }).catch(err => {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ connected: false, error: err.message }));
      });
      return;
    }

    if (pathname === '/api/db/state' && req.method === 'GET') {
      mongoDb.getAllState().then(state => {
        res.writeHead(state.connected ? 200 : 503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(state));
      }).catch(err => {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ connected: false, error: err.message }));
      });
      return;
    }

    if (pathname === '/api/db/sync' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 2 * 1024 * 1024) req.destroy();
      });
      req.on('end', () => {
        try {
          const { key, data } = JSON.parse(body || '{}');
          if (!key) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Storage key is required.' }));
            return;
          }
          mongoDb.syncCollectionKey(key, data).then(result => {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(result));
          }).catch(err => {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ synced: false, error: err.message }));
          });
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid JSON payload' }));
        }
      });
      return;
    }

    if (pathname === '/api/chargers/public' && req.method === 'GET') {
      const qObj = parsedUrl.query || {};
      mongoDb.getPublicApprovedChargers({
        excludeHostId: qObj.excludeHostId,
        q: qObj.q,
        vehicleType: qObj.vehicleType,
        connector: qObj.connector,
        type: qObj.type,
        minPower: qObj.minPower,
        lat: qObj.lat,
        lng: qObj.lng,
        radiusKm: qObj.radiusKm,
        sort: qObj.sort
      }).then(result => {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, ...result }));
      }).catch(err => {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: err.message, chargers: [] }));
      });
      return;
    }

    if (pathname === '/api/chargers/status' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 65536) req.destroy();
      });
      req.on('end', () => {
        try {
          const { chargerId, operationalStatus, hostId } = JSON.parse(body || '{}');
          if (!chargerId || !operationalStatus) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'chargerId and operationalStatus are required.' }));
            return;
          }
          mongoDb.updateChargerStatus(chargerId, operationalStatus, hostId).then(charger => {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, charger }));
          }).catch(err => {
            res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message }));
          });
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid JSON payload' }));
        }
      });
      return;
    }

    if (pathname === '/api/bookings/host' && req.method === 'GET') {
      const hostId = parsedUrl.query?.hostId;
      mongoDb.getHostBookings(hostId).then(result => {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, ...result }));
      }).catch(err => {
        res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message, bookings: [] }));
      });
      return;
    }

    if (pathname === '/api/bookings/driver' && req.method === 'GET') {
      const userId = parsedUrl.query?.userId;
      mongoDb.getDriverBookings(userId).then(result => {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, ...result }));
      }).catch(err => {
        res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message, bookings: [] }));
      });
      return;
    }

    if (pathname === '/api/bookings' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 256 * 1024) req.destroy();
      });
      req.on('end', () => {
        try {
          const bookingData = JSON.parse(body || '{}');
          mongoDb.createProtectedBooking(bookingData).then(booking => {
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, booking }));
          }).catch(err => {
            res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message }));
          });
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid JSON payload' }));
        }
      });
      return;
    }

    if (pathname === '/api/bookings/accept' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 65536) req.destroy();
      });
      req.on('end', () => {
        try {
          const { bookingId, hostId } = JSON.parse(body || '{}');
          if (!bookingId) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'bookingId is required.' }));
            return;
          }
          mongoDb.acceptOrRejectBooking({ bookingId, hostId, action: 'accept' }).then(booking => {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, booking }));
          }).catch(err => {
            res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message }));
          });
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }));
        }
      });
      return;
    }

    if (pathname === '/api/bookings/reject' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 65536) req.destroy();
      });
      req.on('end', () => {
        try {
          const { bookingId, hostId, reason } = JSON.parse(body || '{}');
          if (!bookingId) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'bookingId is required.' }));
            return;
          }
          mongoDb.acceptOrRejectBooking({ bookingId, hostId, action: 'reject', reason }).then(booking => {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, booking }));
          }).catch(err => {
            res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message }));
          });
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }));
        }
      });
      return;
    }

    if (pathname === '/api/bookings/arrival' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 65536) req.destroy();
      });
      req.on('end', () => {
        try {
          const payload = JSON.parse(body || '{}');
          if (!payload.bookingId) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'bookingId is required.' }));
            return;
          }
          mongoDb.confirmBookingArrival(payload).then(result => {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...result }));
          }).catch(err => {
            res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message }));
          });
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }));
        }
      });
      return;
    }

    if (pathname === '/api/bookings/verify-otp' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 65536) req.destroy();
      });
      req.on('end', () => {
        try {
          const payload = JSON.parse(body || '{}');
          if (!payload.bookingId) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'bookingId is required.' }));
            return;
          }
          mongoDb.verifyBookingOtpAndStart(payload).then(booking => {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, booking }));
          }).catch(err => {
            res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message }));
          });
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }));
        }
      });
      return;
    }

    if (pathname === '/api/bookings/start-session' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 65536) req.destroy();
      });
      req.on('end', () => {
        try {
          const payload = JSON.parse(body || '{}');
          if (!payload.bookingId) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'bookingId is required.' }));
            return;
          }
          mongoDb.startChargingSession(payload).then(booking => {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, booking }));
          }).catch(err => {
            res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message }));
          });
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }));
        }
      });
      return;
    }

    if (pathname === '/api/bookings/complete' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 65536) req.destroy();
      });
      req.on('end', () => {
        try {
          const payload = JSON.parse(body || '{}');
          if (!payload.bookingId) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'bookingId is required.' }));
            return;
          }
          mongoDb.completeChargingSessionWithInvoice(payload).then(booking => {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, booking }));
          }).catch(err => {
            res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message }));
          });
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }));
        }
      });
      return;
    }

    if (pathname === '/api/bookings/confirm-cash-payment' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 65536) req.destroy();
      });
      req.on('end', () => {
        try {
          const payload = JSON.parse(body || '{}');
          if (!payload.bookingId) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'bookingId is required.' }));
            return;
          }
          mongoDb.confirmCashPayment(payload).then(result => {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...result }));
          }).catch(err => {
            res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message }));
          });
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }));
        }
      });
      return;
    }

    if (pathname === '/api/bookings/cancel' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 65536) req.destroy();
      });
      req.on('end', () => {
        try {
          const payload = JSON.parse(body || '{}');
          if (!payload.bookingId) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'bookingId is required.' }));
            return;
          }
          mongoDb.cancelBooking(payload).then(booking => {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, booking }));
          }).catch(err => {
            res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message }));
          });
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }));
        }
      });
      return;
    }

    if (pathname === '/api/earnings/host' && req.method === 'GET') {
      const hostId = parsedUrl.query?.hostId;
      mongoDb.getHostEarnings(hostId).then(result => {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, ...result }));
      }).catch(err => {
        res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message, transactions: [] }));
      });
      return;
    }

    if (pathname === '/api/auth/register' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 65536) req.destroy();
      });
      req.on('end', () => {
        try {
          const payload = JSON.parse(body || '{}');
          mongoDb.registerUserInMongo(payload).then(result => {
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...result }));
          }).catch(err => {
            res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message }));
          });
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }));
        }
      });
      return;
    }

    if (pathname === '/api/auth/login' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 65536) req.destroy();
      });
      req.on('end', () => {
        try {
          const payload = JSON.parse(body || '{}');
          mongoDb.loginUserInMongo(payload).then(result => {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, ...result }));
          }).catch(err => {
            res.writeHead(err.statusCode || 401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message }));
          });
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }));
        }
      });
      return;
    }

    // API Route: Automatic EV Battery Capacity Research & Verification
    if (pathname === '/api/vehicles/research' && req.method === 'POST') {
      const clientIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
      const rl = vehicleResearch.checkRateLimit(clientIp);
      if (!rl.allowed) {
        res.writeHead(429, {
          'Content-Type': 'application/json; charset=utf-8',
          'Retry-After': String(rl.retryAfterSec || 60)
        });
        res.end(JSON.stringify({ ok: false, error: 'Too many vehicle research requests. Please wait a moment and try again.' }));
        return;
      }

      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 32 * 1024) req.destroy();
      });
      req.on('end', () => {
        try {
          const payload = JSON.parse(body || '{}');
          vehicleResearch.researchVehicleBatteryCapacity({
            company: payload.company,
            model: payload.model,
            forceRefresh: Boolean(payload.forceRefresh)
          }).then(result => {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(result));
          }).catch(err => {
            const status = err.statusCode || 502;
            const safeMsg = status === 400
              ? err.message
              : 'Unable to complete battery capacity verification right now. Please try again.';
            res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: safeMsg }));
          });
        } catch (_) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }));
        }
      });
      return;
    }

    // API Route: Persistent Charging Station Photo Upload
    if (pathname === '/api/uploads/station-photos' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 28 * 1024 * 1024) req.destroy();
      });
      req.on('end', () => {
        try {
          const payload = JSON.parse(body || '{}');
          const safeSegment = (s) => String(s || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
          const hostId = safeSegment(payload.hostId);
          const stationId = safeSegment(payload.stationId || ('chg-' + Date.now().toString(36)));
          const files = Array.isArray(payload.files) ? payload.files : [];

          if (!hostId) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'hostId is required.' }));
            return;
          }
          if (files.length === 0 || files.length > 5) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'Upload between 1 and 5 photographs.' }));
            return;
          }

          const uploadDir = path.join(ROOT_DIR, 'data', 'uploads', 'stations', hostId, stationId);
          fs.mkdirSync(uploadDir, { recursive: true });

          const MIME_EXT = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
          const savedPhotos = [];

          for (let i = 0; i < files.length; i++) {
            const f = files[i] || {};
            const dataUrl = String(f.dataUrl || '');
            const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i);
            if (!match) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: `Invalid image format for file ${f.name || i + 1}. Only JPG, PNG, and WebP are allowed.` }));
              return;
            }
            const mime = match[1].toLowerCase();
            const buf = Buffer.from(match[2], 'base64');
            if (buf.length === 0 || buf.length > 5 * 1024 * 1024) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: `File ${f.name || i + 1} exceeds 5 MB limit.` }));
              return;
            }
            const ext = MIME_EXT[mime] || 'jpg';
            const photoId = `pho-${Date.now().toString(36)}-${i + 1}-${Math.floor(Math.random() * 900 + 100)}`;
            const fileName = `${photoId}.${ext}`;
            fs.writeFileSync(path.join(uploadDir, fileName), buf);

            const publicUrl = `/uploads/stations/${hostId}/${stationId}/${fileName}`;
            savedPhotos.push({
              id: photoId,
              name: String(f.name || fileName).slice(0, 120),
              type: mime,
              url: publicUrl,
              storagePath: `stations/${hostId}/${stationId}/${fileName}`,
              hostId,
              stationId,
              uploadedAt: new Date().toISOString()
            });
          }

          res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, photos: savedPhotos }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'Failed to process photo upload.' }));
        }
      });
      return;
    }

    // Serve Uploaded Charging Station Photographs
    if (pathname.startsWith('/uploads/stations/') && req.method === 'GET') {
      const relSubPath = pathname.replace(/^\/uploads\/stations\//, '');
      const uploadsRoot = path.resolve(ROOT_DIR, 'data', 'uploads', 'stations');
      const targetFile = path.resolve(uploadsRoot, relSubPath);
      if (!targetFile.startsWith(uploadsRoot + path.sep) || !fs.existsSync(targetFile)) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Photo not found' }));
        return;
      }
      const ext = path.extname(targetFile).toLowerCase();
      const mime = MIME_TYPES[ext] || 'image/jpeg';
      fs.readFile(targetFile, (err, content) => {
        if (err) {
          res.writeHead(500);
          res.end('Read error');
          return;
        }
        res.writeHead(200, {
          'Content-Type': mime,
          'Cache-Control': 'public, max-age=86400'
        });
        res.end(content);
      });
      return;
    }

    // API Route: Map Infrastructure Configuration
    if (pathname === '/api/map-config') {
      const provider = process.env.MAP_TILE_PROVIDER || 'esri-world';
      const tileUrl = process.env.MAP_TILE_URL || 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
      const attribution = process.env.MAP_ATTRIBUTION || 'Tiles &copy; <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> &mdash; Source: Esri, DeLorme, NAVTEQ, USGS, Intermap, iPC, METI, TomTom';

      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=3600'
      });
      res.end(JSON.stringify({
        status: 'ok',
        provider: provider,
        tileUrl: tileUrl,
        subdomains: '',
        maxZoom: 19,
        attribution: attribution,
        fallbacks: [
          {
            name: 'osm-fr',
            tileUrl: 'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
            subdomains: 'abc',
            maxZoom: 20,
            attribution: '&copy; OpenStreetMap France &bull; &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
          },
          {
            name: 'esri-topo',
            tileUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
            subdomains: '',
            maxZoom: 19,
            attribution: 'Tiles &copy; <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> &mdash; Source: Esri, USGS, NOAA'
          },
          {
            name: 'esri-satellite',
            tileUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            subdomains: '',
            maxZoom: 19,
            attribution: 'Tiles &copy; <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> &mdash; Source: Esri, Maxar, Earthstar Geographics'
          }
        ]
      }));
      return;
    }

    // API Route: Transactional Email Notification Dispatch (with idempotency & outbox tracking)
    if (pathname === '/api/notifications/email' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 65536) req.destroy();
      });
      req.on('end', () => {
        try {
          const payload = JSON.parse(body || '{}');
          const { idempotencyKey, to, subject, text, meta } = payload;
          if (!to || !subject || !text) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Fields "to", "subject", and "text" are required.' }));
            return;
          }

          const outboxDir = path.join(ROOT_DIR, 'data');
          const outboxPath = path.join(outboxDir, 'email-outbox.json');
          if (!fs.existsSync(outboxDir)) fs.mkdirSync(outboxDir, { recursive: true });

          let outbox = [];
          try {
            if (fs.existsSync(outboxPath)) {
              outbox = JSON.parse(fs.readFileSync(outboxPath, 'utf8') || '[]');
            }
          } catch (_) { outbox = []; }

          if (idempotencyKey && outbox.some(item => item.idempotencyKey === idempotencyKey)) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ status: 'deduplicated', idempotencyKey }));
            return;
          }

          const entry = {
            id: `eml-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            idempotencyKey: idempotencyKey || null,
            to,
            subject,
            text,
            meta: meta || {},
            deliveryStatus: process.env.SMTP_HOST ? 'queued_smtp' : 'logged_local_outbox',
            attempts: 1,
            createdAt: new Date().toISOString()
          };
          outbox.unshift(entry);
          if (outbox.length > 200) outbox.length = 200;
          fs.writeFileSync(outboxPath, JSON.stringify(outbox, null, 2));

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ status: 'ok', emailId: entry.id, deliveryStatus: entry.deliveryStatus }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid JSON payload' }));
        }
      });
      return;
    }

    // API Route: Live OSRM Road Route Proxy
    if (pathname === '/api/route') {
      const parsedQuery = new URL(req.url, `http://${req.headers.host || 'localhost'}`).searchParams;
      const start = parsedQuery.get('start'); // lng,lat
      const dest = parsedQuery.get('dest');   // lng,lat

      if (!start || !dest) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Parameters "start" and "dest" (lng,lat) are required.' }));
        return;
      }

      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${encodeURIComponent(start)};${encodeURIComponent(dest)}?overview=full&geometries=geojson&steps=true`;
      
      const https = require('https');
      https.get(osrmUrl, { headers: { 'User-Agent': 'ChargeShare-India-Server/2.4' } }, (osrmRes) => {
        let body = '';
        osrmRes.on('data', chunk => body += chunk);
        osrmRes.on('end', () => {
          res.writeHead(osrmRes.statusCode || 200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=300'
          });
          res.end(body);
        });
      }).on('error', (err) => {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Routing upstream error', details: err.message }));
      });
      return;
    }

    // Check friendly route aliases
    if (ROUTE_ALIASES[pathname.toLowerCase()]) {
      pathname = ROUTE_ALIASES[pathname.toLowerCase()];
    }

    let filePath = path.join(ROOT_DIR, pathname);

    // Prevent directory traversal attacks
    if (!filePath.startsWith(ROOT_DIR)) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('403 Forbidden');
      return;
    }

    // Automatic clean URL support: if file doesn't exist, check filePath + '.html'
    if (!fs.existsSync(filePath) && fs.existsSync(filePath + '.html')) {
      filePath = filePath + '.html';
    }

    // If it's a directory, search for standard entry points
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      if (fs.existsSync(path.join(filePath, 'code.html'))) {
        filePath = path.join(filePath, 'code.html');
      } else if (fs.existsSync(path.join(filePath, 'index.html'))) {
        filePath = path.join(filePath, 'index.html');
      } else if (fs.existsSync(path.join(filePath, 'login.html'))) {
        filePath = path.join(filePath, 'login.html');
      } else if (fs.existsSync(path.join(filePath, 'dashboard.html'))) {
        filePath = path.join(filePath, 'dashboard.html');
      }
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>404 - Page Not Found | ChargeShare India</title>
  <style>
    body {
      background-color: #FFFFFF;
      color: #171717;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      padding: 1.5rem;
      box-sizing: border-box;
      text-align: center;
    }
    .card {
      background: #FAFAFA;
      border: 1px solid #E5E5E5;
      border-radius: 12px;
      padding: 2.5rem;
      max-width: 520px;
      width: 100%;
      box-shadow: 0 8px 32px rgba(0,0,0,0.4);
    }
    h1 { color: #171717; margin-top: 0; font-size: 2rem; }
    p { color: #666666; font-size: 0.95rem; line-height: 1.5; }
    .links { display: flex; flex-direction: column; gap: 0.75rem; margin-top: 1.5rem; }
    a.btn {
      display: block;
      padding: 0.75rem 1.25rem;
      border-radius: 8px;
      background: #171717;
      color: #FFFFFF;
      text-decoration: none;
      font-weight: 600;
      font-size: 0.9rem;
      transition: all 0.2s;
    }
    a.btn:hover { background: #333333; }
    a.btn-secondary {
      background: #F5F5F5;
      color: #171717;
      border: 1px solid #E5E5E5;
    }
    a.btn-secondary:hover { background: #EDEDED; color: #171717; }
  </style>
</head>
<body>
  <div class="card">
    <h1>404 — Page Not Found</h1>
    <p>The requested path <code style="color:#0070F3;">${pathname}</code> was not found.</p>
    <div class="links">
      <a class="btn" href="/login.html">Go to User Login</a>
      <a class="btn btn-secondary" href="/register.html">Create New Account</a>
      <a class="btn btn-secondary" href="/homeowner">Homeowner Dashboard</a>
      <a class="btn btn-secondary" href="/ev-owner">EV Owner Dashboard</a>
      <a class="btn btn-secondary" href="/admin/login.html">Admin Portal Login</a>
    </div>
  </div>
</body>
</html>`);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, { 'Content-Type': contentType });
    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('500 Internal Server Error: ' + err.message);
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`ChargeShare India server is running at http://localhost:${PORT}`);
  console.log(`Document Root: ${ROOT_DIR}`);
  mongoDb.connectMongo().catch(() => {});
});
