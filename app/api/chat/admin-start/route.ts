import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { NotificationType } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { ADMIN_STARTED_CHAT_MARKER } from "@/lib/chat";
import {
  chatTicketInclude,
  isChatTicketSubject,
  resolveAssigneesForSubject,
  subjectLabelPt,
} from "@/lib/chat-tickets";
import { withNotificationI18n } from "@/lib/notifications/i18n";
import { sendChatReplyEmail } from "@/lib/email/chat-emails";

/**
 * Admin starts a chat ticket with a customer (no prior customer message required).
 */
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const userId = typeof body.userId === "string" ? body.userId.trim() : "";
    const message =
      typeof body.message === "string" ? body.message.trim() : "";
    const subject = isChatTicketSubject(body.subject) ? body.subject : "OTHER";

    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }
    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, isActive: true },
    });

    if (!user || !user.isActive) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const routed = await resolveAssigneesForSubject(subject);
    const assigneeIds =
      routed.length > 0 ? routed : [session.user.id];

    const chatMessage = await db.$transaction(async (tx) => {
      const created = await tx.chatMessage.create({
        data: {
          userId: user.id,
          message: ADMIN_STARTED_CHAT_MARKER,
          adminResponse: message,
          readByAdmin: true,
          readAt: new Date(),
          subject,
          channel: "CHAT",
          status: "OPEN",
          assignedToId: assigneeIds[0] || session.user.id,
          assignees: {
            create: assigneeIds.map((uid) => ({ userId: uid })),
          },
        },
      });

      await tx.chatReply.create({
        data: {
          chatMessageId: created.id,
          body: message,
          fromAdmin: true,
          isSystem: false,
        },
      });

      return tx.chatMessage.findUniqueOrThrow({
        where: { id: created.id },
        include: chatTicketInclude,
      });
    });

    try {
      const preview = message.length > 120 ? `${message.slice(0, 117)}...` : message;
      await db.notification.create({
        data: {
          type: NotificationType.SYSTEM,
          title: "Chat reply",
          message: preview,
          userId: user.id,
          linkUrl: "/dashboard/messages",
          metadata: withNotificationI18n(
            { chatMessageId: chatMessage.id, preview },
            {
              titleKey: "inApp.chatReplyTitle",
              messageKey: "inApp.chatReplyMessage",
              params: { preview },
            }
          ),
        },
      });
    } catch (notificationError) {
      console.error("Failed to notify customer of admin-started chat:", notificationError);
    }

    if (user.email) {
      void sendChatReplyEmail({
        to: user.email,
        name: user.name,
        subjectLabel: subjectLabelPt(subject),
        preview: message.length > 200 ? `${message.slice(0, 197)}...` : message,
      }).catch((err) => console.error("Admin-start chat email failed:", err));
    }

    return NextResponse.json(chatMessage, { status: 201 });
  } catch (error) {
    console.error("Failed to start admin chat:", error);
    return NextResponse.json(
      { error: "Failed to start conversation" },
      { status: 500 }
    );
  }
}
