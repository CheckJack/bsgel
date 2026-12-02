import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { canUseShopAi, isShopAiEnabled } from "@/lib/shop-ai/config";

export type ShopAiViewer =
  | { signedIn: true; userId: string; role: string; firstName: string | null }
  | { signedIn: false; userId: null; role: null; firstName: null };

/**
 * Disabled and unauthorised both answer 404 so the endpoint can't be
 * discovered by customers probing the API.
 */
export async function requireShopAi(): Promise<
  { error: NextResponse; viewer: null } | { error: null; viewer: ShopAiViewer }
> {
  const notFound = {
    error: NextResponse.json({ error: "Not found" }, { status: 404 }),
    viewer: null,
  };

  if (!isShopAiEnabled()) return notFound;

  const session = await getServerSession(authOptions);
  const viewer: ShopAiViewer = session?.user?.id
    ? {
        signedIn: true,
        userId: session.user.id,
        role: session.user.role ?? "USER",
        firstName: session.user.name?.trim().split(/\s+/)[0] || null,
      }
    : { signedIn: false, userId: null, role: null, firstName: null };

  if (!canUseShopAi(viewer)) return notFound;
  return { error: null, viewer };
}

/** Best-effort client IP behind the reverse proxy, used to rate-limit guests. */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip")?.trim() || "unknown";
}
