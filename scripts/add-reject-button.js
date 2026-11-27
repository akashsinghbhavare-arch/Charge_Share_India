const fs = require('fs');

console.log('=== ADDING REJECT BUTTON BESIDE APPROVE IN VIEW POPUP ===');

const adminFiles = ['ADMIN DASHBOARD/code.html', 'admin/dashboard.html'];

for (const ap of adminFiles) {
  let adm = fs.readFileSync(ap, 'utf8');

  // 1. Update Identity badge and action buttons in showHomeownerDetail
  adm = adm.replace(
    /\$\{isVerified \? '<span class="badge badge-approved text-xs">✓ Verified Identity<\/span>' : '<span class="badge badge-pending text-xs">⏱ Pending Verification<\/span>'\}[\s\S]*?<div class="flex items-center gap-2">[\s\S]*?<\/div>\s*<\/div>/,
    `\${(() => {
            const idStat = u.identityVerification || (u.identityStatus || 'pending');
            if (idStat === 'verified') return '<span class="badge badge-approved text-xs font-mono">✓ Verified Identity</span>';
            if (idStat === 'rejected') return '<span class="px-2 py-0.5 rounded text-[11px] font-semibold bg-error/20 text-error border border-error/40 font-mono">✕ Rejected Identity</span>';
            return '<span class="badge badge-pending text-xs font-mono">⏱ Pending Verification</span>';
          })()}
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            \${u.identityVerification !== 'verified' ? \`
              <button onclick="updateHomeownerIdentity('\${escHtml(u.uid)}', 'verified')" class="px-3 py-1.5 rounded-lg bg-primary/20 hover:bg-primary/30 border border-primary/50 text-primary text-xs font-semibold flex items-center gap-1 transition-all shadow-sm" title="Verify Homeowner Identity">
                <span class="material-symbols-outlined text-sm">verified</span>
                <span>Approve Identity</span>
              </button>
            \` : ''}
            \${u.identityVerification !== 'rejected' ? \`
              <button onclick="updateHomeownerIdentity('\${escHtml(u.uid)}', 'rejected')" class="px-3 py-1.5 rounded-lg bg-error/15 hover:bg-error/25 border border-error/40 text-error text-xs font-semibold flex items-center gap-1 transition-all shadow-sm" title="Reject Homeowner Identity">
                <span class="material-symbols-outlined text-sm">cancel</span>
                <span>Reject Identity</span>
              </button>
            \` : ''}
            \${u.identityVerification !== 'pending' ? \`
              <button onclick="updateHomeownerIdentity('\${escHtml(u.uid)}', 'pending')" class="px-3 py-1.5 rounded-lg bg-tertiary/20 hover:bg-tertiary/30 border border-tertiary/50 text-tertiary text-xs font-semibold flex items-center gap-1 transition-all shadow-sm" title="Reset to Pending Verification">
                <span class="material-symbols-outlined text-sm">schedule</span>
                <span>Set Pending</span>
              </button>
            \` : ''}
          </div>
        </div>`
  );

  // 2. Add Reject button beside Approve in the Station List in the modal
  adm = adm.replace(
    /\$\{c\.approvalStatus !== 'APPROVED' \? `<button onclick="approveStation\('\$\{escHtml\(c\.id\)\}'\)" class="px-2 py-1 rounded bg-primary\/15 border border-primary\/40 text-primary hover:bg-primary\/25 text-\[11px\] font-mono font-bold transition-colors">Approve<\/button>` : ''\}/g,
    `\${c.approvalStatus !== 'APPROVED' ? \`<button onclick="approveStation('\${escHtml(c.id)}')" class="px-2 py-1 rounded bg-primary/15 border border-primary/40 text-primary hover:bg-primary/25 text-[11px] font-mono font-bold transition-colors">Approve</button>\` : ''}
                \${c.approvalStatus !== 'REJECTED' ? \`<button onclick="openRejectModal('\${escHtml(c.id)}')" class="px-2 py-1 rounded bg-error/10 border border-error/30 text-error hover:bg-error/20 text-[11px] font-mono transition-colors">Reject</button>\` : ''}`
  );

  // 3. Update table row badge in renderHomeownersTable to support 'rejected' status
  adm = adm.replace(
    /const identityBadge = isVerified \? '<span class="badge badge-approved">Verified<\/span>' : '<span class="badge badge-pending">Pending<\/span>';/,
    `let identityBadge = '<span class="badge badge-pending">Pending</span>';
    const idStat = u.identityVerification || (u.identityStatus || 'pending');
    if (idStat === 'verified') identityBadge = '<span class="badge badge-approved">Verified</span>';
    else if (idStat === 'rejected') identityBadge = '<span class="px-2 py-0.5 rounded text-[10px] font-semibold bg-error/20 text-error border border-error/40 font-mono">Rejected</span>';`
  );

  fs.writeFileSync(ap, adm, 'utf8');
  console.log('Updated:', ap);
}

console.log('=== REJECT BUTTON SUCCESSFULLY ADDED ===');
