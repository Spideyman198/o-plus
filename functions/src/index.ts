/**
 * Firebase Cloud Functions for O+ AI.
 * - getOutfitAdvice: outfit feedback and suggested swaps from wardrobe.
 * - getBudgetShoppingPlan: budget plan and search queries (no scraping).
 * - chatWithDrippy: conversational stylist chat.
 * Rate limit: 20 calls/day per user (all AI endpoints combined).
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
  ChatWithDrippyInput,
  ChatWithDrippyOutput,
  SuggestedOutfit,
  SuggestedSwap,
  RecommendedSearch,
} from "./schemas";

admin.initializeApp();

const openAiSecret = defineSecret("OPENAI_API_KEY");

const LOG_PREFIX = "[Drippy]";

/**
 * Safely log caught error details (code, message, status) without exposing secrets.
 */
function logCaughtError(fn: string, err: unknown): void {
  const e = err as { code?: unknown; message?: unknown; status?: unknown; statusCode?: unknown } | null | undefined;
  if (e && typeof e === "object") {
    console.error(`${LOG_PREFIX} ${fn} caught error:`, {
      code: e.code,
      message: e.message,
      status: e.status ?? e.statusCode,
    });
  } else {
    console.error(`${LOG_PREFIX} ${fn} caught error:`, String(err));
  }
}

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
    const fn = "getOutfitAdvice";
    console.log(`${LOG_PREFIX} ${fn}: request.auth?.uid=`, request.auth?.uid ?? "null");

    if (!request.auth?.uid) {
      throw new HttpsError("unauthenticated", "You must be signed in to use AI advice.");
    }
    const uid = request.auth.uid;
    console.log(`${LOG_PREFIX} ${fn}: validation checkpoint auth OK`);

    const body = request.data as unknown;
    if (!body || typeof body !== "object") {
      console.log(`${LOG_PREFIX} ${fn}: validation failed - missing/invalid body`);
      throw new HttpsError("invalid-argument", "Missing or invalid request data.");
    }
    const input = body as GetOutfitAdviceInput;
    if (!input.weather?.condition || !input.occasion || !input.outfit?.topId || !input.wardrobeSummary) {
      console.log(`${LOG_PREFIX} ${fn}: validation failed - missing required fields`);
      throw new HttpsError("invalid-argument", "Missing required fields: weather, occasion, outfit (topId, bottomId, shoesId), wardrobeSummary.");
    }
    console.log(`${LOG_PREFIX} ${fn}: validation checkpoint input OK`);

    await checkAndIncrementAiUsage(uid);
    console.log(`${LOG_PREFIX} ${fn}: rate limit OK`);

    const apiKey = openAiSecret.value();
    const hasApiKey = !!(apiKey && apiKey.length >= 10);
    console.log(`${LOG_PREFIX} ${fn}: OPENAI_API_KEY exists=`, hasApiKey);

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
- User request / vibe / destination: ${input.userPrompt?.trim() || "No extra request provided"}
- User's wardrobe (only these IDs exist):\n${wardrobeSummaryText}

