import { NextResponse } from "next/server";
import { getNailTryOnEnabled } from "@/lib/nail-tryon/settings";
import { NAIL_TRYON_LIMITS } from "@/lib/nail-tryon/config";

export const dynamic = "force-dynamic";

/** Public: whether try-on is currently available (admin toggle + env). */
export async function GET() {
  const enabled = await getNailTryOnEnabled();
  return NextResponse.json(
    {
      enabled,
      limits: {
        globalPerDay: NAIL_TRYON_LIMITS.globalPerDay,
        perClientPerDay: NAIL_TRYON_LIMITS.perClientPerDay,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
