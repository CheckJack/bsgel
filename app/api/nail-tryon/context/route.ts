import { NextRequest, NextResponse } from "next/server";
import { requireNailTryOn } from "@/lib/nail-tryon/auth";
import {
  applyNailTryOnGuestCookie,
  resolveNailTryOnClientKey,
} from "@/lib/nail-tryon/client-key";
import { getTryOnContext } from "@/lib/nail-tryon/context";
import { checkNailTryOnRateLimit } from "@/lib/nail-tryon/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireNailTryOn();
  if (auth.error) return auth.error;

  const slug = req.nextUrl.searchParams.get("slug")?.trim();
  if (!slug) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const { clientKey, setCookie } = resolveNailTryOnClientKey(req, auth.userId);
  const [context, limit] = await Promise.all([
    getTryOnContext(slug, auth.userId),
    checkNailTryOnRateLimit(clientKey),
  ]);
  if (!context) return NextResponse.json({ error: "shade_not_found" }, { status: 404 });

  const res = NextResponse.json(
    {
      ...context,
      remainingToday: limit.remaining,
      limitReason: limit.ok
        ? null
        : limit.reason === "personal_limit"
          ? "personal_limit"
          : "daily_limit",
    },
    { headers: { "Cache-Control": "no-store" } }
  );
  return applyNailTryOnGuestCookie(res, setCookie);
}
