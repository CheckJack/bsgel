import { db } from "@/lib/db";
import { getFinalClientCategoryIds } from "@/lib/certifications";
import { resolveEffectiveUnitPrice, toNumberOrNull } from "@/lib/pricing/effective-price";
import { sanitizeProductListImages } from "@/lib/products/list-images";

const CACHE_TTL_MS = 2 * 60 * 1000;

export type CatalogueTone = {
  id: string;
  labelPt: string;
  labelEn: string;
  swatch: string;
};

export type CatalogueProduct = {
  id: string;
  slug: string;
  name: string;
  description: string;
  image: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categorySlug: string | null;
  tags: string[];
  price: number;
  regularPrice: number;
  onSale: boolean;
  sizes: { label: string; price: number | null }[];
  inStock: boolean;
  hemaFree: boolean;
  featured: boolean;
  createdAt: number;
  faq: { question: string; answer: string }[];
  /** Accent-free, lowercase haystacks used by search. */
  search: { name: string; meta: string; description: string };
};

export type CatalogueCertification = {
  id: string;
  name: string;
  description: string | null;
  categoryIds: Set<string>;
};

export type Catalogue = {
  products: CatalogueProduct[];
  bySlug: Map<string, CatalogueProduct>;
  byId: Map<string, CatalogueProduct>;
  tones: CatalogueTone[];
  /** Categories anyone may buy from (Final Client + categories no certification restricts). */
  openCategoryIds: Set<string>;
  /** Categories that need an approved professional certification. */
  professionalCategories: { id: string; name: string; slug: string }[];
  /** Active professional certifications users can apply for (system ones excluded). */
  certifications: CatalogueCertification[];
  loadedAt: number;
};

export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function stripHtml(html: string | null | undefined): string {
  if (!html) return "";
  return html
    .replace(/<(br|\/p|\/li|\/h\d)>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** Admin category names are often ALL CAPS ("VERNIZ GEL"); show them in title case. */
function displayCategoryName(name: string): string {
  const trimmed = name.trim();
  if (trimmed !== trimmed.toUpperCase()) return trimmed;
  return trimmed
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function readSizes(attributes: unknown): { label: string; price: number | null }[] {
  if (!attributes || typeof attributes !== "object") return [];
  const record = attributes as Record<string, unknown>;
  const raw = record.Size ?? record.size;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const e = entry as Record<string, unknown>;
      const label = typeof e.value === "string" ? e.value.trim() : "";
      return label ? { label, price: toNumberOrNull(e.price) } : null;
    })
    .filter((s): s is { label: string; price: number | null } => !!s);
}

function readFaq(faq: unknown): { question: string; answer: string }[] {
  if (!Array.isArray(faq)) return [];
  return faq
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const q = stripHtml(String((item as Record<string, unknown>).question ?? ""));
      const a = stripHtml(String((item as Record<string, unknown>).answer ?? ""));
      return q && a ? { question: q, answer: a } : null;
    })
    .filter((x): x is { question: string; answer: string } => !!x);
}

