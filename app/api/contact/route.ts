import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  chatTicketInclude,
  isChatTicketSubject,
  resolveAssigneesForSubject,
  subjectLabelPt,
  type ChatTicketSubjectValue,
} from "@/lib/chat-tickets";
import { sendContactAcknowledgementEmail } from "@/lib/email/contact-emails";
import {
  clientIpFromRequest,
  rateLimit,
  tooManyRequestsResponse,
} from "@/lib/rate-limit";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(200),
  subject: z.string().trim().min(1).max(64),
  message: z.string().trim().min(1).max(5000),
});

export async function POST(req: Request) {
  try {
    const ip = clientIpFromRequest(req);
    const limited = rateLimit({
      key: `contact:ip:${ip}`,
      limit: 5,
      windowMs: 60 * 60_000,
    });
    if (!limited.ok) {
      return tooManyRequestsResponse(limited);
    }

    const body = await req.json();
    const data = schema.parse(body);
    const subject: ChatTicketSubjectValue = isChatTicketSubject(data.subject)
      ? data.subject
      : "OTHER";

    const session = await getServerSession(authOptions);

    // Link account when the visitor is logged in. Contact tickets stay admin-only
    // (never shown in the customer Messages inbox / chat widget).
    let linkedUserId: string | null = null;
    if (session?.user?.id) {
      const exists = await db.user.findUnique({
        where: { id: session.user.id },
        select: { id: true },
      });
      linkedUserId = exists?.id || null;
    }

    const assigneeIds = await resolveAssigneesForSubject(subject);
    const primaryAssignee = assigneeIds[0] || null;

    const ticket = await db.chatMessage.create({
      data: {
        userId: linkedUserId,
        guestName: data.name,
        guestEmail: data.email.toLowerCase(),
        message: data.message,
        subject,
        channel: "CONTACT",
        status: "OPEN",
        assignedToId: primaryAssignee,
        assignees:
          assigneeIds.length > 0
            ? { create: assigneeIds.map((userId) => ({ userId })) }
            : undefined,
      },
      include: chatTicketInclude,
    });

    try {
      await db.notification.create({
        data: {
          type: "SYSTEM",
          title: "New Contact Message",
          message: `Contact form: ${data.name} — ${subjectLabelPt(subject)}`,
          linkUrl: "/admin/messages",
          metadata: {
            chatMessageId: ticket.id,
            userId: linkedUserId,
            customerName: data.name,
            customerEmail: data.email,
            subject,
            channel: "CONTACT",
          },
        },
      });

      void import("@/lib/admin-todos").then(({ maybeCreateAutoTodo }) =>
        maybeCreateAutoTodo({
          event: "NEW_MESSAGE",
          sourceId: ticket.id,
          vars: {
            id: ticket.id.slice(-8),
            name: data.name || data.email,
          },
        })
      );
    } catch (notificationError) {
      console.error("contact ticket notification failed:", notificationError);
    }

    try {
      await sendContactAcknowledgementEmail({
        to: data.email,
        name: data.name,
        subject: subjectLabelPt(subject),
      });
    } catch (err) {
      console.error("contact acknowledgement email failed:", err);
    }

    return NextResponse.json({ success: true, ticketId: ticket.id });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid input", code: "INVALID_INPUT" },
        { status: 400 }
      );
    }
    console.error("contact form error:", error);
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
