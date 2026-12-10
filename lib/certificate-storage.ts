import fs from "fs/promises";
import path from "path";
import { randomBytes } from "crypto";

const CERT_DIR = path.join(process.cwd(), "public", "uploads", "certificates");

function extFromMime(mime: string): string {
  const m = mime.toLowerCase();
  if (m.includes("pdf")) return "pdf";
  if (m.includes("png")) return "png";
  if (m.includes("webp")) return "webp";
  if (m.includes("jpeg") || m.includes("jpg")) return "jpg";
  return "bin";
}

/**
 * Persist a certificate payload to disk and return a public path
 * (`/uploads/certificates/...`). Pass-through if already a site path or http(s) URL.
 * Legacy data-URLs are written to disk so the DB no longer holds megabytes of base64.
 */
export async function persistCertificateUpload(
  userId: string,
  raw: string | null | undefined
): Promise<string | null> {
  const value = (raw || "").trim();
  if (!value) return null;
  if (value === "PENDING_REVIEW") return value;

  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("/") && !value.startsWith("//")) return value;

  const dataMatch = value.match(
    /^data:([^;,]+)?(?:;charset=[^;,]+)?(;base64)?,(.*)$/i
  );
  if (!dataMatch) {
    // Unknown format — keep as-is rather than drop.
    return value;
  }

  const mime = (dataMatch[1] || "application/octet-stream").toLowerCase();
  const isBase64 = Boolean(dataMatch[2]);
  const payload = dataMatch[3] || "";

  let buffer: Buffer;
  try {
    buffer = isBase64
      ? Buffer.from(payload, "base64")
      : Buffer.from(decodeURIComponent(payload), "utf8");
  } catch {
    throw new Error("Invalid certificate data");
  }
  if (buffer.length === 0) throw new Error("Empty certificate file");

  const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "user";
  const dir = path.join(CERT_DIR, safeUser);
  await fs.mkdir(dir, { recursive: true });

  const ext = extFromMime(mime);
  const filename = `${Date.now()}-${randomBytes(4).toString("hex")}.${ext}`;
  const abs = path.join(dir, filename);
  await fs.writeFile(abs, buffer);

  return `/uploads/certificates/${safeUser}/${filename}`;
}
