import { SchemaType, type FunctionDeclaration, type Schema } from "@google/generative-ai";
import type { Catalogue, CatalogueProduct } from "@/lib/shop-ai/catalogue";
import { findCatalogueProduct, normalizeText } from "@/lib/shop-ai/catalogue";
import { canPurchase, productTier, type ShopperAccess } from "@/lib/shop-ai/catalogue/access";
import { toModelSummary, toProductCard } from "@/lib/shop-ai/catalogue/cards";
import {
  SHOP_AI_PRODUCT_TYPES,
  SHOP_AI_SYSTEMS,
  searchCatalogue,
  type CatalogueSearchInput,
  type ShopAiSystem,
} from "@/lib/shop-ai/catalogue/search";
import { accountBlock, checkEligibility, describeAccount, listCertifications } from "@/lib/shop-ai/eligibility";
import type { ShopperProfile } from "@/lib/shop-ai/profile";
import type { ShopAiAccountBlock, ShopAiProductsBlock, ShopAiStep } from "@/lib/shop-ai/types";
import { isAllowedShopAiHref } from "@/lib/shop-ai/links";

const MAX_CARDS = 6;

export type ShopAiToolContext = {
  catalogue: Catalogue;
  profile: ShopperProfile;
  onProducts: (block: ShopAiProductsBlock) => void;
  onAccount: (block: ShopAiAccountBlock) => void;
  /** Products the tools returned this turn — the only ones fallback cards may use. */
  seen: Map<string, CatalogueProduct>;
  productsShown: boolean;
  accountShown: boolean;
};

function enumOf(values: string[], description: string): Schema {
  return { type: SchemaType.STRING, format: "enum", enum: values, description };
}

export function buildShopAiToolDeclarations(catalogue: Catalogue): FunctionDeclaration[] {
  return [
    {
      name: "search_products",
      description:
        "Search the live Bio Sculpture catalogue (visible products only). Combine a short keyword query with filters. Returns matches with price, stock and whether the user can buy them.",
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          query: {
            type: SchemaType.STRING,
            description:
              "Short keywords, e.g. a shade name/number ('pinotage', 'no.10'), finish ('glitter', 'chrome') or product name. Leave empty to browse by filters.",
          },
          system: enumOf(Object.keys(SHOP_AI_SYSTEMS), "Product line / system."),
          productType: enumOf(Object.keys(SHOP_AI_PRODUCT_TYPES), "Kind of product."),
          tone: enumOf(
            catalogue.tones.map((t) => t.id),
            `Colour family: ${catalogue.tones.map((t) => `${t.id} = ${t.labelEn}`).join("; ")}.`
          ),
          hemaFree: { type: SchemaType.BOOLEAN, description: "Only HEMA-free products." },
          onSale: { type: SchemaType.BOOLEAN, description: "Only discounted / promotion products." },
          inStockOnly: { type: SchemaType.BOOLEAN, description: "Only products in stock." },
          minPrice: { type: SchemaType.NUMBER, description: "Minimum price in EUR." },
          maxPrice: { type: SchemaType.NUMBER, description: "Maximum price in EUR." },
          sort: enumOf(["relevance", "price-asc", "price-desc", "newest"], "Ordering."),
          limit: { type: SchemaType.INTEGER, description: "Max results, 1–12 (default 8)." },
        },
      },
    },
    {
      name: "get_product",
      description:
        "Get full details of one product by slug: description, sizes with prices, FAQ, stock and access tier.",
      parameters: {
        type: SchemaType.OBJECT,
        properties: { slug: { type: SchemaType.STRING, description: "Product slug from search results." } },
        required: ["slug"],
      },
    },
    {
      name: "show_products",
      description: `Display product cards to the user (max ${MAX_CARDS}), in the order given. Use only slugs returned by search_products or get_product. Call at most once per reply.`,
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          slugs: {
            type: SchemaType.ARRAY,
            items: { type: SchemaType.STRING },
            description: "Product slugs, best match first.",
          },
          heading: {
            type: SchemaType.STRING,
            description: "Optional short heading in the user's language, e.g. 'Reds for Evo'.",
          },
          moreHref: {
            type: SchemaType.STRING,
            description: "Optional site-map page for browsing more, e.g. '/colours/reds-browns'.",
          },
        },
        required: ["slugs"],
      },
    },
    {
      name: "get_my_account",
      description:
        "The current user's own account: signed in or not, professional certification status (none, under review, approved, refused with reason), which professional ranges they can and can't buy, and the next steps. Also shows them a status card. Use for any question about their status, eligibility or certification.",
    },
    {
      name: "check_eligibility",
      description:
        "Whether the current user can buy a specific product (slug) or a product line (system), why not, and which certifications unlock it.",
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          slug: { type: SchemaType.STRING, description: "Product slug from search results." },
          system: enumOf(Object.keys(SHOP_AI_SYSTEMS), "Product line / system."),
        },
      },
    },
    {
      name: "get_certifications",
      description:
        "The professional certifications on offer, what each one unlocks, which ranges need none, and how to apply.",
    },
  ];
}

export function toolStep(name: string): ShopAiStep {
  if (name === "search_products") return "searching";
  if (name === "get_product") return "reading";
  if (name === "get_my_account" || name === "check_eligibility" || name === "get_certifications") {
    return "checking";
  }
  return "preparing";
}

function asString(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}
function asNumber(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}
function asEnum<T extends string>(v: unknown, allowed: readonly string[]): T | undefined {
  return typeof v === "string" && allowed.includes(v) ? (v as T) : undefined;
}

function showAccount(ctx: ShopAiToolContext) {
  if (ctx.accountShown) return;
  ctx.accountShown = true;
  ctx.onAccount(accountBlock(ctx.profile, ctx.catalogue));
}

