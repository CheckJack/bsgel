import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { NotificationType } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { withNotificationI18n } from "@/lib/notifications/i18n";

const chatMessageInclude = {
  user: {
    select: {
      id: true,
      email: true,
      name: true,
    },
  },
  replies: {
    orderBy: { createdAt: "asc" as const },
  },
};

// PUT - Admin appends a reply (does not overwrite previous replies)
export async function PUT(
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
      return NextResponse.json(
        { error: "Only admins can respond to messages" },
        { status: 403 }
      );
    }

    const { adminResponse } = await req.json();

    if (!adminResponse || typeof adminResponse !== "string" || adminResponse.trim().length === 0) {
      return NextResponse.json(
        { error: "Response message is required" },
        { status: 400 }
      );
    }

    const message = await db.chatMessage.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });

    if (!message) {
      return NextResponse.json(
        { error: "Message not found" },
        { status: 404 }
      );
    }

    const trimmed = adminResponse.trim();

    const updatedMessage = await db.$transaction(async (tx) => {
      await tx.chatReply.create({
        data: {
          chatMessageId: id,
          body: trimmed,
        },
      });

      return tx.chatMessage.update({
        where: { id },
        data: {
          // Keep latest reply denormalized for list filters / unread badges
          adminResponse: trimmed,
          readByAdmin: true,
          readAt: new Date(),
        },
        include: chatMessageInclude,
      });
    });

    // Notify customer on every new admin reply
    try {
      const preview =
        trimmed.length > 120 ? `${trimmed.slice(0, 117)}...` : trimmed;
      await db.notification.create({
        data: {
          type: NotificationType.SYSTEM,
          title: "Chat reply",
          message: preview,
          userId: message.userId,
          linkUrl: "/dashboard/messages",
          metadata: withNotificationI18n(
            { chatMessageId: id, preview },
            {
              titleKey: "inApp.chatReplyTitle",
              messageKey: "inApp.chatReplyMessage",
              params: { preview },
            }
          ),
        },
      });
    } catch (notificationError) {
      console.error("Failed to create chat reply notification:", notificationError);
    }

    return NextResponse.json(updatedMessage);
  } catch (error) {
    console.error("Failed to respond to message:", error);
    return NextResponse.json(
      { error: "Failed to respond to message" },
      { status: 500 }
    );
  }
}
