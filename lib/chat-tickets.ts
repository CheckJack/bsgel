import { db } from "@/lib/db";
import type { ChatTicketSubject } from "@prisma/client";

export const CHAT_TICKET_SUBJECTS = [
  "ORDERS_SHIPPING",
  "TRAININGS_CERTIFICATIONS",
  "ACCOUNTS_BILLING",
  "PRODUCTS_TECHNICAL",
  "PARTNERSHIPS",
  "MARKETING_PRESS",
  "COLLABORATIONS",
  "OTHER",
] as const;

export type ChatTicketSubjectValue = (typeof CHAT_TICKET_SUBJECTS)[number];

export const CHAT_TICKET_CHANNELS = ["CHAT", "CONTACT"] as const;
export type ChatTicketChannelValue = (typeof CHAT_TICKET_CHANNELS)[number];

export const TICKET_ROUTING_SETTINGS_KEY = "chatTicketRouting";

export const TICKET_CLOSED_MESSAGE_EN =
  "This conversation has been closed. If you still need help, you can open a new ticket and choose a subject.";
export const TICKET_CLOSED_MESSAGE_PT =
  "Esta conversa foi encerrada. Se ainda precisar de ajuda, pode abrir um novo pedido e escolher um assunto.";

/** PT-PT labels used in outbound support emails. */
export const SUBJECT_LABELS_PT: Record<ChatTicketSubjectValue, string> = {
  ORDERS_SHIPPING: "Encomendas e envios",
  TRAININGS_CERTIFICATIONS: "Formações e certificações",
  ACCOUNTS_BILLING: "Conta e faturação",
  PRODUCTS_TECHNICAL: "Produtos e suporte técnico",
  PARTNERSHIPS: "Parcerias e salões",
  MARKETING_PRESS: "Marketing e imprensa",
  COLLABORATIONS: "Colaborações",
  OTHER: "Outro",
};

export function isChatTicketSubject(v: unknown): v is ChatTicketSubjectValue {
  return (
    typeof v === "string" &&
    (CHAT_TICKET_SUBJECTS as readonly string[]).includes(v)
  );
}

export function isChatTicketChannel(v: unknown): v is ChatTicketChannelValue {
  return (
    typeof v === "string" &&
    (CHAT_TICKET_CHANNELS as readonly string[]).includes(v)
  );
}

export function subjectLabelPt(subject?: string | null) {
  if (subject && isChatTicketSubject(subject)) {
    return SUBJECT_LABELS_PT[subject];
  }
  return SUBJECT_LABELS_PT.OTHER;
}

export type TicketRoutingMap = Partial<
  Record<ChatTicketSubjectValue, string[]>
>;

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

export function closedSystemMessage(language?: string | null) {
  return language === "en" ? TICKET_CLOSED_MESSAGE_EN : TICKET_CLOSED_MESSAGE_PT;
}

export type TicketParty = {
  name: string | null;
  email: string;
  userId: string | null;
  hasAccount: boolean;
  isGuest: boolean;
};

/** Prefer linked account identity; fall back to contact-form guest fields. */
export function ticketParty(ticket: {
  userId?: string | null;
  guestName?: string | null;
  guestEmail?: string | null;
  user?: { id?: string; name?: string | null; email?: string | null } | null;
}): TicketParty {
  const email = (
    ticket.user?.email ||
    ticket.guestEmail ||
    ""
  ).trim();
  const name = (ticket.user?.name || ticket.guestName || null)?.trim() || null;
  const userId = ticket.userId || ticket.user?.id || null;
  return {
    name,
    email,
    userId,
    hasAccount: Boolean(userId),
    isGuest: !userId,
  };
}

export const chatTicketInclude = {
  user: {
    select: { id: true, email: true, name: true },
  },
  assignedTo: {
    select: { id: true, email: true, name: true },
  },
  closedBy: {
    select: { id: true, email: true, name: true },
  },
  assignees: {
    include: {
      user: { select: { id: true, email: true, name: true } },
    },
  },
  replies: {
    orderBy: { createdAt: "asc" as const },
  },
};
