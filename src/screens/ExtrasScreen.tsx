import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useWeatherContext } from "../contexts/WeatherContext";
import { useWardrobeItems } from "../hooks/useWardrobeItems";
import { Occasion } from "../logic/outfitGenerator";

type RootStackParamList = {
  Home: undefined;
  AddClothes: undefined;
  Wardrobe: undefined;
  SavedOutfits: undefined;
};

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function ExtrasScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { items } = useWardrobeItems();
  const { occasion, setOccasion } = useWeatherContext();

  // Calculate wardrobe stats for all types
  const stats = items.reduce(
    (acc, item) => {
      acc.total++;
      acc[item.type] = (acc[item.type] || 0) + 1;
      return acc;
    },
    { total: 0, top: 0, bottom: 0, shoes: 0, outerwear: 0, accessory: 0, hats: 0 } as Record<string, number>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <Text style={styles.header}>O+</Text>

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsGrid}>
          <Pressable
            style={styles.actionCard}
            onPress={() => navigation.navigate("AddClothes")}
          >
            <Text style={styles.actionIcon}>➕</Text>
            <Text style={styles.actionText}>Add Clothes</Text>
          </Pressable>
          <Pressable
            style={styles.actionCard}
            onPress={() => navigation.navigate("Wardrobe")}
          >
            <Text style={styles.actionIcon}>👔</Text>
            <Text style={styles.actionText}>Wardrobe</Text>
          </Pressable>
          <Pressable
            style={styles.actionCard}
            onPress={() => navigation.navigate("SavedOutfits")}
          >
            <Text style={styles.actionIcon}>📚</Text>
            <Text style={styles.actionText}>Saved Outfits</Text>
          </Pressable>
        </View>
      </View>

      {/* Wardrobe Stats */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Wardrobe Stats</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statCardTotal}>
            <Text style={styles.statNumber}>{stats.total}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{stats.top}</Text>
            <Text style={styles.statLabel}>Tops</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{stats.bottom}</Text>
            <Text style={styles.statLabel}>Bottoms</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{stats.shoes}</Text>
            <Text style={styles.statLabel}>Shoes</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{stats.outerwear}</Text>
            <Text style={styles.statLabel}>Outerwear</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{stats.accessory}</Text>
            <Text style={styles.statLabel}>Accessories</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{stats.hats}</Text>
            <Text style={styles.statLabel}>Hats</Text>
          </View>
        </View>
      </View>

      {/* Style Preference */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Style Preference</Text>
        <View style={styles.chipContainer}>
          {(["casual", "uni", "smart"] as Occasion[]).map((occ) => (
            <Pressable
              key={occ}
              style={[styles.chip, occasion === occ && styles.chipSelected]}
              onPress={() => setOccasion(occ)}
            >
              <Text
                style={[
                  styles.chipText,
                  occasion === occ && styles.chipTextSelected,
                ]}
              >
                {occ.charAt(0).toUpperCase() + occ.slice(1)}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  contentContainer: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    fontSize: 36,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 32,
    color: "#333",
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 16,
    color: "#333",
  },
  actionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  actionCard: {
    flex: 1,
    minWidth: "30%",
    backgroundColor: "#F5F5F5",
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  actionIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  actionText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#333",
    textAlign: "center",
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  statCardTotal: {
    width: "100%",
    backgroundColor: "#F8F8F8",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    marginBottom: 0,
  },
  statCard: {
    flex: 1,
    minWidth: "30%",
    maxWidth: "30%",
    backgroundColor: "#F8F8F8",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
  },
  statNumber: {
    fontSize: 32,
    fontWeight: "700",
    color: "#007AFF",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 14,
    color: "#666",
    fontWeight: "500",
  },
  chipContainer: {
    flexDirection: "row",
    gap: 12,
  },
  chip: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: "#E5E5E5",
    alignItems: "center",
  },
  chipSelected: {
    backgroundColor: "#007AFF",
  },
  chipText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
  },
  chipTextSelected: {
    color: "#FFFFFF",
  },
});
