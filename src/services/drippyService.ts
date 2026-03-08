/**
 * Drippy AI service — calls Firebase Cloud Functions (getOutfitAdvice).
 * No AI logic here; only HTTP/callable invocation.
 */

import { httpsCallable } from "firebase/functions";
import { functions } from "./firebase";

export type WeatherCondition = "clear" | "cloudy" | "rain" | "wind" | "snow";
export type Occasion = "casual" | "uni" | "smart";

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
}

export interface GetOutfitAdviceInput {
  weather: GetOutfitAdviceWeather;
  occasion: Occasion;
  outfit: GetOutfitAdviceOutfit;
  wardrobeSummary: WardrobeSummaryItem[];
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

const getOutfitAdviceCallable = httpsCallable<
  GetOutfitAdviceInput,
  { data: GetOutfitAdviceOutput }
>(functions, "getOutfitAdvice");

/**
 * Request outfit advice from Drippy (Cloud Function).
 * Auth is handled by Firebase; do not pass uid.
 */
export async function getOutfitAdvice(
  input: GetOutfitAdviceInput
): Promise<GetOutfitAdviceOutput> {
  const result = await getOutfitAdviceCallable(input);
  return result.data;
}