function accessNote(product: CatalogueProduct, catalogue: Catalogue, access: ShopperAccess): string {
  if (productTier(product, catalogue) === "retail") return "Retail range: anyone can buy.";
  return canPurchase(product, access)
    ? "Professional range. This user is already allowed to buy it; don't mention certification."
    : "Professional range: this user can't buy it yet. Use check_eligibility to explain what unlocks it.";
}

export function executeShopAiTool(
  name: string,
  args: Record<string, unknown>,
  ctx: ShopAiToolContext
): Record<string, unknown> {
  const { catalogue, profile } = ctx;
  const { access } = profile;

  if (name === "search_products") {
    const input: CatalogueSearchInput = {
      query: asString(args.query),
      system: asEnum(args.system, Object.keys(SHOP_AI_SYSTEMS)),
      productType: asEnum(args.productType, Object.keys(SHOP_AI_PRODUCT_TYPES)),
      tone: asEnum(args.tone, catalogue.tones.map((t) => t.id)),
      hemaFree: args.hemaFree === true || undefined,
      onSale: args.onSale === true || undefined,
      inStockOnly: args.inStockOnly === true || undefined,
      minPrice: asNumber(args.minPrice),
      maxPrice: asNumber(args.maxPrice),
      sort: asEnum(args.sort, ["relevance", "price-asc", "price-desc", "newest"]),
      limit: asNumber(args.limit),
    };
    const { total, products } = searchCatalogue(catalogue, input);
    products.forEach((p) => ctx.seen.set(p.id, p));
    return {
      totalMatches: total,
      results: products.map((p) => toModelSummary(p, catalogue, access)),
      note: total === 0 ? "No matches. Try fewer filters or a broader query." : undefined,
    };
  }

  if (name === "get_product") {
    const product = findCatalogueProduct(catalogue, asString(args.slug) || "");
    if (!product) return { error: "Product not found or not available on the store." };
    ctx.seen.set(product.id, product);
    return {
      ...toModelSummary(product, catalogue, access),
      description: product.description.slice(0, 1400),
      sizes: product.sizes,
      faq: product.faq.slice(0, 5).map((f) => ({
        question: f.question.slice(0, 200),
        answer: f.answer.slice(0, 400),
      })),
      accessNote: accessNote(product, catalogue, access),
    };
  }

  if (name === "show_products") {
    const slugs = Array.isArray(args.slugs) ? args.slugs.filter((s) => typeof s === "string") : [];
    const seen = new Set<string>();
    const items = slugs
      .map((slug) => findCatalogueProduct(catalogue, slug as string))
      .filter((p): p is NonNullable<typeof p> => !!p && !seen.has(p.id) && !!seen.add(p.id))
      .slice(0, MAX_CARDS)
      .map((p) => toProductCard(p, catalogue, access));

    if (!items.length) return { error: "None of those slugs exist. Search first and use returned slugs." };

    const moreHref = asString(args.moreHref);
    ctx.productsShown = true;
    ctx.onProducts({
      heading: asString(args.heading)?.slice(0, 80) ?? null,
      items,
      moreHref: isAllowedShopAiHref(moreHref) ? moreHref : null,
    });
    return { shown: items.map((i) => i.name) };
  }

  if (name === "get_my_account") {
    showAccount(ctx);
    return describeAccount(profile, catalogue);
  }

  if (name === "check_eligibility") {
    const slug = asString(args.slug);
    const product = slug ? findCatalogueProduct(catalogue, slug) : null;
    if (slug && !product) return { error: "Product not found. Search first and use a returned slug." };
    if (product) ctx.seen.set(product.id, product);
    const result = checkEligibility(
      { product, system: asEnum<ShopAiSystem>(args.system, Object.keys(SHOP_AI_SYSTEMS)) },
      profile,
      catalogue
    );
    const blocked =
      ("userCanBuy" in result && result.userCanBuy === false) ||
      ("ranges" in result && !!result.ranges?.some((r) => !r.userCanBuy));
    if (!blocked) return result;
    // The status card carries the right buttons (sign in, upload, resubmit…).
    showAccount(ctx);
    return { ...result, account: describeAccount(profile, catalogue) };
  }

  if (name === "get_certifications") return listCertifications(catalogue);

  return { error: `Unknown tool ${name}` };
}

function mentionKeys(product: CatalogueProduct): string[] {
  const name = normalizeText(product.name);
  const keys = [name];
  // Shades are named "No.10 - Pinotage": the model often writes just "Pinotage".
  const shade = /^no\.?\s*\d+\s*-\s*(.+)$/.exec(name)?.[1]?.trim();
  if (shade && shade.length >= 4) keys.push(shade);
  return keys;
}

/**
 * Safety net for replies that name products without calling show_products:
 * attach cards for products the tools returned this turn AND the reply names,
 * in the order they are mentioned.
 */
export function fallbackCards(replyText: string, ctx: ShopAiToolContext): ShopAiProductsBlock | null {
  if (ctx.productsShown || !ctx.seen.size || !replyText.trim()) return null;
  const text = normalizeText(replyText);
  const mentioned = Array.from(ctx.seen.values())
    .map((product) => {
      const positions = mentionKeys(product)
        .map((key) => text.indexOf(key))
        .filter((i) => i >= 0);
      return { product, at: positions.length ? Math.min(...positions) : -1 };
    })
    .filter((m) => m.at >= 0)
    .sort((a, b) => a.at - b.at)
    .slice(0, 4);

  if (!mentioned.length) return null;
  return {
    heading: null,
    items: mentioned.map((m) => toProductCard(m.product, ctx.catalogue, ctx.profile.access)),
    moreHref: null,
  };
}
