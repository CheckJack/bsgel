import type { Metadata } from "next";
import { absoluteUrl, getSiteOrigin } from "@/lib/seo/product-seo";
import { DEFAULT_OG_IMAGE } from "@/lib/seo/og-image";

const SITE_NAME = "Bio Sculpture";
const TITLE_MAX = 65;
const DESC_MAX = 160;

function truncate(text: string, max: number) {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= max) return cleaned;
  return `${cleaned.slice(0, max - 1).trim()}…`;
}

function stripHtml(html: string | null | undefined) {
  if (!html) return "";
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildBlogPostMetadata(post: {
  title: string;
  slug: string;
  excerpt?: string | null;
  content?: string | null;
  image?: string | null;
  imageAlt?: string | null;
  heroImage?: string | null;
  heroImageAlt?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  publishedAt?: string | null;
}): Metadata {
  const seoTitle = post.seoTitle?.trim();
  const title = truncate(
    seoTitle ? seoTitle : `${post.title} | BIO News`,
    TITLE_MAX
  );
  const description = truncate(
    stripHtml(post.seoDescription) ||
      stripHtml(post.excerpt) ||
      stripHtml(post.content) ||
      `Leia “${post.title}” na BIO News by Bio Sculpture.`,
    DESC_MAX
  );
  const canonicalPath = `/blog/${encodeURIComponent(post.slug)}`;
  const canonical = absoluteUrl(canonicalPath);
  const ogImage = post.heroImage || post.image || DEFAULT_OG_IMAGE;
  const ogImageAbs = absoluteUrl(ogImage);
  const ogAlt =
    post.heroImageAlt?.trim() ||
    post.imageAlt?.trim() ||
    post.title;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: SITE_NAME,
      type: "article",
      ...(post.publishedAt ? { publishedTime: post.publishedAt } : {}),
      images: [{ url: ogImageAbs, alt: ogAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageAbs],
    },
  };
}

export function buildBlogPostJsonLd(post: {
  title: string;
  slug: string;
  excerpt?: string | null;
  content?: string | null;
  image?: string | null;
  heroImage?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  publishedAt?: string | null;
  author?: string | null;
}) {
  const origin = getSiteOrigin();
  const url = absoluteUrl(`/blog/${encodeURIComponent(post.slug)}`);
  const image = post.heroImage || post.image;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.seoTitle?.trim() || post.title,
    description:
      stripHtml(post.seoDescription) ||
      stripHtml(post.excerpt) ||
      stripHtml(post.content)?.slice(0, 160) ||
      undefined,
    url,
    ...(origin ? { mainEntityOfPage: url } : {}),
    ...(image ? { image: absoluteUrl(image) } : {}),
    ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
    ...(post.author
      ? { author: { "@type": "Person", name: post.author } }
      : { author: { "@type": "Organization", name: SITE_NAME } }),
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      ...(origin ? { url: origin } : {}),
    },
  };
}

export { buildFaqJsonLd as buildBlogFaqJsonLd } from "@/lib/faq";
