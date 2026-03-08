import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useWeatherContext } from "../contexts/WeatherContext";
import { useWardrobeItems } from "../hooks/useWardrobeItems";
import {
  GeneratedOutfit,
  generateOutfit,
  Occasion,
  Weather,
  WeatherCondition,
} from "../logic/outfitGenerator";
import { WardrobeItem } from "../models/wardrobe";
import type { GetOutfitAdviceOutfit, WardrobeSummaryItem } from "../services/aiService";
import DrippyModal from "../components/DrippyModal";
import { getUid } from "../services/authService";
import { listRecentOutfits, SavedOutfit, saveOutfit } from "../services/outfitService";
import { getLiveWeather } from "../services/weatherService";
import ExtrasScreen from "./ExtrasScreen";

type RootStackParamList = {
  Home: undefined;
  Drippy: {
    weather: { tempC: number; condition: string };
    occasion: Occasion;
    outfit: { topId: string; bottomId: string; shoesId: string; outerwearId?: string } | null;
  };
  AddClothes: undefined;
  Wardrobe: undefined;
  SavedOutfits: undefined;
};

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

function toWardrobeSummary(item: WardrobeItem): WardrobeSummaryItem {
  return {
    id: item.id,
    type: item.type,
    colorPrimary: item.colorPrimary,
    pattern: item.pattern,
    formality: item.formality,
    warmth: item.warmth,
  };
}

function buildOutfitFromWardrobe(items: WardrobeItem[]): GetOutfitAdviceOutfit | null {
  const tops = items.filter((i) => i.type === "top" && i.isActive);
  const bottoms = items.filter((i) => i.type === "bottom" && i.isActive);
  const shoes = items.filter((i) => i.type === "shoes" && i.isActive);
  const outerwears = items.filter((i) => i.type === "outerwear" && i.isActive);
  if (tops.length === 0 || bottoms.length === 0 || shoes.length === 0) return null;
  return {
    topId: tops[0].id,
    bottomId: bottoms[0].id,
    shoesId: shoes[0].id,
    outerwearId: outerwears.length > 0 ? outerwears[0].id : undefined,
  };
}

