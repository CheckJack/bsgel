"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { useLanguage } from "@/contexts/language-context";
import {
  AdminRowActions,
  ADMIN_COL_SECONDARY,
  ADMIN_COL_TERTIARY,
  ADMIN_COL_ACTIONS,
} from "@/components/admin/admin-row-actions";
import type { ColourTone } from "@/lib/colour-tones";
import { normalizeToneSlug } from "@/lib/colour-tones";

type FormState = {
  id: string;
  labelPt: string;
  labelEn: string;
  swatch: string;
  sparkle: boolean;
  sortOrder: string;
  isActive: boolean;
};

const emptyForm = (): FormState => ({
  id: "",
  labelPt: "",
  labelEn: "",
  swatch: "#CCCCCC",
  sparkle: false,
  sortOrder: "100",
  isActive: true,
});

export default function AdminColourTonesPage() {
  const { t, language } = useLanguage();
  const [tones, setTones] = useState<ColourTone[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/colour-tones");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(typeof data.error === "string" ? data.error : t("admin.colourTones.loadFailed"), "error");
        return;
      }
      setTones(data.tones || []);
    } catch {
      toast(t("admin.colourTones.loadFailed"), "error");
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm());
    setShowForm(true);
  };

  const openEdit = (tone: ColourTone) => {
    setEditingId(tone.id);
    setForm({
      id: tone.id,
      labelPt: tone.labelPt,
      labelEn: tone.labelEn,
      swatch: tone.swatch,
      sparkle: Boolean(tone.sparkle),
      sortOrder: String(tone.sortOrder ?? 100),
      isActive: tone.isActive !== false,
    });
    setShowForm(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        id: normalizeToneSlug(form.id || form.labelPt),
        labelPt: form.labelPt.trim(),
        labelEn: form.labelEn.trim() || form.labelPt.trim(),
        swatch: form.swatch.trim(),
        sparkle: form.sparkle,
        sortOrder: Number(form.sortOrder) || 100,
        isActive: form.isActive,
      };

      const res = await fetch(
        editingId ? `/api/admin/colour-tones/${editingId}` : "/api/admin/colour-tones",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(typeof data.error === "string" ? data.error : t("admin.colourTones.saveFailed"), "error");
        return;
      }
      toast(t("admin.colourTones.saveSuccess"), "success");
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm());
      await load();
    } catch {
      toast(t("admin.colourTones.saveFailed"), "error");
    } finally {
      setSaving(false);
    }
  };

  const deactivate = async (id: string) => {
    if (!confirm(t("admin.colourTones.deactivateConfirm"))) return;
    try {
      const res = await fetch(`/api/admin/colour-tones/${id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(typeof data.error === "string" ? data.error : t("admin.colourTones.saveFailed"), "error");
        return;
      }
      toast(t("admin.colourTones.deactivated"), "success");
      await load();
    } catch {
      toast(t("admin.colourTones.saveFailed"), "error");
    }
  };

  const reactivate = async (tone: ColourTone) => {
    try {
      const res = await fetch(`/api/admin/colour-tones/${tone.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: true }),
      });
      if (!res.ok) {
        toast(t("admin.colourTones.saveFailed"), "error");
        return;
      }
      toast(t("admin.colourTones.saveSuccess"), "success");
      await load();
    } catch {
      toast(t("admin.colourTones.saveFailed"), "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-brand-champagne/15 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
            {t("admin.colourTones.title")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("admin.colourTones.description")}
          </p>
        </div>
                <Button type="button" onClick={openCreate} className="gap-2">
          <Plus className="h-4 w-4" />
          {t("admin.colourTones.add")}
        </Button>

      </div>

      {showForm && (
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardHeader>
            <CardTitle>
              {editingId ? t("admin.colourTones.edit") : t("admin.colourTones.add")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-sm font-medium">
                  {t("admin.colourTones.idLabel")}
                </label>
                <input
                  value={form.id}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      id: editingId ? f.id : normalizeToneSlug(e.target.value),
                    }))
                  }
                  disabled={Boolean(editingId)}
                  placeholder="e.g. metallics"
                  className="w-full rounded-md border border-brand-champagne/25 px-3 py-2 text-sm dark:border-white/10 dark:bg-white/5 dark:text-white"
                  required={!editingId}
                />
                <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">{t("admin.colourTones.idHint")}</p>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">
                  {t("admin.colourTones.labelPt")}
                </label>
                <input
                  value={form.labelPt}
                  onChange={(e) => setForm((f) => ({ ...f, labelPt: e.target.value }))}
                  className="w-full rounded-md border border-brand-champagne/25 px-3 py-2 text-sm dark:border-white/10 dark:bg-white/5 dark:text-white"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">
                  {t("admin.colourTones.labelEn")}
                </label>
                <input
                  value={form.labelEn}
                  onChange={(e) => setForm((f) => ({ ...f, labelEn: e.target.value }))}
                  className="w-full rounded-md border border-brand-champagne/25 px-3 py-2 text-sm dark:border-white/10 dark:bg-white/5 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">
                  {t("admin.colourTones.swatch")}
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(form.swatch) ? form.swatch : "#CCCCCC"}
                    onChange={(e) => setForm((f) => ({ ...f, swatch: e.target.value.toUpperCase() }))}
                    className="h-10 w-14 cursor-pointer rounded border border-brand-champagne/25 bg-white p-1 dark:border-white/10 dark:bg-white/5"
                  />
                  <input
                    value={form.swatch}
                    onChange={(e) => setForm((f) => ({ ...f, swatch: e.target.value }))}
                    className="w-full rounded-md border border-brand-champagne/25 px-3 py-2 text-sm dark:border-white/10 dark:bg-white/5 dark:text-white"
                    placeholder="#8B1E1E"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">
                  {t("admin.colourTones.sortOrder")}
                </label>
                <input
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))}
                  className="w-full rounded-md border border-brand-champagne/25 px-3 py-2 text-sm dark:border-white/10 dark:bg-white/5 dark:text-white"
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.sparkle}
                  onChange={(e) => setForm((f) => ({ ...f, sparkle: e.target.checked }))}
                />
                {t("admin.colourTones.sparkle")}
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                />
                {t("admin.colourTones.active")}
              </label>
              <div className="flex gap-2 sm:col-span-2">
                <Button type="submit" disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("common.save")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowForm(false);
                    setEditingId(null);
                  }}
                  disabled={saving}
                >
                  {t("common.cancel")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-brand-champagne dark:text-white/40" />
            </div>
          ) : tones.length === 0 ? (
            <p className="p-8 text-center text-sm text-brand-champagne">{t("admin.colourTones.empty")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="border-b border-brand-champagne/15 bg-[#f7f5f2]/80 text-left text-[11px] uppercase tracking-[0.12em] text-brand-champagne dark:border-white/10 dark:bg-white/[0.03] dark:text-white/40">
                  <tr>
                    <th className={`${ADMIN_COL_SECONDARY} px-4 py-3 font-medium`}>{t("admin.colourTones.swatch")}</th>
                    <th className={`${ADMIN_COL_SECONDARY} px-4 py-3 font-medium`}>{t("admin.colourTones.idLabel")}</th>
                    <th className="px-4 py-3 font-medium">{t("admin.colourTones.labelPt")}</th>
                    <th className={`${ADMIN_COL_TERTIARY} px-4 py-3 font-medium`}>{t("admin.colourTones.labelEn")}</th>
                    <th className={`${ADMIN_COL_TERTIARY} px-4 py-3 font-medium`}>{t("admin.colourTones.sortOrder")}</th>
                    <th className="px-4 py-3 font-medium">{t("admin.colourTones.active")}</th>
                    <th className="px-4 py-3 font-medium text-right" />
                  </tr>
                </thead>
                <tbody>
                  {tones.map((tone) => (
                    <tr key={tone.id} className="border-b border-brand-champagne/10 text-[#211f1c] last:border-0 dark:border-white/10 dark:text-white">
                      <td className={`${ADMIN_COL_SECONDARY} px-4 py-3`}>
                        <span
                          className="inline-block h-8 w-8 rounded-md border border-black/10 shadow-sm"
                          style={{ backgroundColor: tone.swatch }}
                          title={tone.swatch}
                        />
                      </td>
                      <td className={`${ADMIN_COL_SECONDARY} px-4 py-3 font-mono text-xs`}>{tone.id}</td>
                      <td className="px-4 py-3">
                        {language === "en" ? tone.labelEn : tone.labelPt}
                      </td>
                      <td className={`${ADMIN_COL_TERTIARY} px-4 py-3 text-brand-champagne dark:text-white/50`}>{tone.labelEn}</td>
                      <td className={`${ADMIN_COL_TERTIARY} px-4 py-3`}>{tone.sortOrder ?? "—"}</td>
                      <td className="px-4 py-3">
                        {tone.isActive === false ? (
                          <span className="text-amber-700">{t("admin.colourTones.inactive")}</span>
                        ) : (
                          <span className="text-emerald-700">{t("admin.colourTones.active")}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <AdminRowActions
                          className="inline-flex justify-end"
                          menuLabel="Actions"
                          actions={[
                            {
                              id: "edit",
                              label: "Edit",
                              icon: <Pencil className="h-3.5 w-3.5" />,
                              iconOnly: true,
                              onClick: () => openEdit(tone),
                            },
                            tone.isActive === false
                              ? {
                                  id: "reactivate",
                                  label: "Reactivate",
                                  icon: <RotateCcw className="h-3.5 w-3.5" />,
                                  iconOnly: true,
                                  onClick: () => void reactivate(tone),
                                }
                              : {
                                  id: "deactivate",
                                  label: "Deactivate",
                                  icon: <Trash2 className="h-3.5 w-3.5" />,
                                  iconOnly: true,
                                  onClick: () => void deactivate(tone.id),
                                },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
