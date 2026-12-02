import { NextRequest, NextResponse } from "next/server";
import { createReadStream } from "fs";
import { access, stat } from "fs/promises";
import { basename } from "path";
import { Readable } from "stream";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { contentPostInclude } from "@/lib/admin-content";
import {
  absoluteMediaPath,
  buildMediaZip,
  buildPackageZip,
} from "@/lib/admin-content/download";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

function attachmentHeaders(filename: string, contentType: string) {
  const safe = filename.replace(/[^\w.\-()+ ]+/g, "_");
  return {
    "Content-Type": contentType,
    "Content-Disposition": `attachment; filename="${safe}"`,
    "Cache-Control": "no-store",
  };
}

export async function GET(req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  const post = await db.contentPost.findUnique({
    where: { id: params.id },
    include: contentPostInclude,
  });
  if (!post) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("mode") || "package";
  const mediaId = searchParams.get("mediaId");

  try {
    if (mediaId) {
      const media = post.media.find((m) => m.id === mediaId);
      if (!media) {
        return NextResponse.json({ error: "Media not found" }, { status: 404 });
      }
      const abs = absoluteMediaPath(media.url);
      if (!abs) {
        return NextResponse.json({ error: "File unavailable" }, { status: 404 });
      }
      try {
        await access(abs);
      } catch {
        return NextResponse.json({ error: "File missing" }, { status: 404 });
      }
      const st = await stat(abs);
      const name =
        media.fileName ||
        basename(media.url) ||
        (media.kind === "VIDEO" ? "video.mp4" : "image.jpg");
      const nodeStream = createReadStream(abs);
      const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream;
      return new NextResponse(webStream, {
        headers: {
          ...attachmentHeaders(name, media.mimeType || "application/octet-stream"),
          "Content-Length": String(st.size),
        },
      });
    }

    if (mode === "media") {
      if (post.media.length === 0) {
        return NextResponse.json({ error: "No media to download" }, { status: 400 });
      }
      if (post.media.length === 1) {
        const media = post.media[0];
        const abs = absoluteMediaPath(media.url);
        if (!abs) {
          return NextResponse.json({ error: "File unavailable" }, { status: 404 });
        }
        const st = await stat(abs);
        const name =
          media.fileName ||
          basename(media.url) ||
          (media.kind === "VIDEO" ? "video.mp4" : "image.jpg");
        const nodeStream = createReadStream(abs);
        const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream;
        return new NextResponse(webStream, {
          headers: {
            ...attachmentHeaders(
              name,
              media.mimeType || "application/octet-stream"
            ),
            "Content-Length": String(st.size),
          },
        });
      }
      const { buffer, filename } = await buildMediaZip(post);
      return new NextResponse(new Uint8Array(buffer), {
        headers: {
          ...attachmentHeaders(filename, "application/zip"),
          "Content-Length": String(buffer.length),
        },
      });
    }

    // package (default)
    const { buffer, filename } = await buildPackageZip(post);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        ...attachmentHeaders(filename, "application/zip"),
        "Content-Length": String(buffer.length),
      },
    });
  } catch (e) {
    console.error("[admin/content download]", e);
    return NextResponse.json({ error: "Download failed" }, { status: 500 });
  }
}
