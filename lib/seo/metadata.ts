import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { findRouteDefinition, SITE_ROUTE_DEFINITIONS } from "@/lib/seo/site-routes";
import { resolveOgImageSrc } from "@/lib/seo/og-image";

const SITE_NAME = "Bio Sculpture";
const TITLE_MAX = 65;
const DESC_MAX = 160;

function truncate(text: string, max: number) {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trim()}…`;
}

function siteOrigin() {
  return (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXTAUTH_URL || "").replace(
    /\/$/,
    ""
  );
}

function toAbsolute(src: string, baseUrl: string) {
  if (!src) return undefined;
  if (src.startsWith("http://") || src.startsWith("https://")) return src;
  if (!baseUrl) return src;
  return `${baseUrl}${src.startsWith("/") ? src : `/${src}`}`;
}

function buildOpenGraph(opts: {
  title: string;
  description?: string;
  path: string;
  canonical?: string;
  explicitImage?: string | null;
}): Pick<Metadata, "openGraph" | "twitter"> {
  const baseUrl = siteOrigin();
  const ogImage = toAbsolute(
    resolveOgImageSrc(opts.path, opts.explicitImage),
    baseUrl
  );
  return {
    openGraph: {
      title: opts.title,
      description: opts.description,
      url: opts.canonical,
      siteName: SITE_NAME,
      type: "website",
      ...(ogImage ? { images: [{ url: ogImage, width: 1200, height: 630 }] } : {}),
    },
    twitter: {
      card: ogImage ? "summary_large_image" : "summary",
      title: opts.title,
      description: opts.description,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
  };
}

function matchDynamicPath(pathname: string): string | null {
  const exact = findRouteDefinition(pathname);
  if (exact) return pathname;

  for (const route of SITE_ROUTE_DEFINITIONS) {
    if (!route.isDynamic || !route.path.includes("[")) continue;
    const pattern = route.path.replace(/\[[^\]]+\]/g, "[^/]+");
    const re = new RegExp(`^${pattern}$`);
    if (re.test(pathname)) return route.path;
  }
  return null;
}

const getCachedPageSeo = unstable_cache(
  async (path: string) => db.sitePageSeo.findUnique({ where: { path } }),
  ["site-page-seo"],
  { revalidate: 300 }
);

export async function getMetadataForPath(pathname: string): Promise<Metadata> {
  const normalized = pathname.split("?")[0] || "/";

  // Private / transactional surfaces should not be indexed.
  if (
    normalized.startsWith("/admin") ||
    normalized.startsWith("/dashboard") ||
    normalized.startsWith("/cart") ||
    normalized.startsWith("/checkout") ||
    normalized.startsWith("/login") ||
    normalized.startsWith("/register") ||
    normalized.startsWith("/orders") ||
    normalized.startsWith("/api")
  ) {
    return {
      title: SITE_NAME,
      robots: { index: false, follow: false },
    };
  }

  // Per-product metadata is handled in app/(shop)/products/[id]/page.tsx
  if (/^\/products\/[^/]+$/.test(normalized) && normalized !== "/products") {
    return {
      title: SITE_NAME,
      description: "Produtos profissionais Bio Sculpture para unhas e formação.",
    };
  }

  // Per-course metadata is handled in app/training/[id]/page.tsx
  if (/^\/training\/[^/]+$/.test(normalized) && normalized !== "/training") {
    return {
      title: SITE_NAME,
      description: "Formação profissional Bio Sculpture.",
    };
  }

  // Per-article metadata is handled in app/blog/[slug]/page.tsx
  if (/^\/blog\/[^/]+$/.test(normalized) && normalized !== "/blog") {
    return {
      title: SITE_NAME,
      description: "Notícias e artigos BIO News by Bio Sculpture.",
    };
  }

  // Prefer exact DB path (covers catch-all shop sections like /pinceis).
  let record = await getCachedPageSeo(normalized);
  const routeKey = matchDynamicPath(normalized);
  if (!record && routeKey && routeKey !== normalized) {
    record = await getCachedPageSeo(routeKey);
  }

  if (!record) {
    const def =
      findRouteDefinition(normalized) ||
      (routeKey ? findRouteDefinition(routeKey) : undefined);
    if (def) {
      const title = truncate(def.defaultTitle, TITLE_MAX);
      const description = truncate(def.defaultDescription, DESC_MAX);
      const baseUrl = siteOrigin();
      const canonical = baseUrl ? `${baseUrl}${normalized}` : normalized;
      return {
        title,
        description,
        alternates: { canonical },
        ...buildOpenGraph({
          title,
          description,
          path: normalized,
          canonical,
          explicitImage: def.defaultMedia?.[0]?.src,
        }),
      };
    }
    const title = SITE_NAME;
    const description =
      "Produtos profissionais Bio Sculpture para unhas e formação.";
    return {
      title,
      description,
      ...buildOpenGraph({ title, description, path: normalized }),
    };
  }

  const title = truncate(record.title || record.name, TITLE_MAX);
  const description = truncate(record.description || "", DESC_MAX) || undefined;
  const canonicalPath = record.permalink || record.path;
  const baseUrl = siteOrigin();
  const canonical = baseUrl ? `${baseUrl}${canonicalPath}` : canonicalPath;

  // Prefer Admin ogImage; otherwise curated /public/og share art (not page media).
  return {
    title,
    description,
    alternates: canonical ? { canonical } : undefined,
    ...buildOpenGraph({
      title,
      description,
      path: normalized,
      canonical,
      explicitImage: record.ogImage,
    }),
  };
}

export function validateSeoInput(input: {
  title?: string | null;
  description?: string | null;
  permalink?: string | null;
}) {
  const errors: string[] = [];
  if (input.title && input.title.length > TITLE_MAX) {
    errors.push(`Title must be ${TITLE_MAX} characters or fewer`);
  }
  if (input.description && input.description.length > DESC_MAX) {
    errors.push(`Meta description must be ${DESC_MAX} characters or fewer`);
  }
  if (input.permalink && !input.permalink.startsWith("/")) {
    errors.push("Permalink must start with /");
  }
  if (input.permalink && /\s/.test(input.permalink)) {
    errors.push("Permalink cannot contain spaces");
  }
  return errors;
}
