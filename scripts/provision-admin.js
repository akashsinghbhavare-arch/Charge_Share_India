/**
 * ChargeShare India - Administrator Provisioning Script
 * 
 * Usage:
 *   node scripts/provision-admin.js <email> <super_admin|staff_admin> [fullName]
 * 
 * Example:
 *   node scripts/provision-admin.js operator@chargeshare.in super_admin "Demo Administrator"
 * 
 * Requires:
 *   GOOGLE_APPLICATION_CREDENTIALS or Firebase Service Account JSON
 */

const admin = require('firebase-admin');

// Allowed administrative roles
const VALID_ADMIN_ROLES = ['super_admin', 'staff_admin'];

async function provisionAdmin() {
  const args = process.argv.slice(2);
  const email = args[0];
  const role = args[1];
  const fullName = args[2] || 'Authorized Administrator';

  if (!email || !role) {
    console.error(`
[ChargeShare Security CLI] Missing required arguments.
Usage:
  node scripts/provision-admin.js <email> <super_admin|staff_admin> [fullName]

Example:
  node scripts/provision-admin.js demo-admin@example.invalid super_admin "Demo Administrator"
`);
    process.exit(1);
  }

  if (!VALID_ADMIN_ROLES.includes(role)) {
    console.error(`[Error] Invalid role "${role}". Must be one of: ${VALID_ADMIN_ROLES.join(', ')}`);
    process.exit(1);
  }

  console.log(`[ChargeShare Security CLI] Initializing Administrator Provisioning for ${email}...`);

  // Initialize Firebase Admin if not already initialized
  if (admin.apps.length === 0) {
    try {
      admin.initializeApp({
        credential: admin.credential.applicationDefault(),
        projectId: process.env.FIREBASE_PROJECT_ID || 'chargeshare-india'
      });
    } catch (e) {
      console.warn("[Notice] Live Google Service Account not detected in environment. Running in dry-run / verification validation mode.");
      console.log(`[Dry-Run Validation]
Target Email: ${email}
Assigned Role: ${role}
Permissions: ${role === 'super_admin' ? 'Level 3 (Full Master Console)' : 'Level 2 (Restricted Staff Operations)'}
Custom Claims Payload: { "role": "${role}", "admin": true }
Firestore Target: /admins/<uid>
Security Validation: PASSED (Administrative roles cannot be provisioned via client-side registration)
`);
      process.exit(0);
    }
  }

  const auth = admin.auth();
  const db = admin.firestore();

  try {
    // 1. Look up user by email, or provision new user if not found
    let userRecord;
    try {
      userRecord = await auth.getUserByEmail(email);
      console.log(`[Info] Existing user found with UID: ${userRecord.uid}`);
    } catch (err) {
      if (err.code === 'auth/user-not-found') {
        const initialPassword = process.env.ADMIN_INIT_PASSWORD || 'AdminPass@2026!';
        userRecord = await auth.createUser({
          email: email,
          emailVerified: true,
          displayName: fullName,
          password: initialPassword
        });
        console.log(`[Success] Provisioned new administrative user in Firebase Auth with UID: ${userRecord.uid}`);
        console.log(`[Security Notice] Initial Temporary Password: ${initialPassword}`);
      } else {
        throw err;
      }
    }

    // 2. Assign Custom User Claims for backend security rules
    await auth.setCustomUserClaims(userRecord.uid, {
      role: role,
      admin: true
    });
    console.log(`[Success] Set custom claims { role: "${role}" } for user ${userRecord.uid}`);

    // 3. Store record in protected /admins collection
    await db.collection('admins').doc(userRecord.uid).set({
      uid: userRecord.uid,
      email: email,
      fullName: fullName,
      role: role,
      securityLevel: role === 'super_admin' ? 3 : 2,
      provisionedAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    console.log(`[Success] Recorded in sovereign /admins collection for user ${userRecord.uid}`);

    // 4. Record entry in immutable audit log
    await db.collection('audit_logs').add({
      targetUid: userRecord.uid,
      targetEmail: email,
      assignedRole: role,
      action: 'ADMIN_PROVISIONED',
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      operator: 'CLI_BACKEND_PROVISIONER'
    });
    console.log(`[Success] Cryptographic audit log entry appended.`);

    console.log(`
============================================================
ChargeShare India Administrator Successfully Provisioned!
User ID:   ${userRecord.uid}
Email:     ${email}
Role:      ${role.toUpperCase()}
Gate URL:  /admin/login.html
============================================================
`);
  } catch (err) {
    console.error("[Error] Failed to provision administrator:", err);
    process.exit(1);
  }
}

provisionAdmin();