export default function HomeScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { width } = useWindowDimensions();
  const [uid, setUid] = useState<string | null>(null);
  const items = useWardrobeItems();
  const { occasion, setOccasion } = useWeatherContext();
  const [currentPage, setCurrentPage] = useState(0);
  
  // Weather state
  const [tempC, setTempC] = useState(20);
  const [condition, setCondition] = useState<WeatherCondition>("clear");
  const [liveWeatherEnabled, setLiveWeatherEnabled] = useState(true);
  const [weatherCity, setWeatherCity] = useState<string | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  
  // Outfit state
  const [currentOutfit, setCurrentOutfit] = useState<GeneratedOutfit | null>(null);
  const [outfitReason, setOutfitReason] = useState<string>("");
  const [recentOutfits, setRecentOutfits] = useState<SavedOutfit[]>([]);
  const [generatedCombos, setGeneratedCombos] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [drippyModalVisible, setDrippyModalVisible] = useState(false);

  // Get UID on mount
  useEffect(() => {
    const updateUid = () => {
      const currentUid = getUid();
      if (currentUid) {
        setUid(currentUid);
      }
    };

    updateUid();
    const interval = setInterval(updateUid, 500);
    return () => clearInterval(interval);
  }, []);

  // Fetch live weather when enabled
  const fetchLiveWeather = useCallback(async () => {
    if (!liveWeatherEnabled) return;

    setWeatherLoading(true);
    const weatherData = await getLiveWeather();
    if (weatherData) {
      setTempC(weatherData.tempC);
      setCondition(weatherData.condition);
      if (weatherData.city) {
        setWeatherCity(weatherData.city);
      }
    } else {
      // Permission denied or error - switch to manual mode
      setLiveWeatherEnabled(false);
      Alert.alert(
        "Location Permission",
        "Location permission is required for live weather. Switching to manual mode.",
        [{ text: "OK" }]
      );
    }
    setWeatherLoading(false);
  }, [liveWeatherEnabled]);

  // Fetch weather on mount if live weather is enabled
  useEffect(() => {
    if (liveWeatherEnabled) {
      fetchLiveWeather();
    }
  }, [liveWeatherEnabled, fetchLiveWeather]);

  // Load recent outfits when UID is available
  useEffect(() => {
    if (!uid) return;

    const loadRecent = async () => {
      try {
        const recent = await listRecentOutfits(uid, 3);
        setRecentOutfits(recent);
      } catch (error) {
        console.error("❌ Error loading recent outfits:", error);
      }
    };

    loadRecent();
  }, [uid]);

  // Regenerate outfit when items, weather, or occasion changes
  useEffect(() => {
    if (!uid || items.length === 0) return;

    const weather: Weather = { tempC, condition };
    const recentForGenerator = recentOutfits.map((o) => ({
      topId: o.topId,
      bottomId: o.bottomId,
      shoesId: o.shoesId,
      outerwearId: o.outerwearId,
    }));

    // Combine recent saved outfits with generated combos
    const allRecent = [
      ...recentForGenerator,
      ...Array.from(generatedCombos).map((comboKey) => {
        const [topId, bottomId, shoesId, outerwearId] = comboKey.split("-");
        return {
          topId,
          bottomId,
          shoesId,
          outerwearId: outerwearId === "none" ? undefined : outerwearId,
        };
      }),
    ];

    const result = generateOutfit(items, weather, occasion, allRecent);
    if (result.outfit) {
      setCurrentOutfit(result.outfit);
      setOutfitReason(result.reason);
      
      // Track this combo (only if it's new)
      const comboKey = `${result.outfit.top.id}-${result.outfit.bottom.id}-${result.outfit.shoes.id}-${result.outfit.outerwear?.id || "none"}`;
      setGeneratedCombos((prev) => {
        if (prev.has(comboKey)) return prev;
        return new Set([...prev, comboKey]);
      });
    } else {
      setCurrentOutfit(null);
      setOutfitReason(result.reason);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, tempC, condition, occasion, recentOutfits, uid]);

  const handleRegenerate = () => {
    if (!uid || items.length === 0) {
      Alert.alert(
        "Cannot Regenerate",
        "You need to add clothes to your wardrobe first."
      );
      return;
    }

    // Check if there are enough items
    const countsByType = items.reduce(
      (acc, item) => {
        if (item.type === "top") acc.tops++;
        if (item.type === "bottom") acc.bottoms++;
        if (item.type === "shoes") acc.shoes++;
        return acc;
      },
      { tops: 0, bottoms: 0, shoes: 0 }
    );

    const hasEnoughItems = countsByType.tops >= 2 && countsByType.bottoms >= 1 && countsByType.shoes >= 1;
    
    if (!hasEnoughItems) {
      Alert.alert(
        "Not Enough Items",
        `You need at least 2 tops, 1 bottom, and 1 pair of shoes to generate outfits.\n\nCurrent: ${countsByType.tops} tops, ${countsByType.bottoms} bottoms, ${countsByType.shoes} shoes`
      );
      return;
    }

    const weather: Weather = { tempC, condition };
    const recentForGenerator = recentOutfits.map((o) => ({
      topId: o.topId,
      bottomId: o.bottomId,
      shoesId: o.shoesId,
      outerwearId: o.outerwearId,
    }));

    // Include all generated combos to avoid repeats
    const allRecent = [
      ...recentForGenerator,
      ...Array.from(generatedCombos).map((comboKey) => {
        const [topId, bottomId, shoesId, outerwearId] = comboKey.split("-");
        return {
          topId,
          bottomId,
          shoesId,
          outerwearId: outerwearId === "none" ? undefined : outerwearId,
        };
      }),
    ];

    const result = generateOutfit(items, weather, occasion, allRecent);
    if (result.outfit) {
      // Check if this is the same outfit as the current one
      const newComboKey = `${result.outfit.top.id}-${result.outfit.bottom.id}-${result.outfit.shoes.id}-${result.outfit.outerwear?.id || "none"}`;
      const currentComboKey = currentOutfit 
        ? `${currentOutfit.top.id}-${currentOutfit.bottom.id}-${currentOutfit.shoes.id}-${currentOutfit.outerwear?.id || "none"}`
        : null;
      
      if (currentComboKey === newComboKey) {
        Alert.alert(
          "Same Outfit Generated",
          "The same outfit was generated because there aren't enough items in your wardrobe. Please add more clothes to get different outfit suggestions."
        );
        return;
      }
      
      setCurrentOutfit(result.outfit);
      setOutfitReason(result.reason);
      
      // Track this combo
      setGeneratedCombos((prev) => new Set([...prev, newComboKey]));
    } else {
      Alert.alert("Cannot Generate", result.reason || "Unable to generate a new outfit. Try adjusting your preferences or add more clothes.");
    }
  };

  const handleSave = async () => {
    if (!currentOutfit || !uid) return;

    setSaving(true);
    try {
      await saveOutfit(uid, {
        topId: currentOutfit.top.id,
        bottomId: currentOutfit.bottom.id,
        shoesId: currentOutfit.shoes.id,
        outerwearId: currentOutfit.outerwear?.id,
      });

      // Reload recent outfits
      const recent = await listRecentOutfits(uid, 3);
      setRecentOutfits(recent);

      Alert.alert("Saved", "Outfit saved successfully!");
    } catch (error) {
      console.error("❌ Error saving outfit:", error);
      Alert.alert("Error", "Failed to save outfit");
    } finally {
      setSaving(false);
    }
  };

  // Check if we have enough items
  const countsByType = items.reduce(
    (acc, item) => {
      if (item.type === "top") acc.tops++;
      if (item.type === "bottom") acc.bottoms++;
      if (item.type === "shoes") acc.shoes++;
      return acc;
    },
    { tops: 0, bottoms: 0, shoes: 0 }
  );

  const hasEnoughItems = countsByType.tops >= 2 && countsByType.bottoms >= 1 && countsByType.shoes >= 1;

  // Show message if UID not ready
  if (!uid) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>O+ Home</Text>
        <Text style={styles.subtitle}>Waiting for authentication...</Text>
      </View>
    );
  }

  // Show CTA if not enough items
  if (!hasEnoughItems) {
    return (
      <View style={styles.container}>
        <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
          <Text style={styles.title}>O+ Home</Text>
          <Text style={styles.subtitle}>Add more clothes to generate outfits</Text>
          <Text style={styles.requirementText}>
            You need at least 2 tops, 1 bottom, and 1 pair of shoes
          </Text>
          <Text style={styles.countText}>
            Current: {countsByType.tops} tops, {countsByType.bottoms} bottoms, {countsByType.shoes} shoes
          </Text>
          <Pressable
            style={styles.button}
            onPress={() => navigation.navigate("AddClothes")}
          >
            <Text style={styles.buttonText}>Add Clothes</Text>
          </Pressable>
        <Pressable
          style={styles.drippyButtonSecondary}
          onPress={() => setDrippyModalVisible(true)}
        >
          <Text style={styles.drippyButtonText}>Drippy, help my fit</Text>
        </Pressable>
        </ScrollView>
        <DrippyModal
          visible={drippyModalVisible}
          onClose={() => setDrippyModalVisible(false)}
          wardrobeSummary={items.filter((i) => i.isActive).map(toWardrobeSummary)}
          wardrobeItems={items.filter((i) => i.isActive)}
          outfit={buildOutfitFromWardrobe(items)}
          weather={{ tempC, condition }}
          occasion={occasion}
        />
      </View>
    );
  }

  // Render Home content (Page 1)
  const renderHomeContent = () => (
    <ScrollView 
      style={styles.pageScrollView} 
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Today's Outfit</Text>

        {/* Compact Controls Section */}
        <View style={styles.controlsSection}>
          {/* Weather Row */}
          <View style={styles.controlRow}>
            <View style={styles.weatherHeader}>
              <Text style={styles.controlLabel}>Weather</Text>
              <Pressable
                style={[styles.toggleButton, liveWeatherEnabled && styles.toggleButtonActive]}
                onPress={() => {
                  const newValue = !liveWeatherEnabled;
                  setLiveWeatherEnabled(newValue);
                  if (newValue) {
                    fetchLiveWeather();
                  }
                }}
              >
                <Text style={[styles.toggleButtonText, liveWeatherEnabled && styles.toggleButtonTextActive]}>
                  {liveWeatherEnabled ? "🌐 Live ON" : "✋ Manual"}
                </Text>
              </Pressable>
            </View>

            {liveWeatherEnabled ? (
              // Live Weather Mode
              <View>
                <View style={styles.liveWeatherInfo}>
                  <Text style={styles.tempDisplay}>{tempC}°C</Text>
                  {(() => {
                    const icons: Record<WeatherCondition, string> = {
                      clear: "☀️",
                      cloudy: "☁️",
                      rain: "🌧️",
                      wind: "💨",
                      snow: "❄️",
                    };
                    return (
                      <Text style={styles.currentConditionText}>
                        {icons[condition]} {condition.charAt(0).toUpperCase() + condition.slice(1)}
                      </Text>
                    );
                  })()}
                  {weatherCity && (
                    <Text style={styles.locationText}>📍 {weatherCity}</Text>
                  )}
                  {weatherLoading && (
                    <Text style={styles.loadingText}>Loading...</Text>
                  )}
                </View>
                <Pressable
                  style={styles.refreshButton}
                  onPress={fetchLiveWeather}
                  disabled={weatherLoading}
                >
                  <Text style={styles.refreshButtonText}>
                    {weatherLoading ? "⏳" : "🔄"}
                  </Text>
                </Pressable>
              </View>
            ) : (
              // Manual Weather Mode
              <View>
                <View style={styles.tempRow}>
                  <Text style={styles.tempDisplay}>{tempC}°C</Text>
                  <View style={styles.tempButtonsRow}>
                    {[-5, 0, 5, 10, 15, 20, 25, 30, 35, 40].map((temp) => (
                      <Pressable
                        key={temp}
                        style={[
                          styles.tempButtonCompact,
                          tempC === temp && styles.tempButtonSelected,
                        ]}
                        onPress={() => setTempC(temp)}
                      >
                        <Text
                          style={[
                            styles.tempButtonTextCompact,
                            tempC === temp && styles.tempButtonTextSelected,
                          ]}
                        >
                          {temp}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
                <View style={styles.weatherConditionsRow}>
                  {(["clear", "cloudy", "rain", "wind", "snow"] as WeatherCondition[]).map((cond) => {
                    const icons: Record<WeatherCondition, string> = {
                      clear: "☀️",
                      cloudy: "☁️",
                      rain: "🌧️",
                      wind: "💨",
                      snow: "❄️",
                    };
                    return (
                      <Pressable
                        key={cond}
                        style={[styles.weatherChip, condition === cond && styles.chipSelected]}
                        onPress={() => setCondition(cond)}
                      >
                        <Text
                          style={[
                            styles.weatherChipText,
                            condition === cond && styles.chipTextSelected,
                          ]}
                        >
                          {icons[cond]} {cond.charAt(0).toUpperCase() + cond.slice(1)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
          </View>

          {/* Occasion Row */}
          <View style={styles.controlRow}>
            <Text style={styles.controlLabel}>Occasion</Text>
            <View style={styles.chipContainerCompactCentered}>
              {(["casual", "uni", "smart"] as Occasion[]).map((occ) => (
                <Pressable
                  key={occ}
                  style={[styles.chipCompact, occasion === occ && styles.chipSelected]}
                  onPress={() => setOccasion(occ)}
                >
                  <Text
                    style={[
                      styles.chipTextCompact,
                      occasion === occ && styles.chipTextSelected,
                    ]}
                  >
                    {occ.charAt(0).toUpperCase() + occ.slice(1)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        {/* Generated Outfit */}
        {currentOutfit ? (
          <View style={styles.outfitSection}>
            <View style={styles.outfitHeader}>
              <Text style={styles.sectionTitle}>Your Outfit</Text>
              <Text style={styles.reasonTextCompact}>{outfitReason}</Text>
            </View>

            <View style={styles.outfitGrid}>
              <OutfitCard item={currentOutfit.top} label="Top" />
              <OutfitCard item={currentOutfit.bottom} label="Bottom" />
              <OutfitCard item={currentOutfit.shoes} label="Shoes" />
              {currentOutfit.outerwear && (
                <OutfitCard item={currentOutfit.outerwear} label="Outerwear" />
              )}
            </View>

            <View style={styles.buttonRow}>
              <Pressable
                style={[styles.actionButton, styles.regenerateButton]}
                onPress={handleRegenerate}
              >
                <Text style={styles.actionButtonText}>Regenerate</Text>
              </Pressable>
              <Pressable
                style={[styles.actionButton, styles.saveButton, saving && styles.buttonDisabled]}
                onPress={handleSave}
                disabled={saving}
              >
                <Text style={styles.actionButtonText}>{saving ? "Saving..." : "Save"}</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.errorSection}>
            <Text style={styles.errorText}>{outfitReason || "Cannot generate outfit"}</Text>
          </View>
        )}

        {/* Drippy entry */}
        <Pressable
          style={styles.drippyButton}
          onPress={() => setDrippyModalVisible(true)}
        >
          <Text style={styles.drippyButtonText}>Drippy, help my fit</Text>
        </Pressable>
    </ScrollView>
  );

  return (
    <View style={styles.container}>
      {/* Horizontal Pager */}
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(event) => {
          const page = Math.round(event.nativeEvent.contentOffset.x / width);
          setCurrentPage(page);
        }}
        style={styles.pager}
      >
        {/* Page 1: Home Content */}
        <View style={[styles.page, { width }]}>
          {renderHomeContent()}
        </View>

        {/* Page 2: Extras */}
        <View style={[styles.page, { width }]}>
          <ExtrasScreen />
        </View>
      </ScrollView>

      {/* Page Indicator */}
      <View style={styles.pageIndicator}>
        <View style={[styles.dot, currentPage === 0 && styles.dotActive]} />
        <View style={[styles.dot, currentPage === 1 && styles.dotActive]} />
      </View>

      {/* Drippy Modal */}
      <DrippyModal
        visible={drippyModalVisible}
        onClose={() => setDrippyModalVisible(false)}
        wardrobeSummary={items.filter((i) => i.isActive).map(toWardrobeSummary)}
        wardrobeItems={items.filter((i) => i.isActive)}
        outfit={
          currentOutfit
            ? {
                topId: currentOutfit.top.id,
                bottomId: currentOutfit.bottom.id,
                shoesId: currentOutfit.shoes.id,
                outerwearId: currentOutfit.outerwear?.id,
              }
            : buildOutfitFromWardrobe(items)
        }
        weather={{ tempC, condition }}
        occasion={occasion}
      />

      {/* Fixed Bottom Navigation */}
      <View style={styles.bottomNav}>
        <Pressable
          style={styles.bottomNavButton}
          onPress={() => navigation.navigate("SavedOutfits")}
        >
          <Text style={styles.bottomNavText}>📚 Saved</Text>
        </Pressable>
        <Pressable
          style={styles.bottomNavButton}
          onPress={() => navigation.navigate("Wardrobe")}
        >
          <Text style={styles.bottomNavText}>👔 Wardrobe</Text>
        </Pressable>
        <Pressable
          style={styles.bottomNavButton}
          onPress={() => navigation.navigate("AddClothes")}
        >
          <Text style={styles.bottomNavText}>➕ Add</Text>
        </Pressable>
      </View>
    </View>
  );
}

function OutfitCard({ item, label }: { item: WardrobeItem; label: string }) {
  return (
    <View style={styles.card}>
      {item.imageUrl ? (
        <Image source={{ uri: item.imageUrl }} style={styles.cardImage} />
      ) : (
        <View style={styles.cardPlaceholder}>
          <Text style={styles.cardPlaceholderText}>No image</Text>
        </View>
      )}
      <Text style={styles.cardLabel}>{label}</Text>
      <Text style={styles.cardDetails}>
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
  pager: {
    flex: 1,
  },
  page: {
    flex: 1,
  },
  pageScrollView: {
    flex: 1,
  },
  pageIndicator: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 12,
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#CCCCCC",
  },
  dotActive: {
    backgroundColor: "#007AFF",
    width: 24,
  },
  contentContainer: {
    padding: 20,
    paddingBottom: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: "700",
    marginBottom: 20,
  },
  subtitle: {
    fontSize: 16,
    color: "#666",
    marginBottom: 20,
  },
  // Compact Controls Section
  controlsSection: {
    backgroundColor: "#F8F8F8",
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  controlRow: {
    marginBottom: 12,
  },
  controlLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
  },
  weatherHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    flexWrap: "wrap",
  },
  toggleButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#E5E5E5",
  },
  toggleButtonActive: {
    backgroundColor: "#007AFF",
  },
  toggleButtonText: {
    fontSize: 12,
    color: "#333",
    fontWeight: "600",
  },
  toggleButtonTextActive: {
    color: "#FFFFFF",
  },
  liveWeatherInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
    flexWrap: "wrap",
  },
  currentConditionText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },
  locationText: {
    fontSize: 12,
    color: "#666",
  },
  loadingText: {
    fontSize: 12,
    color: "#007AFF",
    fontStyle: "italic",
  },
  refreshButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: "#007AFF",
    alignItems: "center",
    marginTop: 8,
  },
  refreshButtonText: {
    fontSize: 13,
    color: "#FFFFFF",
    fontWeight: "600",
  },
  tempRow: {
    marginBottom: 12,
  },
  tempDisplay: {
    fontSize: 18,
    fontWeight: "600",
    color: "#007AFF",
    marginBottom: 8,
  },
  tempButtonsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  weatherConditionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  tempButtonCompact: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: "#E5E5E5",
  },
  tempButtonSelected: {
    backgroundColor: "#007AFF",
  },
  tempButtonTextCompact: {
    fontSize: 12,
    color: "#333",
    fontWeight: "500",
  },
  tempButtonTextSelected: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  chipContainerCompact: {
    flexDirection: "row",
    gap: 8,
    marginLeft: "auto",
  },
  chipContainerCompactCentered: {
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
  },
  chipCompact: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: "#E5E5E5",
  },
  chipSelected: {
    backgroundColor: "#007AFF",
  },
  chipTextCompact: {
    fontSize: 12,
    color: "#333",
    fontWeight: "500",
  },
  chipTextSelected: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  weatherChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#E5E5E5",
  },
  weatherChipText: {
    fontSize: 13,
    color: "#333",
    fontWeight: "500",
  },
  // Outfit Section
  outfitSection: {
    marginBottom: 24,
  },
  outfitHeader: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "600",
    marginBottom: 4,
  },
  reasonTextCompact: {
    fontSize: 13,
    color: "#666",
    fontStyle: "italic",
  },
  outfitGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 16,
  },
  card: {
    width: "47%",
    backgroundColor: "#F5F5F5",
    borderRadius: 10,
    padding: 10,
    alignItems: "center",
  },
  cardImage: {
    width: "100%",
    height: 130,
    borderRadius: 8,
    backgroundColor: "#E5E5E5",
  },
  cardPlaceholder: {
    width: "100%",
    height: 130,
    borderRadius: 8,
    backgroundColor: "#E5E5E5",
    justifyContent: "center",
    alignItems: "center",
  },
  cardPlaceholderText: {
    fontSize: 12,
    color: "#999",
  },
  cardLabel: {
    fontSize: 14,
    fontWeight: "600",
    marginTop: 8,
    color: "#333",
  },
  cardDetails: {
    fontSize: 12,
    color: "#666",
    marginTop: 4,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 12,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  regenerateButton: {
    backgroundColor: "#34C759",
  },
  saveButton: {
    backgroundColor: "#007AFF",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  actionButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  // Fixed Bottom Navigation
  bottomNav: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#E5E5E5",
    backgroundColor: "#FFFFFF",
    paddingVertical: 12,
    paddingHorizontal: 8,
    paddingBottom: 20,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: -2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  bottomNavButton: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
  },
  bottomNavText: {
    fontSize: 13,
    color: "#333",
    fontWeight: "500",
  },
  drippyButton: {
    marginTop: 8,
    marginBottom: 24,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 14,
    backgroundColor: "#1C1C1E",
    alignItems: "center",
    alignSelf: "center",
  },
  drippyButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  drippyButtonSecondary: {
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: "#1C1C1E",
    alignItems: "center",
  },
  // Error Section
  errorSection: {
    padding: 16,
    backgroundColor: "#FFF3F3",
    borderRadius: 10,
    marginBottom: 20,
  },
  errorText: {
    fontSize: 14,
    color: "#FF3B30",
    textAlign: "center",
  },
  // Legacy styles (for CTA screen)
  section: {
    marginBottom: 24,
  },
  requirementText: {
    fontSize: 14,
    color: "#666",
    marginTop: 8,
    marginBottom: 4,
  },
  countText: {
    fontSize: 12,
    color: "#999",
    marginBottom: 16,
  },
  button: {
    backgroundColor: "#007AFF",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
});
