"use client";

import { cn } from "@/lib/utils";

export function CrmCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-md border border-brand-champagne/20 bg-white dark:border-white/10 dark:bg-[#211f1c]",
        className
      )}
    >
      {children}
    </div>
  );
}

export function CrmStat({
  label,
  value,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
}) {
  return (
    <CrmCard className="p-4">
      <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-brand-champagne">
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white">
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-brand-champagne">{hint}</p> : null}
    </CrmCard>
  );
}

export function CrmEmpty({
  icon: Icon,
  title,
  hint,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
      <Icon className="h-8 w-8 text-brand-champagne/45" />
      <p className="text-sm font-medium text-[#211f1c] dark:text-white">{title}</p>
      {hint ? <p className="max-w-sm text-xs text-brand-champagne">{hint}</p> : null}
    </div>
  );
}

export function CrmBadge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "accent" | "success" | "danger";
}) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
        tone === "accent" && "bg-pink-900 text-white",
        tone === "success" && "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200",
        tone === "danger" && "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-200",
        tone === "neutral" && "bg-brand-champagne/15 text-brand-champagne"
      )}
    >
      {children}
    </span>
  );
}

export function formatCrmMoney(value: number | string | null | undefined, currency = "EUR") {
  const n = Number(value || 0);
  try {
    return new Intl.NumberFormat("pt-PT", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(n);
  } catch {
    return `${n.toFixed(0)} ${currency}`;
  }
}

export function contactDisplayName(c: {
  firstName?: string | null;
  lastName?: string | null;
}) {
  return [c.firstName, c.lastName].filter(Boolean).join(" ") || "—";
}
