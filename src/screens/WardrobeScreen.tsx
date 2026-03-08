import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useWardrobeItems } from "../hooks/useWardrobeItems";
import { ColorPrimary, Pattern, WardrobeItem, WardrobeItemType } from "../models/wardrobe";
import { getUid } from "../services/authService";
import {
  softDeleteWardrobeItem,
  updateWardrobeItem,
} from "../services/wardrobeService";

export default function WardrobeScreen() {
  const { items, loading: wardrobeLoading } = useWardrobeItems();
  const [editingItem, setEditingItem] = useState<WardrobeItem | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editType, setEditType] = useState<WardrobeItemType | null>(null);
  const [editColor, setEditColor] = useState<ColorPrimary | null>(null);
  const [editPattern, setEditPattern] = useState<Pattern | null>(null);
  const [editFormality, setEditFormality] = useState(3);
  const [editWarmth, setEditWarmth] = useState(3);

  const types: WardrobeItemType[] = ["top", "bottom", "shoes", "outerwear", "accessory"];
  const colors: ColorPrimary[] = [
    "black",
    "white",
    "grey",
    "navy",
    "beige",
    "brown",
    "blue",
    "green",
    "red",
    "yellow",
    "purple",
    "pink",
  ];
  const patterns: Pattern[] = ["solid", "graphic", "striped", "plaid", "other"];

  const handleEdit = (item: WardrobeItem) => {
    setEditingItem(item);
    setSaveError(null);
    setEditType(item.type);
    setEditColor(item.colorPrimary);
    setEditPattern(item.pattern);
    setEditFormality(item.formality);
    setEditWarmth(item.warmth);
  };

  const handleSaveEdit = async () => {
    if (!editingItem || !editType || !editColor || !editPattern) {
      return;
    }

    const uid = getUid();
    if (!uid) {
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      await updateWardrobeItem(uid, editingItem.id, {
        type: editType,
        colorPrimary: editColor,
        pattern: editPattern,
        formality: editFormality,
        warmth: editWarmth,
      });
      setEditingItem(null);
      // Items will update automatically via subscription
    } catch (error) {
      console.error("❌ Error updating item:", error);
      const msg =
        error && typeof error === "object" && "message" in error
          ? String((error as { message: unknown }).message)
          : "Failed to save. Please try again.";
      setSaveError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (itemId: string) => {
    const uid = getUid();
    if (!uid) {
      return;
    }

    try {
      await softDeleteWardrobeItem(uid, itemId);
      // Items will update automatically via subscription
    } catch (error) {
      console.error("❌ Error deleting item:", error);
    }
  };

  const countsByType = items.reduce(
    (acc, item) => {
      acc[item.type] = (acc[item.type] || 0) + 1;
      return acc;
    },
    { top: 0, bottom: 0, shoes: 0, outerwear: 0, accessory: 0, hats: 0 } as Record<string, number>
  );

  const renderItem = ({ item }: { item: WardrobeItem }) => (
    <View style={styles.itemRow}>
      <Pressable style={styles.itemContent} onPress={() => handleEdit(item)}>
        {item.imageUrl && (
          <Image source={{ uri: item.imageUrl }} style={styles.itemThumbnail} />
        )}
        <Text style={styles.itemText}>
          {item.type} • {item.colorPrimary} • {item.pattern} • F{item.formality} W{item.warmth}
        </Text>
      </Pressable>
      <View style={styles.itemActions}>
        <Pressable
          style={styles.editButton}
          onPress={() => handleEdit(item)}
        >
          <Text style={styles.editButtonText}>Edit</Text>
        </Pressable>
        <Pressable
          style={styles.deleteButton}
          onPress={() => handleDelete(item.id)}
        >
          <Text style={styles.deleteButtonText}>Delete</Text>
        </Pressable>
      </View>
    </View>
  );

  if (wardrobeLoading) {
    return (
      <View style={[styles.container, styles.loadingCenter]}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading wardrobe...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.countsContainer}>
        <Text style={styles.countText}>Total: {items.length}</Text>
        <Text style={styles.countText}>Tops: {countsByType.top}</Text>
        <Text style={styles.countText}>Bottoms: {countsByType.bottom}</Text>
        <Text style={styles.countText}>Shoes: {countsByType.shoes}</Text>
        <Text style={styles.countText}>Outerwear: {countsByType.outerwear}</Text>
        <Text style={styles.countText}>Accessories: {countsByType.accessory}</Text>
        <Text style={styles.countText}>Hats: {countsByType.hats}</Text>
      </View>

      <FlatList
        data={items}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={<Text style={styles.emptyText}>No items yet</Text>}
      />

      <Modal
        visible={editingItem !== null}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
                setEditingItem(null);
                setSaveError(null);
              }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Edit Item</Text>
            <ScrollView>

            <View style={styles.section}>
              <Text style={styles.label}>Type</Text>
              <View style={styles.chipContainer}>
                {types.map((t) => (
                  <Pressable
                    key={t}
                    style={[
                      styles.chip,
                      editType === t && styles.chipSelected,
                    ]}
                    onPress={() => setEditType(t)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        editType === t && styles.chipTextSelected,
                      ]}
                    >
                      {t}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.label}>Color</Text>
              <View style={styles.chipContainer}>
                {colors.map((c) => (
                  <Pressable
                    key={c}
                    style={[
                      styles.chip,
                      editColor === c && styles.chipSelected,
                    ]}
                    onPress={() => setEditColor(c)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        editColor === c && styles.chipTextSelected,
                      ]}
                    >
                      {c}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.label}>Pattern</Text>
              <View style={styles.chipContainer}>
                {patterns.map((p) => (
                  <Pressable
                    key={p}
                    style={[
                      styles.chip,
                      editPattern === p && styles.chipSelected,
                    ]}
                    onPress={() => setEditPattern(p)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        editPattern === p && styles.chipTextSelected,
                      ]}
                    >
                      {p}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.label}>Formality: {editFormality}</Text>
              <View style={styles.sliderContainer}>
                {[1, 2, 3, 4, 5].map((val) => (
                  <Pressable
                    key={val}
                    style={[
                      styles.sliderButton,
                      editFormality === val && styles.sliderButtonSelected,
                    ]}
                    onPress={() => setEditFormality(val)}
                  >
                    <Text
                      style={[
                        styles.sliderButtonText,
                        editFormality === val && styles.sliderButtonTextSelected,
                      ]}
                    >
                      {val}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.label}>Warmth: {editWarmth}</Text>
              <View style={styles.sliderContainer}>
                {[1, 2, 3, 4, 5].map((val) => (
                  <Pressable
                    key={val}
                    style={[
                      styles.sliderButton,
                      editWarmth === val && styles.sliderButtonSelected,
                    ]}
                    onPress={() => setEditWarmth(val)}
                  >
                    <Text
                      style={[
                        styles.sliderButtonText,
                        editWarmth === val && styles.sliderButtonTextSelected,
                      ]}
                    >
                      {val}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            </ScrollView>

            {saveError && (
              <Text style={styles.saveErrorText}>{saveError}</Text>
            )}

            <View style={styles.modalButtons}>
              <Pressable
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => {
                  setEditingItem(null);
                  setSaveError(null);
                }}
              >
                <Text style={[styles.modalButtonText, styles.cancelButtonText]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalButton, styles.saveButton, saving && styles.buttonDisabled]}
                onPress={handleSaveEdit}
                disabled={saving}
              >
                <Text style={[styles.modalButtonText, styles.saveButtonText]}>
                  {saving ? "Saving..." : "Save"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  loadingCenter: {
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    color: "#666",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  saveErrorText: {
    fontSize: 14,
    color: "#FF3B30",
    marginTop: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: "600",
    marginBottom: 16,
  },
  countsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 16,
  },
  countText: {
    fontSize: 14,
    color: "#666",
  },
  emptyText: {
    fontSize: 14,
    color: "#999",
    textAlign: "center",
    marginTop: 40,
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5E5",
  },
  itemContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  itemThumbnail: {
    width: 50,
    height: 50,
    borderRadius: 4,
  },
  itemText: {
    fontSize: 14,
    flex: 1,
  },
  itemActions: {
    flexDirection: "row",
    gap: 8,
  },
  editButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "#007AFF",
    borderRadius: 6,
  },
  editButtonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
  deleteButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "#FF3B30",
    borderRadius: 6,
  },
  deleteButtonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 20,
    width: "90%",
    maxHeight: "80%",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "600",
    marginBottom: 20,
  },
  section: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
  },
  chipContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: "#E5E5E5",
    marginRight: 8,
    marginBottom: 8,
  },
  chipSelected: {
    backgroundColor: "#007AFF",
  },
  chipText: {
    fontSize: 12,
    color: "#333",
  },
  chipTextSelected: {
    color: "#FFFFFF",
  },
  sliderContainer: {
    flexDirection: "row",
    gap: 8,
  },
  sliderButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 6,
    backgroundColor: "#E5E5E5",
    alignItems: "center",
  },
  sliderButtonSelected: {
    backgroundColor: "#007AFF",
  },
  sliderButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
  },
  sliderButtonTextSelected: {
    color: "#FFFFFF",
  },
  modalButtons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  cancelButton: {
    backgroundColor: "#E5E5E5",
  },
  saveButton: {
    backgroundColor: "#007AFF",
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: "600",
  },
  cancelButtonText: {
    color: "#333",
  },
  saveButtonText: {
    color: "#FFFFFF",
  },
});
