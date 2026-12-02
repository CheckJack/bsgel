export type FaqItem = {
  question: string;
  answer: string;
};

const MAX_FAQ_ITEMS = 30;
const MAX_QUESTION_LEN = 300;
const MAX_ANSWER_LEN = 4000;

/**
 * Normalize FAQ payload from admin/API.
 * Returns null when empty (no FAQ block). Never throws.
 */
export function normalizeFaq(input: unknown): FaqItem[] | null {
  if (input == null) return null;

  let raw: unknown = input;
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return null;
    try {
      raw = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }

  if (!Array.isArray(raw)) return null;

  const items: FaqItem[] = [];
  for (const entry of raw.slice(0, MAX_FAQ_ITEMS)) {
    if (!entry || typeof entry !== "object") continue;
    const question = String((entry as { question?: unknown }).question ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, MAX_QUESTION_LEN);
    const answer = String((entry as { answer?: unknown }).answer ?? "")
      .replace(/\r\n/g, "\n")
      .trim()
      .slice(0, MAX_ANSWER_LEN);
    if (!question || !answer) continue;
    items.push({ question, answer });
  }

  return items.length > 0 ? items : null;
}

export function parseFaq(value: unknown): FaqItem[] {
  return normalizeFaq(value) ?? [];
}

export function buildFaqJsonLd(items: Array<{ question: string; answer: string }>) {
  if (!items.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}