Return a JSON object with exactly:
1) "adviceBullets": array of 2-5 short strings — each in Drippy's voice: casual, confident, stylish, honest. No "you should consider" or "it is recommended." Sound like a friend.
2) "suggestedSwaps": array of 0-3 objects with "replaceId", "withId", "reason". ReplaceId and withId must be IDs from the wardrobe list. "reason" should be in Drippy's voice: brief, honest, no corporate speak.`;

    try {
      console.log(`${LOG_PREFIX} ${fn}: OpenAI request start`);
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
        max_tokens: 800,
      });
      console.log(`${LOG_PREFIX} ${fn}: OpenAI response received`);

      const raw = completion.choices[0]?.message?.content;
      if (!raw) {
        console.log(`${LOG_PREFIX} ${fn}: parsed response failure - empty content`);
        throw new Error("Empty OpenAI response");
      }

      let parsed: { adviceBullets?: string[]; suggestedSwaps?: SuggestedSwap[] };
      try {
        parsed = parseJsonFromContent(raw) as { adviceBullets?: string[]; suggestedSwaps?: SuggestedSwap[] };
        console.log(`${LOG_PREFIX} ${fn}: parsed response success`);
      } catch (parseErr) {
        console.log(`${LOG_PREFIX} ${fn}: parsed response failure - JSON parse error`);
        logCaughtError(fn, parseErr);
        throw new HttpsError("internal", "AI advice response parse failed. Please try again.");
      }

      const adviceBullets = Array.isArray(parsed.adviceBullets) ? parsed.adviceBullets : [];
      const suggestedSwaps = Array.isArray(parsed.suggestedSwaps) ? parsed.suggestedSwaps : [];
      return { adviceBullets, suggestedSwaps };
    } catch (err) {
      const e = err as { code?: unknown; message?: unknown } | null | undefined;
      if (e && typeof e === "object" && e.code && typeof e.code === "string" && e.message) {
        throw err;
      }
      logCaughtError(fn, err);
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
    const fn = "getBudgetShoppingPlan";
    console.log(`${LOG_PREFIX} ${fn}: request.auth?.uid=`, request.auth?.uid ?? "null");

    if (!request.auth?.uid) {
      throw new HttpsError("unauthenticated", "You must be signed in to use AI planning.");
    }
    const uid = request.auth.uid;
    console.log(`${LOG_PREFIX} ${fn}: validation checkpoint auth OK`);

    const body = request.data as unknown;
    if (!body || typeof body !== "object") {
      console.log(`${LOG_PREFIX} ${fn}: validation failed - missing/invalid body`);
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
      console.log(`${LOG_PREFIX} ${fn}: validation failed - missing required fields`);
      throw new HttpsError(
        "invalid-argument",
        "Missing required fields: budgetMonthly (number), currency, country, style, wardrobeGaps."
      );
    }
    console.log(`${LOG_PREFIX} ${fn}: validation checkpoint input OK`);

    await checkAndIncrementAiUsage(uid);
    console.log(`${LOG_PREFIX} ${fn}: rate limit OK`);

    const apiKey = openAiSecret.value();
    const hasApiKey = !!(apiKey && apiKey.length >= 10);
    console.log(`${LOG_PREFIX} ${fn}: OPENAI_API_KEY exists=`, hasApiKey);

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
      console.log(`${LOG_PREFIX} ${fn}: OpenAI request start`);
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
        max_tokens: 1000,
      });
      console.log(`${LOG_PREFIX} ${fn}: OpenAI response received`);

      const raw = completion.choices[0]?.message?.content;
      if (!raw) {
        console.log(`${LOG_PREFIX} ${fn}: parsed response failure - empty content`);
        throw new Error("Empty OpenAI response");
      }

      let parsed: { planBullets?: string[]; recommendedSearches?: RecommendedSearch[] };
      try {
        parsed = parseJsonFromContent(raw) as {
          planBullets?: string[];
          recommendedSearches?: RecommendedSearch[];
        };
        console.log(`${LOG_PREFIX} ${fn}: parsed response success`);
      } catch (parseErr) {
        console.log(`${LOG_PREFIX} ${fn}: parsed response failure - JSON parse error`);
        logCaughtError(fn, parseErr);
        throw new HttpsError("internal", "AI plan response parse failed. Please try again.");
      }

      const planBullets = Array.isArray(parsed.planBullets) ? parsed.planBullets : [];
      const recommendedSearches = Array.isArray(parsed.recommendedSearches) ? parsed.recommendedSearches : [];
      return { planBullets, recommendedSearches };
    } catch (err) {
      const e = err as { code?: unknown; message?: unknown } | null | undefined;
      if (e && typeof e === "object" && e.code && typeof e.code === "string" && e.message) {
        throw err;
      }
      logCaughtError(fn, err);
      throw new HttpsError("internal", "AI plan request failed. Please try again.");
    }
  }
);

/**
 * chatWithDrippy
 * Conversational stylist. Casual chat = reply only. When user asks for a fit/occasion/vibe = build a NEW outfit from wardrobe.
 * Input: message (required), wardrobeSummary (optional)
 * Output: { reply: string, suggestedOutfit?: { topId?, bottomId?, shoesId?, outerwearId? } }
 */
