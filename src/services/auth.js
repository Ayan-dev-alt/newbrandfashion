import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, signOut } from 'firebase/auth'
import { auth, googleProvider, firebaseReady } from '../firebase'
export async function registerWithEmail(email, password) {
  if (!firebaseReady) throw new Error('Add Firebase configuration to your .env file first.')
  return createUserWithEmailAndPassword(auth, email, password)
}
export async function loginWithEmail(email, password) {
  if (!firebaseReady) throw new Error('Add Firebase configuration to your .env file first.')
  return signInWithEmailAndPassword(auth, email, password)
}
export async function loginWithGoogle() {
  if (!firebaseReady) throw new Error('Add Firebase configuration to your .env file first.')
  return signInWithPopup(auth, googleProvider)
}
export async function logout() { if (auth) return signOut(auth) }
