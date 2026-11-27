const fs = require('fs');

console.log('=== UPDATING REJECT BUTTON TO APPEAR ONLY FOR PENDING / NEW ACCOUNTS ===');

const adminFiles = ['ADMIN DASHBOARD/code.html', 'admin/dashboard.html'];

for (const ap of adminFiles) {
  let adm = fs.readFileSync(ap, 'utf8');

  // Replace identity buttons in showHomeownerDetail
  adm = adm.replace(
    /<div class="flex items-center gap-2 flex-wrap">[\s\S]*?<\/div>\s*<\/div>\s*<\/div>\s*<\/div>\s*<!-- Charging Stations Summary -->/,
    `<div class="flex items-center gap-2 flex-wrap">
            \${u.identityVerification !== 'verified' ? \`
              <button onclick="updateHomeownerIdentity('\${escHtml(u.uid)}', 'verified')" class="px-3 py-1.5 rounded-lg bg-primary/20 hover:bg-primary/30 border border-primary/50 text-primary text-xs font-semibold flex items-center gap-1 transition-all shadow-sm" title="Approve Homeowner Identity">
                <span class="material-symbols-outlined text-sm">verified</span>
                <span>Approve Identity</span>
              </button>
              <button onclick="updateHomeownerIdentity('\${escHtml(u.uid)}', 'rejected')" class="px-3 py-1.5 rounded-lg bg-error/15 hover:bg-error/25 border border-error/40 text-error text-xs font-semibold flex items-center gap-1 transition-all shadow-sm" title="Reject Homeowner Identity">
                <span class="material-symbols-outlined text-sm">cancel</span>
                <span>Reject Identity</span>
              </button>
            \` : \`
              <button onclick="updateHomeownerIdentity('\${escHtml(u.uid)}', 'pending')" class="px-3 py-1.5 rounded-lg bg-tertiary/20 hover:bg-tertiary/30 border border-tertiary/50 text-tertiary text-xs font-semibold flex items-center gap-1 transition-all shadow-sm" title="Reset to Pending Verification">
                <span class="material-symbols-outlined text-sm">schedule</span>
                <span>Set Pending</span>
              </button>
            \`}
          </div>
        </div>
      </div>
    </div>

    <!-- Charging Stations Summary -->`
  );

  // Update station buttons in modal: if approved, hide both approve & reject
  adm = adm.replace(
    /\$\{c\.approvalStatus !== 'APPROVED' \? `<button onclick="approveStation\('\$\{escHtml\(c\.id\)\}'\)"[\s\S]*?` : ''\}\s*\$\{c\.approvalStatus !== 'REJECTED' \? `<button onclick="openRejectModal\('\$\{escHtml\(c\.id\)\}'\)"[\s\S]*?` : ''\}/g,
    `\${c.approvalStatus !== 'APPROVED' ? \`
                  <button onclick="approveStation('\${escHtml(c.id)}')" class="px-2 py-1 rounded bg-primary/15 border border-primary/40 text-primary hover:bg-primary/25 text-[11px] font-mono font-bold transition-colors">Approve</button>
                  <button onclick="openRejectModal('\${escHtml(c.id)}')" class="px-2 py-1 rounded bg-error/10 border border-error/30 text-error hover:bg-error/20 text-[11px] font-mono transition-colors">Reject</button>
                \` : ''}`
  );

  fs.writeFileSync(ap, adm, 'utf8');
  console.log('Updated:', ap);
}

console.log('=== UPDATE COMPLETE ===');
