import { useEffect, useRef, useState } from "react";
import { WardrobeItem } from "../models/wardrobe";
import { getUid } from "../services/authService";
import { getWardrobeCache, setWardrobeCache } from "../services/wardrobeCache";
import { subscribeWardrobeItems } from "../services/wardrobeService";

export interface UseWardrobeItemsResult {
  items: WardrobeItem[];
  loading: boolean;
}

/**
 * Hook to subscribe to real-time wardrobe items updates.
 * Uses AsyncStorage cache for instant load: shows cached data immediately,
 * then replaces with fresh Firestore data when it arrives.
 * `loading` is true only when there is no cache and no live data yet.
 */
export function useWardrobeItems(): UseWardrobeItemsResult {
  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uid, setUid] = useState<string | null>(null);
  const hasReceivedFromFirestoreRef = useRef(false);

  // Check for UID periodically until it's available
  useEffect(() => {
    const checkUid = () => {
      const currentUid = getUid();
      if (currentUid) {
        setUid(currentUid);
      }
    };

    checkUid();

    const interval = setInterval(() => {
      const currentUid = getUid();
      if (currentUid) {
        setUid(currentUid);
        clearInterval(interval);
      }
    }, 500);

    return () => clearInterval(interval);
  }, []);

  // Load cache + subscribe when UID is available
  useEffect(() => {
    if (!uid) {
      return;
    }

    hasReceivedFromFirestoreRef.current = false;
    setLoading(true);

    // Load cache immediately — show cached data if available (null = no cache, [] = empty wardrobe)
    getWardrobeCache(uid).then((cached) => {
      if (cached !== null && !hasReceivedFromFirestoreRef.current) {
        setItems(cached);
        setLoading(false);
      }
    });

    // Subscribe to Firestore — replace with fresh data when it arrives
    console.log("🔄 Subscribing to wardrobe items for UID:", uid);
    const unsubscribe = subscribeWardrobeItems(uid, (updatedItems) => {
      hasReceivedFromFirestoreRef.current = true;
      console.log(`📦 Received ${updatedItems.length} items in hook`);
      setItems(updatedItems);
      setLoading(false);
      setWardrobeCache(uid, updatedItems);
    });

    return () => {
      console.log("🔄 Unsubscribing from wardrobe items");
      unsubscribe();
    };
  }, [uid]);

  // No UID yet = still loading
  if (!uid) {
    return { items: [], loading: true };
  }

  return { items, loading };
}
