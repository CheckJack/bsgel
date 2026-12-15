"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2, Plus, Search } from "lucide-react";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import { CrmBadge, CrmCard, CrmEmpty } from "@/components/admin/crm/crm-primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";
import {
  CRM_CLIENT_TYPES,
  CRM_COMMERCIAL_STATUSES,
} from "@/lib/crm/person-constants";

type Person = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  city: string | null;
  clientType: string;
  commercialStatus: string;
  leadStage: string | null;
  companyName: string | null;
  updatedAt: string;
  tags?: Array<{ tag: { id: string; name: string; color: string } }>;
};

export default function CrmPeoplePage() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const [people, setPeople] = useState<Person[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [clientType, setClientType] = useState("");
  const initialStatus = searchParams.get("commercialStatus") || "";
  const [commercialStatus, setCommercialStatus] = useState(
    CRM_COMMERCIAL_STATUSES.includes(initialStatus as any)
      ? initialStatus
      : ""
  );
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (q.trim()) params.set("q", q.trim());
      if (clientType) params.set("clientType", clientType);
      if (commercialStatus) params.set("commercialStatus", commercialStatus);
      const res = await fetch(`/api/admin/crm/people?${params}`);
      if (res.ok) {
        const data = await res.json();
        setPeople(data.people || []);
        setTotal(data.total || 0);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const tmr = setTimeout(() => void load(), 200);
    return () => clearTimeout(tmr);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, clientType, commercialStatus]);

  const create = async () => {
    const fullName = window.prompt(t("crm.fields.name"));
    if (!fullName?.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/admin/crm/people", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: fullName.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("crm.errors.save"), "error");
        return;
      }
      toast(t("crm.people.created"), "success");
      window.location.href = `/admin/crm/people/${data.id}`;
    } finally {
      setCreating(false);
    }
  };

  return (
    <CrmShell
      title={t("crm.apps.people")}
      actions={
        <Button
          type="button"
          size="sm"
          onClick={() => void create()}
          disabled={creating}
          className="gap-1.5 bg-pink-900 text-white hover:bg-pink-950"
        >
          {creating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
          {t("crm.people.new")}
        </Button>
      }
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-champagne" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("crm.people.search")}
            className="pl-9"
          />
        </div>
        <select
          value={clientType}
          onChange={(e) => setClientType(e.target.value)}
          className="h-10 rounded-md border border-brand-champagne/25 bg-white px-3 text-sm dark:border-white/15 dark:bg-[#211f1c]"
        >
          <option value="">{t("crm.filters.allTypes")}</option>
          {CRM_CLIENT_TYPES.map((c) => (
            <option key={c} value={c}>
              {t(`crm.clientTypes.${c}` as any)}
            </option>
          ))}
        </select>
        <select
          value={commercialStatus}
          onChange={(e) => setCommercialStatus(e.target.value)}
          className="h-10 rounded-md border border-brand-champagne/25 bg-white px-3 text-sm dark:border-white/15 dark:bg-[#211f1c]"
        >
          <option value="">{t("crm.filters.allStatuses")}</option>
          {CRM_COMMERCIAL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`crm.commercialStatuses.${s}` as any)}
            </option>
          ))}
        </select>
      </div>

      <p className="text-xs text-brand-champagne">{total}</p>

      <CrmCard>
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-brand-champagne" />
          </div>
        ) : people.length === 0 ? (
          <CrmEmpty
            icon={Search}
            title={t("crm.people.empty")}
            hint={t("crm.people.emptyHint")}
          />
        ) : (
          <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
            {people.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/admin/crm/people/${p.id}`}
                  className="flex flex-col gap-2 px-4 py-3 transition hover:bg-[#f7f5f2]/60 dark:hover:bg-white/[0.03] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#211f1c] dark:text-white">
                      {p.fullName}
                    </p>
                    <p className="mt-0.5 text-xs text-brand-champagne">
                      {[p.email, p.phone, p.city, p.companyName]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <CrmBadge tone="accent">
                      {t(`crm.clientTypes.${p.clientType}` as any)}
                    </CrmBadge>
                    <CrmBadge>
                      {t(`crm.commercialStatuses.${p.commercialStatus}` as any)}
                    </CrmBadge>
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
