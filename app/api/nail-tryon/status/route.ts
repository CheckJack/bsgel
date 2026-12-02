import { NextResponse } from "next/server";
import { requireNailTryOn } from "@/lib/nail-tryon/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireNailTryOn();
  if (auth.error) return auth.error;
  return NextResponse.json({ enabled: true });
}
