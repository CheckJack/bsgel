"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

type AdminUser = {
  id: string;
  name: string | null;
  email: string;
  image?: string | null;
};

export type TodoHoverData = {
  id: string;
  title: string;
  notesPlain: string;
  status: "OPEN" | "DONE" | "ARCHIVED";
  priorityLabel: string;
  dueLabel: string | null;
  overdue: boolean;
  assignees: AdminUser[];
  unassignedLabel: string;
  timeLabel: string;
  sourceType?: string | null;
};

const SHOW_DELAY_MS = 280;
const HIDE_DELAY_MS = 120;
const CARD_WIDTH = 320;

function formatDueDisplay(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function AdminTodosHoverPreview({
  todo,
  statusOpenLabel,
  statusDoneLabel,
  overdueLabel,
  priorityFieldLabel,
  dueFieldLabel,
  assigneesFieldLabel,
  timeFieldLabel,
  notesFieldLabel,
  children,
}: {
  todo: TodoHoverData;
  statusOpenLabel: string;
  statusDoneLabel: string;
  overdueLabel: string;
  priorityFieldLabel: string;
  dueFieldLabel: string;
  assigneesFieldLabel: string;
  timeFieldLabel: string;
  notesFieldLabel: string;
  children: React.ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(
    null
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const showTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (showTimer.current) clearTimeout(showTimer.current);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, []);

  const updatePosition = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cardH = cardRef.current?.offsetHeight || 220;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < cardH + 12 && rect.top > spaceBelow;
    const top = openUp
      ? Math.max(8, rect.top - cardH - 8)
      : Math.min(window.innerHeight - cardH - 8, rect.bottom + 8);
    let left = rect.left;
    if (left + CARD_WIDTH > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - CARD_WIDTH - 8);
    }
    setCoords({ top, left });
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    updatePosition();
  }, [open, updatePosition, todo.id, todo.title, todo.notesPlain]);

  useEffect(() => {
    if (!open) return;
    const onReposition = () => updatePosition();
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, updatePosition]);

  const clearTimers = () => {
    if (showTimer.current) clearTimeout(showTimer.current);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    showTimer.current = null;
    hideTimer.current = null;
  };

  const scheduleShow = () => {
    clearTimers();
    // Don't show while the title input is focused (editing).
    const active = document.activeElement;
    if (active && rootRef.current?.contains(active) && active.tagName === "INPUT") {
      return;
    }
    showTimer.current = setTimeout(() => setOpen(true), SHOW_DELAY_MS);
  };

  const scheduleHide = () => {
    clearTimers();
    hideTimer.current = setTimeout(() => setOpen(false), HIDE_DELAY_MS);
  };

  const statusLabel =
    todo.status === "DONE" ? statusDoneLabel : statusOpenLabel;

  const assigneeNames =
    todo.assignees.length === 0
      ? todo.unassignedLabel
      : todo.assignees
          .map((a) => a.name || a.email)
          .filter(Boolean)
          .join(", ");

  const card =
    mounted &&
    open &&
    coords &&
    createPortal(
      <div
        ref={cardRef}
        role="tooltip"
        style={{
          position: "fixed",
          top: coords.top,
          left: coords.left,
          width: CARD_WIDTH,
          zIndex: 70,
        }}
        onMouseEnter={() => {
          clearTimers();
          setOpen(true);
        }}
        onMouseLeave={scheduleHide}
        className="pointer-events-auto rounded-lg border border-brand-champagne/25 bg-white p-3.5 shadow-[0_12px_40px_rgba(43,38,32,0.14)] dark:border-white/10 dark:bg-[#2a2824]"
      >
        <p className="text-sm font-semibold leading-snug text-[#211f1c] dark:text-white">
          {todo.title}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
              todo.status === "DONE"
                ? "bg-brand-champagne/20 text-brand-champagne"
                : "bg-pink-900/10 text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca"
            }`}
          >
            {statusLabel}
          </span>
          {todo.overdue ? (
            <span className="rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {overdueLabel}
            </span>
          ) : null}
          {todo.sourceType ? (
            <span className="rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-champagne">
              {todo.sourceType}
            </span>
          ) : null}
        </div>
        <dl className="mt-3 space-y-1.5 text-xs">
          <div className="flex gap-2">
            <dt className="w-20 shrink-0 text-brand-champagne">{priorityFieldLabel}</dt>
            <dd className="min-w-0 text-[#211f1c] dark:text-white">
              {todo.priorityLabel}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="w-20 shrink-0 text-brand-champagne">{dueFieldLabel}</dt>
            <dd
              className={`min-w-0 ${
                todo.overdue
                  ? "font-medium text-pink-900 dark:text-brand-sweet-bianca"
                  : "text-[#211f1c] dark:text-white"
              }`}
            >
              {todo.dueLabel || "—"}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="w-20 shrink-0 text-brand-champagne">
              {assigneesFieldLabel}
            </dt>
            <dd className="min-w-0 break-words text-[#211f1c] dark:text-white">
              {assigneeNames}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="w-20 shrink-0 text-brand-champagne">{timeFieldLabel}</dt>
            <dd className="min-w-0 text-[#211f1c] dark:text-white">
              {todo.timeLabel}
            </dd>
          </div>
        </dl>
        {todo.notesPlain ? (
          <div className="mt-3 border-t border-brand-champagne/15 pt-2.5 dark:border-white/10">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-brand-champagne">
              {notesFieldLabel}
            </p>
            <p className="line-clamp-4 text-xs leading-relaxed text-[#211f1c]/90 dark:text-white/85">
              {todo.notesPlain}
            </p>
          </div>
        ) : null}
      </div>,
      document.body
    );

  return (
    <div
      ref={rootRef}
      className="min-w-0"
      onMouseEnter={scheduleShow}
      onMouseLeave={scheduleHide}
      onFocusCapture={() => setOpen(false)}
    >
      {children}
      {card}
    </div>
  );
}

export { formatDueDisplay };
