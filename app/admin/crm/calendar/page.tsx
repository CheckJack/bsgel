"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import { CrmCard } from "@/components/admin/crm/crm-primitives";
import { useLanguage } from "@/contexts/language-context";
import { cn } from "@/lib/utils";

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function daysInMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

export default function CrmCalendarPage() {
  const { t, language } = useLanguage();
  const locale = language === "pt" ? "pt-PT" : "en-GB";
  const [cursor, setCursor] = useState(() => startOfMonth(new Date()));
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const from = cursor;
  const to = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 23, 59, 59);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          from: from.toISOString(),
          to: to.toISOString(),
        });
        const res = await fetch(`/api/admin/crm/follow-ups/calendar?${params}`);
        if (res.ok && !cancelled) {
          const data = await res.json();
          setItems(data.followUps || []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursor.getTime()]);

  const byDay = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const fu of items) {
      const key = new Date(fu.scheduledAt).toISOString().slice(0, 10);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(fu);
    }
    return map;
  }, [items]);

  const firstWeekday = (startOfMonth(cursor).getDay() + 6) % 7; // Mon=0
  const totalDays = daysInMonth(cursor);
  const cells: Array<{ day: number | null; key: string | null }> = [];
  for (let i = 0; i < firstWeekday; i++) cells.push({ day: null, key: null });
  for (let d = 1; d <= totalDays; d++) {
    const key = new Date(cursor.getFullYear(), cursor.getMonth(), d)
      .toISOString()
      .slice(0, 10);
    cells.push({ day: d, key });
  }

  const selected = selectedDay ? byDay.get(selectedDay) || [] : [];

  return (
    <CrmShell
      title={t("crm.apps.calendar")}
      subtitle={t("crm.appHints.calendar")}
      actions={
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              setCursor(
                new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1)
              )
            }
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[140px] text-center text-sm font-medium capitalize">
            {cursor.toLocaleDateString(locale, {
              month: "long",
              year: "numeric",
            })}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              setCursor(
                new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
              )
            }
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      }
    >
      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-brand-champagne" />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <CrmCard className="p-3">
            <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase text-brand-champagne">
              {(language === "pt"
                ? ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"]
                : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
              ).map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {cells.map((cell, idx) => {
                if (!cell.day || !cell.key) {
                  return <div key={`e-${idx}`} className="min-h-[72px]" />;
                }
                const count = byDay.get(cell.key)?.length || 0;
                const active = selectedDay === cell.key;
                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => setSelectedDay(cell.key)}
                    className={cn(
                      "min-h-[72px] rounded-md border p-1.5 text-left transition",
                      active
                        ? "border-pink-900 bg-pink-900/5"
                        : "border-brand-champagne/15 hover:border-pink-900/40 dark:border-white/10"
                    )}
                  >
                    <span className="text-xs font-semibold">{cell.day}</span>
                    {count > 0 && (
                      <p className="mt-1 text-[10px] text-pink-900">
                        {count} FU
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </CrmCard>

          <CrmCard>
            <div className="border-b border-brand-champagne/15 px-3 py-2 text-sm font-semibold dark:border-white/10">
              {selectedDay
                ? new Date(selectedDay).toLocaleDateString(locale)
                : t("crm.calendar.pickDay")}
            </div>
            <ul className="max-h-[480px] divide-y divide-brand-champagne/10 overflow-y-auto dark:divide-white/5">
              {selected.map((fu) => (
                <li key={fu.id} className="px-3 py-2 text-sm">
                  <Link
                    href={`/admin/crm/people/${fu.person?.id}`}
                    className="font-medium hover:text-pink-900"
                  >
                    {fu.person?.fullName || "—"}
                  </Link>
                  <p className="text-xs text-brand-champagne">{fu.description}</p>
                  <p className="text-[10px] text-brand-champagne">
                    {new Date(fu.scheduledAt).toLocaleTimeString(locale, {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    · {t(`crm.followUpStatuses.${fu.status}` as any)}
                  </p>
                </li>
              ))}
              {selectedDay && selected.length === 0 && (
                <li className="px-3 py-8 text-center text-xs text-brand-champagne">
                  {t("crm.calendar.emptyDay")}
                </li>
              )}
            </ul>
          </CrmCard>
        </div>
      )}
    </CrmShell>
  );
}
