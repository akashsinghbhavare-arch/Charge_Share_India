const fs = require('fs');

// 1. UPDATE CHARGING POINT PROVIDER code.html
let hpPath = 'CHARGING POINT PROVIDER/chargeshare_india_provider_dashboard/code.html';
let hpCode = fs.readFileSync(hpPath, 'utf8');

// Fix ClientDataStore loop prevention
hpCode = hpCode.replace(
  "this.broadcastChannel.onmessage = () => this.notify();",
  "this.broadcastChannel.onmessage = () => this.notify(false);"
);
hpCode = hpCode.replace(
  "window.addEventListener('storage', () => this.notify());",
  "window.addEventListener('storage', () => this.notify(false));"
);
hpCode = hpCode.replace(
  `notify() {
        this.subscribers.forEach(fn => { try { fn(); } catch(e) {} });
        if (this.broadcastChannel) {
          try { this.broadcastChannel.postMessage('sync'); } catch(e) {}
        }
      }`,
  `notify(broadcast = true) {
        this.subscribers.forEach(fn => { try { fn(); } catch(e) {} });
        if (broadcast && this.broadcastChannel) {
          try { this.broadcastChannel.postMessage('sync'); } catch(e) {}
        }
      }`
);

// Add Dynamic Active Navigation Highlighting if not present
if (!hpCode.includes('handleHashNav')) {
  const navScript = `
    // 18. Dynamic Active Navigation Highlighting & Section Scroll
    const navItems = {
      'overview': document.getElementById('nav-item-overview'),
      'booking-requests': document.getElementById('nav-item-bookings'),
      'earnings': document.getElementById('nav-item-earnings'),
      'profile': document.getElementById('nav-item-profile')
    };

    function setActiveNav(activeKey) {
      Object.entries(navItems).forEach(([key, el]) => {
        if (!el) return;
        const icon = el.querySelector('.material-symbols-outlined');
        const pulse = el.querySelector('.animate-pulse');
        if (key === activeKey) {
          el.className = 'flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-surface-container-high border border-primary/50 text-primary font-medium transition-all';
          if (icon) icon.className = 'material-symbols-outlined text-primary';
          if (!pulse && key === 'overview') {
            const dot = document.createElement('span');
            dot.className = 'w-1.5 h-1.5 rounded-full bg-primary animate-pulse';
            el.appendChild(dot);
          }
        } else {
          el.className = 'flex items-center justify-between px-3.5 py-2.5 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors';
          if (icon) icon.className = 'material-symbols-outlined';
          if (pulse) pulse.remove();
        }
      });
    }

    function handleHashNav() {
      const hash = (window.location.hash || '#overview').replace('#', '');
      const valid = ['overview', 'booking-requests', 'earnings', 'profile'];
      const target = valid.includes(hash) ? hash : 'overview';
      setActiveNav(target);
      const section = document.getElementById(target);
      if (section && window.location.hash) {
        section.scrollIntoView({ behavior: 'smooth' });
      }
    }

    window.addEventListener('hashchange', handleHashNav);
    window.addEventListener('load', handleHashNav);
  `;

  hpCode = hpCode.replace("dataStore.subscribe(() => {\n      renderAll();\n    });", "dataStore.subscribe(() => {\n      renderAll();\n    });\n\n" + navScript);
}

fs.writeFileSync(hpPath, hpCode, 'utf8');
console.log('Provider dashboard updated successfully.');

// 2. UPDATE EV OWNER DASHBOARD FILES
const evFiles = [
  'ev-owner/dashboard.html',
  'CAR OWNERS DASHBOARD/chargeshare_india_ev_owner_dashboard_overview/code.html',
  'CAR OWNERS DASHBOARD/chargeshare_india_find_chargers_map_listings/code.html'
];

for (const p of evFiles) {
  let evCode = fs.readFileSync(p, 'utf8');

  // Strict filter: non-approved, paused, suspended, offline excluded
  evCode = evCode.replace(
    /c\.approvalStatus === 'APPROVED' &&\s+c\.status !== 'offline' &&/g,
    "c.approvalStatus === 'APPROVED' && !['offline', 'paused', 'suspended'].includes(c.status) &&"
  );

  // saveRaw with event dispatch and BroadcastChannel
  evCode = evCode.replace(
    /const saveRaw = \(k, v\) => \{\s+try \{ localStorage\.setItem\(k, JSON\.stringify\(v\)\); \} catch\(e\) \{\} \};/,
    `const saveRaw = (k, v) => {
        try {
          localStorage.setItem(k, JSON.stringify(v));
          try {
            window.dispatchEvent(new StorageEvent('storage', { key: k, newValue: JSON.stringify(v) }));
          } catch(e) {}
          if (typeof BroadcastChannel !== 'undefined') {
            try {
              const bc = new BroadcastChannel('cs_data_sync_channel');
              bc.postMessage({ type: 'SYNC', key: k });
              bc.close();
            } catch(e) {}
          }
        } catch(e) {}
      };`
  );

  // BroadcastChannel listener
  if (!evCode.includes("new BroadcastChannel('cs_data_sync_channel')")) {
    evCode = evCode.replace(
      "// Cross-tab Synchronization\n        window.addEventListener('storage', (e) => {",
      `// Cross-tab Synchronization
        if (typeof BroadcastChannel !== 'undefined') {
          try {
            const syncBc = new BroadcastChannel('cs_data_sync_channel');
            syncBc.onmessage = () => {
              renderHomeView();
              if (currentActiveRoute === 'find-chargers') renderFindChargersView();
              if (currentActiveRoute === 'bookings') renderBookingsView();
            };
          } catch(e) {}
        }

        window.addEventListener('storage', (e) => {`
    );
  }

  fs.writeFileSync(p, evCode, 'utf8');
  console.log('Updated EV owner file:', p);
}

// 3. UPDATE ADMIN DASHBOARD FILES
const adminFiles = ['admin/dashboard.html', 'ADMIN DASHBOARD/code.html'];
for (const ap of adminFiles) {
  let admCode = fs.readFileSync(ap, 'utf8');
  // Add hostId in worklist row
  admCode = admCode.replace(
    "<td class=\"font-semibold text-on-surface\">${escHtml(c.providerName || c.hostName || '—')}</td>",
    "<td class=\"font-semibold text-on-surface\">${escHtml(c.providerName || c.hostName || '—')}<div class=\"text-[10px] text-outline font-mono\">${escHtml(c.hostId || '—')}</div></td>"
  );
  fs.writeFileSync(ap, admCode, 'utf8');
  console.log('Updated admin file:', ap);
}

console.log('ALL UPDATES COMPLETE!');
