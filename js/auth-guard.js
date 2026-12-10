/**
 * ChargeShare India - Protected Route Auth Guard
 * Enforces Role-Based Access Control on All Dashboards
 */

import { authService } from './auth-service.js';

export const protectRoute = async (allowedRoles = []) => {
  await authService.initPromise;
  const user = authService.getCurrentUser();
  const profile = authService.getCurrentProfile();

  const isCurrentAdminPath = window.location.pathname.includes('/admin/');

  // 1. Check Authentication State
  if (!user || !profile) {
    console.warn("[Auth Guard] Unauthenticated session. Redirecting to login.");
    window.location.href = isCurrentAdminPath ? '/admin/login.html' : '/login.html';
    return null;
  }

  // 2. Check Suspended Status
  if (profile.status === 'suspended') {
    console.warn("[Auth Guard] Account suspended. Redirecting to explanation page.");
    window.location.href = '/account-suspended.html';
    return null;
  }

  // 3. Enforce Role Check
  if (allowedRoles.length > 0 && !allowedRoles.includes(profile.role)) {
    console.warn(`[Auth Guard] Unauthorized role "${profile.role}". Allowed: ${allowedRoles.join(', ')}`);
    window.location.href = `/access-denied.html?role=${encodeURIComponent(profile.role)}&required=${encodeURIComponent(allowedRoles.join(','))}`;
    return null;
  }

  // 4. Handle Pending Homeowner State
  if (profile.role === 'homeowner' && profile.status === 'pending') {
    renderPendingHomeownerBanner(profile);
  }

  // 5. Hydrate UI with Current User Profile
  hydrateUserElements(profile);

  // 6. Bind Global Logout Triggers
  bindLogoutTriggers();

  return profile;
};

// Render persistent verification notice on Homeowner Dashboard
const renderPendingHomeownerBanner = (profile) => {
  if (document.getElementById('cs-pending-homeowner-banner')) return;

  const banner = document.createElement('div');
  banner.id = 'cs-pending-homeowner-banner';
  banner.className = 'w-full bg-[#FAFAFA] border-b-2 border-[#0070F3] p-3 text-xs text-[#171717] flex items-center justify-between px-6 z-50 sticky top-0 shadow-lg';
  banner.innerHTML = `
    <div class="flex items-center gap-3">
      <span class="w-2.5 h-2.5 rounded-full bg-[#0070F3] animate-pulse"></span>
      <div>
        <span class="font-bold text-[#0070F3] uppercase tracking-wider">Account Status: Verification Pending (Level 1 Review)</span>
        <span class="text-[#666666] ml-2 hidden sm:inline">• You can configure your station specs, but public bookable charging is disabled until technical inspection passes.</span>
      </div>
    </div>
    <div class="flex items-center gap-2">
      <span class="px-2 py-0.5 rounded bg-[#FAFAFA] border border-[#171717]/30 text-[#171717] font-mono text-[11px]">Dossier: ${profile.uid}</span>
    </div>
  `;

  document.body.insertBefore(banner, document.body.firstChild);
};

// Hydrate names, roles, avatars in dashboard HTML & eliminate fake static names
const hydrateUserElements = (profile) => {
  const userName = profile.fullName || profile.email.split('@')[0];
  const parts = userName.trim().split(' ');
  const initials = parts.length > 1 
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase() 
    : parts[0].substring(0, 2).toUpperCase();

  // 1. Explicit data attributes
  document.querySelectorAll('[data-user-name]').forEach(el => el.textContent = userName);
  document.querySelectorAll('[data-user-email]').forEach(el => el.textContent = profile.email);
  document.querySelectorAll('[data-user-id]').forEach(el => el.textContent = profile.uid);
  document.querySelectorAll('[data-user-initials]').forEach(el => el.textContent = initials);

  // 2. Dynamic replacement of static mock placeholders across DOM
  const mockNames = ['Demo Host', 'Demo EV Driver', 'Demo Administrator'];
  const mockInitials = ['RV', 'RS', 'VR'];
  const mockUids = ['CSI-HOST-4091', 'CS-USR-1029', 'CS-ADM-001', 'CS-IN-2025-0842'];

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  const nodesToReplace = [];

  while (node = walker.nextNode()) {
    const val = node.nodeValue;
    if (!val) continue;

    // Replace mock names
    for (const mName of mockNames) {
      if (val.includes(mName)) {
        nodesToReplace.push({ node, from: mName, to: userName });
      }
    }

    // Replace mock UIDs
    for (const mUid of mockUids) {
      if (val.includes(mUid)) {
        nodesToReplace.push({ node, from: mUid, to: profile.uid });
      }
    }

    // Replace fake review ratings like "4.9 ★ (46 reviews)"
    if (val.includes('4.9 ★') || val.includes('4.8 ★') || val.includes('reviews)')) {
      nodesToReplace.push({ node, from: /4\.[89]\s*[★⭐]\s*\(\d+\s*reviews\)/g, to: 'Verified Grid Host' });
    }
  }

  nodesToReplace.forEach(({ node, from, to }) => {
    node.nodeValue = node.nodeValue.replace(from, to);
  });

  // Replace mock avatar text containers (e.g. elements whose text is strictly 'RV' or 'RS')
  document.querySelectorAll('div, span').forEach(el => {
    if (el.children.length === 0) {
      const text = el.textContent.trim();
      if (mockInitials.includes(text)) {
        el.textContent = initials;
      }
    }
  });

  // Update vehicle badges if driver profile has specific vehicle
  if (profile.vehicle) {
    document.querySelectorAll('.font-semibold, .font-medium').forEach(el => {
      if (el.textContent.includes('Tata Nexon EV Max')) {
        el.textContent = profile.vehicle;
      }
    });
  }
};

// Bind all logout buttons across dashboards
const bindLogoutTriggers = () => {
  document.querySelectorAll('[data-action="logout"], a[title="Logout"], button[title="Logout"]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      const isAdmin = window.location.pathname.includes('/admin/');
      await authService.logout(true, isAdmin ? '/admin/login.html' : '/login.html');
    });
  });
};

export default protectRoute;

