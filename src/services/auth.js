import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { auth, googleProvider, requireFirebase } from "../firebase";

export async function registerWithEmail(email, password) {
  requireFirebase();
  return createUserWithEmailAndPassword(auth, email, password)
}

export async function loginWithEmail(email, password) {
  requireFirebase();
  return signInWithEmailAndPassword(auth, email, password)
}

export async function loginWithGoogle() {
  requireFirebase();
  return signInWithPopup(auth, googleProvider)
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
