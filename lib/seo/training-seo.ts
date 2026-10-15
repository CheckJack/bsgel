import type { Metadata } from "next";
import { db } from "@/lib/db";
import { absoluteUrl, getSiteOrigin } from "@/lib/seo/product-seo";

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

export async function getTrainingProgramForSeo(id: string) {
  if (!id?.trim()) return null;
  return db.trainingProgram.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      description: true,
      image: true,
      isActive: true,
    },
  });
}

export function buildTrainingMetadata(program: {
  id: string;
  title: string;
  description?: string | null;
  image?: string | null;
}): Metadata {
  const title = truncate(`${program.title} | Formação Bio Sculpture`, TITLE_MAX);
  const description = truncate(
    stripHtml(program.description) ||
      `Detalhes, datas e inscrição em ${program.title} — formação profissional Bio Sculpture.`,
    DESC_MAX
  );
  const canonicalPath = `/training/${encodeURIComponent(program.id)}`;
  const canonical = absoluteUrl(canonicalPath);
  const ogImageAbs = program.image ? absoluteUrl(program.image) : undefined;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: SITE_NAME,
      type: "website",
      ...(ogImageAbs ? { images: [{ url: ogImageAbs, alt: program.title }] } : {}),
    },
    twitter: {
      card: ogImageAbs ? "summary_large_image" : "summary",
      title,
      description,
      ...(ogImageAbs ? { images: [ogImageAbs] } : {}),
    },
  };
}

export function buildTrainingJsonLd(program: {
  id: string;
  title: string;
  description?: string | null;
  image?: string | null;
}) {
  const origin = getSiteOrigin() || "https://biosculpture.pt";
  const url = `${origin}/training/${encodeURIComponent(program.id)}`;
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: program.title,
    description:
      stripHtml(program.description) ||
      `Formação profissional Bio Sculpture: ${program.title}`,
    provider: {
      "@type": "Organization",
      name: SITE_NAME,
      url: origin,
    },
    url,
    ...(program.image ? { image: absoluteUrl(program.image) } : {}),
  };
}
