import "server-only";

import { db } from "@/lib/db";
import type { ChatTicketSubject } from "@prisma/client";
import {
  CHAT_TICKET_SUBJECTS,
  TICKET_ROUTING_SETTINGS_KEY,
  type ChatTicketSubjectValue,
  type TicketRoutingMap,
} from "@/lib/chat-tickets-shared";

export * from "@/lib/chat-tickets-shared";

export async function getTicketRouting(): Promise<TicketRoutingMap> {
  try {
    const row = await db.systemSettings.findUnique({
      where: { key: TICKET_ROUTING_SETTINGS_KEY },
    });
    if (!row?.value) return {};
    const parsed = JSON.parse(row.value);
    if (!parsed || typeof parsed !== "object") return {};
    const out: TicketRoutingMap = {};
    for (const subject of CHAT_TICKET_SUBJECTS) {
      const ids = (parsed as any)[subject];
      if (Array.isArray(ids)) {
        out[subject] = ids.filter((id: unknown) => typeof id === "string");
      }
    }
    return out;
  } catch {
    return {};
  }
}

export async function setTicketRouting(map: TicketRoutingMap) {
  const cleaned: TicketRoutingMap = {};
  for (const subject of CHAT_TICKET_SUBJECTS) {
    const ids = map[subject];
    cleaned[subject] = Array.isArray(ids)
      ? ids.filter((id) => typeof id === "string" && id.length > 0)
      : [];
  }
  await db.systemSettings.upsert({
    where: { key: TICKET_ROUTING_SETTINGS_KEY },
    create: {
      key: TICKET_ROUTING_SETTINGS_KEY,
      value: JSON.stringify(cleaned),
      description: "Chat ticket subject → admin user ids",
    },
    update: {
      value: JSON.stringify(cleaned),
    },
  });
  return cleaned;
}

/** Resolve assignee ids for a subject from routing settings. */
export async function resolveAssigneesForSubject(
  subject: ChatTicketSubject | ChatTicketSubjectValue
): Promise<string[]> {
  const routing = await getTicketRouting();
  const ids = routing[subject as ChatTicketSubjectValue] || [];
  if (ids.length === 0) return [];
  const admins = await db.user.findMany({
    where: { id: { in: ids }, role: "ADMIN", isActive: true },
    select: { id: true },
  });
  return admins.map((a) => a.id);
}