export const chatWithDrippy = onCall(
  { secrets: [openAiSecret] },
  async (request: CallableRequest<ChatWithDrippyInput>): Promise<ChatWithDrippyOutput> => {
    const fn = "chatWithDrippy";
    console.log(`${LOG_PREFIX} ${fn}: request.auth?.uid=`, request.auth?.uid ?? "null");

    if (!request.auth?.uid) {
      throw new HttpsError("unauthenticated", "You must be signed in to chat with Drippy.");
    }
    const uid = request.auth.uid;
    console.log(`${LOG_PREFIX} ${fn}: validation checkpoint auth OK`);

    const body = request.data as unknown;
    if (!body || typeof body !== "object") {
      console.log(`${LOG_PREFIX} ${fn}: validation failed - missing/invalid body`);
      throw new HttpsError("invalid-argument", "Missing or invalid request data.");
    }
    const input = body as ChatWithDrippyInput;
    if (!input.message || typeof input.message !== "string" || !input.message.trim()) {
      console.log(`${LOG_PREFIX} ${fn}: validation failed - message required`);
      throw new HttpsError("invalid-argument", "message is required.");
    }
    console.log(`${LOG_PREFIX} ${fn}: validation checkpoint input OK`);

    await checkAndIncrementAiUsage(uid);
    console.log(`${LOG_PREFIX} ${fn}: rate limit OK`);

    const apiKey = openAiSecret.value();
    const hasApiKey = !!(apiKey && apiKey.length >= 10);
    console.log(`${LOG_PREFIX} ${fn}: OPENAI_API_KEY exists=`, hasApiKey);

    const openai = getOpenAIClient(apiKey);

    const hasWardrobe = input.wardrobeSummary && input.wardrobeSummary.length > 0;
    const wardrobeContext = hasWardrobe
      ? `\n\nUser's wardrobe (ONLY use these IDs when building outfits; every ID must exist here):\n${input.wardrobeSummary!
          .map((i) => `id=${i.id} type=${i.type} color=${i.colorPrimary} pattern=${i.pattern} formality=${i.formality} warmth=${i.warmth}`)
          .join("\n")}`
      : "\n\nUser has not shared their wardrobe. Give general style advice only. Do NOT include suggestedOutfit.";

    const systemPrompt = `You are Drippy, the O+ fashion AI. A stylish friend with great fashion sense. Casual, confident, natural. No formal language, no robotic phrasing. Keep it real.

BEHAVIOR:
1) Casual chat (hi, what's up, hey, random small talk): Respond conversationally. Keep it short (1-3 sentences). Do NOT include suggestedOutfit.
2) User asks for a fit, outfit, occasion, vibe, event, or where they're going (date, dinner, beach, uni, party, etc.): Build a COMPLETELY NEW outfit from their wardrobe. Return suggestedOutfit with topId, bottomId, shoesId, and optionally outerwearId. ALL IDs must come from the wardrobe list. Do NOT suggest swaps — build a fresh outfit.
3) User explicitly asks to "improve this outfit" or "swap something": Only then may you suggest swaps in your reply text. Still prefer building a new suggestedOutfit when possible.
4) Keep replies short and human. No bullet-point lists unless needed.

Output ONLY valid JSON. No markdown. Format:
- Always: { "reply": "your message" }
- When building an outfit: add "suggestedOutfit": { "topId": "id", "bottomId": "id", "shoesId": "id", "outerwearId": "id" } (outerwearId optional)
- IDs in suggestedOutfit MUST exist in the wardrobe list.`;

    const userPrompt = `User message: "${input.message.trim()}"${wardrobeContext}

Respond as Drippy. Return JSON.`;

    try {
      console.log(`${LOG_PREFIX} ${fn}: OpenAI request start`);
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
        max_tokens: 600,
      });
      console.log(`${LOG_PREFIX} ${fn}: OpenAI response received`);

      const raw = completion.choices[0]?.message?.content;
      if (!raw) {
        console.log(`${LOG_PREFIX} ${fn}: parsed response failure - empty content`);
        throw new Error("Empty OpenAI response");
      }

      let parsed: { reply?: string; suggestedOutfit?: SuggestedOutfit };
      try {
        parsed = parseJsonFromContent(raw) as { reply?: string; suggestedOutfit?: SuggestedOutfit };
        console.log(`${LOG_PREFIX} ${fn}: parsed response success`);
      } catch (parseErr) {
        console.log(`${LOG_PREFIX} ${fn}: parsed response failure - JSON parse error`);
        logCaughtError(fn, parseErr);
        throw new HttpsError("internal", "Drippy chat response parse failed. Please try again.");
      }

      const reply = typeof parsed.reply === "string" ? parsed.reply.trim() : "Something went wrong — try again.";
      const suggestedOutfit = parsed.suggestedOutfit && typeof parsed.suggestedOutfit === "object"
        ? parsed.suggestedOutfit
        : undefined;

      return { reply, suggestedOutfit };
    } catch (err) {
      const e = err as { code?: unknown; message?: unknown } | null | undefined;
      if (e && typeof e === "object" && e.code && typeof e.code === "string" && e.message) {
        throw err;
      }
      logCaughtError(fn, err);
      throw new HttpsError("internal", "Drippy chat failed. Please try again.");
    }
  }
);
