"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import { CrmBadge, CrmCard } from "@/components/admin/crm/crm-primitives";
import { useLanguage } from "@/contexts/language-context";
import { CRM_LEAD_STAGES } from "@/lib/crm/person-constants";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

type PersonCard = {
  id: string;
  fullName: string;
  email: string | null;
  city: string | null;
  clientType: string;
  commercialStatus: string;
  leadStage: string | null;
  companyName: string | null;
};

export default function CrmLeadPipelinePage() {
  const { t } = useLanguage();
  const [columns, setColumns] = useState<Record<string, PersonCard[]>>({});
  const [loading, setLoading] = useState(true);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/crm/people/board");
      if (res.ok) {
        const data = await res.json();
        setColumns(data.columns || {});
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const move = async (personId: string, leadStage: string) => {
    setColumns((prev) => {
      const next: Record<string, PersonCard[]> = {};
      let found: PersonCard | undefined;
      for (const s of CRM_LEAD_STAGES) {
        next[s] = (prev[s] || []).filter((p) => {
          if (p.id === personId) {
            found = p;
            return false;
          }
          return true;
        });
      }
      if (found) {
        const status =
          leadStage === "FIRST_ORDER"
            ? "ACTIVE"
            : leadStage === "LOST"
              ? "LOST"
              : found.commercialStatus === "ACTIVE"
                ? "NURTURING"
                : found.commercialStatus;
        const moving: PersonCard = {
          ...found,
          commercialStatus: status,
          leadStage,
        };
        next[leadStage] = [moving, ...(next[leadStage] || [])];
      }
      return next;
    });

    const payload: Record<string, string> = { leadStage };
    if (leadStage === "FIRST_ORDER") payload.commercialStatus = "ACTIVE";
    if (leadStage === "LOST") payload.commercialStatus = "LOST";
    if (
      leadStage !== "FIRST_ORDER" &&
      leadStage !== "LOST"
    ) {
      payload.commercialStatus = "NURTURING";
    }

    const res = await fetch(`/api/admin/crm/people/${personId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      toast(t("crm.errors.save"), "error");
      await load();
    }
  };

  return (
    <CrmShell
      title={t("crm.apps.pipeline")}
      subtitle={t("crm.appHints.pipeline")}
    >
      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {CRM_LEAD_STAGES.map((stage) => {
            const cards = columns[stage] || [];
            return (
              <div
                key={stage}
                className="w-[260px] shrink-0 rounded-md border border-brand-champagne/20 bg-[#f7f5f2]/70 dark:border-white/10 dark:bg-[#1b1917]"
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggingId) void move(draggingId, stage);
                  setDraggingId(null);
                }}
              >
                <div className="border-b border-brand-champagne/15 px-3 py-3 dark:border-white/10">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#211f1c] dark:text-white">
                    {t(`crm.leadStages.${stage}` as any)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-brand-champagne">
                    {cards.length}
                  </p>
                </div>
                <div className="space-y-2 p-2 min-h-[120px]">
                  {cards.map((person) => (
                    <div
                      key={person.id}
                      draggable
                      onDragStart={() => setDraggingId(person.id)}
                      onDragEnd={() => setDraggingId(null)}
                      className={cn(
                        "cursor-grab active:cursor-grabbing",
                        draggingId === person.id && "opacity-60"
                      )}
                    >
                      <CrmCard className="p-3 shadow-sm">
                        <Link
                          href={`/admin/crm/people/${person.id}`}
                          className="text-sm font-medium text-[#211f1c] hover:text-pink-900 dark:text-white"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {person.fullName}
                        </Link>
                        <p className="mt-1 text-[11px] text-brand-champagne line-clamp-1">
                          {[person.companyName, person.city, person.email]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          <CrmBadge tone="accent">
                            {t(`crm.clientTypes.${person.clientType}` as any)}
                          </CrmBadge>
                        </div>
                        <select
                          value={person.leadStage || stage}
                          onChange={(e) => void move(person.id, e.target.value)}
                          className="mt-2 w-full rounded border border-brand-champagne/20 bg-white px-2 py-1 text-[11px] dark:border-white/10 dark:bg-[#211f1c]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {CRM_LEAD_STAGES.map((s) => (
                            <option key={s} value={s}>
                              {t(`crm.leadStages.${s}` as any)}
                            </option>
                          ))}
                        </select>
                      </CrmCard>
                    </div>
                  ))}
                  {!cards.length && (
                    <p className="px-2 py-6 text-center text-[11px] text-brand-champagne">
                      {t("crm.pipeline.emptyColumn")}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </CrmShell>
  );
}
