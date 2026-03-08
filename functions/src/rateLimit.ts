/**
 * Per-user, per-day AI usage rate limit.
 * Uses Firestore: users/{uid}/aiUsage/{YYYY-MM-DD} with field `count`.
 * Limit: 20 calls per day (all AI endpoints: getOutfitAdvice, getBudgetShoppingPlan, chatWithDrippy).
 */

import * as admin from "firebase-admin";
import { HttpsError } from "firebase-functions/v2/https";

const DAILY_LIMIT = 20;

function getTodayKey(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Check and consume one AI call for the user for today.
 * Throws HttpsError resource-exhausted if the user has reached the daily limit.
 */
export async function checkAndIncrementAiUsage(uid: string): Promise<void> {
  const db = admin.firestore();
  const dateKey = getTodayKey();
  const ref = db.doc(`users/${uid}/aiUsage/${dateKey}`);

  try {
    await db.runTransaction(async (tx: admin.firestore.Transaction) => {
      const snap = await tx.get(ref);
      const current = (snap.data()?.count as number) ?? 0;

      if (current >= DAILY_LIMIT) {
        throw new HttpsError(
          "resource-exhausted",
          `You have reached the daily limit of ${DAILY_LIMIT} AI requests. Try again tomorrow.`
        );
      }

      tx.set(ref, { count: current + 1, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
    });
  } catch (e) {
    const err = e as { code?: unknown; message?: unknown } | null | undefined;
    if (err && typeof err === "object" && err.code && typeof err.code === "string" && err.message) {
      throw e;
    }
    throw new HttpsError("internal", "Rate limit check failed. Please try again.");
  }
}
