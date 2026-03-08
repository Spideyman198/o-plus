/**
 * Input/output types for AI callable functions.
 * Mirrors app types where needed; no OpenAI keys or secrets here.
 */

export type WeatherCondition = "clear" | "cloudy" | "rain" | "wind" | "snow";
export type Occasion = "casual" | "uni" | "smart";
export type Style = "casual" | "uni" | "smart";

// --- getOutfitAdvice ---
export interface GetOutfitAdviceWeather {
  tempC: number;
  condition: WeatherCondition;
}

export interface GetOutfitAdviceOutfit {
  topId: string;
  bottomId: string;
  shoesId: string;
  outerwearId?: string;
}

export interface WardrobeSummaryItem {
  id: string;
  type: string;
  colorPrimary: string;
  pattern: string;
  formality: number;
  warmth: number;
  imageUrl?: string;
}

export interface GetOutfitAdviceInput {
  uid?: string;
  weather: GetOutfitAdviceWeather;
  occasion: Occasion;
  outfit: GetOutfitAdviceOutfit;
  wardrobeSummary: WardrobeSummaryItem[];
  /** Optional user context: where they're going, vibe, or specific request */
  userPrompt?: string;
}

export interface SuggestedSwap {
  replaceId: string;
  withId: string;
  reason: string;
}

export interface GetOutfitAdviceOutput {
  adviceBullets: string[];
  suggestedSwaps: SuggestedSwap[];
}

// --- getBudgetShoppingPlan ---
export interface WardrobeGaps {
  tops: number;
  bottoms: number;
  shoes: number;
  outerwear: number;
  accessory: number;
}

export interface GetBudgetShoppingPlanInput {
  uid: string;
  budgetMonthly: number;
  currency: string;
  country: string;
  style: Style;
  wardrobeGaps: WardrobeGaps;
}

export interface RecommendedSearch {
  label: string;
  query: string;
}

export interface GetBudgetShoppingPlanOutput {
  planBullets: string[];
  recommendedSearches: RecommendedSearch[];
}

// --- chatWithDrippy ---
export interface ChatWithDrippyInput {
  message: string;
  wardrobeSummary?: WardrobeSummaryItem[];
}

export interface SuggestedOutfit {
  topId?: string;
  bottomId?: string;
  shoesId?: string;
  outerwearId?: string;
}

export interface ChatWithDrippyOutput {
  reply: string;
  suggestedOutfit?: SuggestedOutfit;
}
