import sharp from "sharp";
import { getGeminiApiKey } from "@/lib/admin-ai/config";
import { NAIL_TRYON_MODELS } from "@/lib/nail-tryon/config";
import type { NailTryOnShade } from "@/lib/nail-tryon/shade";

export type NailTryOnErrorCode = "not_configured" | "bad_image" | "no_result" | "busy" | "failed";

export class NailTryOnError extends Error {
  constructor(public code: NailTryOnErrorCode, message: string) {
    super(message);
  }
}

function buildPrompt(shade: NailTryOnShade): string {
  const colour = shade.hex ? ` (approximately hex ${shade.hex})` : "";
  const reference = shade.reference
    ? `Image 2 shows the exact gel polish colour "${shade.name}"${colour} — it is a swatch or bottle, for colour reference only. Match the nail colour to Image 2 exactly. If Image 2 shows shimmer, glitter or a pearl finish, reproduce that finish.`
    : `Use the gel polish colour "${shade.name}"${colour}.`;
  return [
    "Image 1 is a photo of a person's hands or nails.",
    reference,
    "Repaint ONLY the nail polish on every visible fingernail as an even, glossy, salon-quality gel coat with natural reflections.",
    "Keep everything else identical: hands, skin tone, nail shape and length, cuticles, rings and jewellery, clothing, background, lighting, framing and resolution. Do not add or remove anything.",
    "If no fingernails are visible, return the photo unchanged.",
  ].join(" ");
}

/** Normalises an upload: applies EXIF rotation, caps the size and re-encodes, which drops all metadata (GPS etc.). */
export async function normalisePhoto(input: Buffer): Promise<Buffer> {
  try {
    return await sharp(input, { failOn: "error" })
      .rotate()
      .resize(1024, 1024, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 88 })
      .toBuffer();
  } catch {
    throw new NailTryOnError("bad_image", "Could not read the photo");
  }
}

type GeminiPart = { inlineData?: { data?: string }; inline_data?: { data?: string } };

async function callModel(model: string, key: string, photo: Buffer, shade: NailTryOnShade): Promise<Buffer> {
  const parts: object[] = [{ inline_data: { mime_type: "image/jpeg", data: photo.toString("base64") } }];
  if (shade.reference) {
    parts.push({ inline_data: { mime_type: "image/jpeg", data: shade.reference.toString("base64") } });
  }
  parts.push({ text: buildPrompt(shade) });

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: { responseModalities: ["IMAGE"] },
      }),
      signal: AbortSignal.timeout(60_000),
    }
  );

  if (res.status === 429 || res.status >= 500) {
    throw new NailTryOnError("busy", `${model} returned ${res.status}`);
  }
  if (!res.ok) {
    throw new NailTryOnError("failed", `${model} returned ${res.status}`);
  }

  const data = (await res.json()) as { candidates?: { content?: { parts?: GeminiPart[] } }[] };
  const out = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data || p.inline_data?.data);
  const b64 = out?.inlineData?.data || out?.inline_data?.data;
  if (!b64) throw new NailTryOnError("no_result", `${model} returned no image`);
  return Buffer.from(b64, "base64");
}

/** Returns the recoloured photo as JPEG. Nothing is stored. */
export async function generateNailTryOn(
  photo: Buffer,
  shade: NailTryOnShade
): Promise<{ image: Buffer; model: string }> {
  const key = getGeminiApiKey();
  if (!key) throw new NailTryOnError("not_configured", "GEMINI_API_KEY is not set");

  let lastError: unknown = null;
  for (const model of NAIL_TRYON_MODELS) {
    try {
      const raw = await callModel(model, key, photo, shade);
      const image = await sharp(raw).jpeg({ quality: 88 }).toBuffer();
      return { image, model };
    } catch (error) {
      lastError = error;
      // Only an overloaded/unavailable model is worth retrying on the next one.
      const retryable =
        (error instanceof NailTryOnError && error.code === "busy") ||
        (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError"));
      if (!retryable) break;
    }
  }
  if (lastError instanceof NailTryOnError) throw lastError;
  throw new NailTryOnError("busy", lastError instanceof Error ? lastError.message : "Image model unavailable");
}
