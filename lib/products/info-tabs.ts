export const PRODUCT_INFO_TAB_FIELDS = ["howToUse", "ingredients", "specifications"] as const;

export type ProductInfoTabField = (typeof PRODUCT_INFO_TAB_FIELDS)[number];

/** True when rich-text HTML has visible text or an image (editor leaves `<p></p>` when cleared). */
export function hasRichTextContent(html: string | null | undefined): boolean {
  if (!html) return false;
  if (/<img\b/i.test(html)) return true;
  const text = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > 0;
}

/** API input → DB value. `undefined` = leave unchanged; empty content = null. */
export function normalizeRichTextField(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string") return null;
  return hasRichTextContent(value) ? value.trim() : null;
}
