const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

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
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  try {
    const parsedUrl = url.parse(req.url);
    let pathname = decodeURIComponent(parsedUrl.pathname);

    // Remove trailing slash if not root
    if (pathname.length > 1 && pathname.endsWith('/')) {
      pathname = pathname.slice(0, -1);
    }

    // Default to index.html if root requested
    if (pathname === '/' || pathname === '') {
      pathname = '/index.html';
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
      background-color: #0b0f11;
      color: #f0f3f1;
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
      background: #172124;
      border: 1px solid #2a3d42;
      border-radius: 12px;
      padding: 2.5rem;
      max-width: 520px;
      width: 100%;
      box-shadow: 0 8px 32px rgba(0,0,0,0.4);
    }
    h1 { color: #00d6c5; margin-top: 0; font-size: 2rem; }
    p { color: #a1aaa9; font-size: 0.95rem; line-height: 1.5; }
    .links { display: flex; flex-direction: column; gap: 0.75rem; margin-top: 1.5rem; }
    a.btn {
      display: block;
      padding: 0.75rem 1.25rem;
      border-radius: 8px;
      background: #00d6c5;
      color: #080b0d;
      text-decoration: none;
      font-weight: 600;
      font-size: 0.9rem;
      transition: all 0.2s;
    }
    a.btn:hover { background: #52fae8; }
    a.btn-secondary {
      background: #1d2a2e;
      color: #f0f3f1;
      border: 1px solid #2a3d42;
    }
    a.btn-secondary:hover { background: #24353a; color: #00d6c5; }
  </style>
</head>
<body>
  <div class="card">
    <h1>404 — Page Not Found</h1>
    <p>The requested path <code style="color:#d7a45b;">${pathname}</code> was not found.</p>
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
});
