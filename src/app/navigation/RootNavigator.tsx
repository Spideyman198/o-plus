import { createNativeStackNavigator } from "@react-navigation/native-stack";
import AddClothesScreen from "../../screens/AddClothesScreen";
import HomeScreen from "../../screens/HomeScreen";
import WardrobeScreen from "../../screens/WardrobeScreen";

import SavedOutfitsScreen from "../../screens/SavedOutfitsScreen";

export type RootStackParamList = {
  Home: undefined;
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
    </Stack.Navigator>
  );
}
