import { NextResponse } from "next/server";
import { requireShopAi } from "@/lib/shop-ai/auth";
import { getGeminiApiKey } from "@/lib/admin-ai/config";
import { getCatalogue } from "@/lib/shop-ai/catalogue";

export const dynamic = "force-dynamic";

export async function GET() {
  const { error, viewer } = await requireShopAi();
  if (error) return error;

  const isAdmin = viewer.signedIn && viewer.role === "ADMIN";
  const viewAsCertifications = isAdmin
    ? (await getCatalogue()).certifications.map((c) => ({ id: c.id, name: c.name }))
    : null;

  return NextResponse.json({ enabled: true, configured: !!getGeminiApiKey(), viewAsCertifications });
}
