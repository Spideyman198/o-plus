import { useEffect, useState } from "react";
import { WardrobeItem } from "../models/wardrobe";
import { getUid } from "../services/authService";
import { subscribeWardrobeItems } from "../services/wardrobeService";

/**
 * Hook to subscribe to real-time wardrobe items updates
 * Automatically unsubscribes on unmount
 * Waits for UID to be available before subscribing
 */
export function useWardrobeItems(): WardrobeItem[] {
  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [uid, setUid] = useState<string | null>(null);

  // Check for UID periodically until it's available
  useEffect(() => {
    const checkUid = () => {
      const currentUid = getUid();
      if (currentUid) {
        setUid(currentUid);
      }
    };

    // Check immediately
    checkUid();

    // Check periodically until UID is available
    const interval = setInterval(() => {
      const currentUid = getUid();
      if (currentUid) {
        setUid(currentUid);
        clearInterval(interval);
      }
    }, 500);

    return () => clearInterval(interval);
  }, []);

  // Subscribe when UID is available
  useEffect(() => {
    if (!uid) {
      return;
    }

    console.log("🔄 Subscribing to wardrobe items for UID:", uid);
    const unsubscribe = subscribeWardrobeItems(uid, (updatedItems) => {
      console.log(`📦 Received ${updatedItems.length} items in hook`);
      setItems(updatedItems);
    });

    // Cleanup: unsubscribe on unmount or when UID changes
    return () => {
      console.log("🔄 Unsubscribing from wardrobe items");
      unsubscribe();
    };
  }, [uid]);

  return items;
}
