"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import {
  ADMIN_CALENDAR_EVENT_TYPES,
  ADMIN_CALENDAR_TYPE_COLORS,
  type AdminCalendarEventTypeValue,
} from "@/lib/admin-calendar";
import {
  addDays,
  endOfDay,
  endOfWeek,
  fromLocalInputValue,
  monthGridRange,
  overlapsDay,
  sameDay,
  startOfDay,
  startOfMonth,
  startOfWeek,
  toLocalInputValue,
} from "@/components/admin/calendar/calendar-utils";

type AdminUser = { id: string; name: string | null; email: string };

type CalendarEvent = {
  id: string;
  title: string;
  description: string | null;
  type: AdminCalendarEventTypeValue;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  location: string | null;
  linkUrl: string | null;
  assignees: Array<{ user: AdminUser }>;
  createdBy?: AdminUser | null;
};

type OverlayItem = {
  id: string;
  source:
    | "training"
    | "blog"
    | "todo"
    | "content_review"
    | "content_approved";
  title: string;
  startsAt: string;
  endsAt: string;
  href: string;
  meta?: string | null;
  description?: string | null;
  image?: string | null;
  people?: AdminUser[];
  contentPostId?: string;
  contentStatus?: string;
};

type ViewMode = "month" | "week" | "agenda";

type FormState = {
  id?: string;
  title: string;
  description: string;
  type: AdminCalendarEventTypeValue;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  location: string;
  linkUrl: string;
  assigneeIds: string[];
};

type PreviewPayload =
  | { kind: "event"; event: CalendarEvent }
  | { kind: "overlay"; overlay: OverlayItem };

const emptyForm = (day?: Date): FormState => {
  const base = day ? startOfDay(day) : startOfDay(new Date());
  const end = new Date(base);
  end.setHours(10, 0, 0, 0);
  base.setHours(9, 0, 0, 0);
  return {
    title: "",
    description: "",
    type: "MEETING",
    startsAt: toLocalInputValue(base),
    endsAt: toLocalInputValue(end),
    allDay: false,
    location: "",
    linkUrl: "",
    assigneeIds: [],
  };
};

/** Single day → timed 9–10; multi-day drag → all-day span. */
const formFromDayRange = (from: Date, to?: Date): FormState => {
  const a = startOfDay(from);
  const b = startOfDay(to ?? from);
  if (sameDay(a, b)) return emptyForm(a);
  const start = a.getTime() <= b.getTime() ? a : b;
  const end = a.getTime() <= b.getTime() ? b : a;
  return {
    ...emptyForm(start),
    allDay: true,
    startsAt: toLocalInputValue(start, true),
    endsAt: toLocalInputValue(end, true),
  };
};

function dayInRange(day: Date, from: Date, to: Date) {
  const t = startOfDay(day).getTime();
  const a = startOfDay(from).getTime();
  const b = startOfDay(to).getTime();
  return t >= Math.min(a, b) && t <= Math.max(a, b);
}

/** Click empty day / drag across days to create. */
function useDayRangeSelect(onSelect: (from: Date, to: Date) => void) {
  const dragging = useRef(false);
  const origin = useRef<Date | null>(null);
  const draftRef = useRef<{ from: Date; to: Date } | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const [draft, setDraft] = useState<{ from: Date; to: Date } | null>(null);

  const setDraftBoth = (next: { from: Date; to: Date } | null) => {
    draftRef.current = next;
    setDraft(next);
  };

  useEffect(() => {
    const finish = () => {
      if (!dragging.current || !origin.current || !draftRef.current) {
        dragging.current = false;
        origin.current = null;
        setDraftBoth(null);
        return;
      }
      const from = origin.current;
      const to = draftRef.current.to;
      dragging.current = false;
      origin.current = null;
      setDraftBoth(null);
      onSelectRef.current(from, to);
    };
    const cancel = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      dragging.current = false;
      origin.current = null;
      setDraftBoth(null);
    };
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    window.addEventListener("keydown", cancel);
    return () => {
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      window.removeEventListener("keydown", cancel);
    };
  }, []);

  const onDayPointerDown = (day: Date, e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragging.current = true;
    origin.current = day;
    setDraftBoth({ from: day, to: day });
  };

  const onDayPointerEnter = (day: Date) => {
    if (!dragging.current || !origin.current) return;
    setDraftBoth({ from: origin.current, to: day });
  };

  const isDraftDay = (day: Date) =>
    draft ? dayInRange(day, draft.from, draft.to) : false;

  return { onDayPointerDown, onDayPointerEnter, isDraftDay, draft };
}