async function loadCatalogue(): Promise<Catalogue> {
  const [rows, toneRows, finalClientIds, restricted, certRows] = await Promise.all([
    db.product.findMany({
      where: { hidden: false },
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        price: true,
        salePrice: true,
        image: true,
        images: true,
        featured: true,
        outOfStock: true,
        hemaFree: true,
        attributes: true,
        faq: true,
        showcasingSections: true,
        createdAt: true,
        categoryId: true,
        category: { select: { name: true, slug: true } },
      },
    }),
    db.colourTone.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { showcasingSection: true, labelPt: true, labelEn: true, swatch: true },
    }),
    getFinalClientCategoryIds(),
    db.certificationCategory.findMany({
      where: { certification: { isSystem: false } },
      select: { categoryId: true, category: { select: { name: true, slug: true } } },
    }),
    db.certification.findMany({
      where: { isActive: true, isSystem: false },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        description: true,
        certificationCategories: { select: { categoryId: true } },
      },
    }),
  ]);

  const restrictedIds = new Set(restricted.map((r) => r.categoryId));
  const allCategoryIds = new Set(rows.map((r) => r.categoryId).filter(Boolean) as string[]);
  const openCategoryIds = new Set<string>(finalClientIds);
  allCategoryIds.forEach((id) => {
    if (!restrictedIds.has(id)) openCategoryIds.add(id);
  });

  const professionalCategories = new Map<string, { id: string; name: string; slug: string }>();
  restricted.forEach((r) => {
    if (openCategoryIds.has(r.categoryId) || professionalCategories.has(r.categoryId)) return;
    if (!allCategoryIds.has(r.categoryId)) return;
    professionalCategories.set(r.categoryId, {
      id: r.categoryId,
      name: displayCategoryName(r.category.name),
      slug: r.category.slug,
    });
  });

  const certifications: CatalogueCertification[] = certRows.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description?.trim() || null,
    categoryIds: new Set(c.certificationCategories.map((cc) => cc.categoryId)),
  }));

  const tones: CatalogueTone[] = toneRows.map((t) => ({
    id: t.showcasingSection,
    labelPt: t.labelPt,
    labelEn: t.labelEn,
    swatch: t.swatch,
  }));
  const toneLabel = new Map(tones.map((t) => [t.id, `${t.labelPt} ${t.labelEn}`]));

  const products: CatalogueProduct[] = rows.map((row) => {
    const regularPrice = toNumberOrNull(row.price) ?? 0;
    const price = resolveEffectiveUnitPrice(row.price, row.salePrice);
    const description = stripHtml(row.description);
    const sizes = readSizes(row.attributes);
    const media = sanitizeProductListImages({ id: row.id, image: row.image, images: row.images });
    const tags = row.showcasingSections.map((s) => s.trim().toLowerCase()).filter(Boolean);
    const meta = [
      row.category?.name,
      row.category?.slug,
      ...tags,
      ...tags.map((t) => toneLabel.get(t) || ""),
      ...sizes.map((s) => s.label),
      row.hemaFree ? "hema free hema-free" : "",
    ].join(" ");

    return {
      id: row.id,
      slug: row.slug || row.id,
      name: row.name.trim(),
      description,
      image: media.image ?? null,
      categoryId: row.categoryId,
      categoryName: row.category?.name?.trim() || null,
      categorySlug: row.category?.slug || null,
      tags,
      price,
      regularPrice,
      onSale: price < regularPrice,
      sizes,
      inStock: !row.outOfStock,
      hemaFree: row.hemaFree,
      featured: row.featured,
      createdAt: row.createdAt.getTime(),
      faq: readFaq(row.faq),
      search: {
        name: normalizeText(row.name),
        meta: normalizeText(meta),
        description: normalizeText(description.slice(0, 1200)),
      },
    };
  });

  return {
    products,
    bySlug: new Map(products.map((p) => [p.slug, p])),
    byId: new Map(products.map((p) => [p.id, p])),
    tones,
    openCategoryIds,
    professionalCategories: Array.from(professionalCategories.values()),
    certifications,
    loadedAt: Date.now(),
  };
}

let cached: Catalogue | null = null;
let inflight: Promise<Catalogue> | null = null;

/** Visible catalogue, cached briefly so a chat turn never hits the DB per tool call. */
export async function getCatalogue(): Promise<Catalogue> {
  if (cached && Date.now() - cached.loadedAt < CACHE_TTL_MS) return cached;
  if (!inflight) {
    inflight = loadCatalogue()
      .then((catalogue) => {
        cached = catalogue;
        return catalogue;
      })
      .finally(() => {
        inflight = null;
      });
  }
  // Serve stale data while refreshing rather than blocking the reply.
  return cached ?? inflight;
}

export function findCatalogueProduct(catalogue: Catalogue, key: string): CatalogueProduct | null {
  const k = decodeURIComponent(key || "").trim();
  return catalogue.bySlug.get(k) || catalogue.byId.get(k) || null;
}
