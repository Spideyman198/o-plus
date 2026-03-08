import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useWeatherContext } from "../contexts/WeatherContext";
import { useWardrobeItems } from "../hooks/useWardrobeItems";
import { Occasion } from "../logic/outfitGenerator";
import { WardrobeItem } from "../models/wardrobe";
import {
  getOutfitAdvice,
  GetOutfitAdviceOutfit,
  GetOutfitAdviceOutput,
  Occasion as DrippyOccasion,
  WardrobeSummaryItem,
} from "../services/drippyService";

type RootStackParamList = {
  Home: undefined;
  Drippy: {
    weather: { tempC: number; condition: string };
    occasion: Occasion;
    outfit: GetOutfitAdviceOutfit | null;
  };
  AddClothes: undefined;
  Wardrobe: undefined;
  SavedOutfits: undefined;
};

type DrippyRouteProp = RouteProp<RootStackParamList, "Drippy">;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

function toWardrobeSummaryItem(item: WardrobeItem): WardrobeSummaryItem {
  return {
    id: item.id,
    type: item.type,
    colorPrimary: item.colorPrimary,
    pattern: item.pattern,
    formality: item.formality,
    warmth: item.warmth,
  };
}

/**
 * Build a valid outfit from wardrobe (first top, bottom, shoes; optional outerwear).
 * Returns null if we don't have at least one top, one bottom, one shoes.
 */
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

export default function DrippyScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<DrippyRouteProp>();
  const { occasion } = useWeatherContext();
  const { items } = useWardrobeItems();
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<GetOutfitAdviceOutput | null>(null);
  const [error, setError] = useState<string | null>(null);

  const params = route.params;
  const weather = params?.weather ?? { tempC: 20, condition: "clear" as const };
  const occasionParam = (params?.occasion ?? occasion) as DrippyOccasion;
  const outfitParam = params?.outfit ?? null;

  const handleSubmit = useCallback(async () => {
    const activeItems = items.filter((i) => i.isActive);
    const outfit = outfitParam ?? buildOutfitFromWardrobe(activeItems);
    if (!outfit) {
      setError("Add at least one top, bottom, and pair of shoes to get advice.");
      return;
    }
    const wardrobeSummary = activeItems.map(toWardrobeSummaryItem);
    if (wardrobeSummary.length === 0) {
      setError("Your wardrobe is empty. Add some clothes first.");
      return;
    }
    setError(null);
    setResponse(null);
    setLoading(true);
    try {
      const result = await getOutfitAdvice({
        weather: { tempC: weather.tempC, condition: weather.condition as "clear" | "cloudy" | "rain" | "wind" | "snow" },
        occasion: occasionParam,
        outfit,
        wardrobeSummary,
      });
      setResponse(result);
    } catch (err) {
      const message = err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : String(err);
      const code = (err as { code?: string })?.code ?? "";
      console.error("Drippy request failed:", { code, message, err });

      if (message.includes("resource-exhausted") || message.includes("daily limit")) {
        setError("You've hit the daily limit for Drippy. Try again tomorrow.");
      } else if (message.includes("unauthenticated") || code === "functions/unauthenticated") {
        setError("Please sign in and try again.");
      } else if (code === "functions/not-found") {
        setError("Drippy isn't deployed yet. From your project root run: firebase deploy --only functions (see FUNCTIONS_DEPLOY.md).");
      } else if (code === "functions/unavailable" || message.includes("unavailable") || message.includes("connection")) {
        setError("Drippy isn't reachable right now. Check your connection. If you just set up Drippy, make sure you've deployed the Cloud Functions (see FUNCTIONS_DEPLOY.md).");
      } else if (code === "functions/internal" || code === "functions/unknown") {
        setError("Something went wrong on our end. Try again in a bit, or check that OPENAI_API_KEY is set in Firebase (FUNCTIONS_DEPLOY.md).");
      } else if (code === "functions/failed-precondition") {
        setError("Drippy isn't set up yet. Deploy Cloud Functions and set OPENAI_API_KEY (see FUNCTIONS_DEPLOY.md).");
      } else {
        setError("Something went wrong. Check your connection and try again. If it keeps failing, check the app logs for details.");
      }
    } finally {
      setLoading(false);
    }
  }, [items, outfitParam, weather, occasionParam]);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 80 : 0}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.intro}>Yo, I'm Drippy 😎 Let's upgrade your fit.</Text>
        <TextInput
          style={styles.input}
          placeholder="What should I wear today?"
          placeholderTextColor="#999"
          value={question}
          onChangeText={setQuestion}
          editable={!loading}
          multiline
        />
        <Pressable
          style={[styles.submitButton, loading && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFF" size="small" />
          ) : (
            <Text style={styles.submitButtonText}>Ask Drippy</Text>
          )}
        </Pressable>

        {error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {response ? (
          <View style={styles.responseSection}>
            <Text style={styles.responseSectionTitle}>Drippy says</Text>
            {response.adviceBullets.map((bullet, i) => (
              <View key={`advice-${i}`} style={styles.bubble}>
                <Text style={styles.bubbleText}>{bullet}</Text>
              </View>
            ))}
            {response.suggestedSwaps.length > 0 ? (
              <>
                <Text style={styles.swapsTitle}>Suggested swaps</Text>
                {response.suggestedSwaps.map((swap, i) => (
                  <View key={`swap-${i}`} style={styles.swapCard}>
                    <Text style={styles.swapReason}>{swap.reason}</Text>
                    <Text style={styles.swapIds}>
                      Swap item {swap.replaceId} → {swap.withId}
                    </Text>
                  </View>
                ))}
              </>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  intro: {
    fontSize: 20,
    fontWeight: "600",
    color: "#333",
    marginBottom: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: "#333",
    minHeight: 80,
    textAlignVertical: "top",
    marginBottom: 16,
  },
  submitButton: {
    backgroundColor: "#007AFF",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    marginBottom: 24,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  errorCard: {
    backgroundColor: "#FFF5F5",
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#FFE0E0",
  },
  errorText: {
    fontSize: 14,
    color: "#C00",
  },
  responseSection: {
    marginTop: 8,
  },
  responseSectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 12,
  },
  bubble: {
    alignSelf: "flex-start",
    maxWidth: "90%",
    backgroundColor: "#F0F4FF",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 10,
    borderTopLeftRadius: 4,
  },
  bubbleText: {
    fontSize: 15,
    color: "#333",
    lineHeight: 22,
  },
  swapsTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
    marginTop: 16,
    marginBottom: 8,
  },
  swapCard: {
    backgroundColor: "#F8F8F8",
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: "#007AFF",
  },
  swapReason: {
    fontSize: 14,
    color: "#333",
    marginBottom: 4,
  },
  swapIds: {
    fontSize: 12,
    color: "#666",
  },
});
