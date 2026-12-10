/**
 * ChargeShare India - Firebase Configuration & Initialization
 * Electric Teal Architecture
 * 
 * Supports both Live Firebase (Auth + Firestore) and Local Sandbox / Demo Mode
 * so the system can be thoroughly verified both with and without active cloud keys.
 */

// Replace these values with your actual Firebase project credentials from Firebase Console
export const firebaseConfig = {
  apiKey: "AIzaSyChargeShareIndiaProductionKey01",
  authDomain: "chargeshare-india.firebaseapp.com",
  projectId: "chargeshare-india",
  storageBucket: "chargeshare-india.firebasestorage.app",
  messagingSenderId: "109841289410",
  appId: "1:109841289410:web:98124b892a017839d04"
};

// Check if credentials are still placeholder defaults
export const isConfigPlaceholder = () => {
  return !firebaseConfig.apiKey || 
         firebaseConfig.apiKey.includes("ChargeShareIndiaProductionKey") ||
         firebaseConfig.projectId === "chargeshare-india" && window.location.hostname === "localhost";
};

// Toggle for offline/demo verification sandbox
// Set to false when you connect live Firebase Console keys
const FORCE_DEMO_SANDBOX = isConfigPlaceholder();

let app = null;
let auth = null;
let db = null;
let isMock = FORCE_DEMO_SANDBOX;

export const initFirebase = async () => {
  if (isMock) {
    console.info("%c[ChargeShare India Auth]%c Running in Secure Sandbox Verification Mode (Local Database Active). To connect to live Firebase, update credentials in /js/firebase-config.js.", 
      "color: #171717; font-weight: bold;", "color: #666666;");
    return { app: null, auth: null, db: null, isMock: true };
  }

  try {
    const { initializeApp, getApps } = await import("https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js");
    const { getAuth } = await import("https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js");
    const { getFirestore } = await import("https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js");

    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
    auth = getAuth(app);
    db = getFirestore(app);

    return { app, auth, db, isMock: false };
  } catch (err) {
    console.warn("[ChargeShare India Auth] Failed to initialize live Firebase CDN, falling back to Sandbox Mode:", err);
    isMock = true;
    return { app: null, auth: null, db: null, isMock: true };
  }
};

export const getFirebaseInstance = () => ({ app, auth, db, isMock });

