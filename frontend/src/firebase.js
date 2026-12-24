import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, initializeFirestore } from "firebase/firestore";
import { getAnalytics } from "firebase/analytics";

// Web app's Firebase configuration
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

const app = isFirebaseConfigured
  ? (getApps().length ? getApp() : initializeApp(firebaseConfig))
  : null;

function createFirestore(firebaseApp, databaseId) {
  if (!firebaseApp) return null;
  const settings = { experimentalAutoDetectLongPolling: true };
  try {
    return databaseId
      ? initializeFirestore(firebaseApp, settings, databaseId)
      : initializeFirestore(firebaseApp, settings);
  } catch {
    return databaseId
      ? getFirestore(firebaseApp, databaseId)
      : getFirestore(firebaseApp);
  }
}

export const auth = app ? getAuth(app) : null;
export const analytics = app ? getAnalytics(app) : null;
export const db = createFirestore(app);

export const adminDb = createFirestore(app, "admin-db");

export const withTimeout = (promise, ms = 4000, label = "Firestore operation") => {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
};

export default app;


