import { normalizeText, type Catalogue, type CatalogueProduct } from "@/lib/shop-ai/catalogue";

/** Product lines the assistant can filter by, mapped to tags and categories. */
export const SHOP_AI_SYSTEMS = {
  evo: { tags: ["evo"], categories: ["verniz-gel"] },
  biogel: { tags: ["biogel"], categories: ["biogel"] },
  gemini: { tags: ["gemini"], categories: ["verniz-clssico"] },
  ethos: { tags: ["ethos"], categories: ["ethos"] },
  spa: { tags: ["hand-care", "foot-care"], categories: ["spa"] },
  "colour-builder": { tags: [], categories: ["colour-builder-gel"] },
} as const;

export const SHOP_AI_PRODUCT_TYPES = {
  bases: { tags: ["bases"], categories: [] },
  builders: { tags: ["builders"], categories: [] },
  "top-coats": { tags: ["top-coats"], categories: [] },
  softs: { tags: ["softs"], categories: ["softs"] },
  extensions: { tags: ["extensao"], categories: ["extensao"] },
  tips: { tags: ["tips"], categories: [] },
  "nail-art": { tags: ["nail-art"], categories: [] },
  brushes: { tags: ["pinceis"], categories: [] },
  tools: { tags: ["utensilios"], categories: [] },
  "files-buffers": { tags: ["lima-buffs"], categories: [] },
  solutions: { tags: ["solventes"], categories: ["solues"] },
  "lamps-electronics": { tags: ["eletronicos"], categories: ["eletrnicos"] },
  accessories: { tags: [], categories: ["acessrios"] },
  "hand-care": { tags: ["hand-care"], categories: [] },
  "foot-care": { tags: ["foot-care"], categories: [] },
} as const;

export type ShopAiSystem = keyof typeof SHOP_AI_SYSTEMS;
export type ShopAiProductType = keyof typeof SHOP_AI_PRODUCT_TYPES;

export type CatalogueSearchInput = {
  query?: string;
  system?: ShopAiSystem;
  productType?: ShopAiProductType;
  tone?: string;
  hemaFree?: boolean;
  onSale?: boolean;
  inStockOnly?: boolean;
  minPrice?: number;
  maxPrice?: number;
  sort?: "relevance" | "price-asc" | "price-desc" | "newest";
  limit?: number;
};

const STOPWORDS = new Set(
  (
    "a o as os um uma de da do das dos e em no na nos nas para por com sem que qual quais me meu minha " +
    "quero queria preciso procuro gostava ter algo produto produtos unha unhas cor cores " +
    "the an and or of for to in on with without i me my want need looking some product products nail nails colour color"
  ).split(" ")
);

function tokenize(query: string): string[] {
  return Array.from(
    new Set(
      normalizeText(query)
        .split(/[^a-z0-9.]+/)
        .map((t) => t.replace(/^\.+|\.+$/g, ""))
        .filter((t) => t.length >= 2 && !STOPWORDS.has(t))
    )
  );
}

function matchesGroup(
  product: CatalogueProduct,
  group: { tags: readonly string[]; categories: readonly string[] }
): boolean {
  return (
    group.tags.some((t) => product.tags.includes(t)) ||
    (!!product.categorySlug && group.categories.includes(product.categorySlug))
  );
}

function wordStart(haystack: string, token: string): boolean {
  const i = haystack.indexOf(token);
  if (i === -1) return false;
  return i === 0 || /[^a-z0-9]/.test(haystack[i - 1]!);
}

function score(product: CatalogueProduct, tokens: string[]): number {
  let total = 0;
  let matched = 0;
  for (const token of tokens) {
    let s = 0;
    if (wordStart(product.search.name, token)) s += 6;
    else if (product.search.name.includes(token)) s += 4;
    if (product.search.meta.includes(token)) s += 3;
    if (product.search.description.includes(token)) s += 1;
    if (s > 0) matched++;
    total += s;
  }
  if (matched === tokens.length && tokens.length > 1) total += 5;
  return total;
}

export function searchCatalogue(
  catalogue: Catalogue,
  input: CatalogueSearchInput
): { total: number; products: CatalogueProduct[] } {
  const limit = Math.min(Math.max(input.limit ?? 8, 1), 12);
  const tokens = input.query ? tokenize(input.query) : [];

  let pool = catalogue.products.filter((p) => {
    if (input.system && !matchesGroup(p, SHOP_AI_SYSTEMS[input.system])) return false;
    if (input.productType && !matchesGroup(p, SHOP_AI_PRODUCT_TYPES[input.productType])) return false;
    if (input.tone && !p.tags.includes(input.tone)) return false;
    if (input.hemaFree && !p.hemaFree) return false;
    if (input.onSale && !(p.onSale || p.tags.includes("promocoes"))) return false;
    if (input.inStockOnly && !p.inStock) return false;
    if (input.minPrice != null && p.price < input.minPrice) return false;
    if (input.maxPrice != null && p.price > input.maxPrice) return false;
    return true;
  });

  const scores = new Map<string, number>();
  if (tokens.length) {
    pool = pool.filter((p) => {
      const s = score(p, tokens);
      scores.set(p.id, s);
      return s > 0;
    });
  }

  const sort = input.sort ?? "relevance";
  pool.sort((a, b) => {
    if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
    if (sort === "price-asc") return a.price - b.price;
    if (sort === "price-desc") return b.price - a.price;
    if (sort === "newest") return b.createdAt - a.createdAt;
    const diff = (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0);
    if (diff) return diff;
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return a.name.localeCompare(b.name, "pt");
  });

  return { total: pool.length, products: pool.slice(0, limit) };
}
