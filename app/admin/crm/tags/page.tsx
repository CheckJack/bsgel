"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Tags, Trash2 } from "lucide-react";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import { CrmCard, CrmEmpty } from "@/components/admin/crm/crm-primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";
import { CRM_TAG_GROUPS } from "@/lib/crm/person-constants";

export default function CrmTagsPage() {
  const { t } = useLanguage();
  const [tags, setTags] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [group, setGroup] = useState("COMMERCIAL");
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/crm/tags");
      if (res.ok) {
        const data = await res.json();
        setTags(data.tags || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const create = async () => {
    if (!name.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/admin/crm/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), group }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("crm.errors.save"), "error");
        return;
      }
      setName("");
      toast(t("crm.tagsPage.created"), "success");
      await load();
    } finally {
      setCreating(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm(t("crm.tagsPage.deleteConfirm"))) return;
    const res = await fetch(`/api/admin/crm/tags/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast(t("crm.errors.delete"), "error");
      return;
    }
    toast(t("crm.tagsPage.deleted"), "success");
    await load();
  };

  return (
    <CrmShell title={t("crm.tagsPage.title")}>
      <CrmCard className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <label className="flex-1 text-xs">
          <span className="mb-1 block text-brand-champagne">{t("crm.fields.name")}</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="text-xs">
          <span className="mb-1 block text-brand-champagne">Grupo</span>
          <select
            className="h-10 rounded-md border border-brand-champagne/25 bg-white px-3 dark:bg-[#211f1c]"
            value={group}
            onChange={(e) => setGroup(e.target.value)}
          >
            {CRM_TAG_GROUPS.map((g) => (
              <option key={g} value={g}>
                {t(`crm.tagGroups.${g}` as any)}
              </option>
            ))}
          </select>
        </label>
        <Button
          type="button"
          size="sm"
          onClick={() => void create()}
          disabled={creating}
          className="gap-1.5 bg-pink-900 text-white"
        >
          {creating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
          {t("crm.tagsPage.new")}
        </Button>
      </CrmCard>

      <CrmCard>
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-brand-champagne" />
          </div>
        ) : tags.length === 0 ? (
          <CrmEmpty icon={Tags} title={t("crm.tagsPage.empty")} />
        ) : (
          <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
            {tags.map((tag) => (
              <li
                key={tag.id}
                className="flex items-center justify-between px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-[#211f1c] dark:text-white">
                    {tag.name}
                  </p>
                  <p className="text-xs text-brand-champagne">
                    {t(`crm.tagGroups.${tag.group}` as any)} ·{" "}
                    {tag._count?.people ?? 0} pessoas
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void remove(tag.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CrmCard>
    </CrmShell>
  );
}
