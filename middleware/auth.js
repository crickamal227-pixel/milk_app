// middleware/auth.js
const { initializeApp, getApps, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const fs = require('fs');
const path = require('path');

let firebaseInitialized = false;
let initError = null;

function initFirebaseAdmin() {
  if (firebaseInitialized || getApps().length > 0) {
    firebaseInitialized = true;
    return true;
  }

  try {
    let serviceAccount = null;

    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH) {
      const resolved = path.resolve(process.cwd(), process.env.FIREBASE_SERVICE_ACCOUNT_PATH);
      if (fs.existsSync(resolved)) {
        serviceAccount = JSON.parse(fs.readFileSync(resolved, 'utf8'));
      }
    } else {
      const defaultPath = path.join(process.cwd(), 'firebase-service-account.json');
      if (fs.existsSync(defaultPath)) {
        serviceAccount = JSON.parse(fs.readFileSync(defaultPath, 'utf8'));
      }
    }

    if (serviceAccount) {
      initializeApp({
        credential: cert(serviceAccount),
      });
      firebaseInitialized = true;
      initError = null;
      console.log('✅ Firebase Admin initialized');
      return true;
    }

    if (process.env.FIREBASE_PROJECT_ID) {
      initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID });
      firebaseInitialized = true;
      initError = null;
      console.log('✅ Firebase Admin initialized (projectId)');
      return true;
    }

    initError = 'Firebase Admin credentials not configured (set FIREBASE_SERVICE_ACCOUNT or firebase-service-account.json)';
    console.warn('⚠️', initError);
    return false;
  } catch (err) {
    initError = err.message;
    console.error('❌ Firebase Admin init failed:', err.message);
    return false;
  }
}

initFirebaseAdmin();

function isFirebaseAdminReady() {
  return firebaseInitialized || getApps().length > 0;
}

function getFirebaseInitError() {
  return initError;
}

/**
 * Verifies the Firebase ID token from Authorization: Bearer <token>
 * and attaches req.userId (Firebase uid) and req.userEmail.
 */
async function requireAuth(req, res, next) {
  if (!isFirebaseAdminReady()) {
    return res.status(503).json({
      error: 'Firebase Auth is not configured on the server yet.',
      code: 'FIREBASE_NOT_CONFIGURED',
    });
  }

  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: 'Missing Authorization Bearer token' });
  }

  try {
    const decoded = await getAuth().verifyIdToken(match[1]);
    req.userId = decoded.uid;
    req.userEmail = decoded.email || '';
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired auth token: ' + err.message });
  }
}

module.exports = {
  initFirebaseAdmin,
  isFirebaseAdminReady,
  getFirebaseInitError,
  requireAuth,
};
