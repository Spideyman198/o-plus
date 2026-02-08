export type WardrobeItemType = "top" | "bottom" | "shoes" | "outerwear" | "accessory" | "hats";

export type Pattern = "solid" | "graphic" | "striped" | "plaid" | "other";

export type ColorPrimary =
  | "black"
  | "white"
  | "grey"
  | "navy"
  | "beige"
  | "brown"
  | "blue"
  | "green"
  | "red"
  | "yellow"
  | "purple"
  | "pink"
  | "orange";

export interface WardrobeItem {
  id: string;
  type: WardrobeItemType;
  colorPrimary: ColorPrimary;
  pattern: Pattern;
  formality: number; // 1..5
  warmth: number; // 1..5
  imageUrl?: string;
  isActive: boolean;
  createdAt: number; // ms timestamp
}
