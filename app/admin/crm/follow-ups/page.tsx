"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2, PhoneCall } from "lucide-react";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import { CrmBadge, CrmCard, CrmEmpty } from "@/components/admin/crm/crm-primitives";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const FILTERS = ["open", "today", "overdue", "week", "done", "all"] as const;

function FollowUpsInner() {
  const { t, language } = useLanguage();
  const searchParams = useSearchParams();
  const locale = language === "pt" ? "pt-PT" : "en-GB";
  const initial = searchParams.get("filter");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>(
    FILTERS.includes(initial as any) ? (initial as any) : "open"
  );
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/crm/follow-ups?filter=${filter}&limit=80`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.followUps || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const complete = async (fu: any) => {
    const res = await fetch(`/api/admin/crm/follow-ups/${fu.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "DONE" }),
    });
    if (!res.ok) {
      toast(t("crm.errors.save"), "error");
      return;
    }
    if (window.confirm(t("crm.scheduleNextFollowUp")) && fu.person?.id) {
      window.location.href = `/admin/crm/people/${fu.person.id}`;
      return;
    }
    await load();
  };

  return (
    <>
      <div className="flex flex-wrap gap-1">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-medium transition",
              filter === f
                ? "bg-pink-900 text-white"
                : "bg-white text-brand-champagne border border-brand-champagne/20 dark:bg-[#211f1c]"
            )}
          >
            {t(`crm.followUpsPage.filters.${f}` as any)}
          </button>
        ))}
      </div>

      <CrmCard>
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-brand-champagne" />
          </div>
        ) : items.length === 0 ? (
          <CrmEmpty icon={PhoneCall} title={t("crm.followUpsPage.empty")} />
        ) : (
          <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
            {items.map((fu) => (
              <li
                key={fu.id}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <Link
                    href={`/admin/crm/people/${fu.person?.id}`}
                    className="text-sm font-semibold text-[#211f1c] hover:text-pink-900 dark:text-white"
                  >
                    {fu.person?.fullName || "—"}
                  </Link>
                  <p className="text-xs text-brand-champagne">{fu.description}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <CrmBadge>
                      {t(`crm.followUpTypes.${fu.type}` as any)}
                    </CrmBadge>
                    <CrmBadge>
                      {t(`crm.followUpStatuses.${fu.status}` as any)}
                    </CrmBadge>
                    <span className="text-[10px] text-brand-champagne">
                      {new Date(fu.scheduledAt).toLocaleString(locale)}
                    </span>
                  </div>
                </div>
                {fu.status !== "DONE" && fu.status !== "CANCELLED" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void complete(fu)}
                  >
                    {t("crm.followUpsPage.markDone")}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </CrmCard>
    </>
  );
}

export default function CrmFollowUpsPage() {
  const { t } = useLanguage();
  return (
    <CrmShell title={t("crm.followUpsPage.title")}>
      <Suspense
        fallback={
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-brand-champagne" />
          </div>
        }
      >
        <FollowUpsInner />
      </Suspense>
    </CrmShell>
  );
}
