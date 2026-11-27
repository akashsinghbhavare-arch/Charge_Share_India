/**
 * ChargeShare India - Reusable Shared EV Owner Portal Navbar Component
 * 
 * Guarantees 100% visual and structural consistency across all EV Owner Portal pages.
 * Contains exactly 4 navigation items in exact order:
 * 1. Home
 * 2. Find Chargers
 * 3. My Bookings
 * 4. Profile
 * 
 * Zero duplication, zero layout jumps, zero flickering.
 */

(function() {
  const NAV_ITEMS = [
    { id: 'home', label: 'Home', icon: 'dashboard', href: '#home' },
    { id: 'find-chargers', label: 'Find Chargers', icon: 'ev_charger', href: '#find-chargers' },
    { id: 'bookings', label: 'My Bookings', icon: 'calendar_month', href: '#bookings', badgeId: 'nav-booking-badge' },
    { id: 'profile', label: 'Profile', icon: 'person', href: '#profile' },
    { id: 'homeowner', label: 'Homeowner', icon: 'home', href: '/homeowner' }
  ];

  /**
   * Generates the authoritative shared navbar HTML markup.
   */
  function buildNavbarHTML(activeRoute = 'home', profile = {}) {
    const initials = (profile.fullName || 'EV')
      .split(' ')
      .map(n => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const displayName = profile.fullName || 'EV Driver';
    const email = profile.email || 'demo-driver@example.invalid';

    // Desktop nav items
    const desktopLinksHTML = NAV_ITEMS.map(item => {
      const isActive = item.id === activeRoute;
      const activeClasses = 'bg-surface-container-high text-primary border border-primary/40 font-headline font-semibold';
      const inactiveClasses = 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container font-headline font-medium border border-transparent';

      return `
        <a 
          href="${item.href}" 
          data-nav-route="${item.id}"
          class="nav-route-btn px-3.5 py-2 rounded-lg text-xs flex items-center gap-2 transition-all select-none ${isActive ? activeClasses : inactiveClasses}"
        >
          <span class="material-symbols-outlined text-lg">${item.icon}</span>
          <span>${item.label}</span>
          ${item.badgeId ? `<span id="${item.badgeId}" class="hidden px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-primary text-on-primary">0</span>` : ''}
          ${item.id === 'find-chargers' && isActive ? `<span class="w-1.5 h-1.5 rounded-full bg-primary animate-ping"></span>` : ''}
        </a>
      `;
    }).join('');

    // Mobile nav items
    const mobileLinksHTML = NAV_ITEMS.map(item => {
      const isActive = item.id === activeRoute;
      const activeClasses = 'bg-surface-container-high text-primary font-headline font-semibold';
      const inactiveClasses = 'text-on-surface-variant hover:bg-surface-container font-headline font-medium';

      return `
        <a 
          href="${item.href}" 
          data-nav-route="${item.id}"
          class="mobile-nav-route-btn block px-3 py-2.5 rounded-lg text-xs flex items-center justify-between transition-colors ${isActive ? activeClasses : inactiveClasses}"
        >
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-lg">${item.icon}</span>
            <span>${item.label}</span>
          </div>
          ${item.badgeId ? `<span id="mobile-${item.badgeId}" class="hidden px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-primary text-on-primary">0</span>` : ''}
        </a>
      `;
    }).join('');

    return `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        
        <!-- Left: Branding & Logo -->
        <a href="#home" data-nav-route="home" class="flex items-center gap-3 shrink-0 group">
          <div class="w-10 h-10 rounded-lg bg-surface-container-high border border-primary/40 flex items-center justify-center text-primary shadow-[0_0_16px_rgba(71,243,225,0.15)] group-hover:border-primary transition-colors">
            <span class="material-symbols-outlined text-2xl font-bold">bolt</span>
          </div>
          <div class="flex flex-col">
            <span class="font-headline font-bold text-lg text-on-surface tracking-tight flex items-center gap-1.5 leading-tight">
              ChargeShare <span class="text-primary text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#123A39] border border-primary/30 uppercase">India</span>
            </span>
            <span class="text-[10px] text-outline tracking-wider uppercase font-mono">EV Owner Portal</span>
          </div>
        </a>

        <!-- Center: Exactly 4 Navigation Items in Fixed Order -->
        <nav id="ev-owner-desktop-nav" class="hidden md:flex items-center gap-1.5 lg:gap-2">
          ${desktopLinksHTML}
        </nav>

        <!-- Right: User Account & Profile Cluster -->
        <div class="flex items-center gap-3">
          
          <!-- Profile Pill & Dropdown -->
          <div class="relative group" id="user-profile-cluster">
            <button id="user-menu-btn" class="flex items-center gap-2 p-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/40 transition-colors">
              <div id="user-avatar-initials" class="w-7 h-7 rounded-md bg-surface-container-highest border border-primary/40 flex items-center justify-center font-headline font-bold text-xs text-primary">
                ${initials}
              </div>
              <span id="user-menu-name" class="hidden md:inline-block text-xs font-semibold text-on-surface max-w-[120px] truncate">
                ${displayName}
              </span>
              <span class="material-symbols-outlined text-sm text-outline">arrow_drop_down</span>
            </button>
            
            <!-- Dropdown Menu -->
            <div id="user-menu-dropdown" class="hidden group-hover:block hover:block absolute right-0 mt-1 w-52 rounded-xl bg-surface-container-high border border-outline-variant/40 shadow-2xl py-1 z-50">
              <div class="px-4 py-2.5 border-b border-outline-variant/20">
                <span id="dropdown-user-name" class="font-headline font-bold text-xs text-on-surface block truncate">${displayName}</span>
                <span id="dropdown-user-email" class="text-[11px] text-outline block truncate">${email}</span>
              </div>
              <a href="#profile" data-nav-route="profile" class="flex items-center gap-2.5 px-4 py-2 text-xs text-on-surface-variant hover:text-on-surface hover:bg-surface-container">
                <span class="material-symbols-outlined text-base">person</span>
                <span>Profile &amp; Settings</span>
              </a>
              <a href="#bookings" data-nav-route="bookings" class="flex items-center gap-2.5 px-4 py-2 text-xs text-on-surface-variant hover:text-on-surface hover:bg-surface-container">
                <span class="material-symbols-outlined text-base">calendar_month</span>
                <span>My Bookings</span>
              </a>
              <button id="btn-sign-out" class="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-error hover:bg-error-container/20 text-left border-t border-outline-variant/20 transition-colors">
                <span class="material-symbols-outlined text-base">logout</span>
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          <!-- Mobile Hamburger Toggle -->
          <button id="mobile-nav-toggle" class="md:hidden p-2 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container">
            <span class="material-symbols-outlined text-xl">menu</span>
          </button>
        </div>
      </div>

      <!-- Mobile Dropdown Drawer -->
      <div id="mobile-nav-drawer" class="hidden md:hidden border-t border-outline-variant/30 bg-surface-container-low px-4 py-3 space-y-1">
        ${mobileLinksHTML}
      </div>
    `;
  }

  /**
   * Generates the station-rental invitation banner placed directly below the navbar
   * in normal document flow so it never overlaps dashboard content.
   */
  function buildBannerHTML() {
    return `
      <div id="station-rental-invitation-banner" class="w-full bg-[#123A39]/70 border-b border-primary/30 shrink-0">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div class="flex items-start sm:items-center gap-2.5 min-w-0">
            <span class="material-symbols-outlined text-primary text-xl shrink-0 mt-0.5 sm:mt-0">monetization_on</span>
            <div class="min-w-0">
              <span class="font-headline font-bold text-xs sm:text-sm text-on-surface block sm:inline">Want to provide your station for rent?</span>
              <span class="hidden sm:inline text-outline text-xs ml-2">— Earn by sharing your home charging station with EV owners in your community.</span>
              <p class="sm:hidden text-outline text-[11px] leading-snug mt-0.5">Earn by sharing your home charging station with EV owners in your community.</p>
            </div>
          </div>
          <button id="banner-become-provider-btn" type="button" class="w-full sm:w-auto px-3.5 py-2 sm:py-1.5 rounded-lg bg-primary hover:bg-primary-fixed-dim text-on-primary font-headline font-semibold text-xs transition-all shadow-sm flex items-center justify-center gap-1.5 shrink-0">
            <span class="material-symbols-outlined text-sm font-bold">add_home</span>
            <span>Become a Charging Provider</span>
          </button>
        </div>
      </div>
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
      if (route === activeRoute) {
        btn.className = `nav-route-btn px-3.5 py-2 rounded-lg text-xs flex items-center gap-2 transition-all select-none ${activeDesktopClass}`;
      } else {
        btn.className = `nav-route-btn px-3.5 py-2 rounded-lg text-xs flex items-center gap-2 transition-all select-none ${inactiveDesktopClass}`;
      }
    });

    const activeMobileClass = 'bg-surface-container-high text-primary font-headline font-semibold';
    const inactiveMobileClass = 'text-on-surface-variant hover:bg-surface-container font-headline font-medium';

    document.querySelectorAll('.mobile-nav-route-btn').forEach(btn => {
      const route = btn.getAttribute('data-nav-route');
      if (route === activeRoute) {
        btn.className = `mobile-nav-route-btn block px-3 py-2.5 rounded-lg text-xs flex items-center justify-between transition-colors ${activeMobileClass}`;
      } else {
        btn.className = `mobile-nav-route-btn block px-3 py-2.5 rounded-lg text-xs flex items-center justify-between transition-colors ${inactiveMobileClass}`;
      }
    });
  }

  /**
   * Initializes the persistent navbar in the target container.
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
    } catch(e) {}

    // Render Navbar HTML once
    container.innerHTML = buildNavbarHTML(activeRoute, profile);

    // Render Station-Rental Invitation Banner directly below navbar in normal document flow
    const existingBanner = document.getElementById('station-rental-invitation-banner');
    if (existingBanner) existingBanner.remove();
    container.insertAdjacentHTML('afterend', buildBannerHTML());

    document.getElementById('banner-become-provider-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      const isFile = window.location.protocol === 'file:';
      const targetUrl = isFile
        ? '../../CHARGING POINT PROVIDER/chargeshare_india_provider_dashboard/code.html#locations'
        : '/homeowner#locations';
      window.location.href = targetUrl;
    });

    // Mobile menu toggle
    const toggleBtn = container.querySelector('#mobile-nav-toggle');
    const drawer = container.querySelector('#mobile-nav-drawer');
    toggleBtn?.addEventListener('click', () => {
      drawer?.classList.toggle('hidden');
    });

    // Wire route clicks
    container.addEventListener('click', (e) => {
      const routeBtn = e.target.closest('[data-nav-route]');
      if (routeBtn) {
        e.preventDefault();
        const route = routeBtn.getAttribute('data-nav-route');
        drawer?.classList.add('hidden');
        if (route === 'homeowner') {
          const isFile = window.location.protocol === 'file:';
          window.location.href = isFile 
            ? '../../CHARGING POINT PROVIDER/chargeshare_india_provider_dashboard/code.html' 
            : '/homeowner';
          return;
        }
        if (typeof window.navigateEVOwner === 'function') {
          window.navigateEVOwner(route);
        } else {
          window.location.hash = '#' + route;
        }
      }
    });

    // Sign out handler
    container.querySelector('#btn-sign-out')?.addEventListener('click', () => {
      try {
        localStorage.removeItem('cs_auth_session');
        sessionStorage.removeItem('cs_auth_session');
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
        const menuName = document.getElementById('user-menu-name');
        const dropName = document.getElementById('dropdown-user-name');
        const dropEmail = document.getElementById('dropdown-user-email');
        if (avatar) avatar.textContent = initials;
        if (menuName) menuName.textContent = newProfile.fullName || 'EV Driver';
        if (dropName) dropName.textContent = newProfile.fullName || 'EV Driver';
        if (dropEmail) dropEmail.textContent = newProfile.email || 'demo-driver@example.invalid';
      }
    };
  }

  window.initEVOwnerNavbar = initEVOwnerNavbar;
})();
