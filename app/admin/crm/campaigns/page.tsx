"use client";

import { useEffect, useState } from "react";
import { Loader2, Mail, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import { CrmBadge, CrmCard, CrmEmpty } from "@/components/admin/crm/crm-primitives";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";

export default function CrmCampaignsPage() {
  const { t, language } = useLanguage();
  const locale = language === "pt" ? "pt-PT" : "en-GB";
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [segments, setSegments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({
    name: "",
    subject: "",
    bodyHtml: "<p>Olá @nome,</p><p></p>",
    segmentId: "",
  });

  const load = async () => {
    setLoading(true);
    try {
      const [cRes, sRes] = await Promise.all([
        fetch("/api/admin/crm/campaigns"),
        fetch("/api/admin/crm/segments"),
      ]);
      if (cRes.ok) {
        const data = await cRes.json();
        setCampaigns(data.campaigns || []);
      }
      if (sRes.ok) {
        const data = await sRes.json();
        setSegments(
          (data.segments || []).filter((s: any) => s.entityType === "PERSON")
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const send = async (action: "draft" | "send") => {
    if (!form.name.trim() || !form.subject.trim() || !form.bodyHtml.trim()) {
      toast(t("crm.errors.save"), "error");
      return;
    }
    if (action === "send" && !form.segmentId) {
      toast(t("crm.campaigns.needSegment"), "error");
      return;
    }
    if (
      action === "send" &&
      !window.confirm(t("crm.campaigns.sendConfirm"))
    ) {
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/admin/crm/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("crm.errors.save"), "error");
        return;
      }
      toast(
        action === "send"
          ? t("crm.campaigns.sent", {
              sent: String(data.sentCount ?? 0),
              skipped: String(data.skippedCount ?? 0),
            })
          : t("crm.campaigns.draftSaved"),
        "success"
      );
      setForm({
        name: "",
        subject: "",
        bodyHtml: "<p>Olá @nome,</p><p></p>",
        segmentId: form.segmentId,
      });
      await load();
    } finally {
      setSending(false);
    }
  };

  return (
    <CrmShell
      title={t("crm.apps.campaigns")}
      subtitle={t("crm.appHints.campaigns")}
    >
      <CrmCard className="space-y-3 p-4">
        <p className="text-xs text-brand-champagne">
          {t("crm.campaigns.gdprHint")}
        </p>
        <Input
          placeholder={t("crm.campaigns.name")}
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
        />
        <Input
          placeholder={t("crm.campaigns.subject")}
          value={form.subject}
          onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
        />
        <select
          className="h-10 w-full rounded-md border border-brand-champagne/25 bg-white px-3 text-sm dark:bg-[#211f1c]"
          value={form.segmentId}
          onChange={(e) =>
            setForm((f) => ({ ...f, segmentId: e.target.value }))
          }
        >
          <option value="">{t("crm.campaigns.pickSegment")}</option>
          {segments.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <textarea
          className="min-h-[160px] w-full rounded-md border border-brand-champagne/25 bg-white p-3 text-sm dark:border-white/15 dark:bg-[#211f1c]"
          value={form.bodyHtml}
          onChange={(e) =>
            setForm((f) => ({ ...f, bodyHtml: e.target.value }))
          }
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={sending}
            onClick={() => void send("draft")}
          >
            {t("crm.campaigns.saveDraft")}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={sending}
            onClick={() => void send("send")}
            className="gap-1.5 bg-pink-900 text-white"
          >
            {sending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            {t("crm.campaigns.send")}
          </Button>
        </div>
      </CrmCard>

      <CrmCard>
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-7 w-7 animate-spin text-brand-champagne" />
          </div>
        ) : campaigns.length === 0 ? (
          <CrmEmpty icon={Mail} title={t("crm.campaigns.empty")} />
        ) : (
          <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
            {campaigns.map((c) => (
              <li key={c.id} className="px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{c.name}</p>
                    <p className="text-xs text-brand-champagne">{c.subject}</p>
                    <p className="mt-1 text-[10px] text-brand-champagne">
                      {c.segment?.name || "—"} ·{" "}
                      {new Date(c.createdAt).toLocaleString(locale)}
                    </p>
                  </div>
                  <div className="text-right">
                    <CrmBadge
                      tone={
                        c.status === "SENT"
                          ? "success"
                          : c.status === "FAILED"
                            ? "danger"
                            : "neutral"
                      }
                    >
                      {c.status}
                    </CrmBadge>
                    <p className="mt-1 text-[10px] text-brand-champagne">
                      sent {c.sentCount} · skipped {c.skippedCount} · fail{" "}
                      {c.failedCount}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CrmCard>
    </CrmShell>
  );
}
