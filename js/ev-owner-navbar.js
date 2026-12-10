/**
 * ChargeShare India - Reusable Shared EV Owner Portal Navbar Component
 *
 * Desktop Top Navbar:
 * - Left: ChargeShare India Logo + EV Owner Portal
 * - Center: Home | My Bookings | Homeowner
 * - Right: Profile Icon Only (no "Profile" label)
 * 
 * Mobile Fixed Bottom Navbar (OLX-style, < md):
 * - Home | My Bookings | Homeowner | Profile Icon Only
 * 
 * Station-Rental Invitation Banner:
 * - Rendered directly below the navbar in normal document flow (EV Owner area only).
 */

(function() {
  const NAV_ITEMS = [
    { id: 'home', label: 'Home', icon: 'dashboard', href: '#home' },
    { id: 'bookings', label: 'My Bookings', icon: 'calendar_month', href: '#bookings', badgeId: 'nav-booking-badge' },
    { id: 'homeowner', label: 'ShareMy Charger', icon: 'home', href: '/homeowner' }
  ];

  const MOBILE_NAV_ITEMS = [
    { id: 'home', label: 'Home', icon: 'dashboard', href: '#home' },
    { id: 'bookings', label: 'My Bookings', icon: 'calendar_month', href: '#bookings', badgeId: 'mobile-nav-booking-badge' },
    { id: 'homeowner', label: 'ShareMy Charger', icon: 'home', href: '/homeowner' },
    { id: 'profile', label: '', icon: 'account_circle', href: '#profile', iconOnly: true }
  ];

  /**
   * Determines the user's current provider onboarding/station status.
   */
  function resolveProviderTargetHash(profile = {}) {
    try {
      const chargersRaw = localStorage.getItem('cs_chargers_registry_v2');
      const chargers = chargersRaw ? JSON.parse(chargersRaw) : [];
      const uid = profile.uid;
      const myStations = uid ? chargers.filter(c => c.hostId === uid) : [];

      if (myStations.length === 0) return '#locations';
      const hasApproved = myStations.some(s => s.approvalStatus === 'APPROVED');
      const hasPending = myStations.some(s => s.approvalStatus === 'PENDING_REVIEW');
      const hasRejected = myStations.some(s => s.approvalStatus === 'REJECTED');

      if (hasRejected && !hasApproved && !hasPending) return '#locations';
      return '#overview';
    } catch (e) {
      return '#locations';
    }
  }

  /**
   * Generates the authoritative shared desktop top navbar HTML markup.
   */
  function buildNavbarHTML(activeRoute = 'home', profile = {}) {
    const initials = (profile.fullName || 'EV')
      .split(' ')
      .map(n => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const displayName = profile.fullName || 'EV Driver';
    const email = profile.email || 'driver@chargeshare.in';

    const desktopLinksHTML = NAV_ITEMS.map(item => {
      const isActive = item.id === activeRoute;
      const activeClasses = 'bg-surface-container-high text-primary border border-primary/40 font-headline font-semibold';
      const inactiveClasses = 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container font-headline font-medium border border-transparent';

      return `
        <a 
          href="${item.href}" 
          data-nav-route="${item.id}"
          class="nav-route-btn px-3.5 py-2 rounded-lg text-xs flex items-center gap-2 transition-all select-none whitespace-nowrap ${isActive ? activeClasses : inactiveClasses}"
        >
          <span class="material-symbols-outlined text-lg">${item.icon}</span>
          <span>${item.label}</span>
          ${item.badgeId ? `<span id="${item.badgeId}" class="hidden px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-primary text-on-primary">0</span>` : ''}
          ${item.id === 'find-chargers' && isActive ? `<span class="w-1.5 h-1.5 rounded-full bg-primary animate-ping"></span>` : ''}
        </a>
      `;
    }).join('');

    const isProfileActive = activeRoute === 'profile';

    return `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        
        <!-- Left: Branding & Logo -->
        <a href="#home" data-nav-route="home" class="flex items-center gap-3 shrink-0 group">
          <div class="w-10 h-10 rounded-lg bg-surface-container-high border border-primary/40 flex items-center justify-center text-primary shadow-[0_0_16px_rgba(0,0,0,0.06)] group-hover:border-primary transition-colors">
            <span class="material-symbols-outlined text-2xl font-bold">bolt</span>
          </div>
          <div class="flex flex-col">
            <span class="font-headline font-bold text-base sm:text-lg text-on-surface tracking-tight flex items-center gap-1.5 leading-tight">
              ChargeShare <span class="text-primary text-[10px] sm:text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#FAFAFA] border border-primary/30 uppercase">India</span>
            </span>
            <span class="text-[10px] text-outline tracking-wider uppercase font-mono">EV Owner Portal</span>
          </div>
        </a>

        <!-- Center: Desktop Navigation Items (Hidden on Mobile < md) -->
        <nav id="ev-owner-desktop-nav" class="hidden md:flex items-center gap-1.5 lg:gap-2">
          ${desktopLinksHTML}
        </nav>

        <!-- Right: Profile Icon Only (No "Profile" text) -->
        <div class="flex items-center gap-2 shrink-0">
          <div class="relative group" id="user-profile-cluster">
            <button id="user-menu-btn" type="button" title="${displayName}" aria-label="Account Menu" class="nav-route-btn-profile flex items-center justify-center w-10 h-10 rounded-full bg-surface-container hover:bg-surface-container-high border ${isProfileActive ? 'border-primary text-primary' : 'border-outline-variant/40 text-on-surface'} transition-colors">
              <span class="material-symbols-outlined text-2xl">account_circle</span>
            </button>
            
            <!-- Dropdown Menu -->
            <div id="user-menu-dropdown" class="hidden group-hover:block hover:block absolute right-0 mt-1 w-56 rounded-xl bg-surface-container-high border border-outline-variant/40 shadow-2xl py-1 z-50">
              <div class="px-4 py-2.5 border-b border-outline-variant/20 flex items-center gap-2.5">
                <div id="user-avatar-initials" class="w-8 h-8 rounded-md bg-surface-container-highest border border-primary/40 flex items-center justify-center font-headline font-bold text-xs text-primary shrink-0">
                  ${initials}
                </div>
                <div class="min-w-0">
                  <span id="dropdown-user-name" class="font-headline font-bold text-xs text-on-surface block truncate">${displayName}</span>
                  <span id="dropdown-user-email" class="text-[11px] text-outline block truncate">${email}</span>
                </div>
              </div>
              <a href="#profile" data-nav-route="profile" class="flex items-center gap-2.5 px-4 py-2 text-xs text-on-surface-variant hover:text-on-surface hover:bg-surface-container">
                <span class="material-symbols-outlined text-base">person</span>
                <span>Account Settings</span>
              </a>
              <a href="#bookings" data-nav-route="bookings" class="flex items-center gap-2.5 px-4 py-2 text-xs text-on-surface-variant hover:text-on-surface hover:bg-surface-container">
                <span class="material-symbols-outlined text-base">calendar_month</span>
                <span>My Bookings</span>
              </a>
              <button id="btn-sign-out" type="button" class="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-error hover:bg-error-container/20 text-left border-t border-outline-variant/20 transition-colors">
                <span class="material-symbols-outlined text-base">logout</span>
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Generates the OLX-style fixed bottom navigation bar for mobile (< md).
   */
  function buildMobileBottomNavHTML(activeRoute = 'home') {
    const itemsHTML = MOBILE_NAV_ITEMS.map(item => {
      const isActive = item.id === activeRoute;
      const colorClass = isActive ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface';

      return `
        <a
          href="${item.href}"
          data-nav-route="${item.id}"
          aria-label="${item.label || 'Account'}"
          class="mobile-nav-route-btn relative flex-1 min-w-0 flex flex-col items-center justify-center py-2 px-1 transition-colors select-none ${colorClass}"
        >
          <span class="material-symbols-outlined text-[22px] leading-none">${item.icon}</span>
          ${item.iconOnly ? '' : `<span class="text-[10px] font-headline font-medium mt-1 leading-none truncate max-w-full">${item.label}</span>`}
          ${item.badgeId ? `<span id="${item.badgeId}" class="hidden absolute top-1 right-1/4 px-1 min-w-[16px] h-4 rounded-full text-[9px] font-mono font-bold bg-primary text-on-primary flex items-center justify-center">0</span>` : ''}
          ${isActive ? `<span class="w-4 h-0.5 rounded-full bg-primary mt-0.5"></span>` : ''}
        </a>
      `;
    }).join('');

    return `
      <nav id="ev-owner-mobile-bottom-nav" class="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-surface-container-low/95 backdrop-blur-md border-t border-outline-variant/40 flex items-center justify-around px-1" style="padding-bottom: env(safe-area-inset-bottom);">
        ${itemsHTML}
      </nav>
    `;
  }

  /**
   * Updates only the active highlight classes across desktop and mobile navbars
   * without re-rendering or touching the DOM tree.
   */
  function updateActiveHighlight(activeRoute) {
    const activeDesktopClass = 'bg-surface-container-high text-primary border border-primary/40 font-headline font-semibold';
    const inactiveDesktopClass = 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container font-headline font-medium border border-transparent';

    document.querySelectorAll('.nav-route-btn').forEach(btn => {
      const route = btn.getAttribute('data-nav-route');
      btn.className = `nav-route-btn px-3.5 py-2 rounded-lg text-xs flex items-center gap-2 transition-all select-none whitespace-nowrap ${route === activeRoute ? activeDesktopClass : inactiveDesktopClass}`;
    });

    const profileBtn = document.querySelector('.nav-route-btn-profile');
    if (profileBtn) {
      profileBtn.className = `nav-route-btn-profile flex items-center justify-center w-10 h-10 rounded-full bg-surface-container hover:bg-surface-container-high border ${activeRoute === 'profile' ? 'border-primary text-primary' : 'border-outline-variant/40 text-on-surface'} transition-colors`;
    }

    document.querySelectorAll('.mobile-nav-route-btn').forEach(btn => {
      const route = btn.getAttribute('data-nav-route');
      const isActive = route === activeRoute;
      btn.className = `mobile-nav-route-btn relative flex-1 min-w-0 flex flex-col items-center justify-center py-2 px-1 transition-colors select-none ${isActive ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`;
      let bar = btn.querySelector('.bg-primary.w-4');
      if (isActive && !bar) {
        bar = document.createElement('span');
        bar.className = 'w-4 h-0.5 rounded-full bg-primary mt-0.5';
        btn.appendChild(bar);
      } else if (!isActive && bar) {
        bar.remove();
      }
    });
  }

  /**
   * Initializes the persistent navbar, banner, and mobile bottom bar.
   */
  function initEVOwnerNavbar(options = {}) {
    const container = document.getElementById(options.containerId || 'persistent-navbar-root');
    if (!container) return;

    let activeRoute = options.activeRoute || 'home';
    let profile = options.profile || {};

    try {
      const stored = localStorage.getItem('cs_auth_session') || sessionStorage.getItem('cs_auth_session');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.profile) profile = parsed.profile;
      }
    } catch (e) {}

    // Render Desktop Top Navbar
    container.innerHTML = buildNavbarHTML(activeRoute, profile);

    // Ensure any legacy invitation banner is removed
    const existingBanner = document.getElementById('station-rental-invitation-banner');
    if (existingBanner) existingBanner.remove();

    // Render OLX-style Fixed Bottom Mobile Navbar
    const existingMobileNav = document.getElementById('ev-owner-mobile-bottom-nav');
    if (existingMobileNav) existingMobileNav.remove();
    document.body.insertAdjacentHTML('beforeend', buildMobileBottomNavHTML(activeRoute));

    // Render Fixed Bottom-Right Profile Button for Desktop / Tablet (md+)
    const existingBottomProfile = document.getElementById('ev-owner-bottom-right-profile-btn');
    if (existingBottomProfile) existingBottomProfile.remove();
    document.body.insertAdjacentHTML('beforeend', `
      <button id="ev-owner-bottom-right-profile-btn" type="button" data-nav-route="profile" title="Profile & Account Settings" aria-label="Open Profile" class="hidden md:flex fixed bottom-5 right-5 z-40 items-center justify-center w-11 h-11 rounded-full bg-[#FFFFFF] hover:bg-[#F5F5F5] border border-[#E5E5E5] hover:border-[#171717] text-[#171717] shadow-md transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0070F3]">
        <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>
      </button>
    `);

    // Shared route click handler for top navbar, mobile bottom navbar & bottom-right profile button
    const handleNavClick = (e) => {
      const routeBtn = e.target.closest('[data-nav-route]');
      if (!routeBtn) return;
      e.preventDefault();
      const route = routeBtn.getAttribute('data-nav-route');
      if (route === 'homeowner') {
        try { localStorage.setItem('cs_last_dashboard', 'homeowner'); } catch (err) {}
        const targetHash = resolveProviderTargetHash(profile);
        const isFile = window.location.protocol === 'file:';
        window.location.href = isFile
          ? `../../CHARGING POINT PROVIDER/chargeshare_india_provider_dashboard/code.html${targetHash}`
          : `/homeowner${targetHash}`;
        return;
      }
      if (typeof window.navigateEVOwner === 'function') {
        window.navigateEVOwner(route);
      } else {
        window.location.hash = '#' + route;
      }
    };

    container.addEventListener('click', handleNavClick);
    document.getElementById('ev-owner-mobile-bottom-nav')?.addEventListener('click', handleNavClick);
    document.getElementById('ev-owner-bottom-right-profile-btn')?.addEventListener('click', handleNavClick);

    // Direct click on profile icon button on desktop opens #profile if not hovering dropdown
    container.querySelector('#user-menu-btn')?.addEventListener('click', () => {
      if (typeof window.navigateEVOwner === 'function') {
        window.navigateEVOwner('profile');
      } else {
        window.location.hash = '#profile';
      }
    });

    // Sign out handler
    container.querySelector('#btn-sign-out')?.addEventListener('click', () => {
      try {
        localStorage.removeItem('cs_auth_session');
        sessionStorage.removeItem('cs_auth_session');
        localStorage.removeItem('cs_active_session');
        sessionStorage.removeItem('cs_active_session');
      } catch (e) {}
      const isFile = window.location.protocol === 'file:';
      window.location.href = isFile ? '../../login.html' : '/login.html';
    });

    // Public API
    window.EVOwnerNavbar = {
      setActiveRoute: (route) => {
        updateActiveHighlight(route);
      },
      updateBadge: (badgeCount) => {
        const bDesktop = document.getElementById('nav-booking-badge');
        const bMobile = document.getElementById('mobile-nav-booking-badge');
        [bDesktop, bMobile].forEach(b => {
          if (!b) return;
          if (badgeCount > 0) {
            b.textContent = badgeCount;
            b.classList.remove('hidden');
          } else {
            b.classList.add('hidden');
          }
        });
      },
      updateProfile: (newProfile) => {
        const initials = (newProfile.fullName || 'EV').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
        const avatar = document.getElementById('user-avatar-initials');
        const menuBtn = document.getElementById('user-menu-btn');
        const dropName = document.getElementById('dropdown-user-name');
        const dropEmail = document.getElementById('dropdown-user-email');
        if (avatar) avatar.textContent = initials;
        if (menuBtn) menuBtn.title = newProfile.fullName || 'EV Driver';
        if (dropName) dropName.textContent = newProfile.fullName || 'EV Driver';
        if (dropEmail) dropEmail.textContent = newProfile.email || 'driver@chargeshare.in';
      }
    };
  }

  window.initEVOwnerNavbar = initEVOwnerNavbar;
})();
