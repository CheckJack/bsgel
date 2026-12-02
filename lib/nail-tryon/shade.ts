import { readFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { db } from "@/lib/db";

export type NailTryOnShade = {
  slug: string;
  name: string;
  hex: string | null;
  /** JPEG of the product swatch/bottle, used as the colour reference for the model. */
  reference: Buffer | null;
};

const PUBLIC_DIR = path.join(process.cwd(), "public");
const cache = new Map<string, { at: number; shade: NailTryOnShade }>();
const CACHE_MS = 30 * 60 * 1000;

async function loadImage(src: string): Promise<Buffer | null> {
  try {
    if (/^https?:\/\//i.test(src)) {
      const res = await fetch(src, { signal: AbortSignal.timeout(8000) });
      return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
    }
    const file = path.normalize(path.join(PUBLIC_DIR, src.split("?")[0]!));
    if (!file.startsWith(PUBLIC_DIR + path.sep)) return null;
    return await readFile(file);
  } catch {
    return null;
  }
}

/**
 * Average colour of the centre of the image, where the swatch/bottle colour sits.
 * Near-white pixels are skipped so backgrounds, highlights and glitter sparkle don't wash the colour out.
 */
async function centreColour(image: Buffer): Promise<string | null> {
  try {
    const meta = await sharp(image).metadata();
    if (!meta.width || !meta.height) return null;
    const size = Math.max(1, Math.floor(Math.min(meta.width, meta.height) * 0.4));
    const { data } = await sharp(image)
      .extract({
        left: Math.floor((meta.width - size) / 2),
        top: Math.floor((meta.height - size) / 2),
        width: size,
        height: size,
      })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const sums = [0, 0, 0];
    let count = 0;
    for (let i = 0; i < data.length; i += 3) {
      const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
      if (r > 225 && g > 225 && b > 225) continue;
      sums[0] += r;
      sums[1] += g;
      sums[2] += b;
      count++;
    }
    // A genuinely white shade: almost every pixel was skipped.
    if (count < (data.length / 3) * 0.1) return "#f5f5f5";
    return "#" + sums.map((s) => Math.round(s / count).toString(16).padStart(2, "0")).join("");
  } catch {
    return null;
  }
}

/** Resolves a storefront-visible product into a shade the model can paint. */
export async function resolveShade(slug: string): Promise<NailTryOnShade | null> {
  const cached = cache.get(slug);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.shade;

  const product = await db.product.findFirst({
    where: { slug, hidden: false },
    select: { slug: true, name: true, image: true, images: true },
  });
  if (!product) return null;

  const src = product.image || product.images[0];
  const raw = src ? await loadImage(src) : null;
  let reference: Buffer | null = null;
  let hex: string | null = null;
  if (raw) {
    try {
      reference = await sharp(raw)
        .flatten({ background: "#ffffff" })
        .resize(512, 512, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 90 })
        .toBuffer();
      hex = await centreColour(reference);
    } catch {
      reference = null;
    }
  }

  const shade = { slug: product.slug, name: product.name, hex, reference };
  cache.set(slug, { at: Date.now(), shade });
  return shade;
}
