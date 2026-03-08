/**
 * AsyncStorage-based cache for wardrobe items.
 * Key: wardrobe_${uid} — per-user cache.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { WardrobeItem } from "../models/wardrobe";

const CACHE_KEY_PREFIX = "wardrobe_";

function getCacheKey(uid: string): string {
  return `${CACHE_KEY_PREFIX}${uid}`;
}

/**
 * Load cached wardrobe items for a user.
 * Returns null if no cache or parse error.
 */
export async function getWardrobeCache(uid: string): Promise<WardrobeItem[] | null> {
  try {
    const raw = await AsyncStorage.getItem(getCacheKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    return parsed as WardrobeItem[];
  } catch {
    return null;
  }
}

/**
 * Save wardrobe items to cache for a user.
 */
export async function setWardrobeCache(uid: string, items: WardrobeItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(getCacheKey(uid), JSON.stringify(items));
  } catch (err) {
    console.warn("⚠️ Failed to cache wardrobe:", err);
  }
}
