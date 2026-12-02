import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { existsSync } from "fs";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  ADMIN_RESOURCE_MAX_BYTES,
  ADMIN_RESOURCE_MAX_MB,
  isMediaMime,
  type AdminResourceType,
} from "@/lib/admin-resources";
import { serializeTodo, todoInclude } from "@/lib/admin-todos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UPLOAD_DIR = join(process.cwd(), "public", "uploads", "admin-todo-resources");

async function ensureUploadDir() {
  if (!existsSync(UPLOAD_DIR)) {
    await mkdir(UPLOAD_DIR, { recursive: true });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const todo = await db.adminTodo.findUnique({ where: { id: params.id } });
    if (!todo) {
      return NextResponse.json({ error: "Todo not found" }, { status: 404 });
    }

    const contentType = req.headers.get("content-type") || "";

    // Link existing library resource
    if (contentType.includes("application/json")) {
      const body = await req.json();
      if (body.resourceId) {
        const resource = await db.adminResource.findUnique({
          where: { id: String(body.resourceId) },
        });
        if (!resource || !resource.url) {
          return NextResponse.json({ error: "Resource not found" }, { status: 404 });
        }
        await db.adminTodoResource.create({
          data: {
            todoId: params.id,
            resourceId: resource.id,
            name: resource.name,
            type: resource.type,
            url: resource.url,
            mimeType: resource.mimeType,
            size: resource.size,
          },
        });
      } else if (body.type === "LINK" && body.url) {
        const name = String(body.name || body.url).trim();
        const url = String(body.url).trim();
        try {
          const parsed = new URL(url);
          if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("bad");
        } catch {
          return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
        }
        await db.adminTodoResource.create({
          data: {
            todoId: params.id,
            name: name || url,
            type: "LINK",
            url,
          },
        });
      } else {
        return NextResponse.json({ error: "resourceId or link required" }, { status: 400 });
      }
    } else {
      const formData = await req.formData();
      const type = String(formData.get("type") || "FILE").toUpperCase() as AdminResourceType;
      const name = String(formData.get("name") || "").trim();
      const file = formData.get("file") as File | null;
      if (!file || !(file instanceof File) || file.size === 0) {
        return NextResponse.json({ error: "File is required" }, { status: 400 });
      }
      if (file.size > ADMIN_RESOURCE_MAX_BYTES) {
        return NextResponse.json(
          { error: `File too large (max ${ADMIN_RESOURCE_MAX_MB}MB)` },
          { status: 400 }
        );
      }
      const mimeType = file.type || "application/octet-stream";
      const finalType: AdminResourceType =
        type === "MEDIA" || isMediaMime(mimeType) ? "MEDIA" : "FILE";
      await ensureUploadDir();
      const timestamp = Date.now();
      const sanitized = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
      const filename = `${timestamp}_${sanitized}`;
      await writeFile(join(UPLOAD_DIR, filename), Buffer.from(await file.arrayBuffer()));
      const url = `/uploads/admin-todo-resources/${filename}`;

      // Also add to Resources library so it can be reused
      const library = await db.adminResource.create({
        data: {
          name: name || file.name,
          description: `From to-do: ${todo.title}`,
          type: finalType,
          url,
          mimeType,
          size: file.size,
          createdById: session.user.id,
        },
      });

      await db.adminTodoResource.create({
        data: {
          todoId: params.id,
          resourceId: library.id,
          name: name || file.name,
          type: finalType,
          url,
          mimeType,
          size: file.size,
        },
      });
    }

    const updated = await db.adminTodo.findUnique({
      where: { id: params.id },
      include: todoInclude,
    });
    return NextResponse.json({ todo: serializeTodo(updated) }, { status: 201 });
  } catch (err) {
    console.error("Add todo resource failed:", err);
    return NextResponse.json({ error: "Failed to add resource" }, { status: 500 });
  }
}
