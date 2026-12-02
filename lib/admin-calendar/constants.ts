export const ADMIN_CALENDAR_EVENT_TYPES = [
  "MARKETING",
  "FINANCE",
  "MEETING",
  "VACATION",
  "TRAINING",
  "EVENT",
  "LAUNCH",
] as const;

export type AdminCalendarEventTypeValue =
  (typeof ADMIN_CALENDAR_EVENT_TYPES)[number];

export const ADMIN_CALENDAR_TYPE_COLORS: Record<
  AdminCalendarEventTypeValue,
  string
> = {
  MARKETING: "#6B1839",
  FINANCE: "#5D5850",
  MEETING: "#857D71",
  VACATION: "#7C9A82",
  TRAINING: "#8B6B4A",
  EVENT: "#6B5B7A",
  LAUNCH: "#9B4D6A",
};

export function isAdminCalendarEventType(
  v: unknown
): v is AdminCalendarEventTypeValue {
  return (
    typeof v === "string" &&
    (ADMIN_CALENDAR_EVENT_TYPES as readonly string[]).includes(v)
  );
}

export const adminCalendarEventInclude = {
  createdBy: { select: { id: true, name: true, email: true } },
  assignees: {
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  },
} as const;
