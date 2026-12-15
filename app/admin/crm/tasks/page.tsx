"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import { useLanguage } from "@/contexts/language-context";

/** Tasks view = open follow-ups (shared model in Phase 1). */
export default function CrmTasksPage() {
  const router = useRouter();
  const { t } = useLanguage();

  useEffect(() => {
    router.replace("/admin/crm/follow-ups?filter=open");
  }, [router]);

  return (
    <CrmShell title={t("crm.apps.tasks")}>
      <div className="flex min-h-[160px] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-brand-champagne" />
      </div>
    </CrmShell>
  );
}
