import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { chatTicketInclude } from "@/lib/chat-tickets";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const assigneeIds: string[] = Array.isArray(body.assigneeIds)
      ? body.assigneeIds.filter((x: unknown) => typeof x === "string")
      : body.assignedToId
        ? [String(body.assignedToId)]
        : [];

    const ticket = await db.chatMessage.findUnique({ where: { id } });
    if (!ticket) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    await db.$transaction(async (tx) => {
      await tx.chatTicketAssignee.deleteMany({ where: { chatMessageId: id } });
      if (assigneeIds.length) {
        await tx.chatTicketAssignee.createMany({
          data: assigneeIds.map((userId) => ({
            chatMessageId: id,
            userId,
          })),
          skipDuplicates: true,
        });
      }
      await tx.chatMessage.update({
        where: { id },
        data: { assignedToId: assigneeIds[0] || null },
      });
    });

    const updated = await db.chatMessage.findUnique({
      where: { id },
      include: chatTicketInclude,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Failed to assign ticket:", error);
    return NextResponse.json({ error: "Failed to assign" }, { status: 500 });
  }
}
