import fs from "fs";
import path from "path";
import { SITE_URL } from "@/lib/email/config";

export type InlineEmailImage = {
  filename: string;
  content: Buffer;
  contentType: string;
  cid: string;
  contentDisposition: "inline";
};

/** Map /api/blogs/media/X → /uploads/blogs/X (actual disk path under public/). */
export function normalizeBlogImagePathname(pathname: string): string {
  const match = pathname.match(/^\/api\/blogs\/media\/([^/?#]+)$/);
  if (match) return `/uploads/blogs/${match[1]}`;
  return pathname;
}

function localPublicPath(imageUrl: string): string | null {
  try {
    let pathname = imageUrl;
    if (/^https?:\/\//i.test(imageUrl)) {
      const u = new URL(imageUrl);
      pathname = u.pathname;
    } else if (imageUrl.startsWith("//")) {
      try {
        pathname = new URL(`https:${imageUrl}`).pathname;
      } catch {
        return null;
      }
    }
    if (!pathname.startsWith("/")) pathname = `/${pathname}`;
    if (pathname.includes("..")) return null;
    pathname = normalizeBlogImagePathname(pathname);
    return path.join(process.cwd(), "public", pathname.replace(/^\//, ""));
  } catch {
    return null;
  }
}

function contentTypeForExt(ext: string): string {
  switch (ext.toLowerCase()) {
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".gif":
      return "image/gif";
    case ".webp":
      return "image/webp";
    default:
      return "image/jpeg";
  }
}

async function readImageBuffer(imageUrl: string): Promise<Buffer | null> {
  const local = localPublicPath(imageUrl);
  if (local && fs.existsSync(local)) {
    try {
      return fs.readFileSync(local);
    } catch {
      // fall through to fetch
    }
  }

  const absolute = /^https?:\/\//i.test(imageUrl)
    ? imageUrl
    : `${SITE_URL}${imageUrl.startsWith("/") ? "" : "/"}${imageUrl}`;

  try {
    // Prefer local Next when absolute points at production and file is local-only
    const localFallback = localPublicPath(absolute);
    if (localFallback && fs.existsSync(localFallback)) {
      return fs.readFileSync(localFallback);
    }

    const res = await fetch(absolute, { cache: "no-store" });
    if (!res.ok) return null;
    const ab = await res.arrayBuffer();
    return Buffer.from(ab);
  } catch {
    return null;
  }
}

/**
 * Load product/training images and prepare CID inline attachments.
 * Images are resized to ~112px JPEG so Gmail embeds them reliably without
 * fetching biosculpture.pt through the image proxy.
 */
export async function buildInlineProductImages(
  imageUrls: Array<string | null | undefined>
): Promise<{
  /** Original URL → cid:... src for <img> */
  cidByUrl: Map<string, string>;
  attachments: InlineEmailImage[];
}> {
  const cidByUrl = new Map<string, string>();
  const attachments: InlineEmailImage[] = [];
  const seen = new Map<string, string>(); // url → cid

  let index = 0;
  for (const raw of imageUrls) {
    if (!raw || raw.startsWith("data:") || raw.startsWith("blob:")) continue;
    if (seen.has(raw)) {
      cidByUrl.set(raw, `cid:${seen.get(raw)!}`);
      continue;
    }

    const buf = await readImageBuffer(raw);
    if (!buf || buf.length === 0) continue;

    let content = buf;
    let contentType = "image/jpeg";
    let filename = `product-${index}.jpg`;

    try {
      const sharp = (await import("sharp")).default;
      content = await sharp(buf)
        .rotate()
        .resize(112, 112, { fit: "contain", background: { r: 250, g: 250, b: 250, alpha: 1 } })
        .jpeg({ quality: 82, mozjpeg: true })
        .toBuffer();
      contentType = "image/jpeg";
      filename = `product-${index}.jpg`;
    } catch {
      const ext = path.extname(localPublicPath(raw) || raw).toLowerCase() || ".jpg";
      contentType = contentTypeForExt(ext);
      filename = `product-${index}${ext === ".jpeg" ? ".jpg" : ext}`;
    }

    const cid = `order-product-${index}`;
    seen.set(raw, cid);
    cidByUrl.set(raw, `cid:${cid}`);
    attachments.push({
      filename,
      content,
      contentType,
      cid,
      contentDisposition: "inline",
    });
    index += 1;
  }

  return { cidByUrl, attachments };
}

export const BLOG_HERO_CID = "blog-newsletter-hero";

/**
 * Embed blog hero/thumbnail as a wide CID JPEG for newsletters.
 * Resolves /api/blogs/media/* to public/uploads/blogs/*.
 */
export async function buildInlineBlogHeroImage(
  imageUrl?: string | null
): Promise<{
  cidSrc: string | null;
  absoluteSrc: string | null;
  attachment: InlineEmailImage | null;
}> {
  if (!imageUrl || imageUrl.startsWith("data:") || imageUrl.startsWith("blob:")) {
    return { cidSrc: null, absoluteSrc: null, attachment: null };
  }

  let absoluteSrc: string | null = null;
  try {
    if (/^https?:\/\//i.test(imageUrl)) {
      const u = new URL(imageUrl);
      u.pathname = normalizeBlogImagePathname(u.pathname);
      absoluteSrc = u.toString();
    } else if (imageUrl.startsWith("//")) {
      const u = new URL(`https:${imageUrl}`);
      u.pathname = normalizeBlogImagePathname(u.pathname);
      absoluteSrc = u.toString();
    } else {
      const pathOnly = normalizeBlogImagePathname(
        imageUrl.startsWith("/") ? imageUrl : `/${imageUrl}`
      );
      absoluteSrc = `${SITE_URL}${pathOnly}`;
    }
  } catch {
    absoluteSrc = null;
  }

  const buf = await readImageBuffer(imageUrl);
  if (!buf || buf.length === 0) {
    return { cidSrc: null, absoluteSrc, attachment: null };
  }

  let content = buf;
  let contentType = "image/jpeg";
  let filename = "blog-hero.jpg";

  try {
    const sharp = (await import("sharp")).default;
    content = await sharp(buf)
      .rotate()
      .resize(600, 600, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 84, mozjpeg: true })
      .toBuffer();
    contentType = "image/jpeg";
    filename = "blog-hero.jpg";
  } catch {
    const ext = path.extname(localPublicPath(imageUrl) || imageUrl).toLowerCase() || ".jpg";
    contentType = contentTypeForExt(ext);
    filename = `blog-hero${ext === ".jpeg" ? ".jpg" : ext}`;
  }

  return {
    cidSrc: `cid:${BLOG_HERO_CID}`,
    absoluteSrc,
    attachment: {
      filename,
      content,
      contentType,
      cid: BLOG_HERO_CID,
      contentDisposition: "inline",
    },
  };
}
