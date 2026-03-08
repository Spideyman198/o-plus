/**
 * AI service — calls deployed Firebase Cloud Functions (getOutfitAdvice, getBudgetShoppingPlan).
 * Includes strong logging for debugging.
 */
import { httpsCallable } from "firebase/functions";
import { functions } from "./functions";

// --- Types (aligned with functions/src/schemas.ts) ---
export type WeatherCondition = "clear" | "cloudy" | "rain" | "wind" | "snow";
export type Occasion = "casual" | "uni" | "smart";
export type Style = "casual" | "uni" | "smart";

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

/** Minimal payload for Drippy — only fields needed for styling. Omits imageUrl to reduce size. */
export type MinimalWardrobeSummaryItem = Pick<
  WardrobeSummaryItem,
  "id" | "type" | "colorPrimary" | "pattern" | "formality" | "warmth"
>;

export function toMinimalWardrobeSummary(
  items: WardrobeSummaryItem[]
): MinimalWardrobeSummaryItem[] {
  return items.map(({ id, type, colorPrimary, pattern, formality, warmth }) => ({
    id,
    type,
    colorPrimary,
    pattern,
    formality,
    warmth,
  }));
}

export interface GetOutfitAdviceInput {
  weather: GetOutfitAdviceWeather;
  occasion: Occasion;
  outfit: GetOutfitAdviceOutfit;
  wardrobeSummary: WardrobeSummaryItem[];
  /** Optional: where you're going, vibe, or specific request */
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

export interface WardrobeGaps {
  tops: number;
  bottoms: number;
  shoes: number;
  outerwear: number;
  accessory: number;
}

export interface GetBudgetShoppingPlanInput {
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
  wardrobeSummary?: MinimalWardrobeSummaryItem[];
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

// --- Logging helpers ---
const LOG_PREFIX = "[Drippy AI]";

function logRequest(functionName: string, payload: unknown): void {
  console.log(`${LOG_PREFIX} Request → ${functionName}:`, JSON.stringify(payload, null, 2));
}

function logResponse(functionName: string, response: unknown): void {
  console.log(`${LOG_PREFIX} Response ← ${functionName}:`, JSON.stringify(response, null, 2));
}

function logError(functionName: string, error: unknown): void {
  const e = error as { code?: unknown; message?: unknown; details?: unknown } | null | undefined;
  if (e && typeof e === "object" && e.code && typeof e.code === "string" && e.message) {
    console.error(
      `${LOG_PREFIX} Error ${functionName}: [${e.code}] ${e.message}`,
      e.details ?? ""
    );
  } else if (e && typeof e === "object" && "message" in e && e.message) {
    console.error(`${LOG_PREFIX} Error ${functionName}:`, e.message, error);
  } else {
    console.error(`${LOG_PREFIX} Error ${functionName}:`, error);
  }
}

function toReadableError(error: unknown): string {
  const e = error as { code?: unknown; message?: unknown } | null | undefined;
  if (e && typeof e === "object" && e.code && typeof e.code === "string" && e.message) {
    return `[${e.code}] ${e.message}`;
  }
  if (e && typeof e === "object" && "message" in e && e.message) {
    return String(e.message);
  }
  return String(error);
}

// --- Callables ---
const getOutfitAdviceCallable = httpsCallable<
  GetOutfitAdviceInput,
  GetOutfitAdviceOutput
>(functions, "getOutfitAdvice");

const getBudgetShoppingPlanCallable = httpsCallable<
  GetBudgetShoppingPlanInput,
  GetBudgetShoppingPlanOutput
>(functions, "getBudgetShoppingPlan");

const chatWithDrippyCallable = httpsCallable<
  ChatWithDrippyInput,
  ChatWithDrippyOutput
>(functions, "chatWithDrippy");

/**
 * Get outfit advice from Drippy (deployed Cloud Function).
 * Auth is handled by Firebase; user must be signed in.
 */
export async function getOutfitAdvice(
  input: GetOutfitAdviceInput
): Promise<GetOutfitAdviceOutput> {
  const fn = "getOutfitAdvice";
  logRequest(fn, input);

  try {
    const result = await getOutfitAdviceCallable(input);
    const data = result.data as GetOutfitAdviceOutput;
    logResponse(fn, data);
    return data;
  } catch (error) {
    logError(fn, error);
    throw new Error(`Drippy outfit advice failed: ${toReadableError(error)}`);
  }
}

/**
 * Chat with Drippy (deployed Cloud Function).
 * Conversational stylist. Returns reply + optional suggestedOutfit when user asks for a fit.
 * Auth is handled by Firebase; user must be signed in.
 */
export async function chatWithDrippy(
  input: ChatWithDrippyInput
): Promise<ChatWithDrippyOutput> {
  const fn = "chatWithDrippy";
  logRequest(fn, input);

  try {
    const result = await chatWithDrippyCallable(input);
    const data = result.data as ChatWithDrippyOutput;
    logResponse(fn, data);
    return data;
  } catch (error) {
    logError(fn, error);
    throw new Error(`Drippy chat failed: ${toReadableError(error)}`);
  }
}

/**
 * Get budget shopping plan from Drippy (deployed Cloud Function).
 * Auth is handled by Firebase; user must be signed in.
 */
export async function getBudgetShoppingPlan(
  input: GetBudgetShoppingPlanInput
): Promise<GetBudgetShoppingPlanOutput> {
  const fn = "getBudgetShoppingPlan";
  logRequest(fn, input);

  try {
    const result = await getBudgetShoppingPlanCallable(input);
    const data = result.data as GetBudgetShoppingPlanOutput;
    logResponse(fn, data);
    return data;
  } catch (error) {
    logError(fn, error);
    throw new Error(`Drippy budget plan failed: ${toReadableError(error)}`);
  }
}
