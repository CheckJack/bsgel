import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { NotificationType } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { withNotificationI18n } from "@/lib/notifications/i18n";
import {
  chatTicketInclude,
  subjectLabelPt,
  ticketParty,
} from "@/lib/chat-tickets";
import { sendChatReplyEmail } from "@/lib/email/chat-emails";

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

    if (
      !adminResponse ||
      typeof adminResponse !== "string" ||
      adminResponse.trim().length === 0
    ) {
      return NextResponse.json(
        { error: "Response message is required" },
        { status: 400 }
      );
    }

    const message = await db.chatMessage.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        status: true,
        subject: true,
        channel: true,
        guestName: true,
        guestEmail: true,
        assignedToId: true,
        user: { select: { id: true, email: true, name: true } },
      },
    });

    if (!message) {
      return NextResponse.json({ error: "Message not found" }, { status: 404 });
    }

    if (message.status === "CLOSED") {
      return NextResponse.json(
        { error: "Cannot reply to a closed ticket" },
        { status: 400 }
      );
    }

    const trimmed = adminResponse.trim();
    const messageHasNoAssignee = !message.assignedToId;
    const viaContact = message.channel === "CONTACT";
    const party = ticketParty(message);

    const updatedMessage = await db.$transaction(async (tx) => {
      await tx.chatReply.create({
        data: {
          chatMessageId: id,
          body: trimmed,
          fromAdmin: true,
          isSystem: false,
        },
      });

      return tx.chatMessage.update({
        where: { id },
        data: {
          adminResponse: trimmed,
          readByAdmin: true,
          readAt: new Date(),
          ...(messageHasNoAssignee
            ? { assignedToId: session.user!.id }
            : {}),
        },
        include: chatTicketInclude,
      });
    });

    if (messageHasNoAssignee) {
      await db.chatTicketAssignee.upsert({
        where: {
          chatMessageId_userId: {
            chatMessageId: id,
            userId: session.user.id,
          },
        },
        create: { chatMessageId: id, userId: session.user.id },
        update: {},
      });
    }

    // In-app notification only for chat-channel customers with an account.
    if (message.userId && !viaContact) {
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
    }

    if (party.email) {
      void sendChatReplyEmail({
        to: party.email,
        name: party.name,
        subjectLabel: subjectLabelPt(message.subject),
        preview: trimmed.length > 200 ? `${trimmed.slice(0, 197)}...` : trimmed,
        viaContact,
      }).catch((err) => console.error("Chat reply email failed:", err));
    }

    const final = await db.chatMessage.findUnique({
      where: { id },
      include: chatTicketInclude,
    });

    return NextResponse.json(final);
  } catch (error) {
    console.error("Failed to respond to message:", error);
    return NextResponse.json(
      { error: "Failed to respond to message" },
      { status: 500 }
    );
  }
}
