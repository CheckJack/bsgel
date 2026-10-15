import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { listColourTones } from "@/lib/colour-tones-db";
import {
  isValidToneSlug,
  isValidToneSwatch,
  normalizeToneSlug,
} from "@/lib/colour-tones";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tones = await listColourTones({ includeInactive: true });
    return NextResponse.json({ tones });
  } catch (error) {
    console.error("Admin colour tones GET failed:", error);
    return NextResponse.json({ error: "Failed to list colour tones" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const id = normalizeToneSlug(typeof body.id === "string" ? body.id : body.labelPt || "");
    const labelPt = typeof body.labelPt === "string" ? body.labelPt.trim() : "";
    const labelEn = typeof body.labelEn === "string" ? body.labelEn.trim() : labelPt;
    const swatch = typeof body.swatch === "string" ? body.swatch.trim() : "";
    const sparkle = Boolean(body.sparkle);
    const sortOrder = Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : 100;
    const isActive = body.isActive === false ? false : true;
    const showcasingSection =
      typeof body.showcasingSection === "string" && body.showcasingSection.trim()
        ? normalizeToneSlug(body.showcasingSection)
        : id;

    if (!id || !isValidToneSlug(id)) {
      return NextResponse.json(
        { error: "Invalid id. Use lowercase letters, numbers, and hyphens." },
        { status: 400 }
      );
    }
    if (!labelPt) {
      return NextResponse.json({ error: "Portuguese label is required" }, { status: 400 });
    }
    if (!isValidToneSwatch(swatch)) {
      return NextResponse.json(
        { error: "Swatch must be a hex colour like #8B1E1E" },
        { status: 400 }
      );
    }
    if (!isValidToneSlug(showcasingSection)) {
      return NextResponse.json({ error: "Invalid showcasing section value" }, { status: 400 });
    }

    const existing = await db.colourTone.findFirst({
      where: { OR: [{ id }, { showcasingSection }] },
    });
    if (existing) {
      return NextResponse.json(
        { error: "A colour tone with this id or showcasing value already exists" },
        { status: 409 }
      );
    }

    const tone = await db.colourTone.create({
      data: {
        id,
        showcasingSection,
        labelPt,
        labelEn: labelEn || labelPt,
        swatch: swatch.toUpperCase(),
        sparkle,
        sortOrder,
        isActive,
      },
    });

    return NextResponse.json({ tone }, { status: 201 });
  } catch (error) {
    console.error("Admin colour tones POST failed:", error);
    return NextResponse.json({ error: "Failed to create colour tone" }, { status: 500 });
  }
}
