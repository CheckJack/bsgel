import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  chatTicketInclude,
  isChatTicketSubject,
  resolveAssigneesForSubject,
  type ChatTicketSubjectValue,
} from "@/lib/chat-tickets";

// GET - Retrieve tickets (user sees their own, admin sees all / filtered)
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const isAdmin = session.user.role === "ADMIN";
    const { searchParams } = new URL(req.url);

    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "25");
    const filter = searchParams.get("filter") || "all";
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status"); // OPEN | CLOSED | all
    const subject = searchParams.get("subject");
    const channel = searchParams.get("channel"); // CHAT | CONTACT | all
    const queue = searchParams.get("queue"); // mine | all
    const sortField = searchParams.get("sortField") || "updatedAt";
    const sortDirection = searchParams.get("sortDirection") || "desc";

    // Contact-channel tickets are admin-only, even when linked to a user account.
    const baseWhere: any = isAdmin
      ? {}
      : { userId: session.user.id, hiddenByCustomerAt: null, channel: "CHAT" };

    if (status === "OPEN" || status === "CLOSED") {
      baseWhere.status = status;
    }

    if (subject && isChatTicketSubject(subject)) {
      baseWhere.subject = subject;
    }

    if (isAdmin && (channel === "CHAT" || channel === "CONTACT")) {
      baseWhere.channel = channel;
    }

    if (isAdmin && queue === "mine") {
      baseWhere.OR = [
        { assignedToId: session.user.id },
        { assignees: { some: { userId: session.user.id } } },
      ];
    }

    if (filter === "unread") {
      baseWhere.readByAdmin = false;
      baseWhere.status = baseWhere.status || "OPEN";
    } else if (filter === "replied") {
      baseWhere.adminResponse = { not: null };
    } else if (filter === "not_replied") {
      baseWhere.adminResponse = null;
      baseWhere.status = baseWhere.status || "OPEN";
    } else if (filter === "open") {
      baseWhere.status = "OPEN";
    } else if (filter === "closed") {
      baseWhere.status = "CLOSED";
    }

    let where = baseWhere;
    if (search.trim()) {
      const searchTerm = search.trim();
      let matchingUserIds: string[] = [];
      try {
        const matchingUsers = await db.user.findMany({
          where: {
            OR: [
              { email: { contains: searchTerm, mode: "insensitive" as const } },
              { name: { contains: searchTerm, mode: "insensitive" as const } },
            ],
          },
          select: { id: true },
        });
        matchingUserIds = matchingUsers.map((u) => u.id);
      } catch (error) {
        console.error("Error searching users:", error);
      }

      const searchConditions: any[] = [
        { message: { contains: searchTerm, mode: "insensitive" as const } },
        { adminResponse: { contains: searchTerm, mode: "insensitive" as const } },
        { guestName: { contains: searchTerm, mode: "insensitive" as const } },
        { guestEmail: { contains: searchTerm, mode: "insensitive" as const } },
      ];
      if (matchingUserIds.length > 0) {
        searchConditions.push({ userId: { in: matchingUserIds } });
      }

      const hasBaseConditions = Object.keys(baseWhere).length > 0;
      where = hasBaseConditions
        ? { AND: [baseWhere, { OR: searchConditions }] }
        : { OR: searchConditions };
    }

    const total = await db.chatMessage.count({ where });

    const orderBy: any = {};
    if (
      sortField === "createdAt" ||
      sortField === "updatedAt" ||
      sortField === "readByAdmin" ||
      sortField === "readAt"
    ) {
      orderBy[sortField] = sortDirection;
    } else if (sortField === "user") {
      orderBy.user = { name: sortDirection };
    } else {
      orderBy.updatedAt = "desc";
    }

    const messages = await db.chatMessage.findMany({
      where,
      include: chatTicketInclude,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    });

    return NextResponse.json({
      messages,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Failed to fetch messages:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: `Failed to fetch messages: ${errorMessage}` },
      { status: 500 }
    );
  }
}

