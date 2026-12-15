"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Plus, Search, UserPlus } from "lucide-react";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import { CrmBadge, CrmCard, CrmEmpty } from "@/components/admin/crm/crm-primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";
import { CRM_LEAD_STAGES } from "@/lib/crm/person-constants";

type Person = {
  id: string;
  fullName: string;
  email: string | null;
  city: string | null;
  leadStage: string | null;
  commercialStatus: string;
  clientType: string;
  updatedAt: string;
};

export default function CrmLeadsPage() {
  const { t } = useLanguage();
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [leadStage, setLeadStage] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ leadsOnly: "1", limit: "80" });
      if (q.trim()) params.set("q", q.trim());
      if (leadStage) params.set("leadStage", leadStage);
      const res = await fetch(`/api/admin/crm/people?${params}`);
      if (res.ok) {
        const data = await res.json();
        setPeople(data.people || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const tmr = setTimeout(() => void load(), 200);
    return () => clearTimeout(tmr);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, leadStage]);

  const createLead = async () => {
    const fullName = window.prompt(t("crm.fields.name"));
    if (!fullName?.trim()) return;
    const res = await fetch("/api/admin/crm/people", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: fullName.trim(),
        clientType: "PROFESSIONAL",
        commercialStatus: "POTENTIAL",
        leadStage: "NEW_LEAD",
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast(data.error || t("crm.errors.save"), "error");
      return;
    }
    toast(t("crm.leads.created"), "success");
    window.location.href = `/admin/crm/people/${data.id}`;
  };

  return (
    <CrmShell
      title={t("crm.apps.leads")}
      actions={
        <Button
          type="button"
          size="sm"
          onClick={() => void createLead()}
          className="gap-1.5 bg-pink-900 text-white hover:bg-pink-950"
        >
          <Plus className="h-3.5 w-3.5" />
          {t("crm.leads.new")}
        </Button>
      }
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-champagne" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("crm.leads.search")}
            className="pl-9"
          />
        </div>
        <select
          value={leadStage}
          onChange={(e) => setLeadStage(e.target.value)}
          className="h-10 rounded-md border border-brand-champagne/25 bg-white px-3 text-sm dark:border-white/15 dark:bg-[#211f1c]"
        >
          <option value="">{t("crm.filters.allStatuses")}</option>
          {CRM_LEAD_STAGES.map((s) => (
            <option key={s} value={s}>
              {t(`crm.leadStages.${s}` as any)}
            </option>
          ))}
        </select>
      </div>

      <CrmCard>
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-brand-champagne" />
          </div>
        ) : people.length === 0 ? (
          <CrmEmpty
            icon={UserPlus}
            title={t("crm.leads.empty")}
            hint={t("crm.leads.emptyHint")}
          />
        ) : (
          <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
            {people.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/admin/crm/people/${p.id}`}
                  className="flex flex-col gap-2 px-4 py-3 hover:bg-[#f7f5f2]/60 dark:hover:bg-white/[0.03] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#211f1c] dark:text-white">
                      {p.fullName}
                    </p>
                    <p className="text-xs text-brand-champagne">
                      {[p.email, p.city].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <CrmBadge tone="accent">
                      {t(`crm.commercialStatuses.${p.commercialStatus}` as any)}
                    </CrmBadge>
                    {p.leadStage ? (
                      <CrmBadge>
                        {t(`crm.leadStages.${p.leadStage}` as any)}
                      </CrmBadge>
                    ) : null}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CrmCard>
    </CrmShell>
  );
}
