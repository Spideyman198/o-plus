import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  Unsubscribe,
  updateDoc,
} from "firebase/firestore";
import { WardrobeItem } from "../models/wardrobe";
import { db } from "./db";

/**
 * Add a new wardrobe item for a user
 */
export async function addWardrobeItem(
  uid: string,
  item: Omit<WardrobeItem, "id" | "createdAt">
): Promise<string> {
  try {
    console.log("🔄 Adding wardrobe item for user:", uid);
    const wardrobeRef = collection(db, "users", uid, "wardrobe");
    const docRef = await addDoc(wardrobeRef, {
      ...item,
      createdAt: Timestamp.now(),
    });
    console.log("✅ Wardrobe item added with ID:", docRef.id);
    return docRef.id;
  } catch (error) {
    console.error("❌ Error adding wardrobe item:", error);
    throw error;
  }
}

/**
 * List all active wardrobe items for a user, ordered by createdAt desc
 */
export async function listWardrobeItems(uid: string): Promise<WardrobeItem[]> {
  try {
    console.log("🔄 Fetching wardrobe items for user:", uid);
    const wardrobeRef = collection(db, "users", uid, "wardrobe");
    // Only use orderBy - no where clause to avoid composite index requirement
    const q = query(wardrobeRef, orderBy("createdAt", "desc"));
    const querySnapshot = await getDocs(q);

    // Filter isActive=true in JavaScript
    const items = querySnapshot.docs
      .map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toMillis() || Date.now(),
        } as WardrobeItem;
      })
      .filter((item) => item.isActive === true);

    console.log(`✅ Fetched ${items.length} active wardrobe items`);
    return items;
  } catch (error) {
    console.error("❌ Error fetching wardrobe items:", error);
    throw error;
  }
}

/**
 * Update a wardrobe item
 */
export async function updateWardrobeItem(
  uid: string,
  itemId: string,
  patch: Partial<Omit<WardrobeItem, "id" | "createdAt">>
): Promise<void> {
  try {
    console.log("🔄 Updating wardrobe item:", itemId);
    const itemRef = doc(db, "users", uid, "wardrobe", itemId);
    await updateDoc(itemRef, patch);
    console.log("✅ Wardrobe item updated");
  } catch (error) {
    console.error("❌ Error updating wardrobe item:", error);
    throw error;
  }
}

/**
 * Soft delete a wardrobe item (set isActive to false)
 */
export async function softDeleteWardrobeItem(
  uid: string,
  itemId: string
): Promise<void> {
  try {
    console.log("🔄 Soft deleting wardrobe item:", itemId);
    await updateWardrobeItem(uid, itemId, { isActive: false });
    console.log("✅ Wardrobe item soft deleted");
  } catch (error) {
    console.error("❌ Error soft deleting wardrobe item:", error);
    throw error;
  }
}

/**
 * Subscribe to real-time updates of wardrobe items for a user
 * Returns unsubscribe function
 */
export function subscribeWardrobeItems(
  uid: string,
  onItems: (items: WardrobeItem[]) => void
): Unsubscribe {
  console.log("🔄 Subscribing to wardrobe items for user:", uid);
  const wardrobeRef = collection(db, "users", uid, "wardrobe");
  // Only use orderBy - no where clause to avoid composite index requirement
  const q = query(wardrobeRef, orderBy("createdAt", "desc"));

  const unsubscribe = onSnapshot(
    q,
    (querySnapshot) => {
      // Map docs to WardrobeItem, then filter isActive=true in JavaScript
      const items = querySnapshot.docs
        .map((doc) => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toMillis() || Date.now(),
          } as WardrobeItem;
        })
        .filter((item) => item.isActive === true);

      console.log(`✅ Wardrobe items updated: ${items.length} active items`);
      onItems(items);
    },
    (error) => {
      console.error("❌ Error in wardrobe subscription:", error);
    }
  );

  return unsubscribe;
}
