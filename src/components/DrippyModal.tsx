import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  getOutfitAdvice,
  type GetOutfitAdviceInput,
  type GetOutfitAdviceOutput,
  type GetOutfitAdviceOutfit,
  type Occasion,
  type WardrobeSummaryItem,
} from "../services/aiService";
import type { WardrobeItem } from "../models/wardrobe";

const QUICK_CHIPS = [
  "Date night",
  "Fancy dinner",
  "Beach day",
  "University fit",
  "Improve this outfit",
] as const;

function SwapItemCard({
  item,
  id,
}: {
  item: WardrobeItem | undefined;
  id: string;
}) {
  return (
    <View style={swapItemStyles.card}>
      {item?.imageUrl ? (
        <Image source={{ uri: item.imageUrl }} style={swapItemStyles.image} />
      ) : (
        <View style={swapItemStyles.placeholder}>
          <Text style={swapItemStyles.placeholderText}>
            {item ? `${item.colorPrimary} ${item.pattern}` : id}
          </Text>
        </View>
      )}
    </View>
  );
}

const swapItemStyles = StyleSheet.create({
  card: {
    width: 56,
    height: 56,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: "#E5E5E5",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  placeholder: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  placeholderText: {
    fontSize: 10,
    color: "#666",
    textAlign: "center",
  },
});

export interface DrippyModalProps {
  visible: boolean;
  onClose: () => void;
  wardrobeSummary: WardrobeSummaryItem[];
  /** Full wardrobe items for looking up images by ID in suggested swaps */
  wardrobeItems: WardrobeItem[];
  outfit: GetOutfitAdviceOutfit | null;
  weather: { tempC: number; condition: string };
  occasion: Occasion;
}

export default function DrippyModal({
  visible,
  onClose,
  wardrobeSummary,
  wardrobeItems,
  outfit,
  weather,
  occasion,
}: DrippyModalProps) {
  const getItemById = (id: string): WardrobeItem | undefined =>
    wardrobeItems.find((i) => i.id === id);
  const [userText, setUserText] = useState("");
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<GetOutfitAdviceOutput | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canSend = outfit && wardrobeSummary.length > 0 && !loading;

  const handleChipPress = (chip: string) => {
    setUserText(chip);
    setError(null);
  };

  const handleSend = async () => {
    if (!outfit || wardrobeSummary.length === 0 || loading) return;

    const trimmed = userText.trim();
    setLoading(true);
    setError(null);
    setResponse(null);

    const input: GetOutfitAdviceInput = {
      weather: {
        tempC: weather.tempC,
        condition: weather.condition as "clear" | "cloudy" | "rain" | "wind" | "snow",
      },
      occasion,
      outfit,
      wardrobeSummary,
      ...(trimmed ? { userPrompt: trimmed } : {}),
    };

    try {
      const result = await getOutfitAdvice(input);
      setResponse(result);
    } catch (err) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : String(err);
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setUserText("");
    setResponse(null);
    setError(null);
    onClose();
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleClose}
    >
      <Pressable style={styles.overlay} onPress={handleClose}>
        <Pressable style={styles.panel} onPress={(e) => e.stopPropagation()}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={styles.keyboardView}
          >
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.title}>Drippy</Text>
              <Text style={styles.subtitle}>Your stylist, not your professor.</Text>
              <Pressable style={styles.closeButton} onPress={handleClose}>
                <Text style={styles.closeButtonText}>✕</Text>
              </Pressable>
            </View>

            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Quick chips */}
              <View style={styles.chipsRow}>
                {QUICK_CHIPS.map((chip) => (
                  <Pressable
                    key={chip}
                    style={[styles.chip, userText === chip && styles.chipSelected]}
                    onPress={() => handleChipPress(chip)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        userText === chip && styles.chipTextSelected,
                      ]}
                    >
                      {chip}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {/* Text input + Send */}
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  placeholder="Tell Drippy where you're going or what vibe you want"
                  placeholderTextColor="#999"
                  value={userText}
                  onChangeText={(t) => {
                    setUserText(t);
                    setError(null);
                  }}
                  editable={!loading}
                  multiline
                  maxLength={200}
                />
                <Pressable
                  style={[styles.sendButton, !canSend && styles.sendButtonDisabled]}
                  onPress={handleSend}
                  disabled={!canSend}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.sendButtonText}>Send</Text>
                  )}
                </Pressable>
              </View>

              {/* Error */}
              {error && (
                <View style={styles.errorCard}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              {/* Response */}
              {response && (
                <View style={styles.responseCard}>
                  {response.adviceBullets?.length > 0 && (
                    <View style={styles.section}>
                      <Text style={styles.sectionTitle}>Advice</Text>
                      {response.adviceBullets.map((bullet, i) => (
                        <View key={i} style={styles.bulletRow}>
                          <Text style={styles.bullet}>•</Text>
                          <Text style={styles.bulletText}>{bullet}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                  {response.suggestedSwaps?.length > 0 && (
                    <View style={styles.section}>
                      <Text style={styles.sectionTitle}>Suggested swaps</Text>
                      {response.suggestedSwaps.map((swap, i) => {
                        const replaceItem = getItemById(swap.replaceId);
                        const withItem = getItemById(swap.withId);
                        return (
                          <View key={i} style={styles.swapCard}>
                            <View style={styles.swapRow}>
                              <View style={styles.swapItemBlock}>
                                <Text style={styles.swapLabel}>Replace</Text>
                                <SwapItemCard item={replaceItem} id={swap.replaceId} />
                              </View>
                              <Text style={styles.swapArrow}>→</Text>
                              <View style={styles.swapItemBlock}>
                                <Text style={styles.swapLabel}>With</Text>
                                <SwapItemCard item={withItem} id={swap.withId} />
                              </View>
                            </View>
                            <Text style={styles.swapReason}>{swap.reason}</Text>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              )}

              {!outfit && (
                <View style={styles.hintCard}>
                  <Text style={styles.hintText}>
                    Add clothes and generate an outfit first to get Drippy's advice.
                  </Text>
                </View>
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  panel: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "85%",
  },
  keyboardView: {
    maxHeight: "85%",
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5E5",
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1C1C1E",
  },
  subtitle: {
    fontSize: 15,
    color: "#666",
    marginTop: 4,
  },
  closeButton: {
    position: "absolute",
    top: 16,
    right: 16,
    padding: 8,
  },
  closeButtonText: {
    fontSize: 18,
    color: "#666",
    fontWeight: "600",
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F0F0F0",
  },
  chipSelected: {
    backgroundColor: "#1C1C1E",
  },
  chipText: {
    fontSize: 14,
    color: "#333",
    fontWeight: "500",
  },
  chipTextSelected: {
    color: "#FFFFFF",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    marginBottom: 16,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 100,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#F5F5F5",
    fontSize: 15,
    color: "#1C1C1E",
  },
  sendButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#1C1C1E",
    justifyContent: "center",
    minHeight: 44,
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  sendButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  errorCard: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#FFF3F3",
    marginBottom: 16,
  },
  errorText: {
    fontSize: 14,
    color: "#FF3B30",
  },
  responseCard: {
    backgroundColor: "#F8F8F8",
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1C1C1E",
    marginBottom: 10,
  },
  bulletRow: {
    flexDirection: "row",
    marginBottom: 6,
  },
  bullet: {
    fontSize: 14,
    color: "#666",
    marginRight: 8,
  },
  bulletText: {
    flex: 1,
    fontSize: 14,
    color: "#333",
    lineHeight: 20,
  },
  swapCard: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    marginBottom: 12,
  },
  swapRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  swapItemBlock: {
    alignItems: "center",
  },
  swapLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#666",
    marginBottom: 6,
    textTransform: "uppercase",
  },
  swapArrow: {
    fontSize: 18,
    color: "#1C1C1E",
    fontWeight: "700",
    marginTop: 16,
  },
  swapReason: {
    fontSize: 13,
    color: "#666",
    marginTop: 10,
    lineHeight: 18,
  },
  hintCard: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#F0F0F0",
  },
  hintText: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
  },
});
