/** Client-safe chat helpers. Server-only DB helpers live in `@/lib/chat-tickets`. */

/** Stored as ChatMessage.message when an admin starts the thread. */
export const ADMIN_STARTED_CHAT_MARKER = "__bs_admin_started__";

export function isAdminStartedThread(message: string | null | undefined): boolean {
  const value = (message || "").trim();
  return value === "" || value === ADMIN_STARTED_CHAT_MARKER;
}

export {
  CHAT_TICKET_SUBJECTS,
  CHAT_TICKET_CHANNELS,
  SUBJECT_LABELS_PT,
  isChatTicketSubject,
  isChatTicketChannel,
  subjectLabelPt,
  ticketParty,
  closedSystemMessage,
  chatTicketInclude,
  type ChatTicketSubjectValue,
  type ChatTicketChannelValue,
  type TicketParty,
  type TicketRoutingMap,
} from "@/lib/chat-tickets-shared";