export default function AdminTeamCalendarPage() {
  const { t, language } = useLanguage();
  const { data: session } = useSession();
  const locale = language === "pt" ? "pt-PT" : "en-GB";

  const [cursor, setCursor] = useState(() => startOfMonth(new Date()));
  const [view, setView] = useState<ViewMode>("month");
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [overlays, setOverlays] = useState<OverlayItem[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [activeTypes, setActiveTypes] = useState<Set<string>>(
    () => new Set(ADMIN_CALENDAR_EVENT_TYPES)
  );
  const [peopleFilter, setPeopleFilter] = useState<string[]>([]);
  const [showOverlays, setShowOverlays] = useState({
    training: true,
    blog: true,
    todo: true,
    content_review: true,
    content_approved: true,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(() => emptyForm());
  const [mounted, setMounted] = useState(false);
  const [dayDetail, setDayDetail] = useState<Date | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const range = useMemo(() => {
    if (view === "week") {
      return { from: startOfWeek(cursor), to: endOfWeek(cursor) };
    }
    if (view === "agenda") {
      return { from: startOfDay(cursor), to: endOfDay(addDays(cursor, 30)) };
    }
    return monthGridRange(cursor);
  }, [cursor, view]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        from: range.from.toISOString(),
        to: range.to.toISOString(),
      });
      if (
        activeTypes.size > 0 &&
        activeTypes.size < ADMIN_CALENDAR_EVENT_TYPES.length
      ) {
        params.set("types", Array.from(activeTypes).join(","));
      }
      if (peopleFilter.length > 0) {
        params.set("people", peopleFilter.join(","));
      }

      const [evRes, ovRes] = await Promise.all([
        fetch(`/api/admin/calendar?${params}`),
        fetch(
          `/api/admin/calendar/overlays?from=${encodeURIComponent(
            range.from.toISOString()
          )}&to=${encodeURIComponent(range.to.toISOString())}`
        ),
      ]);

      if (evRes.ok) {
        const data = await evRes.json();
        setEvents(data.events || []);
        setAdmins(data.admins || []);
      }
      if (ovRes.ok) {
        const data = await ovRes.json();
        setOverlays(data.overlays || []);
      }
    } catch {
      toast(t("calendar.errors.load"), "error");
    } finally {
      setLoading(false);
    }
  }, [range.from, range.to, activeTypes, peopleFilter, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredOverlays = useMemo(() => {
    return overlays.filter((o) => showOverlays[o.source]);
  }, [overlays, showOverlays]);

  const monthDays = useMemo(() => {
    const days: Date[] = [];
    let d = new Date(range.from);
    while (d <= range.to) {
      days.push(new Date(d));
      d = addDays(d, 1);
    }
    return days;
  }, [range.from, range.to]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(cursor);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [cursor]);

  const openCreate = useCallback((from?: Date, to?: Date) => {
    setForm(from ? formFromDayRange(from, to) : emptyForm());
    setModalOpen(true);
  }, []);

  const onDayRangeSelect = useCallback(
    (from: Date, to: Date) => openCreate(from, to),
    [openCreate]
  );

  const openEdit = (ev: CalendarEvent) => {
    setForm({
      id: ev.id,
      title: ev.title,
      description: ev.description || "",
      type: ev.type,
      startsAt: toLocalInputValue(ev.startsAt, ev.allDay),
      endsAt: toLocalInputValue(ev.endsAt, ev.allDay),
      allDay: ev.allDay,
      location: ev.location || "",
      linkUrl: ev.linkUrl || "",
      assigneeIds: ev.assignees.map((a) => a.user.id),
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.title.trim() || saving) return;
    const startsAt = fromLocalInputValue(form.startsAt, form.allDay);
    let endsAt = fromLocalInputValue(form.endsAt, form.allDay);
    if (!startsAt || !endsAt) {
      toast(t("calendar.errors.dates"), "error");
      return;
    }
    if (form.allDay) {
      endsAt = endOfDay(endsAt);
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description,
        type: form.type,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        allDay: form.allDay,
        location: form.location,
        linkUrl: form.linkUrl,
        assigneeIds: form.assigneeIds,
      };
      const res = await fetch(
        form.id ? `/api/admin/calendar/${form.id}` : "/api/admin/calendar",
        {
          method: form.id ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("calendar.errors.save"), "error");
        return;
      }
      toast(form.id ? t("calendar.updated") : t("calendar.created"), "success");
      setModalOpen(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!form.id || !confirm(t("calendar.deleteConfirm"))) return;
    const res = await fetch(`/api/admin/calendar/${form.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast(t("calendar.errors.delete"), "error");
      return;
    }
    toast(t("calendar.deleted"), "success");
    setModalOpen(false);
    await load();
  };

  const toggleType = (type: string) => {
    setActiveTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      if (next.size === 0) return new Set(ADMIN_CALENDAR_EVENT_TYPES);
      return next;
    });
  };

  const togglePerson = (id: string) => {
    setPeopleFilter((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const headerLabel = useMemo(() => {
    if (view === "week") {
      const a = startOfWeek(cursor);
      const b = endOfWeek(cursor);
      return `${a.toLocaleDateString(locale, {
        day: "numeric",
        month: "short",
      })} – ${b.toLocaleDateString(locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })}`;
    }
    if (view === "agenda") {
      return t("calendar.next30");
    }
    return cursor.toLocaleDateString(locale, {
      month: "long",
      year: "numeric",
    });
  }, [view, cursor, locale, t]);

  const shift = (dir: -1 | 1) => {
    if (view === "week") setCursor((c) => addDays(c, dir * 7));
    else if (view === "agenda") setCursor((c) => addDays(c, dir * 30));
    else setCursor((c) => new Date(c.getFullYear(), c.getMonth() + dir, 1));
  };

  const eventsForDay = (day: Date) =>
    events.filter((e) =>
      overlapsDay(new Date(e.startsAt), new Date(e.endsAt), day)
    );

  const overlaysForDay = (day: Date) =>
    filteredOverlays.filter((o) =>
      overlapsDay(new Date(o.startsAt), new Date(o.endsAt), day)
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne">
            {t("calendar.eyebrow")}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white">
            {t("calendar.title")}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-brand-champagne">
            {t("calendar.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setPeopleFilter(session?.user?.id ? [session.user.id] : []);
            }}
          >
            {t("calendar.myCalendar")}
          </Button>
          <Button
            onClick={() => openCreate()}
            className="gap-1.5 bg-pink-900 text-white hover:bg-pink-950"
          >
            <Plus className="h-4 w-4" />
            {t("calendar.newEvent")}
          </Button>
        </div>
      </div>

      {/* Consolidated filters above calendar */}
      <div className="space-y-3 rounded-md border border-brand-champagne/20 bg-white p-3 dark:border-white/10 dark:bg-[#211f1c]">
        <div>
          <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
            {t("calendar.eventTypes")}
          </p>
          <p className="mb-2 text-[11px] text-brand-champagne/80">
            {t("calendar.eventTypesHint")}
          </p>
          <div className="flex flex-wrap gap-1">
            {ADMIN_CALENDAR_EVENT_TYPES.map((type) => {
              const on = activeTypes.has(type);
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => toggleType(type)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition",
                    on
                      ? "text-white"
                      : "text-brand-champagne hover:bg-[#f7f5f2] dark:hover:bg-white/5"
                  )}
                  style={
                    on
                      ? { backgroundColor: ADMIN_CALENDAR_TYPE_COLORS[type] }
                      : undefined
                  }
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: on
                        ? "#ffffff"
                        : ADMIN_CALENDAR_TYPE_COLORS[type],
                    }}
                  />
                  {t(`calendar.types.${type}` as any)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-3 border-t border-brand-champagne/10 pt-3 dark:border-white/10 lg:grid-cols-[1fr_auto]">
          <div>
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
              {t("calendar.people")}
            </p>
            <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
              <button
                type="button"
                onClick={() => setPeopleFilter([])}
                className={cn(
                  "rounded px-2.5 py-1 text-xs",
                  peopleFilter.length === 0
                    ? "bg-pink-900 text-white"
                    : "bg-[#f7f5f2] text-brand-champagne hover:text-[#211f1c] dark:bg-white/5 dark:hover:text-white"
                )}
              >
                {t("calendar.everyone")}
              </button>
              {admins.map((a) => {
                const on = peopleFilter.includes(a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => togglePerson(a.id)}
                    className={cn(
                      "rounded px-2.5 py-1 text-xs",
                      on
                        ? "bg-[#f0ebe6] text-[#211f1c] dark:bg-white/10 dark:text-white"
                        : "bg-[#f7f5f2] text-brand-champagne hover:text-[#211f1c] dark:bg-white/5 dark:hover:text-white"
                    )}
                  >
                    {a.name || a.email}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
              {t("calendar.overlays")}
            </p>
            <p className="mb-2 text-[11px] text-brand-champagne/80">
              {t("calendar.overlaysHint")}
            </p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  "training",
                  "blog",
                  "todo",
                  "content_review",
                  "content_approved",
                ] as const
              ).map((key) => (
                <label
                  key={key}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1 text-xs",
                    showOverlays[key]
                      ? "border-pink-900/30 bg-brand-sweet-bianca/40 text-[#211f1c] dark:border-brand-sweet-bianca/30 dark:bg-white/10 dark:text-white"
                      : "border-brand-champagne/20 text-brand-champagne"
                  )}
                >
                  <input
                    type="checkbox"
                    className="accent-pink-900"
                    checked={showOverlays[key]}
                    onChange={(e) =>
                      setShowOverlays((s) => ({
                        ...s,
                        [key]: e.target.checked,
                      }))
                    }
                  />
                  {t(`calendar.overlay.${key}` as any)}
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-brand-champagne/10 pt-3 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => shift(-1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCursor(startOfMonth(new Date()))}
            >
              {t("calendar.today")}
            </Button>
            <Button variant="outline" size="sm" onClick={() => shift(1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <p className="ml-1 text-sm font-semibold capitalize text-[#211f1c] dark:text-white">
              {headerLabel}
            </p>
          </div>
          <div className="flex flex-wrap gap-1">
            {(["month", "week", "agenda"] as ViewMode[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={cn(
                  "rounded px-3 py-1.5 text-xs font-medium",
                  view === v
                    ? "bg-pink-900 text-white"
                    : "text-brand-champagne hover:bg-[#f7f5f2] dark:hover:bg-white/5"
                )}
              >
                {t(`calendar.views.${v}` as any)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Full-width calendar */}
      <div className="rounded-md border border-brand-champagne/20 bg-white dark:border-white/10 dark:bg-[#211f1c]">
        {loading ? (
          <div className="flex justify-center py-24">
            <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
          </div>
        ) : view === "month" ? (
          <MonthGrid
            days={monthDays}
            cursor={cursor}
            locale={locale}
            eventsForDay={eventsForDay}
            overlaysForDay={overlaysForDay}
            onDayRangeSelect={onDayRangeSelect}
            onEventClick={openEdit}
            onDayMoreClick={setDayDetail}
            t={t}
          />
        ) : view === "week" ? (
          <WeekGrid
            days={weekDays}
            locale={locale}
            eventsForDay={eventsForDay}
            overlaysForDay={overlaysForDay}
            onDayRangeSelect={onDayRangeSelect}
            onEventClick={openEdit}
            t={t}
          />
        ) : (
          <AgendaList
            events={events}
            overlays={filteredOverlays}
            locale={locale}
            onEventClick={openEdit}
            t={t}
          />
        )}
      </div>

      {mounted &&
        modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <button
              type="button"
              className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
              aria-label={t("common.cancel")}
              onClick={() => setModalOpen(false)}
            />
            <div className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-md border border-brand-champagne/25 bg-white shadow-[0_20px_55px_rgba(43,38,32,0.18)] dark:border-white/10 dark:bg-[#211f1c]">
              <div className="shrink-0 border-b border-brand-champagne/15 bg-white px-5 py-4 dark:border-white/10 dark:bg-[#211f1c]">
                <h2 className="text-base font-semibold text-[#211f1c] dark:text-white">
                  {form.id ? t("calendar.editEvent") : t("calendar.newEvent")}
                </h2>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto bg-white px-5 py-4 dark:bg-[#211f1c]">
                <Input
                  value={form.title}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, title: e.target.value }))
                  }
                  placeholder={t("calendar.fields.title")}
                />
                <select
                  value={form.type}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      type: e.target.value as AdminCalendarEventTypeValue,
                    }))
                  }
                  className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
                >
                  {ADMIN_CALENDAR_EVENT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {t(`calendar.types.${type}` as any)}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.allDay}
                    onChange={(e) => {
                      const allDay = e.target.checked;
                      setForm((f) => ({
                        ...f,
                        allDay,
                        startsAt: toLocalInputValue(
                          fromLocalInputValue(f.startsAt, f.allDay) ||
                            new Date(),
                          allDay
                        ),
                        endsAt: toLocalInputValue(
                          fromLocalInputValue(f.endsAt, f.allDay) || new Date(),
                          allDay
                        ),
                      }));
                    }}
                  />
                  {t("calendar.fields.allDay")}
                </label>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    type={form.allDay ? "date" : "datetime-local"}
                    value={form.startsAt}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, startsAt: e.target.value }))
                    }
                  />
                  <Input
                    type={form.allDay ? "date" : "datetime-local"}
                    value={form.endsAt}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, endsAt: e.target.value }))
                    }
                  />
                </div>
                <Input
                  value={form.location}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, location: e.target.value }))
                  }
                  placeholder={t("calendar.fields.location")}
                />
                <Input
                  value={form.linkUrl}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, linkUrl: e.target.value }))
                  }
                  placeholder={t("calendar.fields.link")}
                />
                <textarea
                  value={form.description}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, description: e.target.value }))
                  }
                  rows={3}
                  placeholder={t("calendar.fields.description")}
                  className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
                />
                <div>
                  <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
                    {t("calendar.fields.assignees")}
                  </p>
                  <div className="max-h-36 space-y-1 overflow-y-auto rounded-md border border-brand-champagne/20 p-2 dark:border-white/10">
                    {admins.map((a) => {
                      const on = form.assigneeIds.includes(a.id);
                      return (
                        <label
                          key={a.id}
                          className="flex items-center gap-2 text-xs text-[#211f1c] dark:text-white"
                        >
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() =>
                              setForm((f) => ({
                                ...f,
                                assigneeIds: on
                                  ? f.assigneeIds.filter((x) => x !== a.id)
                                  : [...f.assigneeIds, a.id],
                              }))
                            }
                          />
                          {a.name || a.email}
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-brand-champagne/15 bg-white px-5 py-4 dark:border-white/10 dark:bg-[#211f1c]">
                {form.id ? (
                  <Button
                    variant="outline"
                    onClick={() => void remove()}
                    className="gap-1.5 text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                    {t("common.delete")}
                  </Button>
                ) : (
                  <span />
                )}
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setModalOpen(false)}>
                    {t("common.cancel")}
                  </Button>
                  <Button
                    onClick={() => void save()}
                    disabled={saving || !form.title.trim()}
                    className="bg-pink-900 text-white hover:bg-pink-950"
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      t("common.save")
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {mounted &&
        dayDetail &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <button
              type="button"
              className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
              aria-label={t("common.cancel")}
              onClick={() => setDayDetail(null)}
            />
            <div className="relative z-10 flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-md border border-brand-champagne/25 bg-white shadow-[0_20px_55px_rgba(43,38,32,0.18)] dark:border-white/10 dark:bg-[#211f1c]">
              <div className="flex shrink-0 items-center justify-between border-b border-brand-champagne/15 px-5 py-4 dark:border-white/10">
                <h2 className="text-base font-semibold text-[#211f1c] dark:text-white">
                  {dayDetail.toLocaleDateString(locale, {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </h2>
                <Button variant="outline" size="sm" onClick={() => setDayDetail(null)}>
                  {t("common.close")}
                </Button>
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto px-5 py-4">
                {eventsForDay(dayDetail).length === 0 &&
                overlaysForDay(dayDetail).length === 0 ? (
                  <p className="text-sm text-brand-champagne">
                    {t("calendar.noDescription")}
                  </p>
                ) : null}
                {eventsForDay(dayDetail).map((ev) => (
                  <HoverPreviewShell
                    key={ev.id}
                    payload={{ kind: "event", event: ev }}
                    locale={locale}
                    t={t}
                    onClick={() => {
                      setDayDetail(null);
                      openEdit(ev);
                    }}
                    className="block"
                  >
                    <div className="rounded-md border border-brand-champagne/15 p-3 text-left hover:bg-[#f7f5f2] dark:border-white/10 dark:hover:bg-white/5">
                      <div className="flex items-start gap-2">
                        <span
                          className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor: ADMIN_CALENDAR_TYPE_COLORS[ev.type],
                          }}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#211f1c] dark:text-white">
                            {ev.title}
                          </p>
                          <p className="text-[10px] uppercase tracking-wide text-brand-champagne">
                            {t(`calendar.types.${ev.type}` as any)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </HoverPreviewShell>
                ))}
                {overlaysForDay(dayDetail).map((ov) => (
                  <HoverPreviewShell
                    key={ov.id}
                    payload={{ kind: "overlay", overlay: ov }}
                    locale={locale}
                    t={t}
                    className="block"
                  >
                    <div className="rounded-md border border-brand-champagne/15 p-3 dark:border-white/10">
                      <div className="flex items-start gap-2">
                        <span
                          className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor: OVERLAY_TYPE_COLOR[ov.source],
                          }}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#211f1c] dark:text-white">
                            {ov.title}
                          </p>
                          <p className="text-[10px] uppercase tracking-wide text-brand-champagne">
                            {t(`calendar.overlay.${ov.source}` as any)}
                            {ov.meta ? ` · ${ov.meta}` : ""}
                          </p>
                          <Link
                            href={ov.href}
                            className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-pink-900 hover:underline dark:text-brand-sweet-bianca"
                            onClick={() => setDayDetail(null)}
                          >
                            {ov.source.startsWith("content_")
                              ? t("calendar.openContent")
                              : t("calendar.openLinked")}
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </HoverPreviewShell>
                ))}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

function HoverPreviewShell({
  payload,
  locale,
  t,
  children,
  onClick,
  className,
}: {
  payload: PreviewPayload;
  locale: string;
  t: (k: any) => string;
  children: ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };

  const show = () => {
    clearTimer();
    timer.current = setTimeout(() => {
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      const width = 360;
      const hasImage =
        payload.kind === "overlay" && Boolean(payload.overlay.image);
      const isContent =
        payload.kind === "overlay" &&
        payload.overlay.source.startsWith("content_");
      const estHeight = hasImage ? 480 : isContent ? 360 : 240;
      const left = Math.min(
        Math.max(8, r.left),
        Math.max(8, window.innerWidth - width - 8)
      );
      const top =
        r.bottom + 8 + estHeight > window.innerHeight
          ? Math.max(8, r.top - 8 - estHeight)
          : r.bottom + 8;
      setPos({ top, left });
      setOpen(true);
    }, 180);
  };

  const hide = () => {
    clearTimer();
    timer.current = setTimeout(() => setOpen(false), 120);
  };

  useEffect(() => () => clearTimer(), []);

  return (
    <div
      ref={ref}
      className={cn("relative", className)}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      <div
        role={onClick ? "button" : undefined}
        tabIndex={onClick ? 0 : undefined}
        onClick={(e) => {
          e.stopPropagation();
          onClick?.();
        }}
        onKeyDown={(e) => {
          if (!onClick) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            onClick();
          }
        }}
      >
        {children}
      </div>
      {open ? (
        <div
          className="pointer-events-auto fixed z-[110] w-[360px] max-w-[calc(100vw-16px)] rounded-md border border-brand-champagne/25 bg-white p-2.5 shadow-xl dark:border-white/10 dark:bg-[#211f1c]"
          style={{ top: pos.top, left: pos.left }}
          onMouseEnter={() => {
            clearTimer();
            setOpen(true);
          }}
          onMouseLeave={hide}
        >
          <PreviewBody payload={payload} locale={locale} t={t} />
        </div>
      ) : null}
    </div>
  );
}

function PreviewBody({
  payload,
  locale,
  t,
}: {
  payload: PreviewPayload;
  locale: string;
  t: (k: any) => string;
}) {
  if (payload.kind === "event") {
    const ev = payload.event;
    const when = ev.allDay
      ? `${new Date(ev.startsAt).toLocaleDateString(locale)} → ${new Date(
          ev.endsAt
        ).toLocaleDateString(locale)}`
      : `${new Date(ev.startsAt).toLocaleString(locale)} → ${new Date(
          ev.endsAt
        ).toLocaleString(locale)}`;
    return (
      <div className="space-y-1.5">
        <div className="flex items-start gap-2">
          <span
            className="mt-1 h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: ADMIN_CALENDAR_TYPE_COLORS[ev.type] }}
          />
          <div className="min-w-0">
            <p className="text-[13px] font-semibold leading-snug text-[#211f1c] dark:text-white">
              {ev.title}
            </p>
            <p className="text-[10px] font-medium uppercase tracking-wide text-brand-champagne">
              {t(`calendar.types.${ev.type}` as any)}
              {ev.allDay ? ` · ${t("calendar.fields.allDay")}` : ""}
            </p>
          </div>
        </div>
        <p className="text-[11px] text-brand-champagne">{when}</p>
        {ev.description ? (
          <p className="max-h-[50vh] overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-[#211f1c] dark:text-white/90">
            {ev.description}
          </p>
        ) : (
          <p className="text-[11px] italic text-brand-champagne/70">
            {t("calendar.noDescription")}
          </p>
        )}
        {ev.location ? (
          <p className="text-[11px] text-brand-champagne">
            {t("calendar.fields.location")}: {ev.location}
          </p>
        ) : null}
        {ev.linkUrl ? (
          <a
            href={ev.linkUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-pink-900 hover:underline dark:text-brand-sweet-bianca"
            onClick={(e) => e.stopPropagation()}
          >
            {t("calendar.openLink")}
            <ExternalLink className="h-3 w-3" />
          </a>
        ) : null}
        {ev.assignees?.length ? (
          <p className="text-[11px] text-brand-champagne">
            {t("calendar.fields.assignees")}:{" "}
            {ev.assignees.map((a) => a.user.name || a.user.email).join(", ")}
          </p>
        ) : null}
        <p className="text-[10px] text-brand-champagne/70">
          {t("calendar.hoverHint")}
        </p>
      </div>
    );
  }

  const ov = payload.overlay;
  return (
    <div className="space-y-1.5">
      {ov.image ? (
        <div className="max-h-[45vh] overflow-y-auto rounded bg-[#f7f5f2] dark:bg-white/5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ov.image}
            alt=""
            className="h-auto w-full object-contain"
          />
        </div>
      ) : null}
      <div>
        <p className="text-[13px] font-semibold leading-snug text-[#211f1c] dark:text-white">
          {ov.title}
        </p>
        <p className="text-[10px] font-medium uppercase tracking-wide text-brand-champagne">
          {t(`calendar.overlay.${ov.source}` as any)}
          {ov.meta ? ` · ${ov.meta}` : ""}
        </p>
      </div>
      <p className="text-[11px] text-brand-champagne">
        {new Date(ov.startsAt).toLocaleString(locale)}
        {ov.endsAt && ov.endsAt !== ov.startsAt
          ? ` → ${new Date(ov.endsAt).toLocaleString(locale)}`
          : ""}
      </p>
      {ov.description ? (
        <p className="max-h-[50vh] overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-[#211f1c] dark:text-white/90">
          {ov.description}
        </p>
      ) : (
        <p className="text-[11px] italic text-brand-champagne/70">
          {t("calendar.noDescription")}
        </p>
      )}
      {ov.people?.length ? (
        <p className="text-[11px] text-brand-champagne">
          {t("calendar.fields.assignees")}:{" "}
          {ov.people.map((p) => p.name || p.email).join(", ")}
        </p>
      ) : null}
      <Link
        href={ov.href}
        className="inline-flex items-center gap-1 text-[11px] font-medium text-pink-900 hover:underline dark:text-brand-sweet-bianca"
        onClick={(e) => e.stopPropagation()}
      >
        {ov.source.startsWith("content_")
          ? t("calendar.openContent")
          : t("calendar.openLinked")}
        <ExternalLink className="h-3 w-3" />
      </Link>
    </div>
  );
}

function EventChip({
  event,
  locale,
  t,
  onClick,
}: {
  event: CalendarEvent;
  locale: string;
  t: (k: any) => string;
  onClick?: () => void;
}) {
  return (
    <HoverPreviewShell
      payload={{ kind: "event", event }}
      locale={locale}
      t={t}
      onClick={onClick}
      className="mb-0.5"
    >
      <span
        className="block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium text-white"
        style={{ backgroundColor: ADMIN_CALENDAR_TYPE_COLORS[event.type] }}
      >
        {event.title}
      </span>
    </HoverPreviewShell>
  );
}

const OVERLAY_TYPE_COLOR: Record<OverlayItem["source"], string> = {
  blog: ADMIN_CALENDAR_TYPE_COLORS.MARKETING,
  training: ADMIN_CALENDAR_TYPE_COLORS.TRAINING,
  todo: ADMIN_CALENDAR_TYPE_COLORS.MEETING,
  content_review: "#C45C26",
  content_approved: "#2F6F5E",
};

function OverlayChip({
  overlay,
  locale,
  t,
}: {
  overlay: OverlayItem;
  locale: string;
  t: (k: any) => string;
}) {
  return (
    <HoverPreviewShell
      payload={{ kind: "overlay", overlay }}
      locale={locale}
      t={t}
      className="mb-0.5"
    >
      <Link
        href={overlay.href}
        onClick={(e) => e.stopPropagation()}
        className="block w-full truncate rounded px-1.5 py-0.5 text-[10px] font-medium text-white"
        style={{ backgroundColor: OVERLAY_TYPE_COLOR[overlay.source] }}
        title={overlay.title}
      >
        {overlay.title}
      </Link>
    </HoverPreviewShell>
  );
}

function MonthGrid({
  days,
  cursor,
  locale,
  eventsForDay,
  overlaysForDay,
  onDayRangeSelect,
  onEventClick,
  onDayMoreClick,
  t,
}: {
  days: Date[];
  cursor: Date;
  locale: string;
  eventsForDay: (d: Date) => CalendarEvent[];
  overlaysForDay: (d: Date) => OverlayItem[];
  onDayRangeSelect: (from: Date, to: Date) => void;
  onEventClick: (e: CalendarEvent) => void;
  onDayMoreClick: (d: Date) => void;
  t: (k: any) => string;
}) {
  const today = startOfDay(new Date());
  const { onDayPointerDown, onDayPointerEnter, isDraftDay, draft } =
    useDayRangeSelect(onDayRangeSelect);
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    addDays(startOfWeek(new Date()), i).toLocaleDateString(locale, {
      weekday: "short",
    })
  );

  return (
    <div className={cn(draft && "select-none")}>
      <div className="grid grid-cols-7 border-b border-brand-champagne/15 dark:border-white/10">
        {weekdays.map((w) => (
          <div
            key={w}
            className="px-2 py-2 text-center text-[10px] font-medium uppercase tracking-wide text-brand-champagne"
          >
            {w}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day) => {
          const inMonth = day.getMonth() === cursor.getMonth();
          const isToday = sameDay(day, today);
          const selected = isDraftDay(day);
          const dayEvents = eventsForDay(day);
          const dayOverlays = overlaysForDay(day);
          return (
            <div
              key={day.toISOString()}
              role="button"
              tabIndex={0}
              onPointerDown={(e) => onDayPointerDown(day, e)}
              onPointerEnter={() => onDayPointerEnter(day)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onDayRangeSelect(day, day);
                }
              }}
              className={cn(
                "min-h-[110px] cursor-crosshair border-b border-r border-brand-champagne/10 p-1.5 text-left align-top dark:border-white/5",
                !inMonth && "bg-[#f7f5f2]/50 dark:bg-white/[0.02]",
                isToday &&
                  !selected &&
                  "bg-brand-sweet-bianca/30 dark:bg-brand-sweet-bianca/10",
                selected &&
                  "bg-pink-900/15 ring-1 ring-inset ring-pink-900/35 dark:bg-pink-900/25"
              )}
            >
              <span
                className={cn(
                  "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs",
                  isToday
                    ? "bg-pink-900 text-white"
                    : inMonth
                      ? "text-[#211f1c] dark:text-white"
                      : "text-brand-champagne/50"
                )}
              >
                {day.getDate()}
              </span>
              <div
                className="mt-1"
                onPointerDown={(e) => e.stopPropagation()}
              >
                {dayEvents.slice(0, 3).map((ev) => (
                  <EventChip
                    key={ev.id}
                    event={ev}
                    locale={locale}
                    t={t}
                    onClick={() => onEventClick(ev)}
                  />
                ))}
                {dayOverlays.slice(0, 2).map((ov) => (
                  <OverlayChip
                    key={ov.id}
                    overlay={ov}
                    locale={locale}
                    t={t}
                  />
                ))}
                {(() => {
                  const hidden =
                    Math.max(0, dayEvents.length - 3) +
                    Math.max(0, dayOverlays.length - 2);
                  if (hidden <= 0) return null;
                  return (
                    <button
                      type="button"
                      className="mt-0.5 text-left text-[10px] font-medium text-pink-900 underline-offset-2 hover:underline dark:text-brand-sweet-bianca"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDayMoreClick(day);
                      }}
                      onPointerDown={(e) => e.stopPropagation()}
                    >
                      +{hidden} {t("calendar.more")}
                    </button>
                  );
                })()}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WeekGrid({
  days,
  locale,
  eventsForDay,
  overlaysForDay,
  onDayRangeSelect,
  onEventClick,
  t,
}: {
  days: Date[];
  locale: string;
  eventsForDay: (d: Date) => CalendarEvent[];
  overlaysForDay: (d: Date) => OverlayItem[];
  onDayRangeSelect: (from: Date, to: Date) => void;
  onEventClick: (e: CalendarEvent) => void;
  t: (k: any) => string;
}) {
  const today = startOfDay(new Date());
  const { onDayPointerDown, onDayPointerEnter, isDraftDay, draft } =
    useDayRangeSelect(onDayRangeSelect);
  return (
    <div className={cn("grid gap-2 p-3 md:grid-cols-7", draft && "select-none")}>
      {days.map((day) => {
        const isToday = sameDay(day, today);
        const selected = isDraftDay(day);
        const dayEvents = eventsForDay(day);
        const dayOverlays = overlaysForDay(day);
        return (
          <div
            key={day.toISOString()}
            role="button"
            tabIndex={0}
            onPointerDown={(e) => onDayPointerDown(day, e)}
            onPointerEnter={() => onDayPointerEnter(day)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onDayRangeSelect(day, day);
              }
            }}
            className={cn(
              "min-h-[240px] cursor-crosshair rounded-md border border-brand-champagne/15 p-2 dark:border-white/10",
              isToday &&
                !selected &&
                "border-pink-900/40 bg-brand-sweet-bianca/20",
              selected &&
                "border-pink-900/50 bg-pink-900/15 ring-1 ring-pink-900/30 dark:bg-pink-900/25"
            )}
          >
            <div className="mb-2 w-full text-left">
              <p className="text-[10px] uppercase tracking-wide text-brand-champagne">
                {day.toLocaleDateString(locale, { weekday: "short" })}
              </p>
              <p className="text-sm font-semibold text-[#211f1c] dark:text-white">
                {day.getDate()}
              </p>
            </div>
            <div
              className="max-h-[min(420px,55vh)] space-y-0.5 overflow-y-auto"
              onPointerDown={(e) => e.stopPropagation()}
            >
              {dayEvents.map((ev) => (
                <EventChip
                  key={ev.id}
                  event={ev}
                  locale={locale}
                  t={t}
                  onClick={() => onEventClick(ev)}
                />
              ))}
              {dayOverlays.map((ov) => (
                <OverlayChip key={ov.id} overlay={ov} locale={locale} t={t} />
              ))}
              {!dayEvents.length && !dayOverlays.length && (
                <p className="text-[10px] text-brand-champagne/70">
                  {t("calendar.emptyDay")}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function AgendaList({
  events,
  overlays,
  locale,
  onEventClick,
  t,
}: {
  events: CalendarEvent[];
  overlays: OverlayItem[];
  locale: string;
  onEventClick: (e: CalendarEvent) => void;
  t: (k: any) => string;
}) {
  const items = [
    ...events.map((e) => ({
      kind: "event" as const,
      id: e.id,
      title: e.title,
      at: e.startsAt,
      color: ADMIN_CALENDAR_TYPE_COLORS[e.type],
      typeLabel: e.type,
      event: e,
    })),
    ...overlays.map((o) => ({
      kind: "overlay" as const,
      id: o.id,
      title: o.title,
      at: o.startsAt,
      href: o.href,
      source: o.source,
      overlay: o,
    })),
  ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  if (!items.length) {
    return (
      <p className="px-4 py-16 text-center text-sm text-brand-champagne">
        {t("calendar.emptyAgenda")}
      </p>
    );
  }

  return (
    <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
      {items.map((item) => (
        <li key={item.id} className="px-4 py-3">
          {item.kind === "event" ? (
            <HoverPreviewShell
              payload={{ kind: "event", event: item.event }}
              locale={locale}
              t={t}
              onClick={() => onEventClick(item.event)}
            >
              <div className="text-left">
                <p className="text-sm font-medium text-[#211f1c] dark:text-white">
                  <span
                    className="mr-2 inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.title}
                </p>
                <p className="mt-0.5 text-xs text-brand-champagne">
                  {new Date(item.at).toLocaleString(locale)}
                  {item.event.description
                    ? ` · ${item.event.description.slice(0, 80)}${
                        item.event.description.length > 80 ? "…" : ""
                      }`
                    : ""}
                </p>
              </div>
            </HoverPreviewShell>
          ) : (
            <HoverPreviewShell
              payload={{ kind: "overlay", overlay: item.overlay }}
              locale={locale}
              t={t}
            >
              <Link
                href={item.href}
                className="block text-sm font-medium text-[#211f1c] hover:text-pink-900 dark:text-white"
                onClick={(e) => e.stopPropagation()}
              >
                {item.title}
                <span className="ml-2 text-[10px] uppercase text-brand-champagne">
                  {t(`calendar.overlay.${item.source}` as any)}
                </span>
                <p className="mt-0.5 text-xs font-normal text-brand-champagne">
                  {new Date(item.at).toLocaleString(locale)}
                </p>
              </Link>
            </HoverPreviewShell>
          )}
        </li>
      ))}
    </ul>
  );
}
