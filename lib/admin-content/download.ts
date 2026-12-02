import { mkdir, mkdtemp, rm, writeFile, copyFile, access } from "fs/promises";
import { join, basename, extname } from "path";
import { tmpdir } from "os";
import { execFile } from "child_process";
import { promisify } from "util";
import { platformLabel, type ContentPlatformValue } from "./constants";

const execFileAsync = promisify(execFile);

const PUBLIC_ROOT = join(process.cwd(), "public");

/** Minimal post shape for export (avoids circular import with index). */
export type DownloadablePost = {
  id: string;
  title: string;
  caption: string | null;
  internalNotes: string | null;
  status: string;
  plannedAt: Date | null;
  publishedAt: Date | null;
  platforms: Array<{
    platform: string;
    format: string | null;
    headline: string | null;
    caption: string | null;
    enabled: boolean;
  }>;
  media: Array<{
    id: string;
    url: string;
    fileName: string | null;
    mimeType: string | null;
    kind: string;
    size: number | null;
    width: number | null;
    height: number | null;
    durationMs: number | null;
    sortOrder: number;
  }>;
};

export function absoluteMediaPath(url: string): string | null {
  if (!url.startsWith("/uploads/content/")) return null;
  const name = basename(url);
  if (!name || name.includes("..")) return null;
  return join(PUBLIC_ROOT, "uploads", "content", name);
}

function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "post"
  );
}

export function buildPackageManifest(post: DownloadablePost) {
  return {
    id: post.id,
    title: post.title,
    caption: post.caption,
    internalNotes: post.internalNotes,
    status: post.status,
    plannedAt: post.plannedAt?.toISOString() ?? null,
    publishedAt: post.publishedAt?.toISOString() ?? null,
    platforms: post.platforms.map((p) => ({
      platform: p.platform,
      format: p.format,
      headline: p.headline,
      caption: p.caption,
      enabled: p.enabled,
    })),
    media: post.media.map((m) => ({
      id: m.id,
      fileName: m.fileName,
      url: m.url,
      mimeType: m.mimeType,
      kind: m.kind,
      size: m.size,
      width: m.width,
      height: m.height,
      durationMs: m.durationMs,
      sortOrder: m.sortOrder,
    })),
    exportedAt: new Date().toISOString(),
  };
}

export function buildCaptionsText(post: DownloadablePost): string {
  const lines: string[] = [];
  lines.push(`Title: ${post.title}`);
  lines.push(`Status: ${post.status}`);
  if (post.plannedAt) lines.push(`Planned: ${post.plannedAt.toISOString()}`);
  lines.push("");
  lines.push("Shared caption:");
  lines.push(post.caption || "(empty)");
  lines.push("");
  for (const p of post.platforms.filter((x) => x.enabled)) {
    const label = platformLabel(p.platform as ContentPlatformValue);
    lines.push(`--- ${label}${p.format ? ` · ${p.format}` : ""} ---`);
    if (p.headline) lines.push(`Headline: ${p.headline}`);
    lines.push(p.caption || post.caption || "(empty)");
    lines.push("");
  }
  return lines.join("\n");
}

async function zipDir(sourceDir: string, zipPath: string) {
  await execFileAsync("zip", ["-r", "-q", zipPath, "."], {
    cwd: sourceDir,
    timeout: 120_000,
    maxBuffer: 8 * 1024 * 1024,
  });
}

export async function buildMediaZip(
  post: DownloadablePost
): Promise<{ buffer: Buffer; filename: string }> {
  const work = await mkdtemp(join(tmpdir(), "content-media-"));
  const zipName = `${slugify(post.title)}-media.zip`;
  const zipPath = join(tmpdir(), `${Date.now()}-${zipName}`);
  try {
    const mediaDir = join(work, "media");
    await mkdir(mediaDir, { recursive: true });
    let i = 0;
    for (const m of post.media) {
      const abs = absoluteMediaPath(m.url);
      if (!abs) continue;
      try {
        await access(abs);
      } catch {
        continue;
      }
      i += 1;
      const ext = extname(m.fileName || m.url) || (m.kind === "VIDEO" ? ".mp4" : ".jpg");
      const safe =
        (m.fileName || `slide-${i}`).replace(/[^a-zA-Z0-9._-]/g, "_") ||
        `slide-${i}${ext}`;
      const dest = join(mediaDir, `${String(i).padStart(2, "0")}_${safe}`);
      await copyFile(abs, dest);
    }
    await zipDir(work, zipPath);
    const { readFile } = await import("fs/promises");
    const buffer = await readFile(zipPath);
    return { buffer, filename: zipName };
  } finally {
    await rm(work, { recursive: true, force: true }).catch(() => undefined);
    await rm(zipPath, { force: true }).catch(() => undefined);
  }
}

export async function buildPackageZip(
  post: DownloadablePost
): Promise<{ buffer: Buffer; filename: string }> {
  const work = await mkdtemp(join(tmpdir(), "content-pkg-"));
  const zipName = `${slugify(post.title)}-package.zip`;
  const zipPath = join(tmpdir(), `${Date.now()}-${zipName}`);
  try {
    const mediaDir = join(work, "media");
    await mkdir(mediaDir, { recursive: true });
    await writeFile(
      join(work, "post.json"),
      JSON.stringify(buildPackageManifest(post), null, 2),
      "utf8"
    );
    await writeFile(join(work, "captions.txt"), buildCaptionsText(post), "utf8");

    let i = 0;
    for (const m of post.media) {
      const abs = absoluteMediaPath(m.url);
      if (!abs) continue;
      try {
        await access(abs);
      } catch {
        continue;
      }
      i += 1;
      const ext = extname(m.fileName || m.url) || (m.kind === "VIDEO" ? ".mp4" : ".jpg");
      const safe =
        (m.fileName || `slide-${i}`).replace(/[^a-zA-Z0-9._-]/g, "_") ||
        `slide-${i}${ext}`;
      await copyFile(abs, join(mediaDir, `${String(i).padStart(2, "0")}_${safe}`));
    }
    await zipDir(work, zipPath);
    const { readFile } = await import("fs/promises");
    const buffer = await readFile(zipPath);
    return { buffer, filename: zipName };
  } finally {
    await rm(work, { recursive: true, force: true }).catch(() => undefined);
    await rm(zipPath, { force: true }).catch(() => undefined);
  }
}
