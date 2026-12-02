import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { NotificationType } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  chatTicketInclude,
  closedSystemMessage,
  subjectLabelPt,
  ticketParty,
} from "@/lib/chat-tickets";
import { sendChatTicketClosedEmail } from "@/lib/email/chat-emails";
import { withNotificationI18n } from "@/lib/notifications/i18n";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);

    if (!session?.user?.id || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ticket = await db.chatMessage.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, email: true, name: true } },
      },
    });

    if (!ticket) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    if (ticket.status === "CLOSED") {
      const existing = await db.chatMessage.findUnique({
        where: { id },
        include: chatTicketInclude,
      });
      return NextResponse.json(existing);
    }

    // Customer-facing closed notice is always PT-PT.
    const systemBody = closedSystemMessage("pt");
    const viaContact = ticket.channel === "CONTACT";
    const party = ticketParty(ticket);

    const updated = await db.$transaction(async (tx) => {
      await tx.chatReply.create({
        data: {
          chatMessageId: id,
          body: systemBody,
          fromAdmin: true,
          isSystem: true,
        },
      });

      return tx.chatMessage.update({
        where: { id },
        data: {
          status: "CLOSED",
          closedAt: new Date(),
          closedById: session.user.id,
          readByAdmin: true,
          readAt: new Date(),
          adminResponse: systemBody,
        },
        include: chatTicketInclude,
      });
    });

    if (ticket.userId && !viaContact) {
      try {
        await db.notification.create({
          data: {
            type: NotificationType.SYSTEM,
            title: "Ticket closed",
            message: systemBody,
            userId: ticket.userId,
            linkUrl: "/dashboard/messages",
            metadata: withNotificationI18n(
              { chatMessageId: id },
              {
                titleKey: "inApp.chatClosedTitle",
                messageKey: "inApp.chatClosedMessage",
              }
            ),
          },
        });
      } catch (err) {
        console.error("Failed to notify ticket close:", err);
      }
    }

    if (party.email) {
      void sendChatTicketClosedEmail({
        to: party.email,
        name: party.name,
        subjectLabel: subjectLabelPt(ticket.subject),
        viaContact,
      }).catch((err) => console.error("Ticket closed email failed:", err));
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Failed to close ticket:", error);
    return NextResponse.json({ error: "Failed to close ticket" }, { status: 500 });
  }
}