/**
 * POST - Customer creates a new ticket OR replies on an open ticket.
 * Body:
 *  - { subject, message } → new ticket
 *  - { ticketId, message } → follow-up on open ticket
 */
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.role === "ADMIN") {
      return NextResponse.json(
        { error: "Admins cannot send messages through this endpoint" },
        { status: 403 }
      );
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const text =
      typeof body.message === "string" ? body.message.trim() : "";
    if (!text) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    // Follow-up on existing ticket
    if (body.ticketId) {
      const ticket = await db.chatMessage.findFirst({
        where: {
          id: String(body.ticketId),
          userId: session.user.id,
          channel: "CHAT",
        },
      });
      if (!ticket) {
        return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
      }
      if (ticket.status === "CLOSED") {
        return NextResponse.json(
          { error: "This ticket is closed. Please open a new conversation." },
          { status: 400 }
        );
      }

      const reply = await db.$transaction(async (tx) => {
        const created = await tx.chatReply.create({
          data: {
            chatMessageId: ticket.id,
            body: text,
            fromAdmin: false,
            isSystem: false,
          },
        });
        await tx.chatMessage.update({
          where: { id: ticket.id },
          data: { readByAdmin: false },
        });
        return created;
      });

      const updated = await db.chatMessage.findUnique({
        where: { id: ticket.id },
        include: chatTicketInclude,
      });

      try {
        const user = await db.user.findUnique({
          where: { id: session.user.id },
          select: { name: true, email: true },
        });
        await db.notification.create({
          data: {
            type: "SYSTEM",
            title: "New Chat Message",
            message: `New message from ${user?.name || user?.email || "Customer"}`,
            linkUrl: "/admin/messages",
            metadata: {
              chatMessageId: ticket.id,
              userId: session.user.id,
              customerName: user?.name || null,
              customerEmail: user?.email || null,
            },
          },
        });
        void import("@/lib/admin-todos").then(({ maybeCreateAutoTodo }) =>
          maybeCreateAutoTodo({
            event: "NEW_MESSAGE",
            sourceId: ticket.id,
            vars: {
              id: ticket.id.slice(-8),
              name: user?.name || user?.email || "Customer",
            },
          })
        );
      } catch (notificationError) {
        console.error("Failed to create chat notification:", notificationError);
      }

      return NextResponse.json(
        { message: updated, reply, mode: "followup" },
        { status: 201 }
      );
    }

    // New ticket
    const subject: ChatTicketSubjectValue = isChatTicketSubject(body.subject)
      ? body.subject
      : "OTHER";

    const openExisting = await db.chatMessage.findFirst({
      where: { userId: session.user.id, status: "OPEN", channel: "CHAT" },
      select: { id: true },
    });
    if (openExisting) {
      return NextResponse.json(
        {
          error: "You already have an open ticket. Continue that conversation or wait until it is closed.",
          openTicketId: openExisting.id,
        },
        { status: 409 }
      );
    }

    const assigneeIds = await resolveAssigneesForSubject(subject);
    const primaryAssignee = assigneeIds[0] || null;

    const chatMessage = await db.chatMessage.create({
      data: {
        userId: session.user.id,
        message: text,
        subject,
        channel: "CHAT",
        status: "OPEN",
        assignedToId: primaryAssignee,
        assignees:
          assigneeIds.length > 0
            ? {
                create: assigneeIds.map((userId) => ({ userId })),
              }
            : undefined,
      },
      include: chatTicketInclude,
    });

    try {
      const user = await db.user.findUnique({
        where: { id: session.user.id },
        select: { name: true, email: true, role: true },
      });

      await db.notification.create({
        data: {
          type: "SYSTEM",
          title: "New Chat Message",
          message: `New message from ${user?.name || user?.email || "Customer"}`,
          linkUrl: "/admin/messages",
          metadata: {
            chatMessageId: chatMessage.id,
            userId: session.user.id,
            customerName: user?.name || null,
            customerEmail: user?.email || null,
            subject,
          },
        },
      });

      if (user?.role !== "ADMIN") {
        void import("@/lib/admin-todos").then(({ maybeCreateAutoTodo }) =>
          maybeCreateAutoTodo({
            event: "NEW_MESSAGE",
            sourceId: chatMessage.id,
            vars: {
              id: chatMessage.id.slice(-8),
              name: user?.name || user?.email || "Customer",
            },
          })
        );
      }
    } catch (notificationError) {
      console.error("Failed to create chat notification:", notificationError);
    }

    return NextResponse.json(
      { ...chatMessage, mode: "create" },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to create message:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: `Failed to create message: ${errorMessage}` },
      { status: 500 }
    );
  }
}
