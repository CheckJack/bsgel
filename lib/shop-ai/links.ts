/** Top-level storefront sections the assistant may link to (matches the prompt site map). */
const ALLOWED_ROOTS = new Set([
  "products",
  "bio-gel",
  "evo",
  "gemini",
  "ethos",
  "colours",
  "spa",
  "natural-nail-treatments",
  "builders",
  "bases",
  "softs",
  "extensao",
  "tips",
  "nail-art",
  "pinceis",
  "utensilios",
  "lima-buffs",
  "eletronicos",
  "solventes",
  "bundles",
  "kits-treino",
  "promocoes",
  "training",
  "diagnosis",
  "salons",
  "find-your-salon",
  "dashboard",
  "login",
  "contact",
  "terms-and-returns",
  "privacy",
  "blog",
]);

export function isAllowedShopAiHref(href: string | null | undefined): href is string {
  if (!href || !href.startsWith("/") || href.startsWith("//")) return false;
  const root = href.slice(1).split(/[/?#]/)[0] ?? "";
  return ALLOWED_ROOTS.has(root);
}
