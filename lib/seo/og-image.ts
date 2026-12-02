/** Default / route-specific Open Graph images (absolute path under /public). */

/** Prefer compact share assets under /public/og (not multi‑MB hero PNGs). */
export const DEFAULT_OG_IMAGE = "/og/social-colours.png";

const ROUTE_OG_IMAGES: Array<{ prefix: string; src: string }> = [
  { prefix: "/colours", src: "/og/social-colours.png" },
  { prefix: "/spa", src: "/og/social-spa.png" },
  { prefix: "/gemini", src: "/og/social-gemini.png" },
  { prefix: "/evo", src: "/og/social-evo.png" },
  { prefix: "/ethos", src: "/og/social-ethos.png" },
  { prefix: "/training", src: "/og/social-training.png" },
  { prefix: "/pinceis", src: "/og/social-pinceis.png" },
  { prefix: "/utensilios", src: "/og/social-utensilios.png" },
  { prefix: "/lima-buffs", src: "/og/social-lima-buffs.png" },
  { prefix: "/nail-art", src: "/og/social-nail-art.png" },
  { prefix: "/eletronicos", src: "/og/social-eletronicos.png" },
  { prefix: "/tips", src: "/og/social-tips.png" },
  { prefix: "/bio-gel", src: "/og/social-colours.png" },
  { prefix: "/builders", src: "/og/social-colours.png" },
  { prefix: "/bases", src: "/og/social-colours.png" },
  { prefix: "/softs", src: "/og/social-colours.png" },
  { prefix: "/extensao", src: "/og/social-colours.png" },
  { prefix: "/promocoes", src: "/og/social-colours.png" },
  { prefix: "/solventes", src: "/og/social-colours.png" },
  { prefix: "/blog", src: "/blog-hero-custom.png" },
  { prefix: "/natural-nail-treatments", src: "/og/social-ethos.png" },
  { prefix: "/products", src: "/og/social-colours.png" },
  { prefix: "/salons", src: DEFAULT_OG_IMAGE },
  { prefix: "/find-your-salon", src: DEFAULT_OG_IMAGE },
  { prefix: "/about", src: "/elmien-about.jpg" },
  { prefix: "/contact", src: DEFAULT_OG_IMAGE },
];

export function ogImageForPath(pathname: string): string {
  const path = (pathname.split("?")[0] || "/").replace(/\/$/, "") || "/";
  if (path === "/") return DEFAULT_OG_IMAGE;

  for (const rule of ROUTE_OG_IMAGES) {
    if (path === rule.prefix || path.startsWith(`${rule.prefix}/`)) {
      return rule.src;
    }
  }

  return DEFAULT_OG_IMAGE;
}

export function resolveOgImageSrc(
  pathname: string,
  explicit?: string | null
): string {
  const raw = (explicit || "").trim();
  if (raw) return raw;
  return ogImageForPath(pathname);
}
