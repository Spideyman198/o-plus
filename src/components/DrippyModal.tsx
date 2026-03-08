import { useEffect, useState } from "react";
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
  chatWithDrippy,
  toMinimalWardrobeSummary,
  type ChatWithDrippyOutput,
  type SuggestedOutfit,
  type WardrobeSummaryItem,
} from "../services/aiService";
import type { WardrobeItem } from "../models/wardrobe";

function TypingIndicator() {
  const [dots, setDots] = useState(".");
  useEffect(() => {
    const id = setInterval(() => {
      setDots((d) => (d.length >= 3 ? "." : d + "."));
    }, 400);
    return () => clearInterval(id);
  }, []);
  return (
    <View style={typingStyles.container}>
      <Text style={typingStyles.text}>Drippy's cooking{dots}</Text>
      <ActivityIndicator size="small" color="#666" style={typingStyles.spinner} />
    </View>
  );
}

const typingStyles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 16,
    backgroundColor: "#F8F8F8",
    borderRadius: 14,
    marginBottom: 16,
  },
  text: {
    fontSize: 15,
    color: "#666",
    fontStyle: "italic",
  },
  spinner: {
    marginLeft: 4,
  },
});

const QUICK_CHIPS = [
  "Date night",
  "Fancy dinner",
  "Beach day",
  "University fit",
  "Improve this outfit",
] as const;

function OutfitItemCard({
  item,
  id,
  label,
}: {
  item: WardrobeItem | undefined;
  id: string;
  label: string;
}) {
  return (
    <View style={outfitCardStyles.card}>
      {item?.imageUrl ? (
        <Image source={{ uri: item.imageUrl }} style={outfitCardStyles.image} />
      ) : (
        <View style={outfitCardStyles.placeholder}>
          <Text style={outfitCardStyles.placeholderText}>
            {item ? `${item.colorPrimary} ${item.pattern}` : id}
          </Text>
        </View>
      )}
      <Text style={outfitCardStyles.label}>{label}</Text>
      {item && (
        <Text style={outfitCardStyles.details}>
          {item.colorPrimary} • {item.pattern}
        </Text>
      )}
    </View>
  );
}

const outfitCardStyles = StyleSheet.create({
  card: {
    width: 72,
    alignItems: "center",
  },
  image: {
    width: 72,
    height: 72,
    borderRadius: 10,
    backgroundColor: "#E5E5E5",
  },
  placeholder: {
    width: 72,
    height: 72,
    borderRadius: 10,
    backgroundColor: "#E5E5E5",
    justifyContent: "center",
    alignItems: "center",
  },
  placeholderText: {
    fontSize: 10,
    color: "#666",
    textAlign: "center",
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1C1C1E",
    marginTop: 6,
  },
  details: {
    fontSize: 10,
    color: "#666",
    marginTop: 2,
  },
});

export interface DrippyModalProps {
  visible: boolean;
  onClose: () => void;
  wardrobeSummary: WardrobeSummaryItem[];
  wardrobeItems: WardrobeItem[];
}

export default function DrippyModal({
  visible,
  onClose,
  wardrobeSummary,
  wardrobeItems,
}: DrippyModalProps) {
  const getItemById = (id: string): WardrobeItem | undefined =>
    wardrobeItems.find((i) => i.id === id);

  const [userText, setUserText] = useState("");
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<ChatWithDrippyOutput | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canSend = wardrobeSummary.length > 0 && !loading;

  const handleChipPress = (chip: string) => {
    setUserText(chip);
    setError(null);
  };

  const handleSend = async () => {
    if (wardrobeSummary.length === 0 || loading) return;

    const trimmed = userText.trim();
    setLoading(true);
    setError(null);
    setResponse(null);

    try {
      const result = await chatWithDrippy({
        message: trimmed || "Help me with a fit",
        wardrobeSummary: toMinimalWardrobeSummary(wardrobeSummary),
      });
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

  const renderSuggestedOutfit = (outfit: SuggestedOutfit) => {
    const slots = [
      { id: outfit.topId, label: "Top" },
      { id: outfit.bottomId, label: "Bottom" },
      { id: outfit.shoesId, label: "Shoes" },
      ...(outfit.outerwearId ? [{ id: outfit.outerwearId, label: "Outerwear" }] : []),
    ].filter((s) => s.id);

    if (slots.length === 0) return null;

    return (
      <View style={styles.outfitSection}>
        <Text style={styles.outfitSectionTitle}>Drippy's fit for you</Text>
        <View style={styles.outfitCardsRow}>
          {slots.map(({ id, label }) => (
            <OutfitItemCard
              key={id}
              item={getItemById(id)}
              id={id}
              label={label}
            />
          ))}
        </View>
      </View>
    );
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

              {loading && <TypingIndicator />}

              {error && (
                <View style={styles.errorCard}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              {response && !loading && (
                <View style={styles.responseCard}>
                  <Text style={styles.replyText}>{response.reply}</Text>
                  {response.suggestedOutfit &&
                    renderSuggestedOutfit(response.suggestedOutfit)}
                </View>
              )}

              {wardrobeSummary.length === 0 && (
                <View style={styles.hintCard}>
                  <Text style={styles.hintText}>
                    Add clothes to your wardrobe to chat with Drippy.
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
  replyText: {
    fontSize: 15,
    color: "#333",
    lineHeight: 22,
    marginBottom: 12,
  },
  outfitSection: {
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E5E5",
  },
  outfitSectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1C1C1E",
    marginBottom: 12,
  },
  outfitCardsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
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
