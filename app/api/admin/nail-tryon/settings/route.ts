import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { logAdminAction } from "@/lib/admin-logger";
import { isNailTryOnEnvEnabled, NAIL_TRYON_LIMITS } from "@/lib/nail-tryon/config";
import {
  getNailTryOnEnabled,
  setNailTryOnEnabled,
} from "@/lib/nail-tryon/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  const enabled = await getNailTryOnEnabled();
  return NextResponse.json({
    enabled,
    envEnabled: isNailTryOnEnvEnabled(),
    limits: NAIL_TRYON_LIMITS,
  });
}

export async function PATCH(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  if (!isNailTryOnEnvEnabled()) {
    return NextResponse.json(
      { error: "Nail try-on is disabled by server env (ENABLE_NAIL_TRYON)." },
      { status: 400 }
    );
  }

  let body: { enabled?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (typeof body.enabled !== "boolean") {
    return NextResponse.json({ error: "enabled must be a boolean" }, { status: 400 });
  }

  await setNailTryOnEnabled(body.enabled);

  await logAdminAction({
    userId: session.user.id,
    actionType: "UPDATE",
    resourceType: "SystemSettings",
    description: `Nail try-on ${body.enabled ? "enabled" : "disabled"} site-wide`,
    details: { nailTryOnEnabled: body.enabled },
  });

  return NextResponse.json({
    enabled: body.enabled,
    envEnabled: true,
    limits: NAIL_TRYON_LIMITS,
  });
}
