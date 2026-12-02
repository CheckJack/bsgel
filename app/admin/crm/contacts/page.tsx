"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Contact, Loader2, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import {
  CrmBadge,
  CrmCard,
  CrmEmpty,
  contactDisplayName,
} from "@/components/admin/crm/crm-primitives";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";

type ContactRow = {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  jobTitle: string | null;
  isPrimary: boolean;
  updatedAt: string;
  company?: { id: string; name: string } | null;
  user?: { id: string; email: string } | null;
};

export default function CrmContactsPage() {
  const { t, language } = useLanguage();
  const searchParams = useSearchParams();
  const preCompany = searchParams.get("companyId") || "";
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [companies, setCompanies] = useState<Array<{ id: string; name: string }>>([]);
  const [q, setQ] = useState("");
  const [companyId, setCompanyId] = useState(preCompany);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(Boolean(preCompany));
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    jobTitle: "",
    companyId: preCompany,
    isPrimary: false,
  });

  const locale = language === "pt" ? "pt-PT" : "en-GB";

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (q.trim()) params.set("q", q.trim());
      if (companyId) params.set("companyId", companyId);
      const res = await fetch(`/api/admin/crm/contacts?${params}`);
      if (res.ok) {
        const data = await res.json();
        setContacts(data.contacts || []);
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
  }, [companyId]);

  const create = async () => {
    if (!form.firstName.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/crm/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          companyId: form.companyId || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("crm.errors.save"), "error");
        return;
      }
      toast(t("crm.contacts.created"), "success");
      setShowCreate(false);
      setForm({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        jobTitle: "",
        companyId: companyId || "",
        isPrimary: false,
      });
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <CrmShell
      title={t("crm.apps.contacts")}
      subtitle={t("crm.appHints.contacts")}
      actions={
        <Button
          onClick={() => setShowCreate(true)}
          className="gap-1.5 bg-pink-900 text-white hover:bg-pink-950"
        >
          <Plus className="h-4 w-4" />
          {t("crm.contacts.new")}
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
              placeholder={t("crm.contacts.search")}
              className="border-brand-champagne/25 pl-9"
            />
          </div>
          <select
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
            className="rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
          >
            <option value="">{t("crm.filters.allCompanies")}</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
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
        ) : contacts.length === 0 ? (
          <CrmEmpty
            icon={Contact}
            title={t("crm.contacts.empty")}
            hint={t("crm.contacts.emptyHint")}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-brand-champagne/15 text-[11px] uppercase tracking-wide text-brand-champagne dark:border-white/10">
                <tr>
                  <th className="px-4 py-3 font-medium">{t("crm.fields.name")}</th>
                  <th className="px-4 py-3 font-medium">{t("crm.fields.company")}</th>
                  <th className="px-4 py-3 font-medium">{t("crm.fields.email")}</th>
                  <th className="px-4 py-3 font-medium">{t("crm.fields.updated")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-champagne/10 dark:divide-white/5">
                {contacts.map((c) => (
                  <tr key={c.id} className="hover:bg-[#f7f5f2]/60 dark:hover:bg-white/[0.03]">
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/crm/contacts/${c.id}`}
                        className="font-medium text-[#211f1c] hover:text-pink-900 dark:text-white"
                      >
                        {contactDisplayName(c)}
                      </Link>
                      <div className="mt-0.5 flex gap-2">
                        {c.jobTitle && (
                          <span className="text-xs text-brand-champagne">{c.jobTitle}</span>
                        )}
                        {c.isPrimary && (
                          <CrmBadge tone="accent">{t("crm.contacts.primary")}</CrmBadge>
                        )}
                        {c.user && <CrmBadge>{t("crm.contacts.linkedUser")}</CrmBadge>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-brand-champagne">
                      {c.company ? (
                        <Link
                          href={`/admin/crm/companies/${c.company.id}`}
                          className="hover:text-pink-900"
                        >
                          {c.company.name}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3 text-brand-champagne">{c.email || "—"}</td>
                    <td className="px-4 py-3 text-xs text-brand-champagne">
                      {new Date(c.updatedAt).toLocaleString(locale)}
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
            <h2 className="text-base font-semibold">{t("crm.contacts.new")}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Input
                value={form.firstName}
                onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                placeholder={t("crm.fields.firstName")}
              />
              <Input
                value={form.lastName}
                onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                placeholder={t("crm.fields.lastName")}
              />
              <Input
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder={t("crm.fields.email")}
              />
              <Input
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder={t("crm.fields.phone")}
              />
              <Input
                value={form.jobTitle}
                onChange={(e) => setForm((f) => ({ ...f, jobTitle: e.target.value }))}
                placeholder={t("crm.fields.jobTitle")}
                className="sm:col-span-2"
              />
              <select
                value={form.companyId}
                onChange={(e) => setForm((f) => ({ ...f, companyId: e.target.value }))}
                className="rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm sm:col-span-2 dark:border-white/10 dark:bg-[#211f1c]"
              >
                <option value="">{t("crm.filters.noCompany")}</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  checked={form.isPrimary}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, isPrimary: e.target.checked }))
                  }
                />
                {t("crm.contacts.primary")}
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCreate(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                onClick={() => void create()}
                disabled={saving || !form.firstName.trim()}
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
