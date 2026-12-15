"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  Contact,
  Filter,
  KanbanSquare,
  LayoutGrid,
  Mail,
  PhoneCall,
  Settings,
  Tags,
  UserPlus,
} from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { cn } from "@/lib/utils";

const APPS: Array<{
  id: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}> = [
  { id: "home", href: "/admin/crm", icon: LayoutGrid, exact: true },
  { id: "people", href: "/admin/crm/people", icon: Contact },
  { id: "leads", href: "/admin/crm/leads", icon: UserPlus },
  { id: "pipeline", href: "/admin/crm/pipeline", icon: KanbanSquare },
  { id: "followUps", href: "/admin/crm/follow-ups", icon: PhoneCall },
  { id: "calendar", href: "/admin/crm/calendar", icon: CalendarDays },
  { id: "segments", href: "/admin/crm/segments", icon: Filter },
  { id: "campaigns", href: "/admin/crm/campaigns", icon: Mail },
  { id: "tags", href: "/admin/crm/tags", icon: Tags },
  { id: "reports", href: "/admin/crm/reports", icon: BarChart3 },
  { id: "settings", href: "/admin/crm/settings", icon: Settings },
];

export function CrmShell({
  children,
  title,
  subtitle,
  actions,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  const pathname = usePathname();
  const { t } = useLanguage();

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne">
            {t("crm.eyebrow")}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white">
            {title || t("crm.title")}
          </h1>
          {(subtitle || t("crm.subtitle")) && (
            <p className="mt-1 max-w-2xl text-sm text-brand-champagne">
              {subtitle || t("crm.subtitle")}
            </p>
          )}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>

      <nav className="flex gap-1 overflow-x-auto rounded-md border border-brand-champagne/20 bg-white p-1 dark:border-white/10 dark:bg-[#211f1c]">
        {APPS.map((app) => {
          const active = app.exact
            ? pathname === app.href
            : pathname === app.href || pathname?.startsWith(`${app.href}/`);
          const Icon = app.icon;
          const label =
            app.id === "home"
              ? t("crm.apps.home")
              : t(`crm.apps.${app.id}` as any);
          return (
            <Link
              key={app.id}
              href={app.href}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded px-3 py-2 text-xs font-medium transition",
                active
                  ? "bg-pink-900 text-white"
                  : "text-brand-champagne hover:bg-[#f7f5f2] hover:text-[#211f1c] dark:hover:bg-white/5 dark:hover:text-white"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </Link>
          );
        })}
      </nav>

      {children}
    </div>
  );
}
