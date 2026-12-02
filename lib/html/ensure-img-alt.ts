/** Escape a value for use inside a double-quoted HTML attribute. */
function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function hasNonEmptyAlt(attrs: string): boolean {
  const m = attrs.match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  if (!m) return false;
  const value = (m[1] ?? m[2] ?? m[3] ?? "").trim();
  return value.length > 0;
}

/**
 * Ensure every <img> in HTML has a non-empty alt attribute.
 * Does not mutate stored content — apply at render time only.
 * Existing non-empty alts are left unchanged.
 */
export function ensureImgAltInHtml(
  html: string,
  fallbackAlt: string
): string {
  if (!html) return html;
  const alt = escapeAttr((fallbackAlt || "Image").replace(/\s+/g, " ").trim() || "Image");

  return html.replace(/<img\b([^>]*)>/gi, (full, attrs: string) => {
    if (hasNonEmptyAlt(attrs)) return full;

    // Replace empty alt="" / alt='' if present; otherwise insert alt.
    if (/\balt\s*=/i.test(attrs)) {
      const next = attrs.replace(
        /\balt\s*=\s*(?:""|'')/i,
        `alt="${alt}"`
      );
      return `<img${next}>`;
    }

    const trimmed = attrs.trim();
    return trimmed ? `<img alt="${alt}" ${trimmed}>` : `<img alt="${alt}">`;
  });
}
