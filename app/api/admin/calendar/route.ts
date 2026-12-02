import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  adminCalendarEventInclude,
  isAdminCalendarEventType,
} from "@/lib/admin-calendar";

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    return {
      session: null as null,
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { session, error: null as null };
}

export async function GET(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const types = (searchParams.get("types") || "")
    .split(",")
    .map((t) => t.trim())
    .filter(isAdminCalendarEventType);
  const people = (searchParams.get("people") || "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

  if (!from || !to) {
    return NextResponse.json(
      { error: "from and to query params are required (ISO dates)" },
      { status: 400 }
    );
  }

  const fromDate = new Date(from);
  const toDate = new Date(to);
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
    return NextResponse.json({ error: "Invalid date range" }, { status: 400 });
  }

  const where: any = {
    startsAt: { lte: toDate },
    endsAt: { gte: fromDate },
  };
  if (types.length > 0) where.type = { in: types };
  if (people.length > 0) {
    where.assignees = { some: { userId: { in: people } } };
  }

  const [events, admins] = await Promise.all([
    db.adminCalendarEvent.findMany({
      where,
      include: adminCalendarEventInclude,
      orderBy: { startsAt: "asc" },
    }),
    db.user.findMany({
      where: { role: "ADMIN", isActive: true },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({ events, admins });
}

export async function POST(req: Request) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error;

  try {
    const body = await req.json();
    const title = String(body.title || "").trim();
    if (!title) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }

    const startsAt = new Date(body.startsAt);
    const endsAt = new Date(body.endsAt || body.startsAt);
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
      return NextResponse.json({ error: "Invalid dates" }, { status: 400 });
    }
    if (endsAt < startsAt) {
      return NextResponse.json(
        { error: "End must be after start" },
        { status: 400 }
      );
    }

    const type = isAdminCalendarEventType(body.type) ? body.type : "MEETING";
    const assigneeIds: string[] = Array.isArray(body.assigneeIds)
      ? body.assigneeIds.filter((id: unknown) => typeof id === "string")
      : [];

    if (assigneeIds.length > 0) {
      const valid = await db.user.findMany({
        where: { id: { in: assigneeIds }, role: "ADMIN", isActive: true },
        select: { id: true },
      });
      if (valid.length !== assigneeIds.length) {
        return NextResponse.json(
          { error: "One or more assignees are invalid" },
          { status: 400 }
        );
      }
    }

    const event = await db.adminCalendarEvent.create({
      data: {
        title,
        description: body.description?.trim() || null,
        type,
        startsAt,
        endsAt,
        allDay: Boolean(body.allDay),
        location: body.location?.trim() || null,
        linkUrl: body.linkUrl?.trim() || null,
        createdById: session.user.id,
        assignees:
          assigneeIds.length > 0
            ? { create: assigneeIds.map((userId) => ({ userId })) }
            : undefined,
      },
      include: adminCalendarEventInclude,
    });

    return NextResponse.json(event, { status: 201 });
  } catch (err) {
    console.error("Calendar create:", err);
    return NextResponse.json({ error: "Failed to create event" }, { status: 500 });
  }
}
