/**
 * Firebase Cloud Functions for O+ AI.
 * - getOutfitAdvice: outfit feedback and suggested swaps from wardrobe.
 * - getBudgetShoppingPlan: budget plan and search queries (no scraping).
 * Rate limit: 20 calls/day per user (both endpoints combined).
 * OPENAI_API_KEY is stored in Firebase Secret Manager; never in repo.
 */

import * as admin from "firebase-admin";
import { defineSecret } from "firebase-functions/params";
import { CallableRequest, onCall, HttpsError } from "firebase-functions/v2/https";
import OpenAI from "openai";

import { checkAndIncrementAiUsage } from "./rateLimit";
import type {
  GetOutfitAdviceInput,
  GetOutfitAdviceOutput,
  GetBudgetShoppingPlanInput,
  GetBudgetShoppingPlanOutput,
  SuggestedSwap,
  RecommendedSearch,
} from "./schemas";

admin.initializeApp();

const openAiSecret = defineSecret("OPENAI_API_KEY");

/**
 * Get OpenAI client using secret. Call only inside a function that has access to the secret.
 */
function getOpenAIClient(apiKey: string): OpenAI {
  if (!apiKey || apiKey.length < 10) {
    throw new HttpsError("failed-precondition", "OPENAI_API_KEY is not configured. Set the secret and redeploy.");
  }
  return new OpenAI({ apiKey });
}

/**
 * Parsed JSON from OpenAI chat response. Handles markdown code blocks.
 */
function parseJsonFromContent(content: string): unknown {
  const trimmed = content.trim();
  const codeBlock = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/);
  const raw = codeBlock ? codeBlock[1].trim() : trimmed;
  return JSON.parse(raw) as unknown;
}

/**
 * getOutfitAdvice
 * Input: uid, weather, occasion, outfit (ids), wardrobeSummary (items with id, type, colorPrimary, pattern, formality, warmth)
 * Output: adviceBullets[], suggestedSwaps: { replaceId, withId, reason }[]
 */
export const getOutfitAdvice = onCall(
  { secrets: [openAiSecret] },
  async (request: CallableRequest<GetOutfitAdviceInput>): Promise<GetOutfitAdviceOutput> => {
    if (!request.auth?.uid) {
      throw new HttpsError("unauthenticated", "You must be signed in to use AI advice.");
    }
    const uid = request.auth.uid;
    const body = request.data as unknown;
    if (!body || typeof body !== "object") {
      throw new HttpsError("invalid-argument", "Missing or invalid request data.");
    }
    const input = body as GetOutfitAdviceInput;
    if (!input.weather?.condition || !input.occasion || !input.outfit?.topId || !input.wardrobeSummary) {
      throw new HttpsError("invalid-argument", "Missing required fields: weather, occasion, outfit (topId, bottomId, shoesId), wardrobeSummary.");
    }

    await checkAndIncrementAiUsage(uid);

    const apiKey = openAiSecret.value();
    const openai = getOpenAIClient(apiKey);

    const wardrobeSummaryText = input.wardrobeSummary
      .map(
        (i) =>
          `id=${i.id} type=${i.type} color=${i.colorPrimary} pattern=${i.pattern} formality=${i.formality} warmth=${i.warmth}`
      )
      .join("\n");

    const systemPrompt = `You are Drippy, the O+ fashion AI. You speak casually, confidently, and stylishly — like a well-dressed friend giving honest fashion advice. No formal language, no robotic phrasing, no disclaimers. Keep it real and a bit fun.
Output only valid JSON. No markdown, no extra text.`;
    const userPrompt = `Given:
- Weather: ${input.weather.tempC}°C, ${input.weather.condition}
- Occasion: ${input.occasion}
- Current outfit IDs: top=${input.outfit.topId}, bottom=${input.outfit.bottomId}, shoes=${input.outfit.shoesId}${input.outfit.outerwearId ? `, outerwear=${input.outfit.outerwearId}` : ""}
- User's wardrobe (only these IDs exist):\n${wardrobeSummaryText}

Return a JSON object with exactly:
1) "adviceBullets": array of 2-5 short strings — each in Drippy's voice: casual, confident, stylish, honest. No "you should consider" or "it is recommended." Sound like a friend.
2) "suggestedSwaps": array of 0-3 objects with "replaceId", "withId", "reason". ReplaceId and withId must be IDs from the wardrobe list. "reason" should be in Drippy's voice: brief, honest, no corporate speak.`;

    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
        max_tokens: 800,
      });
      const raw = completion.choices[0]?.message?.content;
      if (!raw) {
        throw new Error("Empty OpenAI response");
      }
      const parsed = parseJsonFromContent(raw) as { adviceBullets?: string[]; suggestedSwaps?: SuggestedSwap[] };
      const adviceBullets = Array.isArray(parsed.adviceBullets) ? parsed.adviceBullets : [];
      const suggestedSwaps = Array.isArray(parsed.suggestedSwaps) ? parsed.suggestedSwaps : [];
      return { adviceBullets, suggestedSwaps };
    } catch (err) {
      if (err instanceof HttpsError) throw err;
      throw new HttpsError("internal", "AI advice request failed. Please try again.");
    }
  }
);

