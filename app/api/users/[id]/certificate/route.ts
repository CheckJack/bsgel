import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { promises as fs } from "fs";
import path from "path";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

const CERT_ROOT = path.join(process.cwd(), "public", "uploads", "certificates");

function mimeFromExt(ext: string): string {
  const e = ext.toLowerCase();
  if (e === ".pdf") return "application/pdf";
  if (e === ".png") return "image/png";
  if (e === ".webp") return "image/webp";
  if (e === ".gif") return "image/gif";
  if (e === ".jpg" || e === ".jpeg") return "image/jpeg";
  return "application/octet-stream";
}

function extFromMime(mime: string): string {
  const m = mime.toLowerCase();
  if (m.includes("pdf")) return "pdf";
  if (m.includes("png")) return "png";
  if (m.includes("webp")) return "webp";
  if (m.includes("jpeg") || m.includes("jpg")) return "jpg";
  return "bin";
}

/** Resolve a site-relative /uploads/certificates/... path to a safe absolute file. */
async function readCertificateFile(sitePath: string) {
  const normalized = sitePath.split("?")[0].split("#")[0];
  if (!normalized.startsWith("/uploads/certificates/")) return null;

  const relative = normalized.replace(/^\/uploads\/certificates\//, "");
  if (!relative || relative.includes("..")) return null;

  const abs = path.join(CERT_ROOT, relative);
  if (!abs.startsWith(CERT_ROOT + path.sep) && abs !== CERT_ROOT) return null;

  try {
    const buffer = await fs.readFile(abs);
    if (!buffer.length) return null;
    return { buffer, filename: path.basename(abs), ext: path.extname(abs) };
  } catch {
    return null;
  }
}

function publicRequestOrigin(req: Request): string | null {
  const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || req.headers.get("host")?.trim();
  if (!host || host.startsWith("0.0.0.0") || host.startsWith("127.0.0.1")) {
    const env =
      process.env.NEXTAUTH_URL?.trim() ||
      process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
      "";
    if (env) {
      try {
        return new URL(env).origin;
      } catch {
        return null;
      }
    }
    return null;
  }
  const proto =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    (host.includes("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/**
 * Admin-only download of a user's uploaded certificate file.
 * Serves files from disk (or data URLs) as attachments — never redirects to 0.0.0.0.
 */
export async function GET(
  req: Request,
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

    // Absolute http(s) URL
    if (/^https?:\/\//i.test(raw)) {
      let parsed: URL;
      try {
        parsed = new URL(raw);
      } catch {
        return NextResponse.json({ error: "Invalid certificate URL" }, { status: 400 });
      }

      // Bad bind-host URLs from old redirects — serve from disk if path looks local.
      if (
        parsed.hostname === "0.0.0.0" ||
        parsed.hostname === "127.0.0.1" ||
        parsed.pathname.startsWith("/uploads/certificates/")
      ) {
        const file = await readCertificateFile(parsed.pathname);
        if (file) {
          return new NextResponse(new Uint8Array(file.buffer), {
            status: 200,
            headers: {
              "Content-Type": mimeFromExt(file.ext),
              "Content-Disposition": `attachment; filename="${safeBase}${file.ext || ".bin"}"`,
              "Cache-Control": "private, no-store",
              "Content-Length": String(file.buffer.length),
            },
          });
        }
      }

      const origin = publicRequestOrigin(req);
      if (origin && (parsed.hostname === "0.0.0.0" || parsed.hostname === "127.0.0.1")) {
        return NextResponse.redirect(`${origin}${parsed.pathname}${parsed.search}`);
      }

      return NextResponse.redirect(raw);
    }

    // Site-relative path — serve from disk (no redirect to broken origins)
    if (raw.startsWith("/") && !raw.startsWith("//")) {
      const file = await readCertificateFile(raw);
      if (!file) {
        return NextResponse.json(
          { error: "Certificate file not found on server" },
          { status: 404 }
        );
      }

      return new NextResponse(new Uint8Array(file.buffer), {
        status: 200,
        headers: {
          "Content-Type": mimeFromExt(file.ext),
          "Content-Disposition": `attachment; filename="${safeBase}${file.ext || ".bin"}"`,
          "Cache-Control": "private, no-store",
          "Content-Length": String(file.buffer.length),
        },
      });
    }

    // data:[<mediatype>][;base64],<data>
    const dataMatch = raw.match(
      /^data:([^;,]+)?(?:;charset=[^;,]+)?(;base64)?,(.*)$/i
    );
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

      const ext = extFromMime(mime);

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
