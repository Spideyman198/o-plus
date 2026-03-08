import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Alert } from "react-native";
import { getUid } from "../services/authService";
import { deleteOutfit, listRecentOutfits, SavedOutfit } from "../services/outfitService";
import { useWardrobeItems } from "../hooks/useWardrobeItems";
import { WardrobeItem } from "../models/wardrobe";

type RootStackParamList = {
  Home: undefined;
  AddClothes: undefined;
  Wardrobe: undefined;
  SavedOutfits: undefined;
};

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function SavedOutfitsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [uid, setUid] = useState<string | null>(null);
  const [savedOutfits, setSavedOutfits] = useState<SavedOutfit[]>([]);
  const [loading, setLoading] = useState(true);
  const { items: wardrobeItems } = useWardrobeItems();

  // Get UID
  useFocusEffect(
    useCallback(() => {
      const currentUid = getUid();
      setUid(currentUid);
    }, [])
  );

  // Load saved outfits
  useFocusEffect(
    useCallback(() => {
      if (!uid) return;

      const loadOutfits = async () => {
        setLoading(true);
        try {
          // Load all saved outfits (no limit)
          const outfits = await listRecentOutfits(uid, 100);
          setSavedOutfits(outfits);
        } catch (error) {
          console.error("❌ Error loading saved outfits:", error);
        } finally {
          setLoading(false);
        }
      };

      loadOutfits();
    }, [uid])
  );

  // Helper to find wardrobe item by ID
  const findItem = (id: string): WardrobeItem | undefined => {
    return wardrobeItems.find((item) => item.id === id);
  };

  // Handle delete outfit
  const handleDelete = async (outfitId: string) => {
    if (!uid) return;

    Alert.alert(
      "Delete Outfit",
      "Are you sure you want to delete this outfit?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteOutfit(uid, outfitId);
              // Reload outfits
              const outfits = await listRecentOutfits(uid, 100);
              setSavedOutfits(outfits);
            } catch (error) {
              console.error("❌ Error deleting outfit:", error);
              Alert.alert("Error", "Failed to delete outfit. Please try again.");
            }
          },
        },
      ]
    );
  };

  // Render a saved outfit
  const renderOutfit = (outfit: SavedOutfit) => {
    const top = findItem(outfit.topId);
    const bottom = findItem(outfit.bottomId);
    const shoes = findItem(outfit.shoesId);
    const outerwear = outfit.outerwearId ? findItem(outfit.outerwearId) : undefined;

    if (!top || !bottom || !shoes) {
      return null; // Skip if items are missing
    }

    const date = new Date(outfit.createdAt);
    const dateStr = date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    return (
      <View key={outfit.id} style={styles.outfitCard}>
        <View style={styles.outfitCardHeader}>
          <Text style={styles.outfitDate}>{dateStr}</Text>
          <Pressable
            style={styles.deleteButton}
            onPress={() => handleDelete(outfit.id)}
          >
            <Text style={styles.deleteButtonText}>🗑️ Delete</Text>
          </Pressable>
        </View>
        <View style={styles.outfitGrid}>
          <OutfitItemCard item={top} label="Top" />
          <OutfitItemCard item={bottom} label="Bottom" />
          <OutfitItemCard item={shoes} label="Shoes" />
          {outerwear && <OutfitItemCard item={outerwear} label="Outerwear" />}
        </View>
      </View>
    );
  };

  if (!uid) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Saved Outfits</Text>
        <Text style={styles.subtitle}>Waiting for authentication...</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Saved Outfits</Text>
        <ActivityIndicator size="large" color="#007AFF" style={styles.loader} />
      </View>
    );
  }

  return (
    <View style={styles.container}>

      {savedOutfits.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No saved outfits yet</Text>
          <Text style={styles.emptySubtext}>
            Save outfits from the Home screen to see them here
          </Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
        >
          {savedOutfits.map(renderOutfit)}
        </ScrollView>
      )}
    </View>
  );
}

function OutfitItemCard({ item, label }: { item: WardrobeItem; label: string }) {
  return (
    <View style={styles.itemCard}>
      {item.imageUrl ? (
        <Image source={{ uri: item.imageUrl }} style={styles.itemImage} />
      ) : (
        <View style={styles.itemPlaceholder}>
          <Text style={styles.itemPlaceholderText}>No image</Text>
        </View>
      )}
      <Text style={styles.itemLabel}>{label}</Text>
      <Text style={styles.itemDetails}>
        {item.colorPrimary} • {item.pattern}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  header: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5E5",
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  outfitCard: {
    backgroundColor: "#F5F5F5",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  outfitCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  outfitDate: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
  },
  deleteButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: "#FF3B30",
  },
  deleteButtonText: {
    fontSize: 12,
    color: "#FFFFFF",
    fontWeight: "600",
  },
  outfitGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  itemCard: {
    width: "47%",
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    padding: 8,
    alignItems: "center",
  },
  itemImage: {
    width: "100%",
    height: 100,
    borderRadius: 6,
    backgroundColor: "#E5E5E5",
  },
  itemPlaceholder: {
    width: "100%",
    height: 100,
    borderRadius: 6,
    backgroundColor: "#E5E5E5",
    justifyContent: "center",
    alignItems: "center",
  },
  itemPlaceholderText: {
    fontSize: 12,
    color: "#999",
  },
  itemLabel: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 6,
    color: "#333",
  },
  itemDetails: {
    fontSize: 10,
    color: "#666",
    marginTop: 2,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#666",
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#999",
    textAlign: "center",
  },
  loader: {
    marginTop: 40,
  },
  subtitle: {
    fontSize: 16,
    color: "#666",
    marginTop: 8,
  },
});