/**
 * getBudgetShoppingPlan
 * Input: uid, budgetMonthly, currency, country, style, wardrobeGaps
 * Output: planBullets[], recommendedSearches: { label, query }[]
 * No scraping; only suggested search queries and stores.
 */
export const getBudgetShoppingPlan = onCall(
  { secrets: [openAiSecret] },
  async (request: CallableRequest<GetBudgetShoppingPlanInput>): Promise<GetBudgetShoppingPlanOutput> => {
    if (!request.auth?.uid) {
      throw new HttpsError("unauthenticated", "You must be signed in to use AI planning.");
    }
    const uid = request.auth.uid;
    const body = request.data as unknown;
    if (!body || typeof body !== "object") {
      throw new HttpsError("invalid-argument", "Missing or invalid request data.");
    }
    const input = body as GetBudgetShoppingPlanInput;
    if (
      typeof input.budgetMonthly !== "number" ||
      !input.currency ||
      !input.country ||
      !input.style ||
      !input.wardrobeGaps
    ) {
      throw new HttpsError(
        "invalid-argument",
        "Missing required fields: budgetMonthly (number), currency, country, style, wardrobeGaps."
      );
    }

    await checkAndIncrementAiUsage(uid);

    const apiKey = openAiSecret.value();
    const openai = getOpenAIClient(apiKey);

    const gaps = input.wardrobeGaps;
    const gapsText = `Tops: ${gaps.tops}, Bottoms: ${gaps.bottoms}, Shoes: ${gaps.shoes}, Outerwear: ${gaps.outerwear}, Accessory: ${gaps.accessory}`;

    const systemPrompt = `You are Drippy, the O+ fashion AI. You speak casually, confidently, and stylishly — like a well-dressed friend giving honest shopping and style advice. No formal language, no robotic phrasing, no disclaimers.
Output only valid JSON. No markdown, no extra text. Do not scrape; only suggest search queries and store types.`;
    const userPrompt = `User in ${input.country}, budget ${input.currency} ${input.budgetMonthly}/month, style: ${input.style}.
Wardrobe gaps (how many items to consider buying): ${gapsText}

Return a JSON object with:
1) "planBullets": array of 4-8 short strings in Drippy's voice — how to spend the budget, what to buy first, tips for ${input.country} and ${input.currency}. Casual, confident, no corporate or formal phrasing.
2) "recommendedSearches": array of 4-10 objects with "label" (short name, e.g. "White sneakers") and "query" (search query for a store or web, e.g. "white casual sneakers under 50 USD"). Use the user's currency and country where relevant. No URLs, only search queries.`;

    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
        max_tokens: 1000,
      });
      const raw = completion.choices[0]?.message?.content;
      if (!raw) {
        throw new Error("Empty OpenAI response");
      }
      const parsed = parseJsonFromContent(raw) as {
        planBullets?: string[];
        recommendedSearches?: RecommendedSearch[];
      };
      const planBullets = Array.isArray(parsed.planBullets) ? parsed.planBullets : [];
      const recommendedSearches = Array.isArray(parsed.recommendedSearches) ? parsed.recommendedSearches : [];
      return { planBullets, recommendedSearches };
    } catch (err) {
      if (err instanceof HttpsError) throw err;
      throw new HttpsError("internal", "AI plan request failed. Please try again.");
    }
  }
);
