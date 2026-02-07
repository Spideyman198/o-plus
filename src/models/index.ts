export enum WardrobeItemType {
  TOP = "top",
  BOTTOM = "bottom",
  DRESS = "dress",
  OUTERWEAR = "outerwear",
  SHOES = "shoes",
  ACCESSORY = "accessory",
}

export enum ColorPrimary {
  BLACK = "black",
  WHITE = "white",
  GRAY = "gray",
  BROWN = "brown",
  BEIGE = "beige",
  NAVY = "navy",
  BLUE = "blue",
  GREEN = "green",
  RED = "red",
  PINK = "pink",
  YELLOW = "yellow",
  ORANGE = "orange",
  PURPLE = "purple",
  MULTI = "multi",
}

export enum Pattern {
  SOLID = "solid",
  STRIPED = "striped",
  CHECKED = "checked",
  FLORAL = "floral",
  POLKA_DOT = "polka_dot",
  ABSTRACT = "abstract",
  PLAID = "plaid",
  OTHER = "other",
}

export interface WardrobeItem {
  id?: string;
  type: WardrobeItemType;
  colorPrimary: ColorPrimary;
  pattern: Pattern;
  formality: 1 | 2 | 3 | 4 | 5;
  warmth: 1 | 2 | 3 | 4 | 5;
  imageUrl: string;
  isActive: boolean;
  createdAt: Date;
}
