import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

// DELETE - Customer soft-hides a closed ticket from their inbox
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ticket = await db.chatMessage.findUnique({ where: { id } });
    if (!ticket) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    if (ticket.userId !== session.user.id || ticket.channel !== "CHAT") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (ticket.status !== "CLOSED") {
      return NextResponse.json(
        { error: "Only closed conversations can be removed" },
        { status: 400 }
      );
    }

    if (ticket.hiddenByCustomerAt) {
      return NextResponse.json({ ok: true, alreadyHidden: true });
    }

    await db.chatMessage.update({
      where: { id },
      data: { hiddenByCustomerAt: new Date() },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Failed to hide ticket:", error);
    return NextResponse.json(
      { error: "Failed to delete conversation" },
      { status: 500 }
    );
  }
}

// PUT - Mark message as read (admin only)
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only admins can mark messages as read" },
        { status: 403 }
      );
    }

    const message = await db.chatMessage.findUnique({
      where: { id: id },
    });

    if (!message) {
      return NextResponse.json(
        { error: "Message not found" },
        { status: 404 }
      );
    }

    const updatedMessage = await db.chatMessage.update({
      where: { id: id },
      data: {
        readByAdmin: true,
        readAt: new Date(),
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
        replies: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    return NextResponse.json(updatedMessage);
  } catch (error) {
    console.error("Failed to update message:", error);
    return NextResponse.json(
      { error: "Failed to update message" },
      { status: 500 }
    );
  }
}

