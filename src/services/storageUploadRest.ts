import * as FileSystem from "expo-file-system/legacy";
import { auth, firebaseConfig } from "./firebase";

// Firebase Storage bucket name for REST API
// IMPORTANT: Use the EXACT bucket name from Firebase Console → Storage → Settings
// The bucket name shown in your config might differ from what REST API expects
const BUCKET = firebaseConfig.storageBucket; // Use exact value from config: "oplus-3b22d.firebasestorage.app"

export async function uploadWardrobeImageViaRest(
  uid: string,
  itemId: string,
  localUri: string
): Promise<string> {
  console.log("📤 [REST Upload] Starting upload", { uid, itemId, localUri });
  console.log("📦 [REST Upload] Using BUCKET from config:", BUCKET);
  console.log("📦 [REST Upload] Full config:", {
    projectId: firebaseConfig.projectId,
    storageBucket: firebaseConfig.storageBucket,
  });

  const user = auth.currentUser;
  if (!user) {
    const error = new Error("No authenticated user");
    console.error("❌ [REST Upload] Auth error:", error);
    throw error;
  }

  // Firebase Auth ID token for Authorization header
  const token = await user.getIdToken();
  console.log("✅ [REST Upload] Got auth token, user:", user.uid);

  const objectPath = `users/${uid}/wardrobe/${itemId}.jpg`;

  // REST upload endpoint format: https://firebasestorage.googleapis.com/v0/b/{bucket}/o?uploadType=media&name={encodedPath}
  // The bucket name must match EXACTLY what's in Firebase Console (without gs:// prefix)
  // For buckets with dots, we need to URL encode the bucket name
  const encodedBucket = encodeURIComponent(BUCKET);
  const uploadUrl = `https://firebasestorage.googleapis.com/v0/b/${encodedBucket}/o?uploadType=media&name=${encodeURIComponent(objectPath)}`;

  console.log("🔄 [REST Upload] Upload URL:", uploadUrl);
  console.log("📋 [REST Upload] Request details:", {
    bucket: BUCKET,
    encodedBucket: encodedBucket,
    objectPath,
    encodedPath: encodeURIComponent(objectPath),
    contentType: "image/jpeg",
    uploadType: "BINARY_CONTENT",
    userId: user.uid,
  });

  const res = await FileSystem.uploadAsync(uploadUrl, localUri, {
    httpMethod: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "image/jpeg",
    },
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
  });

  console.log("📥 [REST Upload] Response status:", res.status);
  console.log("📥 [REST Upload] Response body:", res.body?.substring(0, 200) || "empty");

  if (res.status < 200 || res.status >= 300) {
    let errorMessage = `Upload failed: ${res.status}`;
    let troubleshooting = "";

    if (res.status === 404) {
      errorMessage += " - Bucket not found";
      troubleshooting = `
🔍 TROUBLESHOOTING 404 ERROR:
1. Go to Firebase Console → Storage → Settings
2. Check the EXACT "Bucket name" shown there
3. Update BUCKET constant in storageUploadRest.ts to match exactly
4. Verify Storage is enabled for your project
5. Check that your Firebase project ID is correct: ${firebaseConfig.projectId}
6. Current bucket being used: ${BUCKET}

💡 If Storage shows a different bucket name, update line 6 in storageUploadRest.ts:
   const BUCKET = "YOUR_EXACT_BUCKET_NAME_FROM_CONSOLE";
      `;
    } else if (res.status === 403) {
      errorMessage += " - Permission denied";
      troubleshooting = `
🔍 TROUBLESHOOTING 403 ERROR:
1. Check Firebase Storage Rules allow authenticated uploads
2. Verify your user is authenticated: ${user.uid}
3. Check token is valid
4. Update Storage Rules to:
   rules_version = '2';
   service firebase.storage {
     match /b/{bucket}/o {
       match /{allPaths=**} {
         allow read, write: if request.auth != null;
       }
     }
   }
      `;
    }

    const error = new Error(`${errorMessage}${troubleshooting}\n\nResponse: ${res.body}`);
    console.error("❌ [REST Upload] Upload failed:", {
      status: res.status,
      body: res.body,
      uploadUrl,
      bucket: BUCKET,
      configBucket: firebaseConfig.storageBucket,
      projectId: firebaseConfig.projectId,
    });
    throw error;
  }

  // Response includes downloadTokens
  let json;
  try {
    json = JSON.parse(res.body);
    console.log("✅ [REST Upload] Response parsed successfully");
  } catch (parseError) {
    const error = new Error(`Failed to parse upload response: ${res.body}`);
    console.error("❌ [REST Upload] Parse error:", parseError, "Body:", res.body);
    throw error;
  }

  const downloadToken = (json.downloadTokens || "").split(",")[0];
  if (!downloadToken) {
    const error = new Error("Upload succeeded but no download token returned.");
    console.error("❌ [REST Upload] Missing download token:", json);
    throw error;
  }

  console.log("✅ [REST Upload] Got download token:", downloadToken.substring(0, 20) + "...");

  // Public download URL format: https://firebasestorage.googleapis.com/v0/b/{encodedBucket}/o/{encodedPath}?alt=media&token={downloadToken}
  const downloadUrl =
    `https://firebasestorage.googleapis.com/v0/b/${encodedBucket}/o/` +
    `${encodeURIComponent(objectPath)}?alt=media&token=${downloadToken}`;

  console.log("✅ [REST Upload] Upload complete, download URL:", downloadUrl.substring(0, 80) + "...");
  return downloadUrl;
}
