import { NextResponse } from "next/server";
import { getPublishedHomeHero } from "@/lib/home-hero";

export const dynamic = "force-dynamic";

/** Public: published homepage hero, or null (client uses hardcoded fallback). */
export async function GET() {
  const hero = await getPublishedHomeHero();
  return NextResponse.json({ hero });
}
