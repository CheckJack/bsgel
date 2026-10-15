import { NextResponse } from "next/server";
import { listColourTones } from "@/lib/colour-tones-db";

export async function GET() {
  try {
    const tones = await listColourTones({ includeInactive: false });
    const headers = new Headers();
    headers.set("Cache-Control", "public, max-age=30, s-maxage=60, stale-while-revalidate=120");
    return NextResponse.json({ tones }, { headers });
  } catch (error) {
    console.error("Failed to list colour tones:", error);
    return NextResponse.json({ error: "Failed to list colour tones" }, { status: 500 });
  }
}
