# ChargeShare India - Community EV Energy Network
> Complete Sovereign Indian EV Peer-to-Peer Charging & RBAC Platform

ChargeShare India connects electric vehicle (EV) commuters with verified residential hosts, solar prosumers, and agricultural highway charging points.

---

## ⚡ Quick Start: How to Run

### Option 1: Via npm (Recommended)
```bash
# 1. Install dependencies (if not already done)
npm install

# 2. Start the local server
npm start
```
Open **[http://localhost:3000](http://localhost:3000)** in your web browser.

### Option 2: Via Python
```bash
python -m http.server 3000
```
Then visit `http://localhost:3000`.

### Option 3: VS Code / IDE Live Server
Right-click on `index.html` and choose **"Open with Live Server"**.

---

## Sandbox Accounts (Local Demo Only)

These accounts use reserved `example.invalid` addresses and demo-only passwords for the local sandbox. They are not real user credentials and must not be used for production authentication. Configure Firebase and remove or replace the sandbox accounts before deploying a live instance.

| Role | Email | Password | Allowed Access |
|---|---|---|---|
| **EV Owner** | `demo-driver@example.invalid` | `DemoDriverOnly!` | EV Owner Gateway & Car Owners Dashboards |
| **Homeowner (Pending)** | `demo-pending-host@example.invalid` | `DemoHostOnly!` | Homeowner Gateway (with Pending Verification Banner) |
| **Homeowner (Active)** | `demo-host@example.invalid` | `DemoHostOnly!` | Homeowner Gateway & Full Provider Console |
| **Super Admin** | `demo-admin@example.invalid` | `DemoAdminOnly!` | Admin Command Deck & Super Admin Telemetry Console |
| **Staff Admin** | `demo-staff-admin@example.invalid` | `DemoStaffOnly!` | Admin Command Deck & Staff Operations Console |
| **Suspended Account** | `demo-suspended@example.invalid` | `DemoSuspendedOnly!` | Directs to `/account-suspended.html` (Blocked) |

---

## 🗺️ Connected Folder Architecture

```
A:\Community Project Clg\
├── index.html                                        <-- Main Entry Landing Page
├── login.html                                        <-- Shared User Login (EV Owner & Homeowner)
├── register.html                                     <-- Registration (Role Selection: EV Owner / Homeowner)
├── forgot-password.html                              <-- Password Recovery
├── access-denied.html                                <-- 403 Forbidden Access Page
├── account-suspended.html                            <-- Suspended Account Explanation
│
├── admin/                                            <-- SEPARATE ADMIN GATE (Hidden from user pages)
│   ├── login.html                                    <-- Dedicated Admin Login
│   ├── forgot-password.html                          <-- Admin Passkey Recovery
│   └── dashboard.html                                <-- High-level Admin Command Deck
│
├── ev-owner/
│   └── dashboard.html                                <-- EV Owner Gateway & Fast Slot Booking
│
├── homeowner/
│   └── dashboard.html                                <-- Homeowner Gateway with Verification Status
│
├── CAR OWNERS DASHBOARD/                             <-- DRIVER DASHBOARDS (Auth-Guarded: ev_owner)
│   ├── chargeshare_india_ev_owner_dashboard_overview/code.html
│   └── chargeshare_india_find_chargers_map_listings/code.html
│
├── CHARGING POINT PROVIDER/                          <-- HOST DASHBOARDS (Auth-Guarded: homeowner)
│   ├── chargeshare_india_provider_dashboard/code.html
│   ├── chargeshare_india_earnings_payouts_console/code.html
│   ├── chargeshare_india_add_charging_location_onboarding/code.html
│   └── chargeshare_india_public_home_marketplace/code.html   <-- Public Browsing
│
├── ADMIN DASHBOARD/                                  <-- ADMIN CONSOLE (Auth-Guarded: admin roles)
│   └── code.html                                     <-- Super Admin Telemetry Console
│
├── js/
│   ├── firebase-config.js                            <-- Firebase init + seamless sandbox fallback
│   ├── auth-service.js                               <-- Full RBAC auth service with session memory
│   ├── auth-guard.js                                 <-- protectRoute() route guard for all pages
│   └── ui-helpers.js                                 <-- Lucide toasts, rate limiting, UI utilities
│
└── scripts/
    ├── test-auth-system.js                           <-- Security audit test suite (11/11 tests)
    └── provision-admin.js                            <-- Backend CLI to provision Admin accounts
```

---

## 🔒 Security & RBAC Enforcement

1. **Dual Independent Portals:**
   - Standard users log in at `/login.html` and register at `/register.html`.
   - Administrators must use the unlinked `/admin/login.html` portal. Cross-portal access is strictly rejected.
2. **Strict Route Protection:**
   - Every dashboard imports `protectRoute([...roles])` from `/js/auth-guard.js`.
   - Tampered URLs or unauthorized sessions are redirected immediately.
3. **Automated Verification Suite:**
   Run the test suite anytime:
   ```bash
   npm test
   ```

---

## 🛠️ Switching to a Live Firebase Project

When you are ready to connect a real Firebase project:
1. Open `js/firebase-config.js`.
2. Replace the `firebaseConfig` object with your Firebase Project Web App credentials from the Firebase Console.
3. Deploy Firestore rules:
   ```bash
   npx firebase deploy --only firestore:rules
   ```
4. Provision your initial super admin:
   ```bash
   node scripts/provision-admin.js superadmin@yourdomain.in super_admin "Demo Administrator"
   ```

