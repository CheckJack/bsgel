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
  formatCrmMoney,
} from "@/components/admin/crm/crm-primitives";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import {
  CRM_CLIENT_TYPES,
  CRM_COMMERCIAL_POTENTIALS,
  CRM_COMMERCIAL_STATUSES,
  CRM_FOLLOW_UP_PRIORITIES,
  CRM_FOLLOW_UP_TYPES,
  CRM_LEAD_STAGES,
  CRM_PERSON_ORIGINS,
} from "@/lib/crm/person-constants";

type Tab =
  | "data"
  | "orders"
  | "notes"
  | "followUps"
  | "history"
  | "tags"
  | "custom"
  | "attachments"
  | "complaints"
  | "audit";

export default function CrmPersonFichePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { t, language } = useLanguage();
  const locale = language === "pt" ? "pt-PT" : "en-GB";
  const [person, setPerson] = useState<any>(null);
  const [allTags, setAllTags] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<Tab>("data");
  const [note, setNote] = useState("");
  const [postingNote, setPostingNote] = useState(false);
  const [fuForm, setFuForm] = useState({
    type: "CALL",
    scheduledAt: "",
    description: "",
    priority: "NORMAL",
  });
  const [postingFu, setPostingFu] = useState(false);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [customDraft, setCustomDraft] = useState<Record<string, string>>({});
  const [complaintForm, setComplaintForm] = useState({
    subject: "",
    description: "",
    type: "COMPLAINT",
  });
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/crm/people/${id}`);
      if (!res.ok) {
        toast(t("crm.errors.notFound"), "error");
        router.push("/admin/crm/people");
        return;
      }
      const data = await res.json();
      setPerson(data);
      setSelectedTagIds((data.tags || []).map((x: any) => x.tagId || x.tag?.id));
      const draft: Record<string, string> = {};
      for (const row of data.customValues || []) {
        draft[row.fieldId] = row.value || "";
      }
      setCustomDraft(draft);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    fetch("/api/admin/crm/tags")
      .then((r) => r.json())
      .then((d) => setAllTags(d.tags || []))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const save = async () => {
    if (!person || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/crm/people/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: person.fullName,
          companyName: person.companyName,
          vatNumber: person.vatNumber,
          email: person.email,
          phone: person.phone,
          mobile: person.mobile,
          address: person.address,
          postalCode: person.postalCode,
          city: person.city,
          district: person.district,
          country: person.country,
          birthDate: person.birthDate,
          origin: person.origin,
          clientType: person.clientType,
          commercialStatus: person.commercialStatus,
          leadStage: person.leadStage,
          commercialPotential: person.commercialPotential,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("crm.errors.save"), "error");
        return;
      }
      setPerson((p: any) => ({ ...p, ...data }));
      toast(t("crm.saved"), "success");
    } finally {
      setSaving(false);
    }
  };

  const addNote = async () => {
    if (!note.trim() || postingNote) return;
    setPostingNote(true);
    try {
      const res = await fetch(`/api/admin/crm/people/${id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: note.trim() }),
      });
      if (!res.ok) {
        toast(t("crm.errors.save"), "error");
        return;
      }
      setNote("");
      await load();
    } finally {
      setPostingNote(false);
    }
  };

  const addFollowUp = async () => {
    if (!fuForm.description.trim() || !fuForm.scheduledAt || postingFu) return;
    setPostingFu(true);
    try {
      const res = await fetch(`/api/admin/crm/people/${id}/follow-ups`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fuForm),
      });
      if (!res.ok) {
        toast(t("crm.errors.save"), "error");
        return;
      }
      setFuForm({
        type: "CALL",
        scheduledAt: "",
        description: "",
        priority: "NORMAL",
      });
      await load();
      toast(t("crm.saved"), "success");
    } finally {
      setPostingFu(false);
    }
  };

  const completeFollowUp = async (fuId: string) => {
    const res = await fetch(`/api/admin/crm/follow-ups/${fuId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "DONE" }),
    });
    if (!res.ok) {
      toast(t("crm.errors.save"), "error");
      return;
    }
    await load();
    if (window.confirm(t("crm.scheduleNextFollowUp"))) {
      setTab("followUps");
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 3);
      setFuForm((f) => ({
        ...f,
        scheduledAt: tomorrow.toISOString().slice(0, 16),
        description: "",
      }));
    }
  };

  const saveTags = async () => {
    const res = await fetch(`/api/admin/crm/people/${id}/tags`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tagIds: selectedTagIds }),
    });
    if (!res.ok) {
      toast(t("crm.errors.save"), "error");
      return;
    }
    toast(t("crm.saved"), "success");
    await load();
  };

  const remove = async () => {
    if (!window.confirm(t("crm.people.deleteConfirm"))) return;
    const res = await fetch(`/api/admin/crm/people/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast(t("crm.errors.delete"), "error");
      return;
    }
    toast(t("crm.people.deleted"), "success");
    router.push("/admin/crm/people");
  };

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "data", label: t("crm.people.data") },
    { id: "orders", label: t("crm.people.orders") },
    { id: "notes", label: t("crm.people.notes") },
    { id: "followUps", label: t("crm.people.followUps") },
    { id: "history", label: t("crm.people.history") },
    { id: "tags", label: t("crm.people.tags") },
    { id: "custom", label: t("crm.peopleExtra.customFields") },
    { id: "attachments", label: t("crm.peopleExtra.attachments") },
    { id: "complaints", label: t("crm.peopleExtra.complaints") },
    { id: "audit", label: t("crm.peopleExtra.audit") },
  ];

  if (loading || !person) {
    return (
      <CrmShell>
        <div className="flex min-h-[240px] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
        </div>
      </CrmShell>
    );
  }

  const commerce = person.commerce || {};

  return (
    <CrmShell
      title={person.fullName}
      subtitle={[
        t(`crm.clientTypes.${person.clientType}` as any),
        t(`crm.commercialStatuses.${person.commercialStatus}` as any),
        person.city,
      ]
        .filter(Boolean)
        .join(" · ")}
      actions={
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" asChild>
            <Link href="/admin/crm/people">
              <ArrowLeft className="mr-1 h-3.5 w-3.5" />
              {t("crm.apps.people")}
            </Link>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => void save()}
            disabled={saving}
            className="bg-pink-900 text-white hover:bg-pink-950"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : language === "pt" ? (
              "Guardar"
            ) : (
              "Save"
            )}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => void remove()}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <CrmCard className="p-4">
          <p className="text-[11px] uppercase tracking-wide text-brand-champagne">
            {t("crm.people.totalSpent")}
          </p>
          <p className="mt-1 text-xl font-semibold">{formatCrmMoney(commerce.totalSpent)}</p>
        </CrmCard>
        <CrmCard className="p-4">
          <p className="text-[11px] uppercase tracking-wide text-brand-champagne">
            {t("crm.people.orderCount")}
          </p>
          <p className="mt-1 text-xl font-semibold">{commerce.orderCount || 0}</p>
        </CrmCard>
        <CrmCard className="p-4">
          <p className="text-[11px] uppercase tracking-wide text-brand-champagne">
            {t("crm.people.lastOrder")}
          </p>
          <p className="mt-1 text-sm font-semibold">
            {commerce.lastOrderAt
              ? new Date(commerce.lastOrderAt).toLocaleDateString(locale)
              : "—"}
          </p>
        </CrmCard>
        <CrmCard className="p-4">
          <p className="text-[11px] uppercase tracking-wide text-brand-champagne">
            {t("crm.people.avgOrder")}
          </p>
          <p className="mt-1 text-xl font-semibold">
            {formatCrmMoney(commerce.avgOrderValue)}
          </p>
        </CrmCard>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <CrmBadge tone="accent">
          {t(`crm.clientTypes.${person.clientType}` as any)}
        </CrmBadge>
        <CrmBadge tone="success">
          {t(`crm.commercialStatuses.${person.commercialStatus}` as any)}
        </CrmBadge>
        {person.leadStage ? (
          <CrmBadge>{t(`crm.leadStages.${person.leadStage}` as any)}</CrmBadge>
        ) : null}
        {(person.tags || []).map((row: any) => (
          <CrmBadge key={row.tagId || row.tag?.id}>{row.tag?.name}</CrmBadge>
        ))}
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-brand-champagne/20 dark:border-white/10">
        {tabs.map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => setTab(tb.id)}
            className={cn(
              "shrink-0 px-3 py-2 text-xs font-medium transition",
              tab === tb.id
                ? "border-b-2 border-pink-900 text-pink-900"
                : "text-brand-champagne hover:text-[#211f1c] dark:hover:text-white"
            )}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {tab === "data" && (
        <CrmCard className="space-y-4 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["fullName", t("crm.fields.name")],
                ["companyName", t("crm.people.companyName")],
                ["vatNumber", t("crm.fields.vat")],
                ["email", t("crm.fields.email")],
                ["phone", t("crm.fields.phone")],
                ["mobile", t("crm.people.mobile")],
                ["address", t("crm.fields.address")],
                ["postalCode", "Código postal"],
                ["city", t("crm.fields.city")],
                ["district", t("crm.people.district")],
                ["country", "País"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="block text-xs">
                <span className="mb-1 block text-brand-champagne">{label}</span>
                <Input
                  value={person[key] || ""}
                  onChange={(e) =>
                    setPerson((p: any) => ({ ...p, [key]: e.target.value }))
                  }
                />
              </label>
            ))}
            <label className="block text-xs">
              <span className="mb-1 block text-brand-champagne">
                {t("crm.people.clientType")}
              </span>
              <select
                className="h-10 w-full rounded-md border border-brand-champagne/25 bg-white px-3 dark:border-white/15 dark:bg-[#211f1c]"
                value={person.clientType}
                onChange={(e) =>
                  setPerson((p: any) => ({ ...p, clientType: e.target.value }))
                }
              >
                {CRM_CLIENT_TYPES.map((c) => (
                  <option key={c} value={c}>
                    {t(`crm.clientTypes.${c}` as any)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs">
              <span className="mb-1 block text-brand-champagne">
                {t("crm.people.commercialStatus")}
              </span>
              <select
                className="h-10 w-full rounded-md border border-brand-champagne/25 bg-white px-3 dark:border-white/15 dark:bg-[#211f1c]"
                value={person.commercialStatus}
                onChange={(e) =>
                  setPerson((p: any) => ({
                    ...p,
                    commercialStatus: e.target.value,
                  }))
                }
              >
                {CRM_COMMERCIAL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t(`crm.commercialStatuses.${s}` as any)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs">
              <span className="mb-1 block text-brand-champagne">
                {t("crm.people.leadStage")}
              </span>
              <select
                className="h-10 w-full rounded-md border border-brand-champagne/25 bg-white px-3 dark:border-white/15 dark:bg-[#211f1c]"
                value={person.leadStage || ""}
                onChange={(e) =>
                  setPerson((p: any) => ({
                    ...p,
                    leadStage: e.target.value || null,
                  }))
                }
              >
                <option value="">—</option>
                {CRM_LEAD_STAGES.map((s) => (
                  <option key={s} value={s}>
                    {t(`crm.leadStages.${s}` as any)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs">
              <span className="mb-1 block text-brand-champagne">
                {t("crm.people.origin")}
              </span>
              <select
                className="h-10 w-full rounded-md border border-brand-champagne/25 bg-white px-3 dark:border-white/15 dark:bg-[#211f1c]"
                value={person.origin || ""}
                onChange={(e) =>
                  setPerson((p: any) => ({
                    ...p,
                    origin: e.target.value || null,
                  }))
                }
              >
                <option value="">—</option>
                {CRM_PERSON_ORIGINS.map((o) => (
                  <option key={o} value={o}>
                    {t(`crm.origins.${o}` as any)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs">
              <span className="mb-1 block text-brand-champagne">
                {t("crm.people.potential")}
              </span>
              <select
                className="h-10 w-full rounded-md border border-brand-champagne/25 bg-white px-3 dark:border-white/15 dark:bg-[#211f1c]"
                value={person.commercialPotential || ""}
                onChange={(e) =>
                  setPerson((p: any) => ({
                    ...p,
                    commercialPotential: e.target.value || null,
                  }))
                }
              >
                <option value="">—</option>
                {CRM_COMMERCIAL_POTENTIALS.map((o) => (
                  <option key={o} value={o}>
                    {t(`crm.potentials.${o}` as any)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </CrmCard>
      )}

      {tab === "orders" && (
        <CrmCard>
          {(commerce.recentOrders || []).length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-brand-champagne">
              {t("crm.people.noOrders")}
            </p>
          ) : (
            <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
              {(commerce.recentOrders || []).map((o: any) => (
                <li
                  key={o.id}
                  className="flex items-center justify-between px-4 py-3 text-sm"
                >
                  <div>
                    <Link
                      href={`/admin/orders?q=${o.id}`}
                      className="font-medium text-pink-900 hover:underline"
                    >
                      #{o.id.slice(-8).toUpperCase()}
                    </Link>
                    <p className="text-xs text-brand-champagne">
                      {new Date(o.createdAt).toLocaleString(locale)} · {o.status}
                    </p>
                  </div>
                  <span className="font-semibold">{formatCrmMoney(o.total)}</span>
                </li>
              ))}
            </ul>
          )}
          {(commerce.topProducts || []).length > 0 && (
            <div className="border-t border-brand-champagne/15 px-4 py-3 dark:border-white/10">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-champagne">
                {t("crm.people.topProducts")}
              </p>
              <ul className="space-y-1 text-sm">
                {commerce.topProducts.map((p: any) => (
                  <li key={p.productId} className="flex justify-between">
                    <span>{p.name}</span>
                    <span className="text-brand-champagne">×{p.quantity}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CrmCard>
      )}

      {tab === "notes" && (
        <CrmCard className="p-4 space-y-4">
          <div className="flex gap-2">
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("crm.activity.notePlaceholder")}
            />
            <Button
              type="button"
              size="sm"
              onClick={() => void addNote()}
              disabled={postingNote}
              className="bg-pink-900 text-white"
            >
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </div>
          <ul className="space-y-3">
            {(person.notes || []).map((n: any) => (
              <li key={n.id} className="rounded border border-brand-champagne/15 p-3 text-sm dark:border-white/10">
                <p>{n.body}</p>
                <p className="mt-1 text-[10px] text-brand-champagne">
                  {new Date(n.createdAt).toLocaleString(locale)}
                  {n.createdBy?.name ? ` · ${n.createdBy.name}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </CrmCard>
      )}

      {tab === "followUps" && (
        <div className="space-y-4">
          <CrmCard className="grid gap-3 p-4 sm:grid-cols-2">
            <label className="text-xs">
              <span className="mb-1 block text-brand-champagne">Tipo</span>
              <select
                className="h-10 w-full rounded-md border border-brand-champagne/25 bg-white px-3 dark:bg-[#211f1c]"
                value={fuForm.type}
                onChange={(e) => setFuForm((f) => ({ ...f, type: e.target.value }))}
              >
                {CRM_FOLLOW_UP_TYPES.map((x) => (
                  <option key={x} value={x}>
                    {t(`crm.followUpTypes.${x}` as any)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              <span className="mb-1 block text-brand-champagne">Data</span>
              <Input
                type="datetime-local"
                value={fuForm.scheduledAt}
                onChange={(e) =>
                  setFuForm((f) => ({ ...f, scheduledAt: e.target.value }))
                }
              />
            </label>
            <label className="text-xs sm:col-span-2">
              <span className="mb-1 block text-brand-champagne">
                {t("crm.fields.description")}
              </span>
              <Input
                value={fuForm.description}
                onChange={(e) =>
                  setFuForm((f) => ({ ...f, description: e.target.value }))
                }
              />
            </label>
            <label className="text-xs">
              <span className="mb-1 block text-brand-champagne">Prioridade</span>
              <select
                className="h-10 w-full rounded-md border border-brand-champagne/25 bg-white px-3 dark:bg-[#211f1c]"
                value={fuForm.priority}
                onChange={(e) =>
                  setFuForm((f) => ({ ...f, priority: e.target.value }))
                }
              >
                {CRM_FOLLOW_UP_PRIORITIES.map((x) => (
                  <option key={x} value={x}>
                    {t(`crm.followUpPriorities.${x}` as any)}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-end">
              <Button
                type="button"
                onClick={() => void addFollowUp()}
                disabled={postingFu}
                className="bg-pink-900 text-white"
              >
                {postingFu ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="mr-1 h-3.5 w-3.5" />
                )}
                Follow-up
              </Button>
            </div>
          </CrmCard>
          <CrmCard>
            <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
              {(person.followUps || []).map((fu: any) => (
                <li
                  key={fu.id}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-medium">{fu.description}</p>
                    <p className="text-xs text-brand-champagne">
                      {t(`crm.followUpTypes.${fu.type}` as any)} ·{" "}
                      {new Date(fu.scheduledAt).toLocaleString(locale)} ·{" "}
                      {t(`crm.followUpStatuses.${fu.status}` as any)}
                    </p>
                  </div>
                  {fu.status !== "DONE" && fu.status !== "CANCELLED" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void completeFollowUp(fu.id)}
                    >
                      {t("crm.followUpsPage.markDone")}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </CrmCard>
        </div>
      )}

      {tab === "history" && (
        <CrmCard>
          <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
            {(person.events || []).map((ev: any) => (
              <li key={ev.id} className="px-4 py-3">
                <p className="text-sm font-medium">
                  {ev.title || ev.type}
                </p>
                <p className="text-xs text-brand-champagne">{ev.body}</p>
                <p className="mt-1 text-[10px] text-brand-champagne">
                  {new Date(ev.createdAt).toLocaleString(locale)}
                </p>
              </li>
            ))}
          </ul>
        </CrmCard>
      )}

      {tab === "tags" && (
        <CrmCard className="p-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            {allTags.map((tag) => {
              const on = selectedTagIds.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() =>
                    setSelectedTagIds((ids) =>
                      on ? ids.filter((x) => x !== tag.id) : [...ids, tag.id]
                    )
                  }
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-medium border transition",
                    on
                      ? "border-pink-900 bg-pink-900 text-white"
                      : "border-brand-champagne/30 text-brand-champagne"
                  )}
                >
                  {tag.name}
                </button>
              );
            })}
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => void saveTags()}
            className="bg-pink-900 text-white"
          >
            {language === "pt" ? "Guardar tags" : "Save tags"}
          </Button>
        </CrmCard>
      )}

      {tab === "custom" && (
        <CrmCard className="space-y-3 p-4">
          {(person.customFieldDefs || []).length === 0 ? (
            <p className="text-xs text-brand-champagne">
              {language === "pt"
                ? "Defina campos em CRM → Definições."
                : "Define fields in CRM → Settings."}
            </p>
          ) : (
            (person.customFieldDefs || []).map((field: any) => (
              <label key={field.id} className="block text-xs">
                <span className="mb-1 block text-brand-champagne">
                  {field.label}
                </span>
                <Input
                  value={customDraft[field.id] || ""}
                  onChange={(e) =>
                    setCustomDraft((d) => ({
                      ...d,
                      [field.id]: e.target.value,
                    }))
                  }
                />
              </label>
            ))
          )}
          {(person.customFieldDefs || []).length > 0 && (
            <Button
              type="button"
              size="sm"
              className="bg-pink-900 text-white"
              onClick={async () => {
                const values = Object.entries(customDraft).map(
                  ([fieldId, value]) => ({ fieldId, value })
                );
                const res = await fetch(
                  `/api/admin/crm/people/${id}/custom-values`,
                  {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ values }),
                  }
                );
                if (!res.ok) {
                  toast(t("crm.errors.save"), "error");
                  return;
                }
                toast(t("crm.saved"), "success");
                await load();
              }}
            >
              {language === "pt" ? "Guardar" : "Save"}
            </Button>
          )}
        </CrmCard>
      )}

      {tab === "attachments" && (
        <CrmCard className="space-y-3 p-4">
          <Input
            type="file"
            disabled={uploading}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setUploading(true);
              try {
                const fd = new FormData();
                fd.append("file", file);
                const res = await fetch(
                  `/api/admin/crm/people/${id}/attachments`,
                  { method: "POST", body: fd }
                );
                if (!res.ok) {
                  toast(t("crm.errors.save"), "error");
                  return;
                }
                toast(t("crm.saved"), "success");
                await load();
              } finally {
                setUploading(false);
                e.target.value = "";
              }
            }}
          />
          <ul className="divide-y divide-brand-champagne/10 text-sm dark:divide-white/5">
            {(person.attachments || []).map((a: any) => (
              <li
                key={a.id}
                className="flex items-center justify-between py-2"
              >
                <a
                  href={a.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-pink-900 hover:underline"
                >
                  {a.fileName}
                </a>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await fetch(
                      `/api/admin/crm/people/${id}/attachments/${a.id}`,
                      { method: "DELETE" }
                    );
                    await load();
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        </CrmCard>
      )}

      {tab === "complaints" && (
        <div className="space-y-4">
          <CrmCard className="space-y-2 p-4">
            <Input
              placeholder={t("crm.fields.title")}
              value={complaintForm.subject}
              onChange={(e) =>
                setComplaintForm((f) => ({ ...f, subject: e.target.value }))
              }
            />
            <Input
              placeholder={t("crm.fields.description")}
              value={complaintForm.description}
              onChange={(e) =>
                setComplaintForm((f) => ({
                  ...f,
                  description: e.target.value,
                }))
              }
            />
            <Button
              type="button"
              size="sm"
              className="bg-pink-900 text-white"
              onClick={async () => {
                const res = await fetch(
                  `/api/admin/crm/people/${id}/complaints`,
                  {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(complaintForm),
                  }
                );
                if (!res.ok) {
                  toast(t("crm.errors.save"), "error");
                  return;
                }
                setComplaintForm({
                  subject: "",
                  description: "",
                  type: "COMPLAINT",
                });
                await load();
              }}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              {language === "pt" ? "Abrir" : "Open"}
            </Button>
          </CrmCard>
          <CrmCard>
            <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
              {(person.complaints || []).map((c: any) => (
                <li key={c.id} className="px-4 py-3 text-sm">
                  <p className="font-medium">{c.subject}</p>
                  <p className="text-xs text-brand-champagne">{c.description}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <CrmBadge>{c.status}</CrmBadge>
                    <select
                      className="rounded border border-brand-champagne/20 bg-white px-2 py-1 text-[11px] dark:bg-[#211f1c]"
                      value={c.status}
                      onChange={async (e) => {
                        await fetch(`/api/admin/crm/complaints/${c.id}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ status: e.target.value }),
                        });
                        await load();
                      }}
                    >
                      {["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"].map(
                        (s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </li>
              ))}
            </ul>
          </CrmCard>
        </div>
      )}

      {tab === "audit" && (
        <CrmCard>
          <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
            {(person.auditLogs || []).map((log: any) => (
              <li key={log.id} className="px-4 py-3 text-sm">
                <p className="font-medium">{log.summary}</p>
                <p className="text-[10px] text-brand-champagne">
                  {log.action} · {log.actor?.name || log.actor?.email || "—"} ·{" "}
                  {new Date(log.createdAt).toLocaleString(locale)}
                </p>
              </li>
            ))}
          </ul>
        </CrmCard>
      )}
    </CrmShell>
  );
}
