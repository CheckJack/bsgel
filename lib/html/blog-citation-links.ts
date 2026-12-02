/**
 * Render-time transform: turn inline <a href> into Perplexity-style citation chips.
 * Does not mutate stored HTML — apply when rendering blog articles only.
 */

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function hostnameFromHref(href: string): string {
  try {
    const url = new URL(href, "https://biosculpture.pt");
    return url.hostname.replace(/^www\./i, "");
  } catch {
    return "";
  }
}

function mergeClass(attrs: string, className: string): string {
  const m = attrs.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  if (m) {
    const existing = (m[1] ?? m[2] ?? "").trim();
    const next = existing.includes(className)
      ? existing
      : `${existing} ${className}`.trim();
    return attrs.replace(
      /\bclass\s*=\s*(?:"[^"]*"|'[^']*')/i,
      `class="${escapeAttr(next)}"`
    );
  }
  return `${attrs} class="${className}"`.replace(/^\s+/, " ");
}

function upsertAttr(attrs: string, name: string, value: string): string {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"[^"]*"|'[^']*')`, "i");
  if (re.test(attrs)) {
    return attrs.replace(re, `${name}="${escapeAttr(value)}"`);
  }
  return `${attrs} ${name}="${escapeAttr(value)}"`.replace(/^\s+/, " ");
}

export type CitationLinkState = {
  /** href → citation number (1-based, stable across HTML chunks) */
  byHref: Map<string, number>;
  next: number;
};

export function createCitationLinkState(): CitationLinkState {
  return { byHref: new Map(), next: 1 };
}

/**
 * Replace visible link text with a numbered citation chip.
 * Skips mailto, anchors, and links that wrap images.
 */
export function ensureCitationLinksInHtml(
  html: string,
  state: CitationLinkState = createCitationLinkState()
): string {
  if (!html) return html;

  return html.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (full, attrs: string, inner: string) => {
    const hrefMatch = attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const href = (hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? "").trim();
    if (!href) return full;
    if (href.startsWith("#") || href.toLowerCase().startsWith("mailto:")) return full;
    if (/<img\b/i.test(inner)) return full;
    // Already transformed
    if (/\bblog-citation\b/i.test(attrs) || /\bblog-citation\b/i.test(inner)) return full;

    let num = state.byHref.get(href);
    if (!num) {
      num = state.next++;
      state.byHref.set(href, num);
    }

    const label = stripTags(inner) || href;
    const host = hostnameFromHref(href);
    const title = host ? `${host} — ${label}` : label;

    let nextAttrs = mergeClass(attrs, "blog-citation");
    nextAttrs = upsertAttr(nextAttrs, "title", title);
    nextAttrs = upsertAttr(nextAttrs, "aria-label", `Fonte ${num}: ${label}`);
    if (!/\brel\s*=/i.test(nextAttrs)) {
      nextAttrs = upsertAttr(nextAttrs, "rel", "noopener noreferrer");
    }
    if (!/\btarget\s*=/i.test(nextAttrs)) {
      nextAttrs = upsertAttr(nextAttrs, "target", "_blank");
    }

    return `<a${nextAttrs}><span class="blog-citation-num">${num}</span></a>`;
  });
}
