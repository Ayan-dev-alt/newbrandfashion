import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  linkWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from "firebase/auth";
import { auth, googleProvider, requireFirebase } from "../firebase";

export async function registerWithEmail(email, password, displayName) {
  requireFirebase();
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
