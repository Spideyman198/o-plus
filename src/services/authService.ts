import { onAuthStateChanged, signInAnonymously, User } from "firebase/auth";
import { auth } from "./firebase";

let authInitialized = false;

// Listen for auth state changes
onAuthStateChanged(auth, (user) => {
  if (user) {
    console.log("✅ Firebase Auth: User signed in anonymously", user.uid);
  } else {
    console.log("⚠️ Firebase Auth: No user signed in");
  }
});

/**
 * Signs in the user anonymously
 * Call this once on app startup
 */
export async function signInAnonymouslyUser(): Promise<void> {
  try {
    if (authInitialized) {
      console.log("ℹ️ Firebase Auth: Already initialized, skipping sign-in");
      return;
    }

    console.log("🔄 Firebase Auth: Attempting anonymous sign-in...");
    const userCredential = await signInAnonymously(auth);
    authInitialized = true;
    console.log("✅ Firebase Auth: Anonymous sign-in successful", userCredential.user.uid);
  } catch (error) {
    console.error("❌ Firebase Auth: Anonymous sign-in failed", error);
    throw error;
  }
}

/**
 * Gets the current authenticated user
 */
export function getCurrentUser(): User | null {
  return auth.currentUser;
}

/**
 * Gets the current user's UID
 */
export function getUid(): string | null {
  return auth.currentUser?.uid || null;
}
