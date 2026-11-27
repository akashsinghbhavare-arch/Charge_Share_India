const fs = require('fs');

console.log('=== APPLYING ADMIN HOMEOWNER UPGRADES & IDENTITY FIX ===');

// 1. UPDATE register.html (Ensure new registrations have identityVerification = 'pending')
let regCode = fs.readFileSync('register.html', 'utf8');

regCode = regCode.replace(
  "status: role === 'homeowner' ? 'pending' : 'active',",
  `status: role === 'homeowner' ? 'pending' : 'active',
            identityVerification: 'pending',
            identityStatus: 'pending',`
);
fs.writeFileSync('register.html', regCode, 'utf8');
console.log('Updated register.html');

// 2. Helper code for ADMIN DASHBOARD/code.html and admin/dashboard.html
const adminFiles = ['ADMIN DASHBOARD/code.html', 'admin/dashboard.html'];

for (const ap of adminFiles) {
  let adm = fs.readFileSync(ap, 'utf8');

  // A. Add getChargersForUser and getBookingsForUser helpers
  if (!adm.includes('function getChargersForUser')) {
    const helpers = `
function getChargersForUser(u, allChargers) {
  if (!u) return [];
  const uid = (u.uid || '').trim();
  const email = (u.email || '').toLowerCase().trim();
  const name = (u.fullName || '').toLowerCase().trim();
  const username = (u.username || '').toLowerCase().trim();

  return (allChargers || []).filter(c => {
    if (c.hostId && uid && c.hostId.trim() === uid) return true;
    if (c.hostEmail && email && c.hostEmail.toLowerCase().trim() === email) return true;
    if (c.providerName && name && c.providerName.toLowerCase().trim() === name) return true;
    if (c.hostName && name && c.hostName.toLowerCase().trim() === name) return true;
    if (c.providerName && username && c.providerName.toLowerCase().trim() === username) return true;
    return false;
  });
}

function getBookingsForUser(u, allBookings, userChargerIds = []) {
  if (!u) return [];
  const uid = (u.uid || '').trim();
  const email = (u.email || '').toLowerCase().trim();
  const name = (u.fullName || '').toLowerCase().trim();

  return (allBookings || []).filter(b => {
    if (b.hostId && uid && b.hostId.trim() === uid) return true;
    if (b.chargerId && userChargerIds.includes(b.chargerId)) return true;
    if (b.hostEmail && email && b.hostEmail.toLowerCase().trim() === email) return true;
    if (b.hostName && name && b.hostName.toLowerCase().trim() === name) return true;
    return false;
  });
}

function updateHomeownerIdentity(uid, newStatus) {
  let users = getRaw(SK.USERS) || {};
  let updated = false;

  if (Array.isArray(users)) {
    const idx = users.findIndex(u => u && (u.uid === uid || u.email === uid));
    if (idx !== -1) {
      users[idx].identityVerification = newStatus;
      users[idx].identityStatus = newStatus;
      users[idx].updatedAt = new Date().toISOString();
      updated = true;
    }
  } else if (typeof users === 'object') {
    for (const k of Object.keys(users)) {
      if (users[k] && (users[k].uid === uid || users[k].email === uid || k === uid)) {
        users[k].identityVerification = newStatus;
        users[k].identityStatus = newStatus;
        users[k].updatedAt = new Date().toISOString();
        updated = true;
        break;
      }
    }
  }

  // Also synchronize across active & auth sessions in storage
  ['cs_active_session', 'cs_auth_session'].forEach(sKey => {
    try {
      [localStorage, sessionStorage].forEach(st => {
        const raw = st.getItem(sKey);
        if (raw) {
          const sess = JSON.parse(raw);
          if (sess && sess.profile && (sess.profile.uid === uid || sess.profile.email === uid)) {
            sess.profile.identityVerification = newStatus;
            sess.profile.identityStatus = newStatus;
            st.setItem(sKey, JSON.stringify(sess));
          }
        }
      });
    } catch(e) {}
  });

  saveRaw(SK.USERS, users);
  window.dispatchEvent(new StorageEvent('storage', { key: SK.USERS }));
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel('cs_data_sync_channel');
      bc.postMessage({ type: 'USER_IDENTITY_UPDATED', uid, status: newStatus });
      bc.close();
    } catch(e) {}
  }

  showToast('✓ Homeowner identity updated to ' + newStatus.toUpperCase(), 'success');
  renderHomeownersTable();
  showHomeownerDetail(uid);
}
`;
    adm = adm.replace('function renderHomeownersTable() {', helpers + '\nfunction renderHomeownersTable() {');
  }

  // B. Remove "Account Status" column from Table Header
  adm = adm.replace(
    /<th>Homeowner ID<\/th>\s*<th>Full Name<\/th>\s*<th>Email<\/th>\s*<th>Mobile<\/th>\s*<th>Registered<\/th>\s*<th>Identity<\/th>\s*<th>Stations<\/th>\s*<th>Approved<\/th>\s*<th>Pending<\/th>\s*<th>Account Status<\/th>\s*<th>Actions<\/th>/g,
    `<th>Homeowner ID</th>
                    <th>Full Name</th>
                    <th>Email</th>
                    <th>Mobile</th>
                    <th>Registered</th>
                    <th>Identity</th>
                    <th>Stations</th>
                    <th>Approved</th>
                    <th>Pending</th>
                    <th>Actions</th>`
  );

  // C. Update renderHomeownersTable row rendering (Remove Account Status, use getChargersForUser, identity check)
  const oldRowRegex = /const userChargers = chargers\.filter\(c => c\.hostId === u\.uid\);[\s\S]*?<td>\$\{statusBadge\(u\.status\)\}<\/td>[\s\S]*?<td>\s*<div class="flex gap-1\.5 flex-wrap">/;
  const newRowCode = `const userChargers = getChargersForUser(u, chargers);
    const approved = userChargers.filter(c => c.approvalStatus === 'APPROVED').length;
    const pending  = userChargers.filter(c => !c.approvalStatus || c.approvalStatus === 'PENDING_REVIEW').length;
    const isVerified = (u.identityVerification === 'verified' || u.identityStatus === 'verified');
    const identityBadge = isVerified 
      ? '<span class="badge badge-approved">Verified</span>' 
      : '<span class="badge badge-pending">Pending</span>';

    return \`
      <tr>
        <td class="font-mono text-primary text-[11px]">\${escHtml(u.uid)}</td>
        <td class="font-semibold text-on-surface">\${escHtml(u.fullName || '—')}</td>
        <td class="text-on-surface-variant">\${escHtml(u.email)}</td>
        <td class="font-mono text-on-surface-variant">\${escHtml(u.phone || '—')}</td>
        <td class="text-outline">\${fmtDate(u.registrationDate || u.createdAt)}</td>
        <td>\${identityBadge}</td>
        <td class="font-mono text-center font-bold">\${userChargers.length}</td>
        <td class="font-mono text-center text-primary font-bold">\${approved}</td>
        <td class="font-mono text-center text-tertiary font-bold">\${pending}</td>
        <td>
          <div class="flex gap-1.5 flex-wrap">\`;`;

  // Filter verify dropdown in renderHomeownersTable
  adm = adm.replace(
    /if \(filterVerify === 'verified'\) users = users\.filter\(u => u\.status === 'active' \|\| u\.emailVerified\);\s*if \(filterVerify === 'pending'\) users = users\.filter\(u => u\.status === 'pending'\);/,
    `if (filterVerify === 'verified') users = users.filter(u => u.identityVerification === 'verified' || u.identityStatus === 'verified');
  if (filterVerify === 'pending') users = users.filter(u => !(u.identityVerification === 'verified' || u.identityStatus === 'verified'));`
  );

  // Update table row mapping
  adm = adm.replace(
    /const tbody = document\.getElementById\('homeowners-table-body'\);[\s\S]*?<td>\$\{statusBadge\(u\.status\)\}<\/td>/,
    `const tbody = document.getElementById('homeowners-table-body');
  tbody.innerHTML = displayed.length ? displayed.map(u => {
    const userChargers = getChargersForUser(u, chargers);
    const approved = userChargers.filter(c => c.approvalStatus === 'APPROVED').length;
    const pending  = userChargers.filter(c => !c.approvalStatus || c.approvalStatus === 'PENDING_REVIEW').length;
    const isVerified = (u.identityVerification === 'verified' || u.identityStatus === 'verified');
    const identityBadge = isVerified 
      ? '<span class="badge badge-approved">Verified</span>' 
      : '<span class="badge badge-pending">Pending</span>';

    return \`
      <tr>
        <td class="font-mono text-primary text-[11px]">\${escHtml(u.uid)}</td>
        <td class="font-semibold text-on-surface">\${escHtml(u.fullName || '—')}</td>
        <td class="text-on-surface-variant">\${escHtml(u.email)}</td>
        <td class="font-mono text-on-surface-variant">\${escHtml(u.phone || '—')}</td>
        <td class="text-outline">\${fmtDate(u.registrationDate || u.createdAt)}</td>
        <td>\${identityBadge}</td>
        <td class="font-mono text-center font-bold">\${userChargers.length}</td>
        <td class="font-mono text-center text-primary font-bold">\${approved}</td>
        <td class="font-mono text-center text-tertiary font-bold">\${pending}</td>`
  );

  adm = adm.replace('<tr><td colspan="11"', '<tr><td colspan="10"');

  // D. Update showHomeownerDetail(uid)
  const oldDetailRegex = /function showHomeownerDetail\(uid\) \{[\s\S]*?openModal\('modal-homeowner-detail'\);\s*\}/;
  const newDetailFunction = `function showHomeownerDetail(uid) {
  const u = getAllUsers().find(user => user.uid === uid || user.email === uid);
  if (!u) return;

  const allChargers = getChargers();
  const allBookings = getBookings();
  const chargers  = getChargersForUser(u, allChargers);
  const chargerIds = chargers.map(c => c.id);
  const bookings  = getBookingsForUser(u, allBookings, chargerIds);

  const approved  = chargers.filter(c => c.approvalStatus === 'APPROVED');
  const pending   = chargers.filter(c => !c.approvalStatus || c.approvalStatus === 'PENDING_REVIEW');
  const rejected  = chargers.filter(c => c.approvalStatus === 'REJECTED');

  const activeReservations = bookings.filter(b => ['pending', 'confirmed', 'in_progress', 'active', 'reserved'].includes(b.status));
  const completedReservations = bookings.filter(b => b.status === 'completed');
  const cancelledReservations = bookings.filter(b => ['cancelled', 'rejected', 'declined', 'expired'].includes(b.status));

  const isVerified = (u.identityVerification === 'verified' || u.identityStatus === 'verified');

  document.getElementById('modal-homeowner-content').innerHTML = \`
    <!-- Personal Information & Verification Actions -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div class="p-3 rounded-lg bg-surface-container border border-outline-variant/30">
        <span class="text-[10px] font-mono text-outline uppercase block mb-1">Full Name</span>
        <span class="font-semibold text-on-surface text-sm">\${escHtml(u.fullName || '—')}</span>
      </div>
      <div class="p-3 rounded-lg bg-surface-container border border-outline-variant/30">
        <span class="text-[10px] font-mono text-outline uppercase block mb-1">Homeowner ID</span>
        <span class="font-mono text-primary font-bold">\${escHtml(u.uid)}</span>
      </div>
      <div class="p-3 rounded-lg bg-surface-container border border-outline-variant/30">
        <span class="text-[10px] font-mono text-outline uppercase block mb-1">Email Address</span>
        <span class="font-mono text-on-surface">\${escHtml(u.email)}</span>
      </div>
      <div class="p-3 rounded-lg bg-surface-container border border-outline-variant/30">
        <span class="text-[10px] font-mono text-outline uppercase block mb-1">Mobile Number</span>
        <span class="font-mono text-on-surface">\${escHtml(u.phone || '—')}</span>
      </div>
      <div class="p-3 rounded-lg bg-surface-container border border-outline-variant/30">
        <span class="text-[10px] font-mono text-outline uppercase block mb-1">Registration Date</span>
        <span class="font-mono text-on-surface">\${fmtDateTime(u.registrationDate || u.createdAt)}</span>
      </div>

      <!-- Identity Verification with Approve & Pending Actions -->
      <div class="p-3 rounded-lg bg-surface-container border \${isVerified ? 'border-primary/40' : 'border-tertiary/40'}">
        <span class="text-[10px] font-mono text-outline uppercase block mb-1.5">Identity Verification Status</span>
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div>
            \${isVerified ? '<span class="badge badge-approved text-xs">✓ Verified Identity</span>' : '<span class="badge badge-pending text-xs">⏱ Pending Verification</span>'}
          </div>
          <div class="flex items-center gap-2">
            \${!isVerified ? \`
              <button onclick="updateHomeownerIdentity('\${escHtml(u.uid)}', 'verified')" class="px-3 py-1.5 rounded-lg bg-primary/20 hover:bg-primary/30 border border-primary/50 text-primary text-xs font-semibold flex items-center gap-1 transition-all shadow-sm">
                <span class="material-symbols-outlined text-sm">verified</span>
                <span>Approve Identity</span>
              </button>
            \` : \`
              <button onclick="updateHomeownerIdentity('\${escHtml(u.uid)}', 'pending')" class="px-3 py-1.5 rounded-lg bg-tertiary/20 hover:bg-tertiary/30 border border-tertiary/50 text-tertiary text-xs font-semibold flex items-center gap-1 transition-all shadow-sm">
                <span class="material-symbols-outlined text-sm">schedule</span>
                <span>Set Pending</span>
              </button>
            \`}
          </div>
        </div>
      </div>
    </div>

    <!-- Charging Stations Summary -->
    <div class="p-4 rounded-lg bg-surface-container border border-outline-variant/30 space-y-3">
      <div class="flex items-center justify-between">
        <h4 class="font-mono text-xs text-outline uppercase font-bold flex items-center gap-1.5">
          <span class="material-symbols-outlined text-primary text-sm">ev_station</span>
          <span>Charging Stations Summary</span>
        </h4>
        <span class="text-xs font-mono text-primary font-bold">\${chargers.length} Registered</span>
      </div>
      <div class="grid grid-cols-3 gap-3">
        <div class="p-2.5 rounded-lg bg-surface-container-low border border-outline-variant/20 text-center">
          <div class="font-bold text-2xl text-on-surface font-mono">\${chargers.length}</div>
          <div class="text-[11px] text-outline mt-0.5">Total Stations</div>
        </div>
        <div class="p-2.5 rounded-lg bg-surface-container-low border border-primary/30 text-center">
          <div class="font-bold text-2xl text-primary font-mono">\${approved.length}</div>
          <div class="text-[11px] text-primary mt-0.5 font-medium">Approved Stations</div>
        </div>
        <div class="p-2.5 rounded-lg bg-surface-container-low border border-tertiary/30 text-center">
          <div class="font-bold text-2xl text-tertiary font-mono">\${pending.length}</div>
          <div class="text-[11px] text-tertiary mt-0.5 font-medium">Pending Review</div>
        </div>
      </div>

      <!-- Station List -->
      \${chargers.length ? \`
        <div class="space-y-2 pt-1">
          \${chargers.map(c => \`
            <div class="p-3 rounded-lg bg-surface-container-low border border-outline-variant/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div class="space-y-0.5">
                <div class="font-semibold text-on-surface text-xs flex items-center gap-1.5">
                  <span>\${escHtml(c.title || c.providerName || 'Charging Station')}</span>
                  <span class="text-[10px] text-outline font-mono">(\${escHtml(c.id)})</span>
                </div>
                <div class="text-[11px] text-outline flex items-center gap-2">
                  <span>\${c.powerKW} kW</span> &bull;
                  <span>\${escHtml(c.chargerType || 'Type 2 AC')}</span> &bull;
                  <span class="text-secondary font-mono">₹\${Number(c.tariffPerKWh || 0).toFixed(2)}/kWh</span>
                </div>
                <div class="text-[10px] text-outline truncate max-w-sm">\${escHtml(c.address || '—')}</div>
              </div>
              <div class="shrink-0 flex items-center gap-2">
                \${approvalBadge(c.approvalStatus || 'PENDING_REVIEW')}
                \${c.approvalStatus !== 'APPROVED' ? \`<button onclick="approveStation('\${escHtml(c.id)}')" class="px-2 py-1 rounded bg-primary/15 border border-primary/40 text-primary hover:bg-primary/25 text-[11px] font-mono font-bold transition-colors">Approve</button>\` : ''}
              </div>
            </div>
          \`).join('')}
        </div>
      \` : \`
        <div class="p-3 text-center text-outline text-xs bg-surface-container-low rounded-lg">
          No charging stations added by this homeowner yet.
        </div>
      \`}
    </div>

    <!-- Reservations Activity & Detailed Breakdown -->
    <div class="p-4 rounded-lg bg-surface-container border border-outline-variant/30 space-y-4">
      <div class="flex items-center justify-between">
        <h4 class="font-mono text-xs text-outline uppercase font-bold flex items-center gap-1.5">
          <span class="material-symbols-outlined text-secondary text-sm">book_online</span>
          <span>Homeowner Reservations Management</span>
        </h4>
        <span class="text-xs font-mono text-secondary font-bold">\${bookings.length} Total Bookings</span>
      </div>

      <div class="grid grid-cols-3 gap-3">
        <div class="p-2.5 rounded-lg bg-surface-container-low border border-primary/30 text-center">
          <div class="font-bold text-2xl text-primary font-mono">\${activeReservations.length}</div>
          <div class="text-[11px] text-primary mt-0.5 font-medium">Active Reservations</div>
        </div>
        <div class="p-2.5 rounded-lg bg-surface-container-low border border-outline-variant/20 text-center">
          <div class="font-bold text-2xl text-on-surface font-mono">\${completedReservations.length}</div>
          <div class="text-[11px] text-outline mt-0.5">Completed</div>
        </div>
        <div class="p-2.5 rounded-lg bg-surface-container-low border border-error/20 text-center">
          <div class="font-bold text-2xl text-error font-mono">\${cancelledReservations.length}</div>
          <div class="text-[11px] text-error mt-0.5 font-medium">Cancelled / Rejected</div>
        </div>
      </div>

      <!-- 1. Active Reservations List -->
      <div class="space-y-2">
        <span class="text-[11px] font-bold text-primary font-mono uppercase block flex items-center gap-1">
          <span class="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
          Active In-Flight Reservations (\${activeReservations.length})
        </span>
        \${activeReservations.length ? \`
          <div class="space-y-2">
            \${activeReservations.map(b => \`
              <div class="p-3 rounded-lg bg-surface-container-low border border-primary/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <div class="flex items-center gap-2">
                    <span class="font-mono text-primary font-bold">\${escHtml(b.id)}</span>
                    <span class="font-semibold text-on-surface">\${escHtml(b.driverName || 'EV Driver')}</span>
                    <span class="text-[11px] text-outline font-mono">(\${escHtml(b.driverVehicle || 'EV')})</span>
                  </div>
                  <div class="text-outline text-[11px] mt-0.5">
                    Slot: <strong class="text-on-surface font-mono">\${escHtml(b.date || '')} \${escHtml(b.slot || '')}</strong> &bull;
                    Station: <span class="text-on-surface">\${escHtml(b.chargerTitle || 'Station')}</span>
                  </div>
                </div>
                <div class="flex items-center gap-3">
                  <div class="text-right">
                    <div class="font-mono text-secondary font-bold">₹\${Number(b.totalAmount || 0).toFixed(2)}</div>
                    <div class="text-[10px] text-outline">\${b.estimatedUnits || 0} kWh</div>
                  </div>
                  \${statusBadge(b.status || 'pending')}
                </div>
              </div>
            \`).join('')}
          </div>
        \` : \`
          <div class="p-2.5 text-center text-outline text-[11px] bg-surface-container-low rounded-lg">
            No active reservations in progress.
          </div>
        \`}
      </div>

      <!-- 2. Completed Reservations List -->
      <div class="space-y-2 pt-2 border-t border-outline-variant/20">
        <span class="text-[11px] font-bold text-on-surface-variant font-mono uppercase block">
          Completed Charging History (\${completedReservations.length})
        </span>
        \${completedReservations.length ? \`
          <div class="space-y-2">
            \${completedReservations.map(b => \`
              <div class="p-2.5 rounded-lg bg-surface-container-low border border-outline-variant/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <div class="flex items-center gap-2">
                    <span class="font-mono text-on-surface-variant">\${escHtml(b.id)}</span>
                    <span class="font-medium text-on-surface">\${escHtml(b.driverName || 'EV Driver')}</span>
                    <span class="text-outline text-[11px]">\${escHtml(b.chargerTitle || '')}</span>
                  </div>
                  <div class="text-[10px] text-outline mt-0.5 font-mono">
                    Completed: \${fmtDateTime(b.completedAt || b.date)}
                  </div>
                </div>
                <div class="flex items-center gap-3">
                  <div class="text-right font-mono text-primary font-bold">
                    ₹\${Number(b.totalAmount || 0).toFixed(2)}
                  </div>
                  \${statusBadge('completed')}
                </div>
              </div>
            \`).join('')}
          </div>
        \` : \`
          <div class="p-2.5 text-center text-outline text-[11px] bg-surface-container-low rounded-lg">
            No completed sessions recorded yet.
          </div>
        \`}
      </div>

      <!-- 3. Cancelled / Declined Reservations List -->
      <div class="space-y-2 pt-2 border-t border-outline-variant/20">
        <span class="text-[11px] font-bold text-outline font-mono uppercase block">
          Cancelled & Declined Reservations (\${cancelledReservations.length})
        </span>
        \${cancelledReservations.length ? \`
          <div class="space-y-2">
            \${cancelledReservations.map(b => \`
              <div class="p-2.5 rounded-lg bg-surface-container-low border border-error/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <div class="flex items-center gap-2">
                    <span class="font-mono text-outline">\${escHtml(b.id)}</span>
                    <span class="text-on-surface-variant">\${escHtml(b.driverName || 'EV Driver')}</span>
                  </div>
                  <div class="text-[10px] text-error mt-0.5">
                    \${b.cancellationReason || b.rejectionReason ? 'Reason: ' + escHtml(b.cancellationReason || b.rejectionReason) : 'Cancelled by commuter / expired'}
                  </div>
                </div>
                <div>\${statusBadge(b.status)}</div>
              </div>
            \`).join('')}
          </div>
        \` : \`
          <div class="p-2.5 text-center text-outline text-[11px] bg-surface-container-low rounded-lg">
            No cancelled reservations.
          </div>
        \`}
      </div>
    </div>

    <!-- Suspension Note if applicable -->
    \${u.suspensionReason ? \`<div class="p-3 rounded-lg bg-error/10 border border-error/30"><p class="text-xs text-error"><strong>Suspension Reason:</strong> \${escHtml(u.suspensionReason)}</p></div>\` : ''}
  \`;

  openModal('modal-homeowner-detail');
}`;

  adm = adm.replace(oldDetailRegex, newDetailFunction);

  // E. Update default seed users to have explicit identityVerification
  adm = adm.replace(
    /'host\.verified@chargeshare\.in':\s*\{\s*uid:\s*'cs-host-4091'[\s\S]*?createdAt:\s*'2026-01-15T00:00:00Z'\s*\}/,
    `'demo-host@example.invalid': {
      uid: 'cs-host-4091', email: 'demo-host@example.invalid',
      fullName: 'Demo Host', role: 'homeowner', status: 'active',
      identityVerification: 'verified', identityStatus: 'verified',
      phone: '+91 00000 00000', createdAt: '2026-01-15T00:00:00Z'
    }`
  );

  adm = adm.replace(
    /'host\.pending@chargeshare\.in':\s*\{\s*uid:\s*'cs-host-8812'[\s\S]*?createdAt:\s*'2026-04-01T00:00:00Z'\s*\}/,
    `'demo-pending-host@example.invalid': {
      uid: 'cs-host-8812', email: 'demo-pending-host@example.invalid',
      fullName: 'Demo Pending Host', role: 'homeowner', status: 'pending',
      identityVerification: 'pending', identityStatus: 'pending',
      phone: '+91 00000 00000', createdAt: '2026-04-01T00:00:00Z'
    }`
  );

  fs.writeFileSync(ap, adm, 'utf8');
  console.log('Updated:', ap);
}

console.log('=== ALL ADMIN FILES UPDATED SUCCESSFULLY ===');
