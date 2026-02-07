// Storage bucket helper
// Firebase Storage bucket name (without gs:// prefix)
import { firebaseConfig } from "./firebase";

export function getStorageBucket(): string {
  // Use exact storageBucket from Firebase config
  // Firebase Storage REST API accepts both formats:
  // - "xxxx.appspot.com" (legacy)
  // - "xxxx.firebasestorage.app" (new format)
  return firebaseConfig.storageBucket;
}
