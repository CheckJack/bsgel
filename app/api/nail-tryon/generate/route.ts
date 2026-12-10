import { NextRequest, NextResponse } from "next/server";
import { requireNailTryOn } from "@/lib/nail-tryon/auth";
import {
  applyNailTryOnGuestCookie,
  resolveNailTryOnClientKey,
} from "@/lib/nail-tryon/client-key";
import { NAIL_TRYON_ACCEPTED_TYPES, NAIL_TRYON_MAX_UPLOAD_BYTES } from "@/lib/nail-tryon/config";
import { generateNailTryOn, NailTryOnError, normalisePhoto } from "@/lib/nail-tryon/generate";
import {
  checkNailTryOnRateLimit,
  recordNailTryOnUsage,
} from "@/lib/nail-tryon/rate-limit";
import { resolveShade } from "@/lib/nail-tryon/shade";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function fail(code: string, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error: code, ...extra }, { status });
}

export async function POST(req: NextRequest) {
  const auth = await requireNailTryOn();
  if (auth.error) return auth.error;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("bad_request", 400);
  }

  const photo = form.get("photo");
  const slug = String(form.get("slug") || "").trim();
  if (!(photo instanceof Blob) || !slug) return fail("bad_request", 400);
  if (photo.size > NAIL_TRYON_MAX_UPLOAD_BYTES) return fail("too_large", 413);
  if (!(NAIL_TRYON_ACCEPTED_TYPES as readonly string[]).includes(photo.type)) {
    return fail("bad_image", 415);
  }

  const shade = await resolveShade(slug);
  if (!shade) return fail("shade_not_found", 404);

  const { clientKey, setCookie } = resolveNailTryOnClientKey(req, auth.userId);
  const limit = await checkNailTryOnRateLimit(clientKey);
  if (!limit.ok) {
    const res = fail(limit.reason, 429, {
      retryAfterSec: limit.retryAfterSec,
      used: limit.used,
      remaining: limit.remaining,
      remainingToday: 0,
    });
    return applyNailTryOnGuestCookie(res, setCookie);
  }

  try {
    const normalised = await normalisePhoto(Buffer.from(await photo.arrayBuffer()));
    const started = Date.now();
    const { image, model } = await generateNailTryOn(normalised, shade);
    console.info(`[nail-tryon] ${shade.slug} via ${model} in ${Date.now() - started}ms`);

    try {
      await recordNailTryOnUsage({
        userId: auth.userId,
        clientKey,
        productSlug: shade.slug,
        productName: shade.name,
        model,
      });
    } catch (logError) {
      console.error("[nail-tryon] usage log failed", logError);
    }

    const res = NextResponse.json({
      image: `data:image/jpeg;base64,${image.toString("base64")}`,
      shade: { slug: shade.slug, name: shade.name, hex: shade.hex },
      remainingToday: Math.max(0, limit.remaining - 1),
    });
    return applyNailTryOnGuestCookie(res, setCookie);
  } catch (error) {
    if (error instanceof NailTryOnError) {
      console.warn(`[nail-tryon] ${error.code}: ${error.message}`);
      const status =
        error.code === "bad_image"
          ? 415
          : error.code === "no_result"
            ? 422
            : error.code === "busy"
              ? 503
              : 500;
      return fail(error.code, status);
    }
    console.error("[nail-tryon] unexpected", error);
    return fail("failed", 500);
  }
}
