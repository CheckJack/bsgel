import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { canUseNailTryOn } from "@/lib/nail-tryon/config";
import { getNailTryOnEnabled } from "@/lib/nail-tryon/settings";

/**
 * Disabled and unauthorised both answer 404 so customers can't discover the endpoint.
 */
export async function requireNailTryOn(): Promise<
  { error: NextResponse; userId: null } | { error: null; userId: string | null }
> {
  const notFound = {
    error: NextResponse.json({ error: "Not found" }, { status: 404 }),
    userId: null,
  };

  if (!(await getNailTryOnEnabled())) return notFound;

  const session = await getServerSession(authOptions);
  const userId = session?.user?.id ?? null;
  if (!canUseNailTryOn({ signedIn: !!userId, role: session?.user?.role })) {
    return notFound;
  }
  return { error: null, userId };
}
