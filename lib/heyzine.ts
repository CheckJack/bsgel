/** Allowed hosts for blog/product Heyzine flipbook embeds. */
const HEYZINE_HOSTS = new Set(["heyzine.com", "www.heyzine.com"]);

/**
 * Normalize a Heyzine URL or pasted iframe HTML into a safe https heyzine.com URL.
 * Returns null for empty input. Throws (via error string) for invalid non-empty input
 * when used from API — prefer the `{ url, error }` shape below.
 */
export function normalizeHeyzineEmbedUrl(
  raw: string | null | undefined
): { url: string | null; error?: string } {
  if (raw == null) return { url: null };
  const trimmed = String(raw).trim();
  if (!trimmed) return { url: null };

  let candidate = trimmed;
  const iframeSrc = trimmed.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
  if (iframeSrc?.[1]) {
    candidate = iframeSrc[1].trim();
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { url: null, error: "Invalid Heyzine URL" };
  }

  if (parsed.protocol !== "https:") {
    return { url: null, error: "Heyzine URL must use HTTPS" };
  }

  const host = parsed.hostname.toLowerCase();
  if (!HEYZINE_HOSTS.has(host)) {
    return { url: null, error: "Only heyzine.com embeds are allowed" };
  }

  // Drop credentials / hash noise; keep path + query (Heyzine may use query params).
  parsed.username = "";
  parsed.password = "";
  parsed.hash = "";

  return { url: parsed.toString() };
}
