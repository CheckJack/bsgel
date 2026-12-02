"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import {
  CrmBadge,
  CrmCard,
  contactDisplayName,
} from "@/components/admin/crm/crm-primitives";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

type Tab = "overview" | "activity";

export default function CrmContactFichePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { t, language } = useLanguage();
  const [contact, setContact] = useState<any>(null);
  const [companies, setCompanies] = useState<Array<{ id: string; name: string }>>([]);
  const [users, setUsers] = useState<Array<{ id: string; name: string | null; email: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const [note, setNote] = useState("");
  const [postingNote, setPostingNote] = useState(false);
  const locale = language === "pt" ? "pt-PT" : "en-GB";

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/crm/contacts/${id}`);
      if (!res.ok) {
        toast(t("crm.errors.notFound"), "error");
        router.push("/admin/crm/contacts");
        return;
      }
      setContact(await res.json());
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
    fetch("/api/users?role=USER")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list = Array.isArray(d) ? d : d?.users || [];
        setUsers(
          list.map((u: any) => ({
            id: u.id,
            name: u.name,
            email: u.email,
          }))
        );
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const save = async () => {
    if (!contact || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/crm/contacts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: contact.firstName,
          lastName: contact.lastName,
          email: contact.email,
          phone: contact.phone,
          jobTitle: contact.jobTitle,
          companyId: contact.companyId,
          userId: contact.userId,
          isPrimary: contact.isPrimary,
          notes: contact.notes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("crm.errors.save"), "error");
        return;
      }
      setContact(data);
      toast(t("crm.saved"), "success");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirm(t("crm.contacts.deleteConfirm"))) return;
    const res = await fetch(`/api/admin/crm/contacts/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast(t("crm.errors.delete"), "error");
      return;
    }
    toast(t("crm.contacts.deleted"), "success");
    router.push("/admin/crm/contacts");
  };

  const addNote = async () => {
    if (!note.trim() || postingNote) return;
    setPostingNote(true);
    try {
      const res = await fetch("/api/admin/crm/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "NOTE",
          title: t("crm.activity.note"),
          body: note.trim(),
          contactId: id,
          companyId: contact.companyId || null,
        }),
      });
      if (!res.ok) {
        toast(t("crm.errors.save"), "error");
        return;
      }
      setNote("");
      await load();
      setTab("activity");
    } finally {
      setPostingNote(false);
    }
  };

  if (loading || !contact) {
    return (
      <CrmShell title={t("crm.apps.contacts")}>
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
        </div>
      </CrmShell>
    );
  }

  return (
    <CrmShell
      title={contactDisplayName(contact)}
      subtitle={contact.company?.name || t("crm.apps.contacts")}
      actions={
        <>
          <Button variant="outline" onClick={() => router.push("/admin/crm/contacts")}>
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            {t("common.back")}
          </Button>
          <Button variant="outline" onClick={() => void remove()} className="text-red-700">
            <Trash2 className="h-4 w-4" />
          </Button>
          <Button
            onClick={() => void save()}
            disabled={saving}
            className="bg-pink-900 text-white hover:bg-pink-950"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("common.save")}
          </Button>
        </>
      }
    >
      <div className="flex gap-1 rounded-md border border-brand-champagne/20 bg-white p-1 dark:border-white/10 dark:bg-[#211f1c]">
        {(["overview", "activity"] as Tab[]).map((tb) => (
          <button
            key={tb}
            type="button"
            onClick={() => setTab(tb)}
            className={cn(
              "rounded px-3 py-2 text-xs font-medium",
              tab === tb
                ? "bg-pink-900 text-white"
                : "text-brand-champagne hover:bg-[#f7f5f2] dark:hover:bg-white/5"
            )}
          >
            {t(`crm.tabs.${tb}` as any)}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <CrmCard className="space-y-3 p-4 lg:col-span-2">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                value={contact.firstName || ""}
                onChange={(e) =>
                  setContact((c: any) => ({ ...c, firstName: e.target.value }))
                }
                placeholder={t("crm.fields.firstName")}
              />
              <Input
                value={contact.lastName || ""}
                onChange={(e) =>
                  setContact((c: any) => ({ ...c, lastName: e.target.value }))
                }
                placeholder={t("crm.fields.lastName")}
              />
              <Input
                value={contact.email || ""}
                onChange={(e) =>
                  setContact((c: any) => ({ ...c, email: e.target.value }))
                }
                placeholder={t("crm.fields.email")}
              />
              <Input
                value={contact.phone || ""}
                onChange={(e) =>
                  setContact((c: any) => ({ ...c, phone: e.target.value }))
                }
                placeholder={t("crm.fields.phone")}
              />
              <Input
                value={contact.jobTitle || ""}
                onChange={(e) =>
                  setContact((c: any) => ({ ...c, jobTitle: e.target.value }))
                }
                placeholder={t("crm.fields.jobTitle")}
                className="sm:col-span-2"
              />
              <select
                value={contact.companyId || ""}
                onChange={(e) =>
                  setContact((c: any) => ({
                    ...c,
                    companyId: e.target.value || null,
                  }))
                }
                className="rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm sm:col-span-2 dark:border-white/10 dark:bg-[#211f1c]"
              >
                <option value="">{t("crm.filters.noCompany")}</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={contact.userId || ""}
                onChange={(e) =>
                  setContact((c: any) => ({
                    ...c,
                    userId: e.target.value || null,
                  }))
                }
                className="rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm sm:col-span-2 dark:border-white/10 dark:bg-[#211f1c]"
              >
                <option value="">{t("crm.contacts.noLinkedUser")}</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name || u.email} ({u.email})
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  checked={Boolean(contact.isPrimary)}
                  onChange={(e) =>
                    setContact((c: any) => ({
                      ...c,
                      isPrimary: e.target.checked,
                    }))
                  }
                />
                {t("crm.contacts.primary")}
              </label>
            </div>
          </CrmCard>

          <div className="space-y-4">
            <CrmCard className="space-y-2 p-4">
              {contact.company && (
                <Link
                  href={`/admin/crm/companies/${contact.company.id}`}
                  className="text-sm text-pink-900 hover:underline"
                >
                  {contact.company.name}
                </Link>
              )}
              {contact.user && (
                <div>
                  <CrmBadge>{t("crm.contacts.linkedUser")}</CrmBadge>
                  <Link
                    href="/admin/customers"
                    className="mt-1 block text-sm text-brand-champagne hover:text-pink-900"
                  >
                    {contact.user.email}
                  </Link>
                </div>
              )}
            </CrmCard>
            <CrmCard className="space-y-2 p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
                {t("crm.activity.addNote")}
              </p>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={4}
                className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
                placeholder={t("crm.activity.notePlaceholder")}
              />
              <Button
                onClick={() => void addNote()}
                disabled={postingNote || !note.trim()}
                className="w-full gap-1.5 bg-pink-900 text-white hover:bg-pink-950"
              >
                {postingNote ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                {t("crm.activity.addNote")}
              </Button>
            </CrmCard>
          </div>
        </div>
      )}

      {tab === "activity" && (
        <CrmCard>
          <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
            {(contact.activities || []).map((a: any) => (
              <li key={a.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">
                      {a.title || t(`crm.activityTypes.${a.type}` as any)}
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap text-xs text-brand-champagne">
                      {a.body}
                    </p>
                  </div>
                  <time className="text-[11px] text-brand-champagne">
                    {new Date(a.createdAt).toLocaleString(locale)}
                  </time>
                </div>
              </li>
            ))}
            {!contact.activities?.length && (
              <p className="px-4 py-8 text-center text-sm text-brand-champagne">
                {t("crm.emptyActivity")}
              </p>
            )}
          </ul>
        </CrmCard>
      )}
    </CrmShell>
  );
}
