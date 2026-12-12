import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
} from "firebase/auth";
import { auth, googleProvider, requireFirebase } from "../firebase";

const verifiedAdminSessions = new Set();

export function isAdminPasswordVerified(uid) {
  return verifiedAdminSessions.has(uid);
}

export function markAdminPasswordVerified(uid) {
  verifiedAdminSessions.add(uid);
}

export function clearAdminPasswordVerified(uid) {
  verifiedAdminSessions.delete(uid);
}

export async function registerWithEmail(email, password, displayName) {
  requireFirebase();
  const adminEmail = import.meta.env.VITE_ADMIN_EMAIL?.trim().toLowerCase();
  if (adminEmail && email.trim().toLowerCase() === adminEmail) {
    throw new Error("This email is reserved for the admin account and cannot be registered as a buyer.");
  }
  const name = displayName.trim();
  if (!name) throw new Error("Enter your name to create an account.");
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(credential.user, { displayName: name });
  return credential;
}

export async function loginWithEmail(email, password) {
  requireFirebase();
  return signInWithEmailAndPassword(auth, email, password)
}

export async function loginWithGoogle() {
  requireFirebase();
  return signInWithPopup(auth, googleProvider)
}

export function getGoogleCredentialFromError(error) {
  return GoogleAuthProvider.credentialFromError(error);
}

export async function linkGoogleAccount(user, credential) {
  requireFirebase();
  return linkWithCredential(user, credential);
}

export async function getCurrentUser() {
  requireFirebase();
  await auth.authStateReady();
  return auth.currentUser;
}

export async function logout() {
  requireFirebase();
  return signOut(auth);
}

export async function reauthenticateCurrentUser(currentPassword) {
  requireFirebase();
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user || user.isAnonymous) {
    throw new Error("Sign in to your admin account before changing its password.");
  }
  if (!user.email || !user.providerData.some(({ providerId }) => providerId === "password")) {
    throw new Error("Use an email and password to change it.");
  }

  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  return user;
}

export async function changeCurrentUserPassword(currentPassword, newPassword) {
  const user = await reauthenticateCurrentUser(currentPassword);
  await updatePassword(user, newPassword);
}
