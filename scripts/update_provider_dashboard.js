const fs = require('fs');
const path = require('path');

const targetPath = path.resolve('A:/Community Project Clg/CHARGING POINT PROVIDER/chargeshare_india_provider_dashboard/code.html');

const htmlContent = `<!DOCTYPE html>
<html class="dark" lang="en">
<head>
  <meta charset="utf-8"/>
  <meta content="width=device-width, initial-scale=1.0" name="viewport"/>
  <title>ChargeShare India - Homeowner Provider Console</title>
  
  <!-- Fonts -->
  <link href="https://fonts.googleapis.com" rel="preconnect"/>
  <link crossorigin="" href="https://fonts.gstatic.com" rel="preconnect"/>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap" rel="stylesheet"/>
  <!-- Material Symbols Outlined -->
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet"/>
  
  <!-- Leaflet CSS & JS for Real OpenStreetMap Integration -->
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin=""/>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>

  <!-- Tailwind CSS -->
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">
    tailwind.config = {
      darkMode: "class",
      theme: {
        extend: {
          colors: {
            "surface-container-lowest": "#0b0f11",
            "surface-container-low": "#111416",
            "surface-container": "#172124",
            "surface-container-high": "#1d2a2e",
            "surface-container-highest": "#24353a",
            "primary": "#00d6c5",
            "primary-container": "#123a39",
            "on-primary": "#080b0d",
            "on-primary-fixed": "#080b0d",
            "secondary": "#d7a45b",
            "secondary-container": "#3d2d14",
            "on-surface": "#f0f3f1",
            "on-surface-variant": "#a1aaa9",
            "outline": "#78878a",
            "outline-variant": "#2a3d42",
            "error": "#ffb4ab",
            "error-container": "#93000a"
          },
          fontFamily: {
            headline: ["Plus Jakarta Sans", "sans-serif"],
            body: ["Inter", "sans-serif"]
          }
        }
      }
    };
  </script>

  <style>
    body {
      background-color: #0b0f11;
      color: #f0f3f1;
      font-family: 'Inter', sans-serif;
    }
    ::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }
    ::-webkit-scrollbar-track {
      background: #0b0f11;
    }
    ::-webkit-scrollbar-thumb {
      background: #1d2a2e;
      border-radius: 3px;
    }
    ::-webkit-scrollbar-thumb:hover {
      background: #2a3d42;
    }
    .material-symbols-outlined {
      font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 20;
      font-size: 20px;
      line-height: 1;
      display: inline-block;
      vertical-align: middle;
    }
    /* Dark mode styling for Leaflet OpenStreetMap tiles */
    .leaflet-tile {
      filter: brightness(0.6) invert(1) contrast(3) hue-rotate(200deg) saturate(0.3) brightness(0.7);
    }
    .leaflet-container {
      background: #0b0f11 !important;
      font-family: 'Inter', sans-serif;
    }
    .leaflet-popup-content-wrapper {
      background: #172124 !important;
      color: #f0f3f1 !important;
      border: 1px solid #2a3d42;
      border-radius: 8px;
    }
    .leaflet-popup-tip {
      background: #172124 !important;
    }
    /* Floating Toast Notification Box */
    #cs-toast-container {
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 99999;
      display: flex;
      flex-direction: column;
      gap: 10px;
      pointer-events: none;
    }
    .cs-toast {
      pointer-events: auto;
      min-width: 280px;
      max-width: 400px;
      padding: 12px 16px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 500;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.3);
      display: flex;
      align-items: center;
      gap: 10px;
      animation: csToastSlideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      background: #172124;
      color: #f0f3f1;
      border: 1px solid #2a3d42;
    }
    .cs-toast.success { border-left: 4px solid #00d6c5; }
    .cs-toast.error { border-left: 4px solid #ffb4ab; }
    .cs-toast.warning { border-left: 4px solid #d7a45b; }
    .cs-toast.info { border-left: 4px solid #00d6c5; }
    @keyframes csToastSlideIn {
      from { opacity: 0; transform: translateY(12px) scale(0.96); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes csToastFadeOut {
      from { opacity: 1; transform: translateY(0) scale(1); }
      to { opacity: 0; transform: translateY(-8px) scale(0.96); }
    }
  </style>
</head>

<body class="bg-surface-container-lowest text-on-surface antialiased min-h-screen flex selection:bg-primary selection:text-on-primary">

  <div id="cs-toast-container"></div>

  <!-- ==================== DESKTOP PERSISTENT SIDEBAR ==================== -->
  <aside class="fixed top-0 left-0 h-screen w-72 bg-surface-container-low border-r border-outline-variant/50 flex flex-col justify-between shrink-0 z-40 overflow-y-auto">
    <!-- Top Block: Brand + Profile + EXACTLY 4 Navigation Items -->
    <div class="p-4 space-y-4">
      
      <!-- Brand Logo / Product Identifier -->
      <div class="flex items-center gap-3 px-2 py-1">
        <div class="w-9 h-9 rounded-lg bg-surface-container border border-primary/40 flex items-center justify-center text-primary">
          <span class="material-symbols-outlined text-primary text-xl">bolt</span>
        </div>
        <div>
          <span class="font-headline font-bold text-base tracking-tight text-on-surface flex items-center gap-1.5">
            ChargeShare <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-container-high border border-outline-variant text-primary font-semibold">IN</span>
          </span>
          <p class="text-xs text-on-surface-variant font-medium">Homeowner Provider Portal</p>
        </div>
      </div>

      <!-- Host Profile Snippet -->
      <div class="p-3 rounded-lg bg-surface-container border border-outline-variant/60 flex items-center justify-between">
        <div class="flex items-center gap-2.5 min-w-0">
          <div data-user-initials class="w-9 h-9 rounded-lg bg-surface-container-high border border-primary/40 flex items-center justify-center text-primary font-headline font-bold text-sm shrink-0">
            RV
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-1">
              <span data-user-name class="font-semibold text-xs text-on-surface block truncate">Demo Host</span>
              <span class="material-symbols-outlined text-secondary text-xs shrink-0" style="font-variation-settings: 'FILL' 1;">verified</span>
            </div>
            <p data-user-email class="text-[10px] text-outline truncate font-mono">demo-host@example.invalid</p>
          </div>
        </div>
        <span data-user-id class="text-[10px] text-outline px-1.5 py-0.5 bg-surface-container-lowest rounded border border-outline-variant font-mono truncate max-w-[70px]">
          HOST
        </span>
      </div>

      <!-- STRICT REQUIREMENT: EXACTLY FOUR MAIN ITEMS IN THIS EXACT ORDER -->
      <!-- 1. Overview | 2. Booking Requests | 3. Earning | 4. Profile -->
      <nav class="space-y-1.5 pt-2">
        <!-- 1. Overview -->
        <a id="nav-item-overview" class="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-surface-container-high border border-primary/50 text-primary font-medium transition-all" href="#overview">
          <div class="flex items-center gap-3">
            <span class="material-symbols-outlined text-primary">dashboard</span>
            <span class="text-sm font-semibold">Overview</span>
          </div>
          <span class="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
        </a>

        <!-- 2. Booking Requests -->
        <a id="nav-item-bookings" class="flex items-center justify-between px-3.5 py-2.5 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors" href="#booking-requests">
          <div class="flex items-center gap-3">
            <span class="material-symbols-outlined">pending_actions</span>
            <span class="text-sm font-medium">Booking Requests</span>
          </div>
          <span id="nav-booking-badge" class="text-xs px-2 py-0.5 rounded bg-secondary/15 text-secondary border border-secondary/30 font-semibold font-mono">0</span>
        </a>

        <!-- 3. Earning -->
        <a id="nav-item-earnings" class="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors" href="#earnings">
          <span class="material-symbols-outlined">account_balance_wallet</span>
          <span class="text-sm font-medium">Earning</span>
        </a>

        <!-- 4. Profile (Houses Account & Bank Settings) -->
        <a id="nav-item-profile" class="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors" href="#profile">
          <span class="material-symbols-outlined">person</span>
          <span class="text-sm font-medium">Profile</span>
        </a>
      </nav>
    </div>

    <!-- Bottom Footprint: Safety Protocols & Sign Out -->
    <div class="p-4 border-t border-outline-variant/40 space-y-3 bg-surface-container-lowest">
      <div class="flex items-center justify-between text-outline text-xs">
        <span class="flex items-center gap-1">
          <span class="material-symbols-outlined text-xs text-primary">shield</span>
          CEA Schedule IV
        </span>
        <span class="text-[10px] text-outline font-mono">ARAI Compliant</span>
      </div>
      <button class="flex items-center justify-center gap-2 px-3 py-2 w-full rounded-lg text-on-surface-variant hover:text-error hover:bg-surface-container border border-outline-variant/40 text-xs font-medium transition-colors" title="Logout" data-action="logout">
        <span class="material-symbols-outlined text-sm">logout</span>
        <span>Sign Out Session</span>
      </button>
    </div>
  </aside>

  <!-- ==================== MAIN CONTENT WRAPPER ==================== -->
  <div class="flex-1 ml-72 min-h-screen flex flex-col bg-surface-container-lowest">
    
    <!-- Top Dashboard Header -->
    <header class="sticky top-0 z-30 bg-surface-container-low/95 backdrop-blur-md border-b border-outline-variant/40 h-16 px-8 flex items-center justify-between">
      <div class="flex items-center gap-3">
        <span class="text-xs text-on-surface-variant font-mono">Homeowner Console</span>
        <span class="text-outline">/</span>
        <span class="text-xs font-semibold text-on-surface font-headline">Provider Workspace</span>
      </div>

      <div class="flex items-center gap-4">
        <!-- Live Online Stations Badge -->
        <div class="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-container border border-outline-variant/50 text-xs">
          <span class="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
          <span id="header-station-count" class="text-on-surface font-medium font-mono">0 Stations Active</span>
        </div>
        <!-- Quick Jump to Add Station -->
        <a href="#locations" class="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary/90 text-on-primary font-headline font-semibold text-xs transition-all shadow-sm">
          <span class="material-symbols-outlined text-sm font-bold">add_location_alt</span>
          <span>Add Charging Location</span>
        </a>
      </div>
    </header>

    <!-- Main Scrollable Dashboard Content -->
    <main class="flex-1 p-8 max-w-7xl mx-auto w-full space-y-10">
      
      <!-- ==================== 1. OVERVIEW SECTION ==================== -->
      <section id="overview" class="space-y-6">
        
        <!-- A. DYNAMIC WELCOME BANNER (Real Authenticated Homeowner Name) -->
        <div class="bg-surface-container-low border border-outline-variant/40 rounded-xl p-6 relative overflow-hidden">
          <div class="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-primary/5 blur-3xl pointer-events-none"></div>
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
            <div class="space-y-2">
              <div class="flex flex-wrap items-center gap-3">
                <h1 class="font-headline text-2xl lg:text-3xl text-on-surface font-bold tracking-tight">
                  Welcome back, <span id="welcome-user-name" class="text-primary">Demo Host</span>!
                </h1>
                <div id="welcome-status-badge" class="flex items-center gap-1.5 px-3 py-1 rounded-md bg-secondary/15 border border-secondary/40 text-secondary text-xs font-semibold">
                  <span class="material-symbols-outlined text-sm" style="font-variation-settings: 'FILL' 1;">verified</span>
                  <span id="welcome-status-text">Level 2 Verified Provider</span>
                </div>
              </div>
              <p class="text-sm text-on-surface-variant max-w-2xl leading-relaxed">
                Your residential charging nodes operate under MSEDCL split-meter commercial tariff protocols. Real-time telemetry, session reservations, and weekly availability schedules are synchronized live.
              </p>
            </div>

            <!-- Host Compliance Telemetry Indicator -->
            <div class="flex items-center gap-3 bg-surface-container p-3.5 rounded-lg border border-outline-variant/40 shrink-0">
              <div class="text-right">
                <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-mono">Grid Safety Index</p>
                <p class="font-headline text-lg text-primary font-bold">CEA Compliant</p>
              </div>
              <div class="w-10 h-10 rounded-lg bg-surface-container-high border border-primary/30 flex items-center justify-center text-primary">
                <span class="material-symbols-outlined">health_and_safety</span>
              </div>
            </div>
          </div>

          <!-- Mandatory Host Compliance Checklist -->
          <div class="mt-6 pt-5 border-t border-outline-variant/30">
            <div class="flex items-center justify-between mb-3 text-xs">
              <span class="font-medium text-on-surface flex items-center gap-2">
                <span class="material-symbols-outlined text-primary text-base">check_circle</span>
                Residential Grid-Tie Readiness Status
              </span>
              <span class="text-primary font-mono font-semibold">IS 17017 Safety Validated</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div class="flex items-center gap-2 p-2.5 rounded-lg bg-surface-container border border-outline-variant/30 text-xs">
                <span class="material-symbols-outlined text-primary text-sm font-bold">done</span>
                <span class="text-on-surface">Aadhaar & Utility KYC</span>
              </div>
              <div class="flex items-center gap-2 p-2.5 rounded-lg bg-surface-container border border-outline-variant/30 text-xs">
                <span class="material-symbols-outlined text-primary text-sm font-bold">done</span>
                <span class="text-on-surface">Digital Sub-meter Ready</span>
              </div>
              <div class="flex items-center gap-2 p-2.5 rounded-lg bg-surface-container border border-outline-variant/30 text-xs">
                <span class="material-symbols-outlined text-primary text-sm font-bold">done</span>
                <span class="text-on-surface">Direct Bank Payout VPA</span>
              </div>
              <div class="flex items-center gap-2 p-2.5 rounded-lg bg-surface-container border border-outline-variant/30 text-xs">
                <span class="material-symbols-outlined text-primary text-sm font-bold">done</span>
                <span class="text-on-surface">Earth Grounding (&lt; 2.0&#937;)</span>
              </div>
            </div>
          </div>
        </div>

        <!-- C. WEEKLY CHARGING AVAILABILITY TABLE -->
        <div class="bg-surface-container-low border border-outline-variant/40 rounded-xl p-6 space-y-6">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-outline-variant/30">
            <div>
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-primary">calendar_month</span>
                <h2 class="font-headline text-lg font-bold text-on-surface">Weekly Charging Availability Schedule</h2>
              </div>
              <p class="text-xs text-on-surface-variant mt-1">
                Configure operational windows per charging point. Drivers can only book charging slots during your configured active hours.
              </p>
            </div>

            <!-- Charging Point Selector Dropdown -->
            <div class="flex items-center gap-3">
              <label for="schedule-charger-select" class="text-xs text-on-surface-variant whitespace-nowrap font-medium">Select Station:</label>
              <select id="schedule-charger-select" class="px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/60 text-on-surface text-xs font-medium focus:border-primary focus:outline-none min-w-[220px]">
                <option value="">Loading charging points...</option>
              </select>
            </div>
          </div>

          <!-- 7-Day Table (Monday through Sunday) -->
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead>
                <tr class="border-b border-outline-variant/40 text-on-surface-variant uppercase tracking-wider font-mono">
                  <th class="py-3 px-4 font-semibold">Day of Week</th>
                  <th class="py-3 px-4 font-semibold text-center">Available for Booking</th>
                  <th class="py-3 px-4 font-semibold">Operational Window (Start Time)</th>
                  <th class="py-3 px-4 font-semibold">Operational Window (End Time)</th>
                  <th class="py-3 px-4 font-semibold text-right">Status Preview</th>
                </tr>
              </thead>
              <tbody id="schedule-table-body" class="divide-y divide-outline-variant/20">
                <!-- Dynamically populated rows for Mon - Sun -->
              </tbody>
            </table>
          </div>

          <!-- Save Availability Schedule Action -->
          <div class="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-outline-variant/30">
            <span id="schedule-feedback" class="text-xs text-on-surface-variant">
              End time must be strictly later than start time for all active days.
            </span>
            <button id="btn-save-schedule" class="px-5 py-2.5 rounded-lg bg-primary hover:bg-primary/90 text-on-primary font-headline font-semibold text-xs transition-all flex items-center gap-2 shadow-sm">
              <span class="material-symbols-outlined text-sm font-bold">save</span>
              <span>Save Availability Schedule</span>
            </button>
          </div>
        </div>
      </section>

      <!-- ==================== 2. REAL INTERACTIVE MAP & CHARGING ADDRESS MANAGEMENT ==================== -->
      <section id="locations" class="space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant/30 pb-4">
          <div>
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-primary">map</span>
              <h2 class="font-headline text-lg font-bold text-on-surface">Charging Locations & Interactive Map</h2>
            </div>
            <p class="text-xs text-on-surface-variant mt-1">
              Three ways to place your charging bay: automatic GPS detection, address search, or clicking/dragging anywhere on the map.
            </p>
          </div>
        </div>

        <!-- Main Map & Location Selection Container -->
        <div class="bg-surface-container-low border border-outline-variant/40 rounded-xl p-5 space-y-4">
          
          <!-- Location Selection Controls Bar (The 3 Ways) -->
          <div class="flex flex-col md:flex-row items-stretch md:items-center gap-3">
            
            <!-- Method 1: GPS Auto-Detect Button -->
            <button type="button" id="btn-detect-gps" class="px-3.5 py-2.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/60 hover:border-primary text-xs font-semibold text-on-surface flex items-center justify-center gap-2 transition-all shrink-0 active:scale-95 shadow-sm" title="Detect device GPS position">
              <span class="material-symbols-outlined text-primary text-sm">my_location</span>
              <span>Use Current Location (GPS)</span>
            </button>

            <!-- Method 2: Real Address Search via Nominatim -->
            <div class="relative flex-1">
              <input type="text" id="map-address-search" placeholder="Search address, landmark, colony, or PIN code (e.g. Koregaon Park Pune, Indiranagar Bangalore)..." class="w-full px-4 py-2.5 pl-9 rounded-lg bg-surface-container border border-outline-variant/60 text-on-surface text-xs focus:border-primary focus:outline-none"/>
              <span class="material-symbols-outlined absolute left-2.5 top-2.5 text-outline text-base">search</span>
              <div id="search-spinner" class="hidden absolute right-3 top-2.5">
                <span class="material-symbols-outlined animate-spin text-primary text-base">sync</span>
              </div>
              <!-- Autocomplete suggestions dropdown -->
              <div id="search-suggestions-dropdown" class="hidden absolute top-full left-0 right-0 mt-1 bg-surface-container border border-outline-variant rounded-lg shadow-2xl max-h-56 overflow-y-auto z-50 divide-y divide-outline-variant/20"></div>
            </div>
          </div>

          <!-- GPS Permission / Fallback Notice Banner (Hidden by default) -->
          <div id="gps-permission-notice" class="hidden p-3 rounded-lg bg-surface-container border-l-4 border-secondary text-xs text-on-surface-variant flex items-start gap-2.5">
            <span class="material-symbols-outlined text-secondary text-base mt-0.5">info</span>
            <div>
              <p class="font-medium text-on-surface">Automatic GPS Detection Notice</p>
              <p class="text-[11px] text-outline mt-0.5">
                Location access was denied or unavailable. You have full manual control: simply search for your property above or click directly anywhere on the map to set your charging pin.
              </p>
            </div>
          </div>

          <!-- Map Status and Real Coordinates Telemetry Strip -->
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
            <div class="flex items-center gap-2 text-outline">
              <span class="material-symbols-outlined text-primary text-sm">touch_app</span>
              <span>Click anywhere on the map or drag the pin to set the exact driveway coordinates.</span>
            </div>
            <div class="flex items-center gap-3">
              <span id="geocoding-status" class="text-[11px] text-outline">
                <span class="text-primary flex items-center gap-1">
                  <span class="material-symbols-outlined text-xs">check_circle</span> Address ready
                </span>
              </span>
              <span class="font-mono text-[11px] bg-surface-container px-2 py-0.5 rounded border border-outline-variant/40 text-primary font-semibold" id="map-coords-indicator">
                Lat: 18.520400 | Lng: 73.856700
              </span>
            </div>
          </div>

          <!-- Interactive Leaflet Map Canvas -->
          <div class="relative">
            <div id="homeowner-leaflet-map" style="height: 340px;" class="w-full rounded-xl border border-outline-variant/50 z-10 shadow-inner"></div>
          </div>

          <!-- Add / Edit Charging Location Form -->
          <form id="form-add-charger" class="pt-5 border-t border-outline-variant/30 space-y-4">
            <div class="flex items-center justify-between">
              <h3 id="form-charger-title-text" class="text-xs font-headline font-bold text-on-surface uppercase tracking-wider flex items-center gap-1.5">
                <span class="material-symbols-outlined text-primary text-sm">add_circle</span>
                <span>Register New Charging Point at this Location</span>
              </h3>
              <button type="button" id="btn-cancel-edit" class="hidden px-2.5 py-1 rounded bg-surface-container hover:bg-surface-container-high border border-outline-variant/50 text-xs text-on-surface flex items-center gap-1 transition-colors">
                <span class="material-symbols-outlined text-xs">close</span>
                <span>Cancel Edit</span>
              </button>
            </div>
            
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div>
                <label class="block text-on-surface-variant font-medium mb-1">Station Title / Bay Name *</label>
                <input type="text" id="new-charger-title" required placeholder="e.g. Green Villa Wallbox Bay 1" class="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/50 text-on-surface focus:border-primary focus:outline-none"/>
              </div>

              <div>
                <label class="block text-on-surface-variant font-medium mb-1 flex items-center justify-between">
                  <span>Street Address (Auto-resolved from map) *</span>
                  <button type="button" id="btn-retry-reverse" class="text-[10px] text-primary hover:underline flex items-center gap-0.5">
                    <span class="material-symbols-outlined text-[12px]">refresh</span> Resolve from Pin
                  </button>
                </label>
                <div class="relative">
                  <input type="text" id="new-charger-address" required placeholder="Select map point or search to populate address" class="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/50 text-on-surface focus:border-primary focus:outline-none text-xs"/>
                  <div id="address-reverse-spinner" class="hidden absolute right-2.5 top-2">
                    <span class="material-symbols-outlined animate-spin text-primary text-sm">sync</span>
                  </div>
                </div>
              </div>

              <div>
                <label class="block text-on-surface-variant font-medium mb-1">Connector / Port Type *</label>
                <select id="new-charger-type" class="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/50 text-on-surface focus:border-primary focus:outline-none">
                  <option value="Type 2 AC">Type 2 AC (Standard Indian EV Wallbox)</option>
                  <option value="CCS2 Fast DC">CCS2 Fast DC</option>
                  <option value="15A Domestic Socket">15A 3-Pin Domestic Socket</option>
                  <option value="Bharat AC-001">Bharat AC-001 (IEC 60309)</option>
                </select>
              </div>

              <div>
                <label class="block text-on-surface-variant font-medium mb-1">Power Output (kW) *</label>
                <input type="number" id="new-charger-power" step="0.1" min="1" max="60" required value="7.4" class="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/50 text-on-surface focus:border-primary focus:outline-none font-mono"/>
              </div>

              <div>
                <label class="block text-on-surface-variant font-medium mb-1">Electricity Tariff Rate (&#8377; / kWh) *</label>
                <input type="number" id="new-charger-tariff" step="0.5" min="5" max="50" required value="14.5" class="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/50 text-on-surface focus:border-primary focus:outline-none font-mono"/>
              </div>

              <div class="flex items-end">
                <button type="submit" id="btn-submit-charger" class="w-full py-2 px-4 rounded-lg bg-primary hover:bg-primary/90 text-on-primary font-headline font-semibold text-xs transition-all flex items-center justify-center gap-2 shadow-sm">
                  <span class="material-symbols-outlined text-sm font-bold">publish</span>
                  <span id="btn-submit-text">Save & Publish Station</span>
                </button>
              </div>
            </div>
            
            <!-- Hidden Location Fields -->
            <input type="hidden" id="new-charger-lat" value="18.5204"/>
            <input type="hidden" id="new-charger-lng" value="73.8567"/>
          </form>
        </div>

        <!-- Charging Locations Registry Cards List -->
        <div class="space-y-3">
          <h3 class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider font-mono">
            Your Active Charging Points Registry
          </h3>
          <div id="locations-list" class="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <!-- Dynamically populated or clean empty state -->
          </div>
        </div>
      </section>

      <!-- ==================== 3. BOOKING REQUESTS SECTION ==================== -->
      <section id="booking-requests" class="space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant/30 pb-4">
          <div>
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-secondary">pending_actions</span>
              <h2 class="font-headline text-lg font-bold text-on-surface">Actionable Booking Requests Queue</h2>
            </div>
            <p class="text-xs text-on-surface-variant mt-1">
              Real-time charging reservation requests submitted by EV drivers across the ChargeShare India network.
            </p>
          </div>
          <span id="booking-badge" class="text-xs px-2.5 py-1 rounded bg-secondary/15 text-secondary border border-secondary/40 font-semibold font-mono">
            0 Action Required
          </span>
        </div>

        <div id="booking-requests-list" class="space-y-4">
          <!-- Dynamically rendered booking cards or clean empty state -->
        </div>
      </section>

      <!-- ==================== 4. EARNING SECTION ==================== -->
      <section id="earnings" class="space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant/30 pb-4">
          <div>
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-primary">account_balance_wallet</span>
              <h2 class="font-headline text-lg font-bold text-on-surface">Earning & Payout Ledger</h2>
            </div>
            <p class="text-xs text-on-surface-variant mt-1">
              Net earnings are computed strictly from completed sessions after deducting the 10% platform facilitation fee.
            </p>
          </div>
        </div>

        <div class="bg-surface-container-low border border-outline-variant/40 rounded-xl p-6 relative overflow-hidden">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div class="space-y-3">
              <div class="flex items-center gap-2 text-secondary">
                <span class="material-symbols-outlined text-base">account_balance</span>
                <span class="text-xs font-semibold uppercase tracking-wider font-mono">Settlement Balance</span>
              </div>
              <div class="flex items-baseline gap-3">
                <span id="host-settlement-amount" class="font-headline text-3xl font-bold text-on-surface">&#8377;0.00</span>
                <span id="host-settlement-sessions" class="text-xs text-on-surface-variant">
                  From 0 completed charging sessions
                </span>
              </div>
              <div class="flex flex-wrap items-center gap-3 text-xs text-outline pt-1">
                <span class="flex items-center gap-1.5 text-on-surface">
                  <span class="material-symbols-outlined text-sm text-primary">verified</span>
                  <span id="display-bank-name">HDFC Bank Ltd</span>
                </span>
                <span>&bull;</span>
                <span>A/C ending in <strong id="display-bank-mask" class="text-on-surface font-mono">**4821</strong></span>
                <span>&bull;</span>
                <span class="text-primary font-medium" id="display-bank-ifsc">IFSC: HDFC0000039</span>
              </div>
            </div>

            <!-- Quick Banking Actions -->
            <div class="flex flex-wrap items-center gap-3 shrink-0">
              <button id="btn-gst-invoice" class="px-4 py-2.5 rounded-lg border border-outline hover:border-primary text-on-surface text-xs font-medium transition-colors flex items-center gap-2">
                <span class="material-symbols-outlined text-sm">receipt_long</span>
                <span>Download Tax Invoice (GST)</span>
              </button>
              <a href="#profile" class="px-4 py-2.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/50 text-on-surface text-xs font-medium transition-colors">
                Manage Payout Bank
              </a>
            </div>
          </div>

          <!-- Empty State Message for Earnings when 0 completed transactions -->
          <div id="earnings-empty-notice" class="mt-6 pt-4 border-t border-outline-variant/20 text-xs text-outline flex items-center gap-2">
            <span class="material-symbols-outlined text-secondary text-sm">info</span>
            <span>No completed transactions available. No earnings recorded yet. Complete confirmed sessions to accrue payouts.</span>
          </div>
        </div>
      </section>

      <!-- ==================== 5. PROFILE & ACCOUNT SETTINGS SECTION ==================== -->
      <section id="profile" class="space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant/30 pb-4">
          <div>
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-primary">person</span>
              <h2 class="font-headline text-lg font-bold text-on-surface">Profile & Account Settings</h2>
            </div>
            <p class="text-xs text-on-surface-variant mt-1">
              Manage your personal host details, contact information, and linked banking settlement credentials.
            </p>
          </div>
        </div>

        <div class="bg-surface-container-low border border-outline-variant/40 rounded-xl p-6 space-y-6">
          <form id="form-host-profile" class="space-y-6">
            
            <!-- Personal Profile Sub-block -->
            <div class="space-y-4">
              <h3 class="text-xs font-headline font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                <span class="material-symbols-outlined text-sm">badge</span>
                <span>Homeowner Personal Profile</span>
              </h3>
              
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <div>
                  <label class="block text-on-surface-variant font-medium mb-1">Full Name *</label>
                  <input type="text" id="profile-fullname" required class="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/50 text-on-surface focus:border-primary focus:outline-none"/>
                  <span class="text-[10px] text-outline mt-0.5 block">Updates welcome banner and booking receipts.</span>
                </div>

                <div>
                  <label class="block text-on-surface-variant font-medium mb-1">Registered Email</label>
                  <input type="email" id="profile-email" disabled class="w-full px-3 py-2 rounded-lg bg-surface-container-high border border-outline-variant/30 text-on-surface-variant cursor-not-allowed font-mono"/>
                  <span class="text-[10px] text-outline mt-0.5 block">Primary account identifier (Read only).</span>
                </div>

                <div>
                  <label class="block text-on-surface-variant font-medium mb-1">Phone Number</label>
                  <input type="tel" id="profile-phone" placeholder="+91 98765 43210" class="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/50 text-on-surface focus:border-primary focus:outline-none font-mono"/>
                  <span class="text-[10px] text-outline mt-0.5 block">Used for urgent driver communication.</span>
                </div>

                <div>
                  <label class="block text-on-surface-variant font-medium mb-1">Homeowner Host UID</label>
                  <input type="text" id="profile-uid" disabled class="w-full px-3 py-2 rounded-lg bg-surface-container-high border border-outline-variant/30 text-outline cursor-not-allowed font-mono text-[11px]"/>
                </div>

                <div>
                  <label class="block text-on-surface-variant font-medium mb-1">Account Role</label>
                  <input type="text" value="Homeowner (Charging Provider)" disabled class="w-full px-3 py-2 rounded-lg bg-surface-container-high border border-outline-variant/30 text-outline cursor-not-allowed"/>
                </div>

                <div>
                  <label class="block text-on-surface-variant font-medium mb-1">Host Verification Status</label>
                  <div class="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30">
                    <span class="w-2 h-2 rounded-full bg-primary"></span>
                    <span id="profile-verification-label" class="text-xs font-semibold text-on-surface">Level 2 Verified Provider</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Banking & Settlement Account Sub-block -->
            <div class="pt-6 border-t border-outline-variant/30 space-y-4">
              <h3 class="text-xs font-headline font-bold text-secondary uppercase tracking-wider flex items-center gap-1.5">
                <span class="material-symbols-outlined text-sm">account_balance</span>
                <span>Bank Settlement & Payout Preferences</span>
              </h3>
              
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                <div>
                  <label class="block text-on-surface-variant font-medium mb-1">Bank Name *</label>
                  <input type="text" id="settings-bank-name" placeholder="e.g. HDFC Bank, ICICI Bank, SBI" required class="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/50 text-on-surface focus:border-primary focus:outline-none"/>
                </div>

                <div>
                  <label class="block text-on-surface-variant font-medium mb-1">Account Number *</label>
                  <input type="text" id="settings-account-number" placeholder="Full Account Number" required class="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/50 text-on-surface focus:border-primary focus:outline-none font-mono"/>
                </div>

                <div>
                  <label class="block text-on-surface-variant font-medium mb-1">IFSC Code *</label>
                  <input type="text" id="settings-ifsc" placeholder="e.g. HDFC0000039" required class="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/50 text-on-surface focus:border-primary focus:outline-none font-mono uppercase"/>
                </div>

                <div>
                  <label class="block text-on-surface-variant font-medium mb-1">Direct UPI ID / VPA</label>
                  <input type="text" id="settings-upi-id" placeholder="e.g. host@okaxis" class="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/50 text-on-surface focus:border-primary focus:outline-none font-mono"/>
                </div>
              </div>
            </div>

            <!-- Save Action Button -->
            <div class="pt-4 border-t border-outline-variant/30 flex items-center justify-between">
              <span id="profile-save-feedback" class="text-xs text-outline">
                Modifications are saved immediately to persistent storage.
              </span>
              <button type="submit" class="px-6 py-2.5 rounded-lg bg-primary hover:bg-primary/90 text-on-primary font-headline font-semibold text-xs transition-all flex items-center gap-2 shadow-sm">
                <span class="material-symbols-outlined text-sm font-bold">save</span>
                <span>Save Profile & Account Settings</span>
              </button>
            </div>
          </form>
        </div>
      </section>

    </main>

    <!-- Footer Component -->
    <footer class="w-full border-t border-outline-variant/30 bg-surface-container-lowest mt-12">
      <div class="w-full max-w-7xl mx-auto px-6 py-8 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-on-surface-variant">
        <div class="flex items-center gap-2">
          <span class="font-headline font-bold text-on-surface">ChargeShare India</span>
          <span>&bull;</span>
          <span>Homeowner Grid-Tie Network</span>
        </div>
        <div class="flex items-center gap-4">
          <a href="#overview" class="hover:text-primary transition-colors">Overview</a>
          <a href="#booking-requests" class="hover:text-primary transition-colors">Booking Requests</a>
          <a href="#earnings" class="hover:text-primary transition-colors">Earning</a>
          <a href="#profile" class="hover:text-primary transition-colors">Profile</a>
        </div>
      </div>
    </footer>
  </div>

  <!-- ==================== UNIVERSAL FRONTEND LOGIC (Works over both file:// and http://) ==================== -->
  <script>
    // 1. Toast Notification Utility (Self-contained, zero-dependency)
    function showToast(message, type = 'info') {
      const container = document.getElementById('cs-toast-container');
      if (!container) return;

      const toast = document.createElement('div');
      toast.className = \`cs-toast \${type}\`;
      const iconName = type === 'success' ? 'check_circle' : type === 'error' ? 'error' : type === 'warning' ? 'warning' : 'info';

      toast.innerHTML = \`
        <span class="material-symbols-outlined" style="font-size: 20px;">\${iconName}</span>
        <span style="flex: 1;">\${message}</span>
      \`;

      container.appendChild(toast);

      setTimeout(() => {
        toast.style.animation = 'csToastFadeOut 0.3s ease forwards';
        setTimeout(() => toast.remove(), 300);
      }, 3500);
    }

    // 2. Client-Side DataStore (Works seamlessly under both file:// and http://)
    const STORAGE_KEYS = {
      CHARGERS: 'cs_chargers_registry_v2',
      BOOKINGS: 'cs_bookings_registry_v2',
      HOST_SETTINGS: 'cs_host_settings_v2'
    };

    const DEFAULT_WEEKLY_SCHEDULE = {
      monday: { available: true, start: "09:00", end: "21:00" },
      tuesday: { available: true, start: "09:00", end: "21:00" },
      wednesday: { available: true, start: "09:00", end: "21:00" },
      thursday: { available: true, start: "09:00", end: "21:00" },
      friday: { available: true, start: "09:00", end: "21:00" },
      saturday: { available: true, start: "10:00", end: "20:00" },
      sunday: { available: false, start: "10:00", end: "18:00" }
    };

    class ClientDataStore {
      constructor() {
        this.subscribers = [];
        try {
          if (typeof window !== 'undefined' && window.BroadcastChannel) {
            this.broadcastChannel = new BroadcastChannel('cs_data_sync_channel');
            this.broadcastChannel.onmessage = () => this.notify();
          }
        } catch(e) {}

        if (typeof window !== 'undefined') {
          window.addEventListener('storage', () => this.notify());
        }
      }

      _get(key) {
        try {
          const raw = localStorage.getItem(key);
          return raw ? JSON.parse(raw) : null;
        } catch(e) { return null; }
      }

      _set(key, val) {
        try {
          localStorage.setItem(key, JSON.stringify(val));
          this.notify();
        } catch(e) {}
      }

      notify() {
        this.subscribers.forEach(fn => { try { fn(); } catch(e) {} });
        if (this.broadcastChannel) {
          try { this.broadcastChannel.postMessage('sync'); } catch(e) {}
        }
      }

      subscribe(fn) {
        this.subscribers.push(fn);
      }

      getChargers() {
        const list = this._get(STORAGE_KEYS.CHARGERS);
        return Array.isArray(list) ? list : [];
      }

      getChargersByHost(hostId) {
        return this.getChargers().filter(c => c.hostId === hostId);
      }

      getChargerById(id) {
        return this.getChargers().find(c => c.id === id) || null;
      }

      addCharger(data) {
        const chargers = this.getChargers();
        const newId = 'chg-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 900 + 100);
        const lat = Number(Number(data.lat).toFixed(6));
        const lng = Number(Number(data.lng).toFixed(6));

        const item = {
          id: newId,
          hostId: data.hostId,
          hostName: data.hostName || 'Host',
          title: (data.title || 'Home Charging Bay').trim(),
          address: (data.address || '').trim(),
          city: data.city || '',
          district: data.district || '',
          state: data.state || '',
          postalCode: data.postalCode || '',
          country: data.country || 'India',
          lat: lat,
          lng: lng,
          powerKW: Number(data.powerKW) || 7.4,
          feedType: data.feedType || 'Single Phase 230V 32A',
          chargerType: data.chargerType || 'Type 2 AC',
          tariffPerKWh: Number(data.tariffPerKWh) || 14.50,
          status: data.status || 'available',
          weeklySchedule: data.weeklySchedule || JSON.parse(JSON.stringify(DEFAULT_WEEKLY_SCHEDULE)),
          createdAt: new Date().toISOString()
        };

        chargers.unshift(item);
        this._set(STORAGE_KEYS.CHARGERS, chargers);
        return item;
      }

      updateCharger(id, updates, hostId) {
        const chargers = this.getChargers();
        const idx = chargers.findIndex(c => c.id === id);
        if (idx === -1) return null;

        if (hostId && chargers[idx].hostId !== hostId) {
          throw new Error('Unauthorized: You cannot modify this station.');
        }

        if (updates.lat !== undefined) updates.lat = Number(Number(updates.lat).toFixed(6));
        if (updates.lng !== undefined) updates.lng = Number(Number(updates.lng).toFixed(6));

        chargers[idx] = { ...chargers[idx], ...updates, updatedAt: new Date().toISOString() };
        this._set(STORAGE_KEYS.CHARGERS, chargers);
        return chargers[idx];
      }

      deleteCharger(id, hostId) {
        let chargers = this.getChargers();
        const target = chargers.find(c => c.id === id);
        if (!target) return false;

        if (hostId && target.hostId !== hostId) {
          throw new Error('Unauthorized: You cannot delete this station.');
        }

        chargers = chargers.filter(c => c.id !== id);
        this._set(STORAGE_KEYS.CHARGERS, chargers);
        return true;
      }

      getChargerSchedule(chargerId) {
        const target = this.getChargerById(chargerId);
        if (target && target.weeklySchedule) return target.weeklySchedule;
        return JSON.parse(JSON.stringify(DEFAULT_WEEKLY_SCHEDULE));
      }

      saveChargerSchedule(chargerId, schedule, hostId) {
        const target = this.getChargerById(chargerId);
        if (!target) throw new Error('Charging point not found.');
        if (hostId && target.hostId !== hostId) throw new Error('Unauthorized');

        const normalized = {};
        const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
        for (const day of days) {
          const entry = schedule[day] || schedule[day.charAt(0).toUpperCase() + day.slice(1)];
          normalized[day] = entry || { available: false, start: '09:00', end: '18:00' };
        }

        return this.updateCharger(chargerId, { weeklySchedule: normalized }, hostId);
      }

      getBookings() {
        const list = this._get(STORAGE_KEYS.BOOKINGS);
        return Array.isArray(list) ? list : [];
      }

      getBookingsByHost(hostId) {
        return this.getBookings().filter(b => b.hostId === hostId);
      }

      updateBookingStatus(id, newStatus) {
        const bookings = this.getBookings();
        const idx = bookings.findIndex(b => b.id === id);
        if (idx !== -1) {
          bookings[idx].status = newStatus;
          bookings[idx].updatedAt = new Date().toISOString();
          this._set(STORAGE_KEYS.BOOKINGS, bookings);
          return bookings[idx];
        }
        return null;
      }

      getStatsForHost(hostId) {
        const bookings = this.getBookingsByHost(hostId);
        const completed = bookings.filter(b => b.status === 'completed');
        const grossEarnings = completed.reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0);
        const netEarnings = grossEarnings * 0.90;
        const totalEnergy = completed.reduce((sum, b) => sum + (Number(b.estimatedUnits) || 0), 0);

        return {
          completedSessionsCount: completed.length,
          netEarnings: Number(netEarnings.toFixed(2)),
          totalEnergyDispensed: Number(totalEnergy.toFixed(1))
        };
      }

      getHostSettings(hostId) {
        const data = this._get(STORAGE_KEYS.HOST_SETTINGS + '_' + hostId);
        return data || {
          bankName: 'HDFC Bank Ltd',
          accountNumber: '501004821903',
          ifsc: 'HDFC0000039',
          upiId: 'host@okaxis'
        };
      }

      saveHostSettings(hostId, settings) {
        this._set(STORAGE_KEYS.HOST_SETTINGS + '_' + hostId, settings);
      }
    }

    const dataStore = new ClientDataStore();

    // 3. Authenticated Host Session Profile
    const getProfile = () => {
      try {
        const sessRaw = localStorage.getItem('cs_active_session') || sessionStorage.getItem('cs_active_session');
        if (sessRaw) {
          const sess = JSON.parse(sessRaw);
          if (sess && sess.profile) {
            return sess.profile;
          }
        }
      } catch(e) {}

      // Default active verified host profile for double-click file mode
      return {
        uid: 'cs-host-4091',
        email: 'demo-host@example.invalid',
        fullName: 'Demo Host',
        role: 'homeowner',
        status: 'active',
        phone: '+91 00000 00000'
      };
    };

    const profile = getProfile();

    // If opened via file://, fix root-relative links to work locally
    if (window.location.protocol === 'file:') {
      document.querySelectorAll('a[href^="/"]').forEach(a => {
        const raw = a.getAttribute('href');
        a.href = '../../' + raw.replace(/^\\//, '');
      });
    }

    // 4. Single Source of Truth for Selected Location State
    const selectedLocation = {
      lat: 18.5204,
      lng: 73.8567,
      address: '',
      city: '',
      district: '',
      state: '',
      postalCode: '',
      country: 'India',
      provider: 'OpenStreetMap Nominatim',
      osmId: null
    };

    let editingChargerId = null;
    let selectedChargerId = null;
    let leafletMap = null;
    let activePinMarker = null;
    let registeredChargerMarkers = [];
    let reverseGeocodeTimer = null;
    let reverseGeocodeController = null;
    let searchTimeout = null;
    let searchReqId = 0;

    const DAYS_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

    // 5. Reverse Geocoding via Nominatim
    const reverseGeocode = async (lat, lng) => {
      if (reverseGeocodeController) reverseGeocodeController.abort();
      reverseGeocodeController = new AbortController();

      const addrInput = document.getElementById('new-charger-address');
      const geoStatus = document.getElementById('geocoding-status');
      const revSpinner = document.getElementById('address-reverse-spinner');

      if (revSpinner) revSpinner.classList.remove('hidden');
      if (geoStatus) {
        geoStatus.innerHTML = '<span class="text-secondary animate-pulse flex items-center gap-1"><span class="material-symbols-outlined text-xs">sync</span> Resolving street address...</span>';
      }

      try {
        const url = \`https://nominatim.openstreetmap.org/reverse?format=json&lat=\${lat}&lon=\${lng}&addressdetails=1\`;
        const resp = await fetch(url, {
          headers: { 'Accept': 'application/json' },
          signal: reverseGeocodeController.signal
        });
        const data = await resp.json();

        if (revSpinner) revSpinner.classList.add('hidden');

        if (data && data.display_name) {
          selectedLocation.address = data.display_name;
          selectedLocation.city = data.address?.city || data.address?.town || data.address?.village || data.address?.suburb || '';
          selectedLocation.district = data.address?.state_district || data.address?.county || '';
          selectedLocation.state = data.address?.state || '';
          selectedLocation.postalCode = data.address?.postcode || '';
          selectedLocation.country = data.address?.country || 'India';
          selectedLocation.osmId = data.osm_id || null;

          if (addrInput) addrInput.value = data.display_name;
          if (geoStatus) {
            geoStatus.innerHTML = '<span class="text-primary flex items-center gap-1"><span class="material-symbols-outlined text-xs">check_circle</span> Address auto-resolved</span>';
          }
          if (activePinMarker) {
            activePinMarker.bindPopup(\`
              <div class="text-xs">
                <strong class="text-primary">Selected Location</strong><br/>
                <span class="font-mono text-[11px]">\${lat.toFixed(6)}, \${lng.toFixed(6)}</span><br/>
                <span class="text-on-surface-variant truncate block max-w-[210px] mt-1">\${data.display_name}</span>
              </div>
            \`).openPopup();
          }
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (revSpinner) revSpinner.classList.add('hidden');
        if (geoStatus) {
          geoStatus.innerHTML = '<span class="text-secondary flex items-center gap-1"><span class="material-symbols-outlined text-xs">info</span> Coordinates saved. You can confirm address details.</span>';
        }
      }
    };

    const scheduleReverseGeocode = (lat, lng) => {
      clearTimeout(reverseGeocodeTimer);
      reverseGeocodeTimer = setTimeout(() => {
        reverseGeocode(lat, lng);
      }, 350);
    };

    // 6. Centralized Location State Updater
    const setLocation = (lat, lng, addressData = null, panMap = true, zoom = 16) => {
      const fixedLat = Number(Number(lat).toFixed(6));
      const fixedLng = Number(Number(lng).toFixed(6));

      selectedLocation.lat = fixedLat;
      selectedLocation.lng = fixedLng;

      const latInput = document.getElementById('new-charger-lat');
      const lngInput = document.getElementById('new-charger-lng');
      const indicator = document.getElementById('map-coords-indicator');

      if (latInput) latInput.value = fixedLat;
      if (lngInput) lngInput.value = fixedLng;
      if (indicator) indicator.textContent = \`Lat: \${fixedLat.toFixed(6)} | Lng: \${fixedLng.toFixed(6)}\`;

      if (activePinMarker) activePinMarker.setLatLng([fixedLat, fixedLng]);
      if (leafletMap && panMap) leafletMap.setView([fixedLat, fixedLng], zoom);

      if (addressData && addressData.address) {
        selectedLocation.address = addressData.address;
        selectedLocation.city = addressData.city || '';
        selectedLocation.district = addressData.district || '';
        selectedLocation.state = addressData.state || '';
        selectedLocation.postalCode = addressData.postalCode || '';
        selectedLocation.country = addressData.country || 'India';
        selectedLocation.osmId = addressData.osmId || null;

        const addrInput = document.getElementById('new-charger-address');
        if (addrInput) addrInput.value = addressData.address;

        const geoStatus = document.getElementById('geocoding-status');
        if (geoStatus) {
          geoStatus.innerHTML = '<span class="text-primary flex items-center gap-1"><span class="material-symbols-outlined text-xs">check_circle</span> Address verified</span>';
        }

        if (activePinMarker) {
          activePinMarker.bindPopup(\`
            <div class="text-xs">
              <strong class="text-primary">\${editingChargerId ? 'Editing Station Location' : 'Selected Location'}</strong><br/>
              <span class="font-mono text-[11px]">\${fixedLat.toFixed(6)}, \${fixedLng.toFixed(6)}</span><br/>
              <span class="text-on-surface-variant truncate block max-w-[210px] mt-1">\${addressData.address}</span>
            </div>
          \`).openPopup();
        }
      } else {
        scheduleReverseGeocode(fixedLat, fixedLng);
      }
    };

    // 7. Initialize Leaflet Map
    const initLeafletMap = (initialLat = 18.5204, initialLng = 73.8567) => {
      const mapContainer = document.getElementById('homeowner-leaflet-map');
      if (!mapContainer || leafletMap) return;

      try {
        leafletMap = L.map('homeowner-leaflet-map', {
          zoomControl: true,
          attributionControl: false
        }).setView([initialLat, initialLng], 13);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(leafletMap);

        activePinMarker = L.marker([initialLat, initialLng], {
          draggable: true,
          title: 'Selected Charging Bay'
        }).addTo(leafletMap);

        activePinMarker.bindPopup('<b>Selected Location</b><br>Click anywhere or drag this pin to set parking coordinates.').openPopup();

        activePinMarker.on('dragend', (e) => {
          const coord = e.target.getLatLng();
          setLocation(coord.lat, coord.lng, null, false);
        });

        leafletMap.on('click', (e) => {
          const coord = e.latlng;
          setLocation(coord.lat, coord.lng, null, false);
        });
      } catch(err) {
        console.error('Leaflet map initialization error:', err);
      }
    };

    // 8. Automatic Current Device Location (GPS)
    const detectDeviceLocation = (isUserInitiated = false) => {
      if (!navigator.geolocation) {
        if (isUserInitiated) showToast('Geolocation is not supported by your browser.', 'warning');
        return;
      }

      const gpsBtn = document.getElementById('btn-detect-gps');
      const noticeEl = document.getElementById('gps-permission-notice');

      if (gpsBtn) {
        gpsBtn.innerHTML = '<span class="material-symbols-outlined animate-spin text-primary text-sm">sync</span><span>Detecting GPS...</span>';
        gpsBtn.disabled = true;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (gpsBtn) {
            gpsBtn.innerHTML = '<span class="material-symbols-outlined text-primary text-sm">my_location</span><span>Use Current Location (GPS)</span>';
            gpsBtn.disabled = false;
          }
          if (noticeEl) noticeEl.classList.add('hidden');

          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setLocation(lat, lng, null, true, 16);
          showToast(\`Device location detected (\${lat.toFixed(4)}, \${lng.toFixed(4)}).\`, 'success');
        },
        (err) => {
          if (gpsBtn) {
            gpsBtn.innerHTML = '<span class="material-symbols-outlined text-primary text-sm">my_location</span><span>Use Current Location (GPS)</span>';
            gpsBtn.disabled = false;
          }

          if (err.code === 1) {
            if (noticeEl) noticeEl.classList.remove('hidden');
            if (isUserInitiated) showToast('Location permission denied. You can search or click on the map.', 'warning');
          } else if (err.code === 2) {
            if (isUserInitiated) showToast('GPS signal unavailable. Please search or select on the map.', 'warning');
          } else if (err.code === 3) {
            if (isUserInitiated) showToast('GPS request timed out. Please try again or select manually.', 'warning');
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    };

    document.getElementById('btn-detect-gps')?.addEventListener('click', () => {
      detectDeviceLocation(true);
    });

    document.getElementById('btn-retry-reverse')?.addEventListener('click', () => {
      if (selectedLocation.lat && selectedLocation.lng) {
        reverseGeocode(selectedLocation.lat, selectedLocation.lng);
        showToast('Refreshing address from pin coordinates...', 'info');
      }
    });

    // 9. Address Search & Autocomplete via OpenStreetMap Nominatim
    const addressSearchInput = document.getElementById('map-address-search');
    const suggestionsDropdown = document.getElementById('search-suggestions-dropdown');
    const searchSpinner = document.getElementById('search-spinner');

    if (addressSearchInput && suggestionsDropdown) {
      addressSearchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        clearTimeout(searchTimeout);
        const thisReq = ++searchReqId;

        if (query.length < 3) {
          suggestionsDropdown.classList.add('hidden');
          suggestionsDropdown.innerHTML = '';
          return;
        }

        searchSpinner?.classList.remove('hidden');

        searchTimeout = setTimeout(async () => {
          try {
            const url = \`https://nominatim.openstreetmap.org/search?format=json&q=\${encodeURIComponent(query)}&countrycodes=in&limit=5&addressdetails=1\`;
            const resp = await fetch(url, { headers: { 'Accept': 'application/json' } });
            const data = await resp.json();

            if (thisReq !== searchReqId) return;

            searchSpinner?.classList.add('hidden');
            if (data && data.length > 0) {
              suggestionsDropdown.innerHTML = data.map((item, idx) => \`
                <div data-suggestion-idx="\${idx}" class="p-3 text-xs text-on-surface hover:bg-surface-container-high cursor-pointer flex items-start gap-2.5 transition-colors">
                  <span class="material-symbols-outlined text-primary text-sm mt-0.5">location_on</span>
                  <div class="flex-1 min-w-0">
                    <p class="font-medium text-on-surface truncate">\${item.display_name.split(',')[0]}</p>
                    <p class="text-[11px] text-on-surface-variant truncate">\${item.display_name}</p>
                  </div>
                </div>
              \`).join('');
              suggestionsDropdown.classList.remove('hidden');

              suggestionsDropdown.querySelectorAll('[data-suggestion-idx]').forEach(div => {
                div.addEventListener('click', () => {
                  const idx = parseInt(div.getAttribute('data-suggestion-idx'), 10);
                  const selected = data[idx];
                  if (selected) {
                    const lat = parseFloat(selected.lat);
                    const lon = parseFloat(selected.lon);
                    const addrData = {
                      address: selected.display_name,
                      city: selected.address?.city || selected.address?.town || selected.address?.village || selected.address?.suburb || '',
                      district: selected.address?.state_district || selected.address?.county || '',
                      state: selected.address?.state || '',
                      postalCode: selected.address?.postcode || '',
                      country: selected.address?.country || 'India',
                      osmId: selected.osm_id || null
                    };

                    setLocation(lat, lon, addrData, true, 16);
                    suggestionsDropdown.classList.add('hidden');
                    addressSearchInput.value = selected.display_name.split(',')[0];
                  }
                });
              });
            } else {
              suggestionsDropdown.innerHTML = '<div class="p-3 text-xs text-outline text-center">No locations found. Try a different landmark or PIN code.</div>';
              suggestionsDropdown.classList.remove('hidden');
            }
          } catch (err) {
            if (thisReq === searchReqId) searchSpinner?.classList.add('hidden');
          }
        }, 400);
      });

      document.addEventListener('click', (e) => {
        if (!addressSearchInput.contains(e.target) && !suggestionsDropdown.contains(e.target)) {
          suggestionsDropdown.classList.add('hidden');
        }
      });
    }

    // 10. Edit Mode Management
    const cancelEditMode = () => {
      editingChargerId = null;
      document.getElementById('form-charger-title-text').innerHTML = \`
        <span class="material-symbols-outlined text-primary text-sm">add_circle</span>
        <span>Register New Charging Point at this Location</span>
      \`;
      document.getElementById('btn-submit-text').textContent = 'Save & Publish Station';
      document.getElementById('btn-cancel-edit').classList.add('hidden');

      document.getElementById('new-charger-title').value = '';
      document.getElementById('new-charger-address').value = '';
      document.getElementById('new-charger-power').value = '7.4';
      document.getElementById('new-charger-tariff').value = '14.5';
    };

    document.getElementById('btn-cancel-edit')?.addEventListener('click', () => {
      cancelEditMode();
      showToast('Edit mode cancelled. Original location unchanged.', 'info');
    });

    // 11. Add or Edit Charging Location Form Handler
    const formAddCharger = document.getElementById('form-add-charger');
    formAddCharger?.addEventListener('submit', (e) => {
      e.preventDefault();

      const title = document.getElementById('new-charger-title').value.trim();
      const address = document.getElementById('new-charger-address').value.trim() || selectedLocation.address;
      const chargerType = document.getElementById('new-charger-type').value;
      const powerKW = parseFloat(document.getElementById('new-charger-power').value) || 7.4;
      const tariffPerKWh = parseFloat(document.getElementById('new-charger-tariff').value) || 14.5;
      
      const lat = selectedLocation.lat;
      const lng = selectedLocation.lng;

      if (!title) {
        showToast('Please enter a station title / bay name.', 'warning');
        return;
      }
      if (!address) {
        showToast('Please select a location on the map or enter a street address.', 'warning');
        return;
      }
      if (isNaN(lat) || lat < -90 || lat > 90 || isNaN(lng) || lng < -180 || lng > 180) {
        showToast('Invalid coordinates selected. Please pin a valid position on the map.', 'error');
        return;
      }

      if (editingChargerId) {
        try {
          const updated = dataStore.updateCharger(editingChargerId, {
            title,
            address,
            chargerType,
            powerKW,
            tariffPerKWh,
            lat,
            lng,
            city: selectedLocation.city,
            district: selectedLocation.district,
            state: selectedLocation.state,
            postalCode: selectedLocation.postalCode,
            country: selectedLocation.country,
            osmId: selectedLocation.osmId
          }, profile.uid);

          if (updated) {
            showToast(\`Charging station "\${title}" updated successfully!\`, 'success');
            cancelEditMode();
            renderAll();
          }
        } catch (err) {
          showToast(err.message || 'Update failed', 'error');
        }
      } else {
        try {
          const newCharger = {
            title,
            address,
            chargerType,
            powerKW,
            tariffPerKWh,
            lat,
            lng,
            city: selectedLocation.city,
            district: selectedLocation.district,
            state: selectedLocation.state,
            postalCode: selectedLocation.postalCode,
            country: selectedLocation.country,
            osmId: selectedLocation.osmId,
            hostId: profile.uid,
            hostName: profile.fullName || 'Homeowner Host',
            status: 'available'
          };

          const added = dataStore.addCharger(newCharger);
          showToast(\`Charging station "\${title}" registered and published successfully!\`, 'success');

          cancelEditMode();
          selectedChargerId = added.id;
          renderAll();
        } catch (err) {
          showToast(err.message || 'Registration failed', 'error');
        }
      }
    });

    // 12. Render Weekly Charging Availability Schedule
    const renderWeeklySchedule = () => {
      const select = document.getElementById('schedule-charger-select');
      const tbody = document.getElementById('schedule-table-body');
      if (!select || !tbody) return;

      const stations = dataStore.getChargersByHost(profile.uid);
      
      if (stations.length === 0) {
        select.innerHTML = '<option value="">No charging points added yet</option>';
        select.disabled = true;
        tbody.innerHTML = \`
          <tr>
            <td colspan="5" class="py-6 text-center text-xs text-outline">
              No charging points available. Add a station below to configure its operational schedule.
            </td>
          </tr>
        \`;
        return;
      }

      select.disabled = false;
      select.innerHTML = stations.map(s => \`
        <option value="\${s.id}" \${s.id === selectedChargerId ? 'selected' : ''}>
          \${s.title} (\${s.powerKW} kW - \${s.chargerType})
        </option>
      \`).join('');

      if (!selectedChargerId || !stations.some(s => s.id === selectedChargerId)) {
        selectedChargerId = stations[0].id;
        select.value = selectedChargerId;
      }

      const schedule = dataStore.getChargerSchedule(selectedChargerId);

      tbody.innerHTML = DAYS_ORDER.map(day => {
        const item = schedule[day.toLowerCase()] || schedule[day] || { available: true, start: '08:00', end: '22:00' };
        return \`
          <tr data-day="\${day}" class="hover:bg-surface-container/50 transition-colors">
            <td class="py-3 px-4 font-semibold text-on-surface">
              \${day}
            </td>
            <td class="py-3 px-4 text-center">
              <input type="checkbox" data-field="available" \${item.available ? 'checked' : ''} class="w-4 h-4 rounded text-primary bg-surface-container border-outline-variant/60 focus:ring-primary focus:ring-offset-surface-container-lowest cursor-pointer"/>
            </td>
            <td class="py-3 px-4">
              <input type="time" data-field="start" value="\${item.start}" class="px-2.5 py-1.5 rounded bg-surface-container border border-outline-variant/50 text-on-surface text-xs focus:border-primary focus:outline-none"/>
            </td>
            <td class="py-3 px-4">
              <input type="time" data-field="end" value="\${item.end}" class="px-2.5 py-1.5 rounded bg-surface-container border border-outline-variant/50 text-on-surface text-xs focus:border-primary focus:outline-none"/>
            </td>
            <td class="py-3 px-4 text-right">
              <span data-status-preview="\${day}" class="px-2 py-0.5 rounded text-[10px] font-semibold \${item.available ? 'bg-primary/15 text-primary border border-primary/30' : 'bg-surface-container-high text-outline'}">
                \${item.available ? 'Available' : 'Restricted'}
              </span>
            </td>
          </tr>
        \`;
      }).join('');

      tbody.querySelectorAll('tr[data-day]').forEach(row => {
        const day = row.getAttribute('data-day');
        const chk = row.querySelector('[data-field="available"]');
        const startInput = row.querySelector('[data-field="start"]');
        const endInput = row.querySelector('[data-field="end"]');
        const preview = row.querySelector(\`[data-status-preview="\${day}"]\`);

        chk?.addEventListener('change', () => {
          if (chk.checked) {
            preview.className = 'px-2 py-0.5 rounded text-[10px] font-semibold bg-primary/15 text-primary border border-primary/30';
            preview.textContent = 'Available';
            startInput.disabled = false;
            endInput.disabled = false;
          } else {
            preview.className = 'px-2 py-0.5 rounded text-[10px] font-semibold bg-surface-container-high text-outline';
            preview.textContent = 'Restricted';
            startInput.disabled = true;
            endInput.disabled = true;
          }
        });
      });
    };

    const scheduleSelectEl = document.getElementById('schedule-charger-select');
    scheduleSelectEl?.addEventListener('change', (e) => {
      selectedChargerId = e.target.value;
      renderWeeklySchedule();
    });

    const btnSaveSchedule = document.getElementById('btn-save-schedule');
    btnSaveSchedule?.addEventListener('click', () => {
      if (!selectedChargerId) {
        showToast('Please add a charging point first.', 'warning');
        return;
      }

      const rows = document.querySelectorAll('#schedule-table-body tr[data-day]');
      const updatedSchedule = {};

      for (const row of rows) {
        const day = row.getAttribute('data-day');
        const available = row.querySelector('[data-field="available"]').checked;
        const start = row.querySelector('[data-field="start"]').value;
        const end = row.querySelector('[data-field="end"]').value;

        if (available) {
          if (!start || !end) {
            showToast(\`Please specify both start and end time for \${day}.\`, 'warning');
            return;
          }
          if (end <= start) {
            showToast(\`Validation Error: End time must be later than start time for \${day}.\`, 'error');
            row.querySelector('[data-field="end"]').focus();
            return;
          }
        }

        updatedSchedule[day.toLowerCase()] = { available, start, end };
      }

      try {
        dataStore.saveChargerSchedule(selectedChargerId, updatedSchedule, profile.uid);
        showToast('Weekly Availability Schedule saved successfully!', 'success');
      } catch (err) {
        showToast(err.message || 'Failed to save schedule', 'error');
      }
    });

    // 13. Render All Dashboard Components
    const renderAll = () => {
      // Dynamic Welcome Banner
      const welcomeNameEl = document.getElementById('welcome-user-name');
      const welcomeStatusBadge = document.getElementById('welcome-status-badge');
      const welcomeStatusText = document.getElementById('welcome-status-text');

      const currentName = profile.fullName || 'Demo Host';
      if (welcomeNameEl) welcomeNameEl.textContent = currentName;

      document.querySelectorAll('[data-user-name]').forEach(el => el.textContent = currentName);
      document.querySelectorAll('[data-user-email]').forEach(el => el.textContent = profile.email || 'demo-host@example.invalid');
      document.querySelectorAll('[data-user-id]').forEach(el => el.textContent = profile.uid ? profile.uid.substring(0, 10) : 'HOST');
      document.querySelectorAll('[data-user-initials]').forEach(el => {
        const parts = currentName.trim().split(' ');
        el.textContent = parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : parts[0].substring(0, 2).toUpperCase();
      });

      if (profile.status === 'pending') {
        if (welcomeStatusBadge) welcomeStatusBadge.className = 'flex items-center gap-1.5 px-3 py-1 rounded-md bg-secondary/15 border border-secondary/40 text-secondary text-xs font-semibold';
        if (welcomeStatusText) welcomeStatusText.textContent = 'Verification Pending';
      } else {
        if (welcomeStatusBadge) welcomeStatusBadge.className = 'flex items-center gap-1.5 px-3 py-1 rounded-md bg-primary/15 border border-primary/40 text-primary text-xs font-semibold';
        if (welcomeStatusText) welcomeStatusText.textContent = 'Level 2 Verified Provider';
      }

      // Render Stations List & Map Markers
      const stations = dataStore.getChargersByHost(profile.uid);
      const locContainer = document.getElementById('locations-list');
      const headerStationCount = document.getElementById('header-station-count');

      if (headerStationCount) {
        headerStationCount.textContent = \`\${stations.length} Station\${stations.length === 1 ? '' : 's'} Online\`;
      }

      registeredChargerMarkers.forEach(m => leafletMap?.removeLayer(m));
      registeredChargerMarkers = [];

      if (locContainer) {
        if (stations.length === 0) {
          locContainer.innerHTML = \`
            <div class="col-span-1 lg:col-span-2 p-8 rounded-xl bg-surface-container border border-outline-variant/40 text-center space-y-3">
              <span class="material-symbols-outlined text-4xl text-outline">ev_station</span>
              <h3 class="font-headline text-base font-semibold text-on-surface">No charging points added yet.</h3>
              <p class="text-xs text-on-surface-variant max-w-md mx-auto">
                Use the address search bar, GPS detection, or map click above to pin your parking bay and publish your first EV wallbox.
              </p>
            </div>
          \`;
        } else {
          locContainer.innerHTML = stations.map(s => {
            const parts = s.address.split(',');
            const locality = parts.length > 1 ? parts.slice(0, 2).join(',') : s.address;

            if (leafletMap && s.lat && s.lng) {
              const marker = L.marker([s.lat, s.lng], { title: s.title }).addTo(leafletMap);
              marker.bindPopup(\`
                <div class="text-xs">
                  <strong class="text-primary font-bold">\${s.title}</strong><br/>
                  <span>\${s.powerKW} kW &bull; \${s.chargerType}</span><br/>
                  <span class="text-secondary font-semibold">&#8377;\${s.tariffPerKWh.toFixed(2)}/kWh</span><br/>
                  <span class="text-outline font-mono text-[10px]">Lat: \${s.lat.toFixed(5)}, Lng: \${s.lng.toFixed(5)}</span>
                </div>
              \`);
              registeredChargerMarkers.push(marker);
            }

            return \`
              <div class="bg-surface-container-low border \${editingChargerId === s.id ? 'border-primary ring-1 ring-primary' : 'border-outline-variant/50 hover:border-primary/50'} transition-colors rounded-xl p-5 space-y-4">
                <div class="flex items-start justify-between gap-3">
                  <div class="space-y-1">
                    <div class="flex items-center gap-2">
                      <span class="px-2 py-0.5 rounded text-[10px] font-semibold \${s.status === 'available' ? 'bg-primary/15 text-primary border border-primary/30' : 'bg-secondary/15 text-secondary border border-secondary/30'}">
                        \${s.status === 'available' ? 'Published & Active' : 'Occupied / Busy'}
                      </span>
                      <span class="text-[10px] text-outline font-mono">ID: \${s.id}</span>
                      \${editingChargerId === s.id ? '<span class="px-2 py-0.5 rounded text-[10px] bg-primary text-on-primary font-bold uppercase">Editing Now</span>' : ''}
                    </div>
                    <h4 class="font-headline text-base font-bold text-on-surface">\${s.title}</h4>
                    <p class="text-xs text-on-surface-variant flex items-center gap-1">
                      <span class="material-symbols-outlined text-xs text-primary">location_on</span>
                      <span>\${locality}</span>
                    </p>
                    <p class="text-[10px] text-outline font-mono">
                      Coordinates: \${Number(s.lat).toFixed(6)}, \${Number(s.lng).toFixed(6)}
                    </p>
                  </div>
                  
                  <button data-delete-station="\${s.id}" class="text-outline hover:text-error p-1 rounded transition-colors" title="Delete Station">
                    <span class="material-symbols-outlined text-base">delete</span>
                  </button>
                </div>

                <div class="grid grid-cols-3 gap-2 p-3 rounded-lg bg-surface-container border border-outline-variant/30 text-center text-xs">
                  <div>
                    <span class="text-[10px] text-outline block">Power</span>
                    <span class="font-bold text-on-surface mt-0.5 block font-mono">\${s.powerKW} kW</span>
                  </div>
                  <div>
                    <span class="text-[10px] text-outline block">Port Type</span>
                    <span class="font-medium text-on-surface mt-0.5 block truncate">\${s.chargerType}</span>
                  </div>
                  <div>
                    <span class="text-[10px] text-outline block">Tariff</span>
                    <span class="font-bold text-secondary mt-0.5 block font-mono">&#8377;\${s.tariffPerKWh.toFixed(2)}/kWh</span>
                  </div>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/30 text-xs">
                  <div class="flex items-center gap-2">
                    <button data-view-map="\${s.id}" class="px-2.5 py-1 rounded bg-surface-container hover:bg-surface-container-high border border-outline-variant/40 text-on-surface flex items-center gap-1 text-[11px] transition-colors">
                      <span class="material-symbols-outlined text-xs text-primary">pin_drop</span>
                      <span>View on Map</span>
                    </button>
                    <button data-edit-station="\${s.id}" class="px-2.5 py-1 rounded bg-surface-container hover:bg-surface-container-high border border-outline-variant/40 text-on-surface flex items-center gap-1 text-[11px] transition-colors">
                      <span class="material-symbols-outlined text-xs text-secondary">edit_location</span>
                      <span>Edit Location</span>
                    </button>
                    <button data-set-avail="\${s.id}" class="px-2.5 py-1 rounded bg-surface-container hover:bg-surface-container-high border border-outline-variant/40 text-on-surface flex items-center gap-1 text-[11px] transition-colors">
                      <span class="material-symbols-outlined text-xs text-primary">calendar_month</span>
                      <span>Availability</span>
                    </button>
                  </div>
                  
                  <button data-toggle-station="\${s.id}" class="px-2.5 py-1 rounded text-[11px] font-medium border border-outline-variant/50 hover:border-primary text-on-surface transition-colors">
                    \${s.status === 'available' ? 'Mark Busy' : 'Mark Available'}
                  </button>
                </div>
              </div>
            \`;
          }).join('');

          locContainer.querySelectorAll('[data-edit-station]').forEach(btn => {
            btn.addEventListener('click', () => {
              const id = btn.getAttribute('data-edit-station');
              const target = stations.find(s => s.id === id);
              if (target) {
                editingChargerId = target.id;
                
                document.getElementById('form-charger-title-text').innerHTML = \`
                  <span class="material-symbols-outlined text-secondary text-sm">edit_location</span>
                  <span>Edit Charging Location (\${target.title})</span>
                \`;
                document.getElementById('btn-submit-text').textContent = 'Update Charging Point';
                document.getElementById('btn-cancel-edit').classList.remove('hidden');

                document.getElementById('new-charger-title').value = target.title;
                document.getElementById('new-charger-type').value = target.chargerType;
                document.getElementById('new-charger-power').value = target.powerKW;
                document.getElementById('new-charger-tariff').value = target.tariffPerKWh;

                const addrData = {
                  address: target.address,
                  city: target.city || '',
                  district: target.district || '',
                  state: target.state || '',
                  postalCode: target.postalCode || ''
                };
                setLocation(target.lat, target.lng, addrData, true, 16);

                showToast(\`Editing location for "\${target.title}". Drag marker or click map to change coordinates.\`, 'info');
                document.getElementById('locations')?.scrollIntoView({ behavior: 'smooth' });
                renderAll();
              }
            });
          });

          locContainer.querySelectorAll('[data-view-map]').forEach(btn => {
            btn.addEventListener('click', () => {
              const id = btn.getAttribute('data-view-map');
              const target = stations.find(s => s.id === id);
              if (target && leafletMap && target.lat && target.lng) {
                const addrData = {
                  address: target.address,
                  city: target.city || '',
                  district: target.district || '',
                  state: target.state || '',
                  postalCode: target.postalCode || ''
                };
                setLocation(target.lat, target.lng, addrData, true, 16);
                showToast(\`Map centered on "\${target.title}".\`, 'info');
                document.getElementById('locations')?.scrollIntoView({ behavior: 'smooth' });
              }
            });
          });

          locContainer.querySelectorAll('[data-set-avail]').forEach(btn => {
            btn.addEventListener('click', () => {
              const id = btn.getAttribute('data-set-avail');
              selectedChargerId = id;
              const select = document.getElementById('schedule-charger-select');
              if (select) select.value = id;
              renderWeeklySchedule();
              document.getElementById('overview')?.scrollIntoView({ behavior: 'smooth' });
            });
          });

          locContainer.querySelectorAll('[data-toggle-station]').forEach(btn => {
            btn.addEventListener('click', () => {
              const id = btn.getAttribute('data-toggle-station');
              const target = stations.find(s => s.id === id);
              if (target) {
                const newStatus = target.status === 'available' ? 'busy' : 'available';
                dataStore.updateCharger(id, { status: newStatus }, profile.uid);
                showToast(\`Station "\${target.title}" status set to \${newStatus}.\`, 'success');
                renderAll();
              }
            });
          });

          locContainer.querySelectorAll('[data-delete-station]').forEach(btn => {
            btn.addEventListener('click', () => {
              const id = btn.getAttribute('data-delete-station');
              const target = stations.find(s => s.id === id);
              if (confirm(\`Are you sure you want to delete station "\${target?.title || id}"?\`)) {
                try {
                  const ok = dataStore.deleteCharger(id, profile.uid);
                  if (ok) {
                    showToast('Charging station deleted.', 'info');
                    if (selectedChargerId === id) selectedChargerId = null;
                    if (editingChargerId === id) cancelEditMode();
                    renderAll();
                  }
                } catch (err) {
                  showToast(err.message || 'Failed to delete station', 'error');
                }
              }
            });
          });
        }
      }

      renderWeeklySchedule();

      // Render Booking Requests
      const bookings = dataStore.getBookingsByHost(profile.uid);
      const reqContainer = document.getElementById('booking-requests-list');
      const badge = document.getElementById('booking-badge');
      const navBadge = document.getElementById('nav-booking-badge');

      const pendingBookings = bookings.filter(b => b.status === 'pending');
      const badgeText = \`\${pendingBookings.length} Action Required\`;
      if (badge) badge.textContent = badgeText;
      if (navBadge) navBadge.textContent = pendingBookings.length;

      if (reqContainer) {
        if (bookings.length === 0) {
          reqContainer.innerHTML = \`
            <div class="p-8 rounded-xl bg-surface-container border border-outline-variant/40 text-center space-y-2">
              <span class="material-symbols-outlined text-3xl text-outline mb-1">pending_actions</span>
              <h3 class="font-headline text-base font-medium text-on-surface">No booking requests at the moment.</h3>
              <p class="text-xs text-on-surface-variant max-w-md mx-auto">
                When an EV commuter books a charging slot from the Car Owners Dashboard, the reservation request appears here immediately.
              </p>
            </div>
          \`;
        } else {
          reqContainer.innerHTML = bookings.map(b => \`
            <div class="p-5 rounded-xl bg-surface-container border \${b.status === 'pending' ? 'border-primary/50' : b.status === 'confirmed' ? 'border-secondary/50' : 'border-outline-variant/40'} space-y-3">
              <div class="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div class="space-y-2">
                  <div class="flex flex-wrap items-center gap-3">
                    <span class="text-xs px-2.5 py-1 rounded bg-surface-container-high border border-outline-variant text-on-surface font-mono">
                      \${b.id}
                    </span>
                    <span class="font-headline font-bold text-on-surface text-sm">\${b.driverName}</span>
                    <span class="px-2 py-0.5 rounded text-[11px] font-semibold uppercase \${
                      b.status === 'pending' ? 'bg-secondary/20 text-secondary border border-secondary/40' :
                      b.status === 'confirmed' ? 'bg-primary/20 text-primary border border-primary/40' :
                      b.status === 'completed' ? 'bg-surface-container-high text-on-surface-variant border border-outline-variant' :
                      'bg-error/20 text-error'
                    }">\${b.status}</span>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-1 text-xs">
                    <div>
                      <span class="text-outline block">EV Vehicle</span>
                      <span class="text-on-surface font-medium flex items-center gap-1 mt-0.5">
                        <span class="material-symbols-outlined text-sm text-primary">directions_car</span>
                        \${b.driverVehicle || 'EV Model'}
                      </span>
                    </div>
                    <div>
                      <span class="text-outline block">Requested Slot</span>
                      <span class="text-on-surface font-medium flex items-center gap-1 mt-0.5 font-mono">
                        <span class="material-symbols-outlined text-sm text-secondary">schedule</span>
                        \${b.date} &bull; \${b.slot}
                      </span>
                    </div>
                    <div>
                      <span class="text-outline block">Target Station</span>
                      <span class="text-on-surface font-medium flex items-center gap-1 mt-0.5 truncate">
                        <span class="material-symbols-outlined text-sm text-primary">ev_station</span>
                        \${b.chargerTitle}
                      </span>
                    </div>
                    <div>
                      <span class="text-outline block">Estimated Total</span>
                      <span class="text-secondary font-bold flex items-center gap-1 mt-0.5 font-mono text-sm">
                        &#8377;\${Number(b.totalAmount).toFixed(2)} (\${b.estimatedUnits} kWh)
                      </span>
                    </div>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-2 shrink-0">
                  \${b.status === 'pending' ? \`
                    <button data-accept="\${b.id}" class="px-3.5 py-2 rounded-lg bg-primary text-on-primary font-semibold text-xs flex items-center gap-1.5 hover:bg-primary/90 transition-all shadow-sm">
                      <span class="material-symbols-outlined text-sm">check</span>
                      <span>Accept Request</span>
                    </button>
                    <button data-decline="\${b.id}" class="px-3.5 py-2 rounded-lg border border-outline hover:border-error text-on-surface hover:text-error text-xs flex items-center gap-1.5 transition-all">
                      <span class="material-symbols-outlined text-sm">close</span>
                      <span>Decline</span>
                    </button>
                  \` : b.status === 'confirmed' ? \`
                    <button data-complete="\${b.id}" class="px-3.5 py-2 rounded-lg bg-secondary text-on-secondary font-semibold text-xs flex items-center gap-1.5 hover:bg-secondary/90 transition-all shadow-sm">
                      <span class="material-symbols-outlined text-sm">done_all</span>
                      <span>Mark Session Completed</span>
                    </button>
                  \` : \`
                    <span class="text-xs text-outline font-mono">Session Finalized</span>
                  \`}
                </div>
              </div>
            </div>
          \`).join('');

          reqContainer.querySelectorAll('[data-accept]').forEach(btn => {
            btn.addEventListener('click', () => {
              const id = btn.getAttribute('data-accept');
              dataStore.updateBookingStatus(id, 'confirmed');
              showToast(\`Booking \${id} Accepted! Confirmed to EV driver.\`, 'success');
              renderAll();
            });
          });

          reqContainer.querySelectorAll('[data-decline]').forEach(btn => {
            btn.addEventListener('click', () => {
              const id = btn.getAttribute('data-decline');
              dataStore.updateBookingStatus(id, 'rejected');
              showToast(\`Booking \${id} Declined.\`, 'info');
              renderAll();
            });
          });

          reqContainer.querySelectorAll('[data-complete]').forEach(btn => {
            btn.addEventListener('click', () => {
              const id = btn.getAttribute('data-complete');
              dataStore.updateBookingStatus(id, 'completed');
              showToast(\`Charging Session Completed! Net earnings credited to settlement balance.\`, 'success');
              renderAll();
            });
          });
        }
      }

      // Render Earning Section
      const stats = dataStore.getStatsForHost(profile.uid);
      const settlementEl = document.getElementById('host-settlement-amount');
      const sessionsEl = document.getElementById('host-settlement-sessions');
      const emptyNotice = document.getElementById('earnings-empty-notice');

      if (settlementEl) {
        settlementEl.textContent = \`\u20B9\${stats.netEarnings.toFixed(2)}\`;
      }
      if (sessionsEl) {
        sessionsEl.textContent = \`From \${stats.completedSessionsCount} completed charging session\${stats.completedSessionsCount === 1 ? '' : 's'} (\${stats.totalEnergyDispensed.toFixed(1)} kWh dispensed)\`;
      }
      if (emptyNotice) {
        if (stats.completedSessionsCount === 0) {
          emptyNotice.classList.remove('hidden');
        } else {
          emptyNotice.classList.add('hidden');
        }
      }

      // Render Profile Form
      const hostSettings = dataStore.getHostSettings(profile.uid);
      const nameInput = document.getElementById('profile-fullname');
      const emailInput = document.getElementById('profile-email');
      const phoneInput = document.getElementById('profile-phone');
      const uidInput = document.getElementById('profile-uid');
      const bankNameInput = document.getElementById('settings-bank-name');
      const accNumInput = document.getElementById('settings-account-number');
      const ifscInput = document.getElementById('settings-ifsc');
      const upiInput = document.getElementById('settings-upi-id');

      if (nameInput) nameInput.value = profile.fullName || '';
      if (emailInput) emailInput.value = profile.email || '';
      if (phoneInput) phoneInput.value = profile.phone || '';
      if (uidInput) uidInput.value = profile.uid || '';

      if (bankNameInput) bankNameInput.value = hostSettings.bankName || '';
      if (accNumInput) accNumInput.value = hostSettings.accountNumber || '';
      if (ifscInput) ifscInput.value = hostSettings.ifsc || '';
      if (upiInput) upiInput.value = hostSettings.upiId || '';

      const dispBank = document.getElementById('display-bank-name');
      const dispMask = document.getElementById('display-bank-mask');
      const dispIfsc = document.getElementById('display-bank-ifsc');
      if (dispBank) dispBank.textContent = hostSettings.bankName || 'HDFC Bank Ltd';
      if (dispMask) {
        const acc = hostSettings.accountNumber || '4821';
        dispMask.textContent = '**' + acc.slice(-4);
      }
      if (dispIfsc) dispIfsc.textContent = 'IFSC: ' + (hostSettings.ifsc || 'HDFC0000039');
    };

    // 14. Profile & Account Settings Form Submission
    const formProfile = document.getElementById('form-host-profile');
    formProfile?.addEventListener('submit', (e) => {
      e.preventDefault();

      const newFullName = document.getElementById('profile-fullname').value.trim();
      const newPhone = document.getElementById('profile-phone').value.trim();
      const bankName = document.getElementById('settings-bank-name').value.trim();
      const accountNumber = document.getElementById('settings-account-number').value.trim();
      const ifsc = document.getElementById('settings-ifsc').value.trim().toUpperCase();
      const upiId = document.getElementById('settings-upi-id').value.trim();

      if (!newFullName) {
        showToast('Full name is required.', 'warning');
        return;
      }

      profile.fullName = newFullName;
      profile.phone = newPhone;

      try {
        const regRaw = localStorage.getItem('cs_registered_users');
        if (regRaw) {
          const reg = JSON.parse(regRaw);
          if (reg[profile.email]) {
            reg[profile.email].fullName = newFullName;
            reg[profile.email].phone = newPhone;
            localStorage.setItem('cs_registered_users', JSON.stringify(reg));
          }
        }
      } catch(e) {}

      try {
        const sessRaw = localStorage.getItem('cs_active_session');
        if (sessRaw) {
          const sess = JSON.parse(sessRaw);
          if (sess && sess.profile) {
            sess.profile.fullName = newFullName;
            sess.profile.phone = newPhone;
            localStorage.setItem('cs_active_session', JSON.stringify(sess));
          }
        }
      } catch(e) {}

      dataStore.saveHostSettings(profile.uid, {
        bankName,
        accountNumber,
        ifsc,
        upiId
      });

      showToast('Profile and Account Settings saved successfully!', 'success');
      renderAll();
    });

    // 15. Sign Out Button Handlers
    document.querySelectorAll('[data-action="logout"]').forEach(btn => {
      btn.addEventListener('click', () => {
        try {
          localStorage.removeItem('cs_active_session');
          sessionStorage.removeItem('cs_active_session');
        } catch(e) {}
        showToast('Signed out of session.', 'info');
        setTimeout(() => {
          if (window.location.protocol === 'file:') {
            window.location.href = '../../login.html';
          } else {
            window.location.href = '/login.html';
          }
        }, 600);
      });
    });

    // 16. GST Invoice Action
    const btnGst = document.getElementById('btn-gst-invoice');
    btnGst?.addEventListener('click', () => {
      showToast('Preparing GST Summary Invoice for NEFT Settlement...', 'info');
      setTimeout(() => {
        showToast('Tax Invoice generated adhering to RBI merchant guidelines.', 'success');
      }, 1000);
    });

    // 17. Initial Load, Geolocation Check, & Multi-tab Synchronization
    document.addEventListener('DOMContentLoaded', () => {
      initLeafletMap(18.5204, 73.8567);
      renderAll();

      if (navigator.permissions && navigator.permissions.query) {
        navigator.permissions.query({ name: 'geolocation' }).then(result => {
          if (result.state === 'granted') detectDeviceLocation(false);
          result.onchange = () => {
            if (result.state === 'granted') detectDeviceLocation(false);
          };
        }).catch(() => {});
      }
    });

    // Fallback trigger if DOM already loaded
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
      initLeafletMap(18.5204, 73.8567);
      renderAll();
    }

    dataStore.subscribe(() => {
      renderAll();
    });
  </script>

</body>
</html>
`;

fs.writeFileSync(targetPath, htmlContent, 'utf8');
console.log('Successfully wrote Universal Homeowner Dashboard to:', targetPath);
