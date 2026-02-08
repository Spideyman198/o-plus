import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as FileSystem from "expo-file-system/legacy";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ColorPrimary, Pattern, WardrobeItem, WardrobeItemType } from "../models/wardrobe";
import { getUid } from "../services/authService";
import { uploadWardrobeImageViaRest } from "../services/storageUploadRest";
import { addWardrobeItem, updateWardrobeItem } from "../services/wardrobeService";

type RootStackParamList = {
  Home: undefined;
  AddClothes: undefined;
  Wardrobe: undefined;
};

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function AddClothesScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [type, setType] = useState<WardrobeItemType | null>(null);
  const [colorPrimary, setColorPrimary] = useState<ColorPrimary | null>(null);
  const [pattern, setPattern] = useState<Pattern | null>(null);
  const [formality, setFormality] = useState(3);
  const [warmth, setWarmth] = useState(3);
  const [saving, setSaving] = useState(false);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const types: WardrobeItemType[] = ["top", "bottom", "shoes", "outerwear", "accessory", "hats"];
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
    "orange",
  ];

  // Color mapping to hex values
  const getColorHex = (color: ColorPrimary): string => {
    const colorMap: Record<ColorPrimary, string> = {
      black: "#000000",
      white: "#FFFFFF",
      grey: "#808080",
      navy: "#000080",
      beige: "#F5F5DC",
      brown: "#8B4513",
      blue: "#0000FF",
      green: "#008000",
      red: "#FF0000",
      yellow: "#FFFF00",
      purple: "#800080",
      pink: "#FFC0CB",
      orange: "#FFA500",
    };
    return colorMap[color];
  };
  const patterns: Pattern[] = ["solid", "graphic", "striped", "plaid", "other"];

  const requestPermissions = async (): Promise<boolean> => {
    const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
    const { status: mediaStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (cameraStatus !== "granted" || mediaStatus !== "granted") {
      Alert.alert(
        "Permissions required",
        "Please grant camera and media library permissions to add photos."
      );
      return false;
    }
    return true;
  };

  const handleAddPhoto = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    Alert.alert(
      "Select Photo",
      "Choose an option",
      [
        { text: "Camera", onPress: () => pickImage("camera") },
        { text: "Gallery", onPress: () => pickImage("gallery") },
        { text: "Cancel", style: "cancel" },
      ]
    );
  };

  const pickImage = async (source: "camera" | "gallery") => {
    try {
      let result;
      if (source === "camera") {
        result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          quality: 1,
        });
      } else {
        result = await ImagePicker.launchImageLibraryAsync({
          allowsEditing: true,
          quality: 1,
        });
      }

      if (!result.canceled && result.assets[0]) {
        const originalUri = result.assets[0].uri;
        
        // Resize and compress image
        const manipulatedImage = await ImageManipulator.manipulateAsync(
          originalUri,
          [{ resize: { width: 1080 } }],
          { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
        );

        // Copy to documentDirectory so it's readable
        const fileName = `wardrobe_${Date.now()}.jpg`;
        const readableUri = `${FileSystem.documentDirectory}${fileName}`;
        await FileSystem.copyAsync({
          from: manipulatedImage.uri,
          to: readableUri,
        });

        setImageUri(readableUri);
        console.log("✅ Image selected, processed, and saved to readable location");
      }
    } catch (error) {
      console.error("❌ Error picking image:", error);
      Alert.alert("Error", "Failed to select image");
    }
  };

  const handleSave = async () => {
    if (!type || !colorPrimary || !pattern) {
      console.log("⚠️ Please fill all required fields");
      return;
    }

    const uid = getUid();
    if (!uid) {
      console.log("⚠️ No UID available");
      return;
    }

    setSaving(true);
    try {
      // Create item first (without imageUrl)
      const item: Omit<WardrobeItem, "id" | "createdAt"> = {
        type,
        colorPrimary,
        pattern,
        formality,
        warmth,
        isActive: true,
      };
      const itemId = await addWardrobeItem(uid, item);
      console.log("✅ Item created with ID:", itemId);

      // Upload image if selected
      if (imageUri) {
        setUploading(true);
        try {
          console.log("🚀 [AddClothesScreen] calling uploadWardrobeImageViaRest", {
            uid,
            itemId,
            imageUri,
          });
          const imageUrl = await uploadWardrobeImageViaRest(uid, itemId, imageUri);
          console.log("✅ [AddClothesScreen] Upload successful, URL:", imageUrl.substring(0, 60) + "...");
          await updateWardrobeItem(uid, itemId, { imageUrl });
          console.log("✅ [AddClothesScreen] Image uploaded and item updated");
        } catch (error: any) {
          console.error("❌ [AddClothesScreen] Error uploading image:", error);
          console.error("❌ [AddClothesScreen] Error details:", {
            message: error?.message,
            stack: error?.stack,
          });
          // Item is already saved, just show alert about upload failure
          Alert.alert(
            "Upload Failed",
            `Item saved but image upload failed: ${error?.message || "Unknown error"}\n\nYou can retry later by editing the item.`
          );
        } finally {
          setUploading(false);
        }
      }

      // Reset form and navigate
      setType(null);
      setColorPrimary(null);
      setPattern(null);
      setFormality(3);
      setWarmth(3);
      setImageUri(null);
      navigation.navigate("Wardrobe");
    } catch (error) {
      console.error("❌ Error saving item:", error);
      Alert.alert("Error", "Failed to save item");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.container}>

      <View style={styles.section}>
        <Text style={styles.label}>Type</Text>
        <View style={styles.chipContainer}>
          {types.map((t) => (
            <Pressable
              key={t}
              style={[
                styles.chip,
                type === t && styles.chipSelected,
              ]}
              onPress={() => setType(t)}
            >
              <Text
                style={[
                  styles.chipText,
                  type === t && styles.chipTextSelected,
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
        <View style={styles.colorContainer}>
          {colors.map((c) => (
            <Pressable
              key={c}
              style={[
                styles.colorSwatch,
                colorPrimary === c && styles.colorSwatchSelected,
              ]}
              onPress={() => setColorPrimary(c)}
            >
              <View
                style={[
                  styles.colorCircle,
                  { backgroundColor: getColorHex(c) },
                  (c === "white" || c === "beige") && styles.colorCircleBorder,
                ]}
              />
              {colorPrimary === c && (
                <View style={styles.colorCheckmark}>
                  <Text style={styles.colorCheckmarkText}>✓</Text>
                </View>
              )}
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
                pattern === p && styles.chipSelected,
              ]}
              onPress={() => setPattern(p)}
            >
              <Text
                style={[
                  styles.chipText,
                  pattern === p && styles.chipTextSelected,
                ]}
              >
                {p}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Formality: {formality}</Text>
        <View style={styles.sliderContainer}>
          {[1, 2, 3, 4, 5].map((val) => (
            <Pressable
              key={val}
              style={[
                styles.sliderButton,
                formality === val && styles.sliderButtonSelected,
              ]}
              onPress={() => setFormality(val)}
            >
              <Text
                style={[
                  styles.sliderButtonText,
                  formality === val && styles.sliderButtonTextSelected,
                ]}
              >
                {val}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Warmth: {warmth}</Text>
        <View style={styles.sliderContainer}>
          {[1, 2, 3, 4, 5].map((val) => (
            <Pressable
              key={val}
              style={[
                styles.sliderButton,
                warmth === val && styles.sliderButtonSelected,
              ]}
              onPress={() => setWarmth(val)}
            >
              <Text
                style={[
                  styles.sliderButtonText,
                  warmth === val && styles.sliderButtonTextSelected,
                ]}
              >
                {val}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Photo</Text>
        {imageUri ? (
          <View style={styles.imageContainer}>
            <Image source={{ uri: imageUri }} style={styles.previewImage} />
            <Pressable
              style={styles.removeImageButton}
              onPress={() => setImageUri(null)}
            >
              <Text style={styles.removeImageText}>Remove</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable style={styles.addPhotoButton} onPress={handleAddPhoto}>
            <Text style={styles.addPhotoText}>Add photo</Text>
          </Pressable>
        )}
      </View>

      {(saving || uploading) && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#007AFF" />
          <Text style={styles.loadingText}>
            {uploading ? "Uploading image..." : "Saving..."}
          </Text>
        </View>
      )}

      <Pressable
        style={[styles.saveButton, saving && styles.saveButtonDisabled]}
        onPress={handleSave}
        disabled={saving}
      >
        <Text style={styles.saveButtonText}>Save item</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: "600",
    marginBottom: 20,
  },
  section: {
    marginBottom: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 12,
  },
  chipContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: "#E5E5E5",
    marginRight: 8,
    marginBottom: 8,
  },
  chipSelected: {
    backgroundColor: "#007AFF",
  },
  chipText: {
    fontSize: 14,
    color: "#333",
  },
  chipTextSelected: {
    color: "#FFFFFF",
  },
  colorContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  colorSwatch: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  colorSwatchSelected: {
    borderWidth: 3,
    borderColor: "#007AFF",
    borderRadius: 28,
  },
  colorCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  colorCircleBorder: {
    borderWidth: 1,
    borderColor: "#CCCCCC",
  },
  colorCheckmark: {
    position: "absolute",
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#007AFF",
    justifyContent: "center",
    alignItems: "center",
    top: -2,
    right: -2,
  },
  colorCheckmarkText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "bold",
  },
  sliderContainer: {
    flexDirection: "row",
    gap: 8,
  },
  sliderButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: "#E5E5E5",
    alignItems: "center",
  },
  sliderButtonSelected: {
    backgroundColor: "#007AFF",
  },
  sliderButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },
  sliderButtonTextSelected: {
    color: "#FFFFFF",
  },
  saveButton: {
    backgroundColor: "#007AFF",
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 20,
    marginBottom: 40,
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  addPhotoButton: {
    backgroundColor: "#E5E5E5",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  addPhotoText: {
    fontSize: 14,
    color: "#333",
    fontWeight: "600",
  },
  imageContainer: {
    alignItems: "center",
  },
  previewImage: {
    width: 200,
    height: 200,
    borderRadius: 8,
    marginBottom: 8,
  },
  removeImageButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "#FF3B30",
    borderRadius: 6,
  },
  removeImageText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
  loadingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    gap: 8,
  },
  loadingText: {
    fontSize: 14,
    color: "#666",
  },
});
