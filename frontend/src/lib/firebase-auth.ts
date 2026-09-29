import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Unsubscribe,
  type User,
  type UserCredential,
} from "firebase/auth";
import { getFirebaseAuth } from "./firebase";

export type FirebaseAuthStateCallback = (user: User | null) => void;

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string,
): Promise<UserCredential> {
  const credential = await createUserWithEmailAndPassword(getFirebaseAuth(), email, password);

  if (displayName?.trim()) {
    await updateProfile(credential.user, { displayName: displayName.trim() });
  }

  return credential;
}

export function signInWithEmail(email: string, password: string): Promise<UserCredential> {
  return signInWithEmailAndPassword(getFirebaseAuth(), email, password);
}

export function signInWithGoogle(): Promise<UserCredential> {
  return signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider());
}

export function signOutUser(): Promise<void> {
  return signOut(getFirebaseAuth());
}

export function sendPasswordReset(email: string): Promise<void> {
  return sendPasswordResetEmail(getFirebaseAuth(), email);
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
