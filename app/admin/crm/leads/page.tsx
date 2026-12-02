"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Search, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import {
  CrmCard,
  CrmEmpty,
  contactDisplayName,
  formatCrmMoney,
} from "@/components/admin/crm/crm-primitives";
import { useLanguage } from "@/contexts/language-context";
import { CRM_LEAD_STATUSES } from "@/lib/crm/constants";
import { toast } from "@/components/ui/toast";

type Lead = {
  id: string;
  title: string;
  status: string;
  source: string | null;
  score: number;
  estimatedValue: number | string | null;
  updatedAt: string;
  company?: { id: string; name: string } | null;
  contact?: { id: string; firstName: string; lastName: string | null } | null;
};

export default function CrmLeadsPage() {
  const { t, language } = useLanguage();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [companies, setCompanies] = useState<Array<{ id: string; name: string }>>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    status: "NEW",
    source: "",
    estimatedValue: "",
    companyId: "",
  });
  const locale = language === "pt" ? "pt-PT" : "en-GB";

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (q.trim()) params.set("q", q.trim());
      if (status !== "all") params.set("status", status);
      const res = await fetch(`/api/admin/crm/leads?${params}`);
      if (res.ok) {
        const data = await res.json();
        setLeads(data.leads || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    fetch("/api/admin/crm/companies?limit=100")
      .then((r) => r.json())
      .then((d) => setCompanies(d.companies || []))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const create = async () => {
    if (!form.title.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/crm/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          companyId: form.companyId || null,
          estimatedValue: form.estimatedValue || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("crm.errors.save"), "error");
        return;
      }
      toast(t("crm.leads.created"), "success");
      setShowCreate(false);
      setForm({
        title: "",
        status: "NEW",
        source: "",
        estimatedValue: "",
        companyId: "",
      });
      await load();
    } finally {
      setSaving(false);
    }
  };

  const setLeadStatus = async (id: string, next: string) => {
    const res = await fetch(`/api/admin/crm/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (!res.ok) {
      toast(t("crm.errors.save"), "error");
      return;
    }
    await load();
  };

  return (
    <CrmShell
      title={t("crm.apps.leads")}
      subtitle={t("crm.appHints.leads")}
      actions={
        <Button
          onClick={() => setShowCreate(true)}
          className="gap-1.5 bg-pink-900 text-white hover:bg-pink-950"
        >
          <Plus className="h-4 w-4" />
          {t("crm.leads.new")}
        </Button>
      }
    >
      <CrmCard className="p-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-champagne" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void load()}
              placeholder={t("crm.leads.search")}
              className="border-brand-champagne/25 pl-9"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
          >
            <option value="all">{t("crm.filters.allStatuses")}</option>
            {CRM_LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`crm.leadStatuses.${s}` as any)}
              </option>
            ))}
          </select>
          <Button variant="outline" onClick={() => void load()}>
            {t("common.search")}
          </Button>
        </div>
      </CrmCard>

      <CrmCard>
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-brand-champagne" />
          </div>
        ) : leads.length === 0 ? (
          <CrmEmpty
            icon={UserPlus}
            title={t("crm.leads.empty")}
            hint={t("crm.leads.emptyHint")}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="border-b border-brand-champagne/15 text-[11px] uppercase tracking-wide text-brand-champagne dark:border-white/10">
                <tr>
                  <th className="px-4 py-3 font-medium">{t("crm.fields.title")}</th>
                  <th className="px-4 py-3 font-medium">{t("crm.fields.status")}</th>
                  <th className="px-4 py-3 font-medium">{t("crm.fields.company")}</th>
                  <th className="px-4 py-3 font-medium">{t("crm.fields.value")}</th>
                  <th className="px-4 py-3 font-medium">{t("crm.fields.updated")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-champagne/10 dark:divide-white/5">
                {leads.map((lead) => (
                  <tr key={lead.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#211f1c] dark:text-white">
                        {lead.title}
                      </p>
                      <p className="text-xs text-brand-champagne">
                        {lead.source || "—"}
                        {lead.contact
                          ? ` · ${contactDisplayName(lead.contact)}`
                          : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={lead.status}
                        onChange={(e) => void setLeadStatus(lead.id, e.target.value)}
                        className="rounded border border-brand-champagne/25 bg-transparent px-2 py-1 text-xs dark:border-white/10"
                      >
                        {CRM_LEAD_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {t(`crm.leadStatuses.${s}` as any)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-brand-champagne">
                      {lead.company?.name || "—"}
                    </td>
                    <td className="px-4 py-3 text-brand-champagne">
                      {lead.estimatedValue != null
                        ? formatCrmMoney(lead.estimatedValue)
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-brand-champagne">
                      {new Date(lead.updatedAt).toLocaleString(locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CrmCard>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-md border border-brand-champagne/25 bg-white p-5 shadow-xl dark:border-white/10 dark:bg-[#211f1c]">
            <h2 className="text-base font-semibold">{t("crm.leads.new")}</h2>
            <div className="mt-4 space-y-3">
              <Input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder={t("crm.fields.title")}
              />
              <Input
                value={form.source}
                onChange={(e) => setForm((f) => ({ ...f, source: e.target.value }))}
                placeholder={t("crm.fields.source")}
              />
              <Input
                value={form.estimatedValue}
                onChange={(e) =>
                  setForm((f) => ({ ...f, estimatedValue: e.target.value }))
                }
                placeholder={t("crm.fields.value")}
                type="number"
              />
              <select
                value={form.companyId}
                onChange={(e) => setForm((f) => ({ ...f, companyId: e.target.value }))}
                className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
              >
                <option value="">{t("crm.filters.noCompany")}</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCreate(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                onClick={() => void create()}
                disabled={saving || !form.title.trim()}
                className="bg-pink-900 text-white hover:bg-pink-950"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("common.save")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </CrmShell>
  );
}
