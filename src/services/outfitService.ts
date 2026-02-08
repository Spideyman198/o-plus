import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDocs,
    orderBy,
    query,
    Timestamp,
} from "firebase/firestore";
import { db } from "./db";

export interface SavedOutfit {
  id: string;
  topId: string;
  bottomId: string;
  shoesId: string;
  outerwearId?: string;
  createdAt: number; // ms timestamp
}

export interface OutfitPayload {
  topId: string;
  bottomId: string;
  shoesId: string;
  outerwearId?: string;
}

/**
 * Save an outfit to Firestore
 */
export async function saveOutfit(uid: string, payload: OutfitPayload): Promise<string> {
  try {
    console.log("🔄 Saving outfit for user:", uid);
    const outfitsRef = collection(db, "users", uid, "outfits");
    
    // Build document data, excluding undefined fields (Firestore doesn't allow undefined)
    const docData: {
      topId: string;
      bottomId: string;
      shoesId: string;
      outerwearId?: string;
      createdAt: Timestamp;
    } = {
      topId: payload.topId,
      bottomId: payload.bottomId,
      shoesId: payload.shoesId,
      createdAt: Timestamp.now(),
    };
    
    // Only include outerwearId if it's defined
    if (payload.outerwearId !== undefined) {
      docData.outerwearId = payload.outerwearId;
    }
    
    const docRef = await addDoc(outfitsRef, docData);
    console.log("✅ Outfit saved with ID:", docRef.id);
    return docRef.id;
  } catch (error) {
    console.error("❌ Error saving outfit:", error);
    throw error;
  }
}

/**
 * List recent outfits (last N outfits, ordered by createdAt desc)
 * Uses createdAt field only to avoid composite indexes
 * If limit is very large (e.g., 100), returns all outfits
 */
export async function listRecentOutfits(uid: string, limit: number = 3): Promise<SavedOutfit[]> {
  try {
    console.log("🔄 Fetching recent outfits for user:", uid, "limit:", limit);
    const outfitsRef = collection(db, "users", uid, "outfits");
    
    // Query ordered by createdAt desc
    const q = query(outfitsRef, orderBy("createdAt", "desc"));
    const querySnapshot = await getDocs(q);
    
    const outfits: SavedOutfit[] = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      outfits.push({
        id: doc.id,
        topId: data.topId,
        bottomId: data.bottomId,
        shoesId: data.shoesId,
        outerwearId: data.outerwearId,
        createdAt: data.createdAt?.toMillis() || Date.now(),
      });
    });

    // Take only the first N (limit) if limit is reasonable
    const recent = limit < 100 ? outfits.slice(0, limit) : outfits;
    console.log("✅ Fetched", recent.length, "recent outfits");
    return recent;
  } catch (error) {
    console.error("❌ Error fetching recent outfits:", error);
    throw error;
  }
}

/**
 * Delete an outfit from Firestore
 */
export async function deleteOutfit(uid: string, outfitId: string): Promise<void> {
  try {
    console.log("🔄 Deleting outfit:", outfitId, "for user:", uid);
    const outfitRef = doc(db, "users", uid, "outfits", outfitId);
    await deleteDoc(outfitRef);
    console.log("✅ Outfit deleted:", outfitId);
  } catch (error) {
    console.error("❌ Error deleting outfit:", error);
    throw error;
  }
}
