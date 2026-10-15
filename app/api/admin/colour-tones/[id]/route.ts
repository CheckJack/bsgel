import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { isValidToneSwatch, normalizeToneSlug } from "@/lib/colour-tones";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const existing = await db.colourTone.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Colour tone not found" }, { status: 404 });
    }

    const body = await req.json();
    const data: {
      labelPt?: string;
      labelEn?: string;
      swatch?: string;
      sparkle?: boolean;
      sortOrder?: number;
      isActive?: boolean;
      showcasingSection?: string;
    } = {};

    if (typeof body.labelPt === "string" && body.labelPt.trim()) {
      data.labelPt = body.labelPt.trim();
    }
    if (typeof body.labelEn === "string" && body.labelEn.trim()) {
      data.labelEn = body.labelEn.trim();
    }
    if (typeof body.swatch === "string") {
      const swatch = body.swatch.trim();
      if (!isValidToneSwatch(swatch)) {
        return NextResponse.json(
          { error: "Swatch must be a hex colour like #8B1E1E" },
          { status: 400 }
        );
      }
      data.swatch = swatch.toUpperCase();
    }
    if (typeof body.sparkle === "boolean") data.sparkle = body.sparkle;
    if (typeof body.isActive === "boolean") data.isActive = body.isActive;
    if (Number.isFinite(Number(body.sortOrder))) data.sortOrder = Number(body.sortOrder);

    // Showcasing section is the product tag — only allow change if unused / unique
    if (typeof body.showcasingSection === "string" && body.showcasingSection.trim()) {
      const next = normalizeToneSlug(body.showcasingSection);
      if (next !== existing.showcasingSection) {
        const clash = await db.colourTone.findUnique({ where: { showcasingSection: next } });
        if (clash) {
          return NextResponse.json(
            { error: "Another tone already uses this showcasing value" },
            { status: 409 }
          );
        }
        data.showcasingSection = next;
      }
    }

    const tone = await db.colourTone.update({
      where: { id },
      data,
    });

    return NextResponse.json({ tone });
  } catch (error) {
    console.error("Admin colour tones PATCH failed:", error);
    return NextResponse.json({ error: "Failed to update colour tone" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const existing = await db.colourTone.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Colour tone not found" }, { status: 404 });
    }

    // Soft-delete so product showcasing tags keep working if re-activated later
    const tone = await db.colourTone.update({
      where: { id },
      data: { isActive: false },
    });

    return NextResponse.json({ tone, deactivated: true });
  } catch (error) {
    console.error("Admin colour tones DELETE failed:", error);
    return NextResponse.json({ error: "Failed to deactivate colour tone" }, { status: 500 });
  }
}
