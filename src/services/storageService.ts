// DEPRECATED: This file is no longer used for uploads.
// Uploads now use REST API via storageUploadRest.ts to avoid blob/arrayBuffer issues.
// Keeping this file commented out for reference only - DO NOT USE for uploads.

/*
import { app } from "./firebase";
import { getStorage, ref, uploadString, getDownloadURL } from "firebase/storage";
import * as FileSystem from "expo-file-system/legacy";

console.log("📦 storageService loaded");

const storage = getStorage(app);

export async function uploadWardrobeImageBase64(
  uid: string,
  itemId: string,
  localUri: string
): Promise<string> {
  console.log("✅✅✅ USING uploadString base64 path ✅✅✅");
  console.log("localUri:", localUri);

  const base64 = await FileSystem.readAsStringAsync(localUri, {
    encoding: "base64" as any,
  });

  console.log("base64 length:", base64.length);

  const storageRef = ref(storage, `users/${uid}/wardrobe/${itemId}.jpg`);

  await uploadString(storageRef, base64, "base64", { contentType: "image/jpeg" });

  const url = await getDownloadURL(storageRef);
  console.log("✅ Upload done, url:", url);
  return url;
}
*/
