import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getAnalytics, isSupported } from 'firebase/analytics';

// Active Firebase Web SDK configuration
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyCrjQLJMWksjvYTyNX2O1Tw-O-owBYyFdk",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "ai-detection-4352f.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "ai-detection-4352f",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "ai-detection-4352f.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "297099054656",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:297099054656:web:89bf93950016139c3dd9a5",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-QM8PBZLMLN"
};

export const isRealFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.apiKey.length > 15 &&
  firebaseConfig.projectId === "ai-detection-4352f"
);

let app = null;
let auth = null;
let db = null;
let storage = null;
let analytics = null;

try {
  app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
  auth = getAuth(app);
  db = getFirestore(app);
  storage = getStorage(app);

  // Initialize analytics if supported in browser environment
  if (typeof window !== 'undefined') {
    isSupported().then(supported => {
      if (supported) {
        analytics = getAnalytics(app);
      }
    }).catch(() => {});
  }

  console.info('[AegisSafe] Firebase Cloud Backend successfully connected to: ' + firebaseConfig.projectId);
} catch (err) {
  console.warn('[AegisSafe] Failed to connect to live Firebase SDK:', err);
}

export { app, auth, db, storage, analytics, firebaseConfig };
