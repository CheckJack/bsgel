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

function localPublicPath(imageUrl: string): string | null {
  try {
    let pathname = imageUrl;
    if (/^https?:\/\//i.test(imageUrl)) {
      const u = new URL(imageUrl);
      pathname = u.pathname;
    } else if (imageUrl.startsWith("//")) {
      pathname = imageUrl.replace(/^\/\//, "/");
      // keep only path portion if host slipped in
      const slash = pathname.indexOf("/", 1);
      // "//host/path" already normalized poorly — prefer URL parse
      try {
        pathname = new URL(`https:${imageUrl}`).pathname;
      } catch {
        return null;
      }
    }
    if (!pathname.startsWith("/")) pathname = `/${pathname}`;
    // Only serve from public/
    if (pathname.includes("..")) return null;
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
