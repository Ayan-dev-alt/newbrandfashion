import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getFunctions } from "firebase/functions";

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
export const firebaseProjectId = config.projectId;

const requiredConfigKeys = [
  "apiKey",
  "authDomain",
  "projectId",
  "messagingSenderId",
  "appId",
];
export const firebaseReady = requiredConfigKeys.every((key) => Boolean(config[key]));
const app = firebaseReady
  ? getApps().length
    ? getApp()
    : initializeApp(config)
  : null;

export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;
export const cloudFunctions = app ? getFunctions(app) : null;
const visitorAnalyticsApp = app
  ? getApps().find((existingApp) => existingApp.name === "visitor-analytics")
    || initializeApp(config, "visitor-analytics")
  : null;
export const visitorAuth = visitorAnalyticsApp ? getAuth(visitorAnalyticsApp) : null;
export const visitorDb = visitorAnalyticsApp ? getFirestore(visitorAnalyticsApp) : null;
export const googleProvider = new GoogleAuthProvider();

export function requireFirebase() {
  if (!firebaseReady || !auth || !db) {
    throw new Error("Service is unavailable. Please try again later.");
  }
}
