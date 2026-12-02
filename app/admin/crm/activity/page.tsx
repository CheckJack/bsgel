"use client";

import { useEffect, useState } from "react";
import { History, Loader2 } from "lucide-react";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import { CrmBadge, CrmCard, CrmEmpty } from "@/components/admin/crm/crm-primitives";
import { useLanguage } from "@/contexts/language-context";
import { CRM_ACTIVITY_TYPES } from "@/lib/crm/constants";

export default function CrmActivityPage() {
  const { t, language } = useLanguage();
  const [activities, setActivities] = useState<any[]>([]);
  const [type, setType] = useState("all");
  const [loading, setLoading] = useState(true);
  const locale = language === "pt" ? "pt-PT" : "en-GB";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ limit: "80" });
        if (type !== "all") params.set("type", type);
        const res = await fetch(`/api/admin/crm/activities?${params}`);
        if (res.ok) {
          const data = await res.json();
          if (!cancelled) setActivities(data.activities || []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [type]);

  return (
    <CrmShell
      title={t("crm.apps.activity")}
      subtitle={t("crm.appHints.activity")}
      actions={
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
        >
          <option value="all">{t("crm.filters.allTypes")}</option>
          {CRM_ACTIVITY_TYPES.map((tp) => (
            <option key={tp} value={tp}>
              {t(`crm.activityTypes.${tp}` as any)}
            </option>
          ))}
        </select>
      }
    >
      <CrmCard>
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-brand-champagne" />
          </div>
        ) : activities.length === 0 ? (
          <CrmEmpty
            icon={History}
            title={t("crm.emptyActivity")}
            hint={t("crm.emptyActivityHint")}
          />
        ) : (
          <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
            {activities.map((a) => (
              <li key={a.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <CrmBadge>{t(`crm.activityTypes.${a.type}` as any)}</CrmBadge>
                      <p className="text-sm font-medium text-[#211f1c] dark:text-white">
                        {a.title || "—"}
                      </p>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-xs text-brand-champagne">
                      {a.body}
                    </p>
                    <p className="mt-1 text-[11px] text-brand-champagne">
                      {[
                        a.company?.name,
                        a.contact
                          ? [a.contact.firstName, a.contact.lastName]
                              .filter(Boolean)
                              .join(" ")
                          : null,
                        a.deal?.title,
                        a.lead?.title,
                        a.createdBy?.name || a.createdBy?.email,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <time className="shrink-0 text-[11px] text-brand-champagne">
                    {new Date(a.createdAt).toLocaleString(locale)}
                  </time>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CrmCard>
    </CrmShell>
  );
}
