import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { serializeTodo, todoInclude } from "@/lib/admin-todos";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string; resourceId: string } }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const link = await db.adminTodoResource.findFirst({
      where: { id: params.resourceId, todoId: params.id },
    });
    if (!link) {
      return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
    }
    await db.adminTodoResource.delete({ where: { id: link.id } });
    const todo = await db.adminTodo.findUnique({
      where: { id: params.id },
      include: todoInclude,
    });
    return NextResponse.json({ todo: serializeTodo(todo) });
  } catch (err) {
    console.error("Delete todo resource failed:", err);
    return NextResponse.json({ error: "Failed to remove resource" }, { status: 500 });
  }
}
