import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Unsubscribe,
  type User,
  type UserCredential,
} from "firebase/auth";
import { getFirebaseAuth } from "./firebase";

export type FirebaseAuthStateCallback = (user: User | null) => void;

export function signInWithGoogle(): Promise<UserCredential> {
  return signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider());
}

export function signOutUser(): Promise<void> {
  return signOut(getFirebaseAuth());
}

export function getCurrentFirebaseUser(): User | null {
  try {
    return getFirebaseAuth().currentUser;
  } catch (e) {
    return null;
  }
}

export function subscribeToAuthState(callback: FirebaseAuthStateCallback): Unsubscribe {
  return onAuthStateChanged(getFirebaseAuth(), callback);
}
