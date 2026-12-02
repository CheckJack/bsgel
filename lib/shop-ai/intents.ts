/**
 * Conversation lanes for the shop assistant. Each later stage plugs real
 * data tools into one lane; in Stage 0 they only steer the conversation.
 */
export const SHOP_AI_INTENTS = [
  "discover",
  "eligibility",
  "certifications",
  "training",
  "starterKits",
  "orders",
  "technical",
] as const;

export type ShopAiIntent = (typeof SHOP_AI_INTENTS)[number];

export function isShopAiIntent(value: unknown): value is ShopAiIntent {
  return typeof value === "string" && (SHOP_AI_INTENTS as readonly string[]).includes(value);
}
