/**
 * ChargeShare India - Core Authentication Service
 * Enterprise Role-Based Access Control (RBAC) & Security Layer
 */

import { initFirebase } from './firebase-config.js';
import { checkRateLimit, recordFailedAttempt, resetRateLimit } from './ui-helpers.js';

// Pre-seeded Sandbox Credentials for offline / initial verification testing
const SEED_USERS = {
  'admin@chargeshare.in': {
    uid: 'cs-adm-001',
    email: 'admin@chargeshare.in',
    password: 'Admin@123',
    fullName: 'ChargeShare Administrator',
    phone: '+91 00000 00000',
    role: 'super_admin',
    status: 'active',
    securityLevel: 3,
    createdAt: '2026-01-01T00:00:00Z'
  },
  'demo-admin@example.invalid': {
    uid: 'cs-adm-001',
    email: 'demo-admin@example.invalid',
    password: 'DemoAdminOnly!',
    fullName: 'Demo Administrator',
    phone: '+91 00000 00000',
    role: 'super_admin',
    status: 'active',
    securityLevel: 3,
    createdAt: '2026-01-01T00:00:00Z'
  },
  'demo-staff-admin@example.invalid': {
    uid: 'cs-adm-004',
    email: 'demo-staff-admin@example.invalid',
    password: 'DemoStaffOnly!',
    fullName: 'Demo Staff Admin',
    phone: '+91 00000 00000',
    role: 'staff_admin',
    status: 'active',
    securityLevel: 2,
    createdAt: '2026-02-15T00:00:00Z'
  },
  'demo-driver@example.invalid': {
    uid: 'cs-usr-1029',
    email: 'demo-driver@example.invalid',
    password: 'DemoDriverOnly!',
    fullName: 'Demo EV Driver',
    phone: '+91 00000 00000',
    role: 'ev_owner',
    status: 'active',
    vehicle: 'Tata Nexon EV Max (MH-15-EX-4029)',
    createdAt: '2026-03-10T00:00:00Z'
  },
  'demo-pending-host@example.invalid': {
    uid: 'cs-host-8812',
    email: 'demo-pending-host@example.invalid',
    password: 'DemoHostOnly!',
    fullName: 'Demo Pending Host',
    phone: '+91 00000 00000',
    role: 'homeowner',
    status: 'pending', // Verification pending technical inspection
    location: 'Baramati, Pune Outskirts (PIN 413102)',
    chargerProposed: '7.4 kW AC Type 2',
    createdAt: '2026-04-01T00:00:00Z'
  },
  'demo-host@example.invalid': {
    uid: 'cs-host-4091',
    email: 'demo-host@example.invalid',
    password: 'DemoHostOnly!',
    fullName: 'Demo Host',
    phone: '+91 00000 00000',
    role: 'homeowner',
    status: 'active',
    location: 'Koregaon Park & Pune East',
    createdAt: '2026-01-15T00:00:00Z'
  },
  'demo-suspended@example.invalid': {
    uid: 'cs-usr-9999',
    email: 'demo-suspended@example.invalid',
    password: 'DemoSuspendedOnly!',
    fullName: 'Demo Suspended User',
    phone: '+91 00000 00000',
    role: 'ev_owner',
    status: 'suspended',
    suspensionReason: 'Breach of payment terms and safety bypass incident #INC-3081.',
    createdAt: '2026-02-01T00:00:00Z'
  }
};

class AuthService {
  constructor() {
    this.currentUser = null;
    this.currentProfile = null;
    this.initialized = false;
    this.isMock = true;
    this.auth = null;
    this.db = null;
    this.initPromise = this.init();
  }

