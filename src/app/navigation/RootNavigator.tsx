import { createNativeStackNavigator } from "@react-navigation/native-stack";
import AddClothesScreen from "../../screens/AddClothesScreen";
import DrippyScreen from "../../screens/DrippyScreen";
import HomeScreen from "../../screens/HomeScreen";
import WardrobeScreen from "../../screens/WardrobeScreen";
import SavedOutfitsScreen from "../../screens/SavedOutfitsScreen";
import type { GetOutfitAdviceOutfit } from "../../services/drippyService";
import type { Occasion } from "../../logic/outfitGenerator";

export type RootStackParamList = {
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

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="Home"
        component={HomeScreen}
        options={{ title: "O+" }}
      />
      <Stack.Screen
        name="AddClothes"
        component={AddClothesScreen}
        options={{ title: "Add Clothes" }}
      />
      <Stack.Screen
        name="Wardrobe"
        component={WardrobeScreen}
        options={{ title: "Wardrobe" }}
      />
      <Stack.Screen
        name="SavedOutfits"
        component={SavedOutfitsScreen}
        options={{ title: "Saved Outfits" }}
      />
      <Stack.Screen
        name="Drippy"
        component={DrippyScreen}
        options={{ title: "Drippy" }}
      />
    </Stack.Navigator>
  );
}
