import { db } from "@/lib/db";
import {
  canUserPurchaseProduct,
  categoryRequiresCertification,
  productRequiresCertificationGate,
} from "@/lib/certifications";
import { DEFAULT_COLOUR_TONES } from "@/lib/colour-tones";
import { isTryOnColourName } from "@/lib/nail-tryon/eligible";

export type TryOnPurchase = "ok" | "signin" | "certification";

export type TryOnItem = {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  price: number;
  compareAt: number | null;
  outOfStock: boolean;
  purchase: TryOnPurchase;
};

export type TryOnContext = {
  shade: TryOnItem;
  similar: TryOnItem[];
  companions: TryOnItem[];
  bundle: TryOnItem | null;
};

const LINE_SECTIONS = ["gemini", "evo", "biogel"] as const;
type Line = (typeof LINE_SECTIONS)[number];

const TONE_SECTIONS = new Set([
  ...DEFAULT_COLOUR_TONES.map((tone) => tone.showcasingSection),
  "greys-blacks",
]);

/** Name patterns for "complete the look" per product line, in display order. */
const LINE_COMPANIONS: Record<Line, RegExp[]> = {
  gemini: [/the base/i, /the top/i],
  evo: [/^flex base gel$/i, /^gloss - top coat$/i],
  biogel: [/^base gel 4,5/i, /^gloss - top coat$/i],
};

const LINE_BUNDLE: Partial<Record<Line, RegExp>> = {
  gemini: /base, top e cor/i,
};

const SIMILAR_LIMIT = 8;

const productSelect = {
  id: true,
  slug: true,
  name: true,
  image: true,
  images: true,
  price: true,
  salePrice: true,
  outOfStock: true,
  purchaseAccess: true,
  categoryId: true,
  category: { select: { id: true, slug: true } },
  showcasingSections: true,
} as const;

type Row = {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  images: string[];
  price: unknown;
  salePrice: unknown;
  outOfStock: boolean;
  purchaseAccess: unknown;
  categoryId: string | null;
  category: { id: string; slug: string } | null;
  showcasingSections: string[];
};

function money(value: unknown): number | null {
  if (value == null) return null;
  const n = Number(String(value));
  return Number.isFinite(n) ? n : null;
}

async function purchaseFor(row: Row, userId: string | null): Promise<TryOnPurchase> {
  if (userId) {
    const access = await canUserPurchaseProduct(userId, row.id);
    return access.canPurchase ? "ok" : "certification";
  }
  const categoryCert = await categoryRequiresCertification(row.categoryId, row.category?.slug);
  return productRequiresCertificationGate(row.purchaseAccess, categoryCert)
    ? "certification"
    : "signin";
}

async function toItem(row: Row, userId: string | null): Promise<TryOnItem> {
  const price = money(row.price) ?? 0;
  const sale = money(row.salePrice);
  const onSale = sale != null && sale > 0 && sale < price;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    image: row.image || row.images[0] || null,
    price: onSale ? sale : price,
    compareAt: onSale ? price : null,
    outOfStock: row.outOfStock,
    purchase: await purchaseFor(row, userId),
  };
}

async function findSimilar(shade: Row, line: Line | undefined): Promise<Row[]> {
  const tone = shade.showcasingSections.find((s) => TONE_SECTIONS.has(s));
  const base = {
    hidden: false,
    outOfStock: false,
    NOT: { id: shade.id },
  };

  const picked: Row[] = [];
  const seen = new Set<string>([shade.id]);
  const take = (rows: Row[]) => {
    for (const row of rows) {
      if (picked.length >= SIMILAR_LIMIT) return;
      if (seen.has(row.id) || !isTryOnColourName(row.name)) continue;
      if (!row.image && !row.images[0]) continue;
      seen.add(row.id);
      picked.push(row);
    }
  };

  if (line && tone) {
    take(
      (await db.product.findMany({
        where: { ...base, showcasingSections: { hasEvery: [line, tone] } },
        select: productSelect,
        orderBy: [{ featured: "desc" }, { updatedAt: "desc" }],
        take: SIMILAR_LIMIT * 2,
      })) as Row[]
    );
  }
  if (picked.length < SIMILAR_LIMIT && line) {
    take(
      (await db.product.findMany({
        where: { ...base, showcasingSections: { has: line } },
        select: productSelect,
        orderBy: [{ featured: "desc" }, { updatedAt: "desc" }],
        take: SIMILAR_LIMIT * 3,
      })) as Row[]
    );
  }
  if (picked.length < SIMILAR_LIMIT && tone) {
    take(
      (await db.product.findMany({
        where: { ...base, showcasingSections: { has: tone } },
        select: productSelect,
        orderBy: [{ featured: "desc" }, { updatedAt: "desc" }],
        take: SIMILAR_LIMIT * 2,
      })) as Row[]
    );
  }
  return picked;
}

async function findCompanions(line: Line | undefined): Promise<{ companions: Row[]; bundle: Row | null }> {
  if (!line) return { companions: [], bundle: null };
  const candidates = (await db.product.findMany({
    where: {
      hidden: false,
      OR: [
        { name: { contains: "base", mode: "insensitive" } },
        { name: { contains: "top", mode: "insensitive" } },
        { name: { contains: "pack", mode: "insensitive" } },
      ],
    },
    select: productSelect,
    take: 120,
  })) as Row[];

  const companions: Row[] = [];
  for (const pattern of LINE_COMPANIONS[line]) {
    const match = candidates.find((row) => pattern.test(row.name) && !row.outOfStock);
    if (match && !companions.some((c) => c.id === match.id)) companions.push(match);
  }

  const bundlePattern = LINE_BUNDLE[line];
  const bundle = bundlePattern
    ? candidates.find((row) => bundlePattern.test(row.name) && !row.outOfStock) ?? null
    : null;

  return { companions, bundle };
}

export async function getTryOnContext(slug: string, userId: string | null): Promise<TryOnContext | null> {
  const shade = (await db.product.findFirst({
    where: { slug, hidden: false },
    select: productSelect,
  })) as Row | null;
  if (!shade) return null;

  const line = LINE_SECTIONS.find((l) => shade.showcasingSections.includes(l));
  const [similarRows, { companions, bundle }] = await Promise.all([
    findSimilar(shade, line),
    findCompanions(line),
  ]);

  const [shadeItem, similar, companionItems, bundleItem] = await Promise.all([
    toItem(shade, userId),
    Promise.all(similarRows.map((row) => toItem(row, userId))),
    Promise.all(companions.map((row) => toItem(row, userId))),
    bundle ? toItem(bundle, userId) : Promise.resolve(null),
  ]);

  return { shade: shadeItem, similar, companions: companionItems, bundle: bundleItem };
}