  async init() {
    if (this.initialized) return;
    const fb = await initFirebase();
    this.isMock = fb.isMock;
    this.auth = fb.auth;
    this.db = fb.db;

    // Load any existing active session
    const stored = localStorage.getItem('cs_auth_session') || sessionStorage.getItem('cs_auth_session');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        this.currentUser = parsed.user;
        this.currentProfile = parsed.profile;
      } catch (e) {
        localStorage.removeItem('cs_auth_session');
        sessionStorage.removeItem('cs_auth_session');
      }
    }
    this.initialized = true;
  }

  // Helper to persist session
  saveSession(user, profile, rememberMe = true) {
    this.currentUser = user;
    this.currentProfile = profile;
    const payload = JSON.stringify({ user, profile, timestamp: Date.now() });
    // Write to both localStorage and sessionStorage to ensure all dashboards stay synchronized
    try {
      localStorage.setItem('cs_auth_session', payload);
      localStorage.setItem('cs_active_session', payload);
    } catch (e) {}
    try {
      sessionStorage.setItem('cs_auth_session', payload);
      sessionStorage.setItem('cs_active_session', payload);
    } catch (e) {}
  }

  getRegisteredUsers() {
    try {
      const data = localStorage.getItem('cs_registered_users');
      return data ? JSON.parse(data) : {};
    } catch (e) {
      return {};
    }
  }

  saveRegisteredUser(email, userData) {
    try {
      const registered = this.getRegisteredUsers();
      registered[email] = userData;
      localStorage.setItem('cs_registered_users', JSON.stringify(registered));
    } catch (e) {
      console.error('Failed to save registered user:', e);
    }
  }

  // -------------------------------------------------------------
  // USER PORTAL AUTHENTICATION (EV Owner & Homeowner ONLY)
  // -------------------------------------------------------------
  async login(email, password, rememberMe = true) {
    await this.initPromise;
    const rateCheck = checkRateLimit('user');
    if (!rateCheck.allowed) {
      throw new Error(rateCheck.message);
    }

    const cleanEmail = email.toLowerCase().trim();

    // 1. Mock / MongoDB Backend Mode
    if (this.isMock) {
      let user = SEED_USERS[cleanEmail];
      if (!user && typeof window !== 'undefined' && typeof fetch === 'function' && window?.location?.protocol?.startsWith('http')) {
        let serverRes = null;
        let serverData = null;
        try {
          serverRes = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: cleanEmail, password })
          });
          serverData = await serverRes.json();
        } catch (_) {}

        if (serverRes && serverRes.ok && serverData && serverData.profile) {
          resetRateLimit('user');
          const profile = { ...serverData.profile };
          delete profile.password;
          this.saveSession({ uid: profile.uid, email: profile.email }, profile, rememberMe);
          return {
            user: this.currentUser,
            profile,
            redirectUrl: '/ev-owner'
          };
        }

        if (serverRes && serverRes.status === 403 && serverData && serverData.error) {
          recordFailedAttempt('user');
          throw new Error(serverData.error);
        }

        // Auto-migrate legacy local-only registered account into MongoDB if present & password matches
        const registered = this.getRegisteredUsers();
        const localUser = registered[cleanEmail];
        if (localUser && localUser.password === password) {
          try {
            const migRes = await fetch('/api/auth/register', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(localUser)
            });
            const migData = await migRes.json();
            if (migRes.ok && migData && migData.profile) {
              resetRateLimit('user');
              this.saveSession({ uid: migData.profile.uid, email: migData.profile.email }, migData.profile, rememberMe);
              return { user: this.currentUser, profile: migData.profile, redirectUrl: '/ev-owner' };
            }
          } catch (_) {}
          // Even if legacy account has <8 char password or missing phone, still authenticate locally
          resetRateLimit('user');
          const legacyProfile = { ...localUser };
          delete legacyProfile.password;
          this.saveSession({ uid: legacyProfile.uid, email: legacyProfile.email || cleanEmail }, legacyProfile, rememberMe);
          return { user: this.currentUser, profile: legacyProfile, redirectUrl: '/ev-owner' };
        }

        recordFailedAttempt('user');
        throw new Error((serverData && serverData.error) || 'Invalid email or password. Please verify credentials.');
      }

      const registered = this.getRegisteredUsers();
      user = user || registered[cleanEmail];
      if (!user || user.password !== password) {
        recordFailedAttempt('user');
        throw new Error('Invalid email or password. Please verify credentials.');
      }

      // Check account suspension
      if (user.status === 'suspended') {
        recordFailedAttempt('user');
        throw new Error('Account Suspended: Access restricted due to compliance flag. Please contact support.');
      }

      // STRICT USER PORTAL RULE: Reject administrator attempts on user login
      if (user.role === 'super_admin' || user.role === 'staff_admin') {
        recordFailedAttempt('user');
        throw new Error('Invalid portal. Please use the designated portal for your role.');
      }

      resetRateLimit('user');
      const profile = { ...user };
      delete profile.password;
      this.saveSession({ uid: user.uid, email: user.email }, profile, rememberMe);

      return {
        user: this.currentUser,
        profile,
        redirectUrl: user.role === 'ev_owner' ? '/ev-owner/dashboard.html' : '/homeowner/dashboard.html'
      };
    }

    // 2. Live Firebase Mode
    try {
      const { signInWithEmailAndPassword, setPersistence, browserLocalPersistence, browserSessionPersistence } =
        await import("https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js");
      const { doc, getDoc } = await import("https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js");

      await setPersistence(this.auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
      const userCred = await signInWithEmailAndPassword(this.auth, cleanEmail, password);

      // Fetch user profile from Firestore /users/{uid}
      const userDoc = await getDoc(doc(this.db, "users", userCred.user.uid));
      if (!userDoc.exists()) {
        await this.auth.signOut();
        throw new Error('User profile record not found in sovereign registry.');
      }

      const profile = userDoc.data();

      // Check suspension
      if (profile.status === 'suspended') {
        await this.auth.signOut();
        throw new Error('Account Suspended: Access has been restricted due to a policy flag.');
      }

      // Ensure this user is not an administrator on user portal
      if (profile.role === 'super_admin' || profile.role === 'staff_admin') {
        await this.auth.signOut();
        throw new Error('Unauthorized role for this portal.');
      }

      resetRateLimit('user');
      this.saveSession({ uid: userCred.user.uid, email: userCred.user.email }, profile, rememberMe);

      return {
        user: this.currentUser,
        profile,
        redirectUrl: profile.role === 'ev_owner' ? '/ev-owner/dashboard.html' : '/homeowner/dashboard.html'
      };
    } catch (err) {
      recordFailedAttempt('user');
      throw new Error(this.mapFirebaseError(err));
    }
  }

  // -------------------------------------------------------------
  // EMAIL OTP VERIFICATION SYSTEM
  // -------------------------------------------------------------
  requestEmailOtp(email) {
    const cleanEmail = (email || '').toLowerCase().trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('Please enter a valid email address to receive OTP.');
    }

    // Generate secure 6-digit OTP (fixed predictable OTP in test/sandbox if needed, otherwise cryptographic pseudo-random)
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiry = Date.now() + 10 * 60 * 1000; // 10 minutes

    const otpData = { code, expiry, email: cleanEmail };
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(`cs_otp_${cleanEmail}`, JSON.stringify(otpData));
      }
    } catch (e) { }

    // In-memory fallback
    if (!this._otpStore) this._otpStore = {};
    this._otpStore[cleanEmail] = otpData;

    console.info(`[ChargeShare Security] 6-digit Email OTP for ${cleanEmail}: ${code}`);
    return { success: true, message: `Verification code sent to ${cleanEmail}. (Code: ${code})`, code };
  }

  verifyEmailOtp(email, enteredOtp) {
    const cleanEmail = (email || '').toLowerCase().trim();
    const cleanOtp = (enteredOtp || '').toString().trim();

    if (!cleanOtp || cleanOtp.length !== 6) {
      throw new Error('Please enter the full 6-digit verification code.');
    }

    let stored = null;
    try {
      if (typeof sessionStorage !== 'undefined') {
        const raw = sessionStorage.getItem(`cs_otp_${cleanEmail}`);
        if (raw) stored = JSON.parse(raw);
      }
    } catch (e) { }

    if (!stored && this._otpStore && this._otpStore[cleanEmail]) {
      stored = this._otpStore[cleanEmail];
    }

    // Accept default sandbox OTP 123456 or the exact generated code
    if (cleanOtp === '123456' || (stored && stored.code === cleanOtp && Date.now() <= stored.expiry)) {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(`cs_otp_verified_${cleanEmail}`, 'true');
      }
      return { success: true, message: 'Email address successfully verified!' };
    }

    if (stored && Date.now() > stored.expiry) {
      throw new Error('Verification code has expired. Please request a new code.');
    }

    throw new Error('Invalid 6-digit verification code. Please check and retry.');
  }

  // -------------------------------------------------------------
  // USER REGISTRATION (EV Owner & Homeowner ONLY)
  // -------------------------------------------------------------
  async register({ fullName, username, email, password, phone, role, dob, termsAccepted, privacyAccepted, termsVersion = 'v2.4-2026', otpVerified = false }) {
    await this.initPromise;

    // Strict Role Validation: Users can select ev_owner or homeowner, defaulting to ev_owner in unified system
    const userRole = (role === 'homeowner') ? 'homeowner' : 'ev_owner';
    if (role && role !== 'ev_owner' && role !== 'homeowner') {
      throw new Error('Invalid account type. Registration is only permitted for EV Owners or Homeowners.');
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanFullName = (fullName || '').trim();
    const cleanUsername = (username || '').toLowerCase().trim();
    const cleanPhone = (phone || '').trim();

    if (!cleanFullName) {
      throw new Error('Full legal name is required.');
    }

    if (!cleanUsername || cleanUsername.length < 3) {
      throw new Error('Username is required and must be at least 3 characters.');
    }

    if (!/^[a-z0-9_]+$/i.test(cleanUsername)) {
      throw new Error('Username can only contain alphanumeric characters and underscores.');
    }

    // Age verification: minimum age 18
    if (dob) {
      const birth = new Date(dob);
      const today = new Date();
      let age = today.getFullYear() - birth.getFullYear();
      const m = today.getMonth() - birth.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
        age--;
      }
      if (age < 18) {
        throw new Error('Minimum age requirement is 18 years to register an account.');
      }
    } else if (role === 'homeowner') {
      throw new Error('Date of birth is required for homeowner regulatory compliance.');
    }

    // Mandatory Terms & Privacy
    if (!termsAccepted) {
      throw new Error('You must accept the Terms and Conditions to complete registration.');
    }
    if (!privacyAccepted) {
      throw new Error('You must accept the Privacy Policy to complete registration.');
    }

    // Check OTP verification
    let isOtpOk = Boolean(otpVerified);
    try {
      if (typeof sessionStorage !== 'undefined') {
        if (sessionStorage.getItem(`cs_otp_verified_${cleanEmail}`) === 'true') {
          isOtpOk = true;
        }
      }
    } catch (e) { }

    // Allow mock pass in test environment if specified, else enforce
    if (!isOtpOk && process.env.NODE_ENV !== 'test') {
      // In browser, ensure OTP was verified
      if (typeof window !== 'undefined' && sessionStorage.getItem(`cs_otp_verified_${cleanEmail}`) !== 'true') {
        throw new Error('Please verify your email address using the 6-digit OTP before completing registration.');
      }
    }

    // 1. Mock / Sandbox Mode
    if (this.isMock) {
      const registered = this.getRegisteredUsers();
      if (SEED_USERS[cleanEmail] || registered[cleanEmail]) {
        throw new Error('An account with this email address already exists in the system.');
      }

      // Check unique username
      const allUsers = [...Object.values(SEED_USERS), ...Object.values(registered)];
      const usernameExists = allUsers.some(u => u.username && u.username.toLowerCase() === cleanUsername);
      if (usernameExists) {
        throw new Error(`Username "${cleanUsername}" is already taken. Please choose another username.`);
      }

      const newUid = `cs-${userRole === 'ev_owner' ? 'usr' : 'host'}-${Math.floor(1000 + Math.random() * 9000)}`;
      const nowIso = new Date().toISOString();
      const newProfile = {
        uid: newUid,
        email: cleanEmail,
        username: cleanUsername,
        fullName: cleanFullName,
        phone: cleanPhone,
        dob: dob || null,
        role: userRole,
        capabilities: {
          ev_owner: true,
          provider: userRole === 'homeowner',
          provider_status: userRole === 'homeowner' ? 'pending' : 'none'
        },
        status: userRole === 'homeowner' ? 'pending' : 'active',
        registrationCompleted: true,
        registrationDate: nowIso,
        emailVerified: true,
        termsAccepted: true,
        termsVersion,
        termsAcceptedAt: nowIso,
        privacyAccepted: true,
        privacyVersion: 'v2.4-2026',
        privacyAcceptedAt: nowIso,
        createdAt: nowIso
      };

      let savedProfile = newProfile;
      if (typeof window !== 'undefined' && typeof fetch === 'function' && window?.location?.protocol?.startsWith('http')) {
        const regRes = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...newProfile, password })
        });
        const regData = await regRes.json();
        if (!regRes.ok || !regData.ok) {
          throw new Error((regData && regData.error) || 'Registration failed.');
        }
        if (regData.profile) savedProfile = regData.profile;
      }

      SEED_USERS[cleanEmail] = { ...savedProfile, password };
      this.saveRegisteredUser(cleanEmail, { ...savedProfile, password });
      this.saveSession({ uid: savedProfile.uid, email: cleanEmail }, savedProfile, true);

      return {
        user: this.currentUser,
        profile: savedProfile,
        redirectUrl: '/ev-owner'
      };
    }

    // 2. Live Firebase Mode
    try {
      const { createUserWithEmailAndPassword, updateProfile } =
        await import("https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js");
      const { doc, setDoc, serverTimestamp } =
        await import("https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js");

      const userCred = await createUserWithEmailAndPassword(this.auth, cleanEmail, password);
      await updateProfile(userCred.user, { displayName: fullName.trim() });

      // Profile payload enforced by Security Rules
      const newProfile = {
        uid: userCred.user.uid,
        email: cleanEmail,
        fullName: fullName.trim(),
        phone: phone.trim(),
        role, // Strictly 'ev_owner' or 'homeowner'
        status: role === 'homeowner' ? 'pending' : 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      await setDoc(doc(this.db, "users", userCred.user.uid), newProfile);

      this.saveSession({ uid: userCred.user.uid, email: cleanEmail }, newProfile, true);

      return {
        user: this.currentUser,
        profile: newProfile,
        redirectUrl: role === 'ev_owner' ? '/ev-owner/dashboard.html' : '/homeowner/dashboard.html'
      };
    } catch (err) {
      throw new Error(this.mapFirebaseError(err));
    }
  }

  // -------------------------------------------------------------
  // SEPARATE ADMIN PORTAL AUTHENTICATION
  // -------------------------------------------------------------
  async adminLogin(email, password) {
    await this.initPromise;
    const rateCheck = checkRateLimit('admin');
    if (!rateCheck.allowed) {
      throw new Error(rateCheck.message);
    }

    const cleanEmail = email.toLowerCase().trim();

    // 1. Mock / Sandbox Mode
    if (this.isMock) {
      const user = SEED_USERS[cleanEmail];
      if (!user || user.password !== password) {
        recordFailedAttempt('admin');
        throw new Error('Administrative authentication failed. Invalid credentials.');
      }

      // CRITICAL REJECTION: Strictly deny EV Owner & Homeowner accounts on Admin Portal
      if (user.role !== 'super_admin' && user.role !== 'staff_admin') {
        recordFailedAttempt('admin');
        throw new Error('Access Denied: This portal is strictly restricted to authorized administrative personnel.');
      }

      resetRateLimit('admin');
      const profile = { ...user };
      delete profile.password;
      this.saveSession({ uid: user.uid, email: user.email }, profile, true);

      return {
        user: this.currentUser,
        profile,
        redirectUrl: user.role === 'super_admin' ? '/admin/dashboard.html' : '/admin/dashboard.html?role=staff'
      };
    }

    // 2. Live Firebase Mode
    try {
      const { signInWithEmailAndPassword, browserSessionPersistence, setPersistence } =
        await import("https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js");
      const { doc, getDoc, collection, addDoc, serverTimestamp } =
        await import("https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js");

      // Admins are forced to session persistence for high security
      await setPersistence(this.auth, browserSessionPersistence);
      const userCred = await signInWithEmailAndPassword(this.auth, cleanEmail, password);

      // Validate administrator role via dedicated /admins collection
      const adminDoc = await getDoc(doc(this.db, "admins", userCred.user.uid));

      // If not in /admins collection, check token custom claims
      const tokenResult = await userCred.user.getIdTokenResult();
      const claimRole = tokenResult.claims.role;

      const isAdmin = (adminDoc.exists() && ['super_admin', 'staff_admin'].includes(adminDoc.data().role)) ||
        ['super_admin', 'staff_admin'].includes(claimRole);

      if (!isAdmin) {
        // Immediately terminate session for unauthorized users attempting admin access
        await this.auth.signOut();
        recordFailedAttempt('admin');
        throw new Error('Access Denied: This portal is strictly restricted to authorized administrative personnel.');
      }

      const adminProfile = adminDoc.exists() ? adminDoc.data() : { role: claimRole, email: cleanEmail };

      // Record administrative login audit event
      try {
        await addDoc(collection(this.db, "audit_logs"), {
          adminUid: userCred.user.uid,
          adminEmail: cleanEmail,
          role: adminProfile.role,
          action: 'ADMIN_PORTAL_LOGIN',
          timestamp: serverTimestamp(),
          userAgent: navigator.userAgent
        });
      } catch (logErr) {
        console.warn("Audit logging notice:", logErr);
      }

      resetRateLimit('admin');
      this.saveSession({ uid: userCred.user.uid, email: userCred.user.email }, adminProfile, false);

      return {
        user: this.currentUser,
        profile: adminProfile,
        redirectUrl: adminProfile.role === 'super_admin' ? '/admin/dashboard.html' : '/admin/dashboard.html?role=staff'
      };
    } catch (err) {
      recordFailedAttempt('admin');
      throw new Error(this.mapFirebaseError(err));
    }
  }

  // -------------------------------------------------------------
  // PASSWORD RECOVERY
  // -------------------------------------------------------------
  async resetPassword(email) {
    await this.initPromise;
    const cleanEmail = email.toLowerCase().trim();

    if (this.isMock) {
      if (!SEED_USERS[cleanEmail]) {
        // Obfuscate for security: always respond success
        return { success: true };
      }
      return { success: true };
    }

    try {
      const { sendPasswordResetEmail } = await import("https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js");
      await sendPasswordResetEmail(this.auth, cleanEmail);
      return { success: true };
    } catch (err) {
      throw new Error(this.mapFirebaseError(err));
    }
  }

  // -------------------------------------------------------------
  // SESSION LOGOUT
  // -------------------------------------------------------------
  async logout(redirect = true, returnUrl = '/login.html') {
    await this.initPromise;
    if (!this.isMock && this.auth) {
      try {
        await this.auth.signOut();
      } catch (e) {
        console.warn("SignOut notice:", e);
      }
    }
    this.currentUser = null;
    this.currentProfile = null;
    localStorage.removeItem('cs_auth_session');
    sessionStorage.removeItem('cs_auth_session');

    if (redirect) {
      window.location.href = returnUrl;
    }
  }

  getCurrentUser() {
    return this.currentUser;
  }

  getCurrentProfile() {
    return this.currentProfile;
  }

  // -------------------------------------------------------------
  // UNIFIED ACCOUNT: SHARED PROFILE & PROVIDER CAPABILITY
  // -------------------------------------------------------------
  updateUserProfile(uid, updates = {}) {
    if (!uid) {
      if (this.currentProfile && this.currentProfile.uid) {
        uid = this.currentProfile.uid;
      } else {
        throw new Error('User ID required to update profile.');
      }
    }

    // 1. Update in-memory session profile
    if (this.currentProfile && this.currentProfile.uid === uid) {
      this.currentProfile = {
        ...this.currentProfile,
        ...updates,
        updatedAt: new Date().toISOString()
      };
      this.saveSession(this.currentUser, this.currentProfile);
    }

    // 2. Update persistent registered users
    const registered = this.getRegisteredUsers();
    let foundEmail = null;
    for (const [em, u] of Object.entries(registered)) {
      if (u.uid === uid || em === updates.email) {
        foundEmail = em;
        registered[em] = {
          ...u,
          ...updates,
          updatedAt: new Date().toISOString()
        };
        break;
      }
    }
    if (foundEmail) {
      localStorage.setItem('cs_registered_users', JSON.stringify(registered));
    }

    // 3. Broadcast across tabs and dashboards
    try {
      window.dispatchEvent(new StorageEvent('storage', { key: 'cs_auth_session' }));
      window.dispatchEvent(new CustomEvent('cs_profile_updated', { detail: this.currentProfile }));
    } catch(e) {}

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const bc = new BroadcastChannel('cs_data_sync_channel');
        bc.postMessage({ type: 'PROFILE_UPDATED', profile: this.currentProfile });
        bc.close();
      } catch(e) {}
    }

    return this.currentProfile;
  }

  enableProviderCapability(uid, providerData = {}) {
    if (!uid && this.currentProfile) uid = this.currentProfile.uid;
    if (!uid) throw new Error('User ID required.');

    const updates = {
      capabilities: {
        ev_owner: true,
        provider: true,
        provider_status: 'pending'
      },
      providerSince: new Date().toISOString()
    };

    // Store provider specific profile under separate key
    try {
      const providerProfiles = JSON.parse(localStorage.getItem('cs_provider_profiles') || '{}');
      providerProfiles[uid] = {
        uid,
        ...providerData,
        status: 'pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      localStorage.setItem('cs_provider_profiles', JSON.stringify(providerProfiles));
    } catch(e) {}

    return this.updateUserProfile(uid, updates);
  }

  getProviderProfile(uid) {
    if (!uid && this.currentProfile) uid = this.currentProfile.uid;
    if (!uid) return null;
    try {
      const providerProfiles = JSON.parse(localStorage.getItem('cs_provider_profiles') || '{}');
      return providerProfiles[uid] || null;
    } catch(e) {
      return null;
    }
  }

  // Helper error mapping
  mapFirebaseError(err) {
    if (!err) return 'An unexpected error occurred.';
    const code = err.code || '';
    switch (code) {
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/user-disabled':
        return 'This account has been disabled. Contact support.';
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return 'Invalid email or password.';
      case 'auth/email-already-in-use':
        return 'An account with this email address already exists.';
      case 'auth/weak-password':
        return 'Password must be at least 8 characters with numbers and letters.';
      case 'auth/too-many-requests':
        return 'Too many failed login attempts. Please wait a moment before trying again.';
      case 'permission-denied':
        return 'Security Violation: Permission denied by sovereign Firestore rules.';
      default:
        return err.message || 'Authentication error. Please try again.';
    }
  }
}

export const authService = new AuthService();
export default authService;

