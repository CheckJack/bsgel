import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  CHAT_TICKET_SUBJECTS,
  getTicketRouting,
  setTicketRouting,
  type TicketRoutingMap,
} from "@/lib/chat-tickets";

export const dynamic = "force-dynamic";

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  const [routing, admins] = await Promise.all([
    getTicketRouting(),
    db.user.findMany({
      where: { role: "ADMIN", isActive: true },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({
    routing,
    subjects: CHAT_TICKET_SUBJECTS,
    admins,
  });
}

export async function PUT(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const body = await req.json().catch(() => ({}));
    const incoming = body.routing || {};
    const map: TicketRoutingMap = {};
    for (const subject of CHAT_TICKET_SUBJECTS) {
      const ids = incoming[subject];
      map[subject] = Array.isArray(ids)
        ? ids.filter((id: unknown) => typeof id === "string")
        : [];
    }
    const routing = await setTicketRouting(map);
    return NextResponse.json({ routing });
  } catch (err) {
    console.error("Failed to save chat routing:", err);
    return NextResponse.json({ error: "Failed to save routing" }, { status: 500 });
  }
}
