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

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;
  const { id } = await params;

  const event = await db.adminCalendarEvent.findUnique({
    where: { id },
    include: adminCalendarEventInclude,
  });
  if (!event) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }
  return NextResponse.json(event);
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;
  const { id } = await params;

  try {
    const existing = await db.adminCalendarEvent.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const body = await req.json();
    const data: any = {};

    if (body.title !== undefined) {
      const title = String(body.title || "").trim();
      if (!title) {
        return NextResponse.json({ error: "Title is required" }, { status: 400 });
      }
      data.title = title;
    }
    if (body.description !== undefined) {
      data.description = body.description?.trim() || null;
    }
    if (body.type !== undefined) {
      if (!isAdminCalendarEventType(body.type)) {
        return NextResponse.json({ error: "Invalid type" }, { status: 400 });
      }
      data.type = body.type;
    }
    if (body.startsAt !== undefined) {
      const startsAt = new Date(body.startsAt);
      if (Number.isNaN(startsAt.getTime())) {
        return NextResponse.json({ error: "Invalid start" }, { status: 400 });
      }
      data.startsAt = startsAt;
    }
    if (body.endsAt !== undefined) {
      const endsAt = new Date(body.endsAt);
      if (Number.isNaN(endsAt.getTime())) {
        return NextResponse.json({ error: "Invalid end" }, { status: 400 });
      }
      data.endsAt = endsAt;
    }
    if (body.allDay !== undefined) data.allDay = Boolean(body.allDay);
    if (body.location !== undefined) data.location = body.location?.trim() || null;
    if (body.linkUrl !== undefined) data.linkUrl = body.linkUrl?.trim() || null;

    const nextStart = data.startsAt || existing.startsAt;
    const nextEnd = data.endsAt || existing.endsAt;
    if (nextEnd < nextStart) {
      return NextResponse.json(
        { error: "End must be after start" },
        { status: 400 }
      );
    }

    if (Array.isArray(body.assigneeIds)) {
      const assigneeIds = body.assigneeIds.filter(
        (x: unknown) => typeof x === "string"
      ) as string[];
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
      await db.$transaction([
        db.adminCalendarEventAssignee.deleteMany({ where: { eventId: id } }),
        db.adminCalendarEvent.update({
          where: { id },
          data: {
            ...data,
            assignees: {
              create: assigneeIds.map((userId) => ({ userId })),
            },
          },
        }),
      ]);
    } else {
      await db.adminCalendarEvent.update({ where: { id }, data });
    }

    const event = await db.adminCalendarEvent.findUnique({
      where: { id },
      include: adminCalendarEventInclude,
    });
    return NextResponse.json(event);
  } catch (err) {
    console.error("Calendar update:", err);
    return NextResponse.json({ error: "Failed to update event" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;
  const { id } = await params;

  try {
    await db.adminCalendarEvent.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }
}
