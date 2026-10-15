import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * Admin-only download of a user's uploaded certificate file.
 * Serves base64 data URLs as a proper attachment (avoids browser data: download limits).
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const user = await db.user.findUnique({
      where: { id },
      select: { id: true, certificateUrl: true, name: true, email: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const raw = user.certificateUrl?.trim() || "";
    if (!raw || raw === "PENDING_REVIEW") {
      return NextResponse.json(
        { error: "No certificate file available" },
        { status: 404 }
      );
    }

    const safeBase = `certificate-${user.id}`;

    // Absolute http(s) URL — redirect
    if (/^https?:\/\//i.test(raw)) {
      return NextResponse.redirect(raw);
    }

    // Site-relative path
    if (raw.startsWith("/") && !raw.startsWith("//")) {
      const origin = new URL(_req.url).origin;
      return NextResponse.redirect(`${origin}${raw}`);
    }

    // data:[<mediatype>][;base64],<data>
    const dataMatch = raw.match(/^data:([^;,]+)?(?:;charset=[^;,]+)?(;base64)?,(.*)$/i);
    if (dataMatch) {
      const mime = (dataMatch[1] || "application/octet-stream").toLowerCase();
      const isBase64 = Boolean(dataMatch[2]);
      const payload = dataMatch[3] || "";

      let buffer: Buffer;
      try {
        buffer = isBase64
          ? Buffer.from(payload, "base64")
          : Buffer.from(decodeURIComponent(payload), "utf8");
      } catch {
        return NextResponse.json(
          { error: "Invalid certificate data" },
          { status: 400 }
        );
      }

      if (buffer.length === 0) {
        return NextResponse.json(
          { error: "Empty certificate file" },
          { status: 404 }
        );
      }

      const ext =
        mime.includes("pdf")
          ? "pdf"
          : mime.includes("png")
            ? "png"
            : mime.includes("jpeg") || mime.includes("jpg")
              ? "jpg"
              : mime.includes("webp")
                ? "webp"
                : "bin";

      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type": mime,
          "Content-Disposition": `attachment; filename="${safeBase}.${ext}"`,
          "Cache-Control": "private, no-store",
          "Content-Length": String(buffer.length),
        },
      });
    }

    return NextResponse.json(
      { error: "Unsupported certificate format" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Certificate download failed:", error);
    return NextResponse.json(
      { error: "Failed to download certificate" },
      { status: 500 }
    );
  }
}
