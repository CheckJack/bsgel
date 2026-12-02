"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertCircle,
  BadgeCheck,
  Clock,
  KeyRound,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { ShopAiAccountBlock, ShopAiAccountState } from "@/lib/shop-ai/types";
import type { ShopAiCopy } from "@/components/shop-ai/i18n";
import { cn } from "@/lib/utils";

const TONES: Record<ShopAiAccountState, { icon: LucideIcon; badge: string }> = {
  guest: { icon: UserRound, badge: "bg-[#f3f0ec] text-[#5d5850]" },
  customer: { icon: ShieldCheck, badge: "bg-[#f3f0ec] text-[#5d5850]" },
  pending: { icon: Clock, badge: "bg-amber-50 text-amber-700 ring-1 ring-amber-200/70" },
  approved: { icon: BadgeCheck, badge: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70" },
  rejected: { icon: AlertCircle, badge: "bg-red-50 text-red-700 ring-1 ring-red-200/70" },
  admin: { icon: KeyRound, badge: "bg-[#211f1c] text-white" },
};

type Action = { label: string; href: string };

function actionsFor(state: ShopAiAccountState, copy: ShopAiCopy, pathname: string): Action[] {
  const a = copy.account.actions;
  const status = "/dashboard/account-status";
  switch (state) {
    case "guest":
      return [
        { label: a.signIn, href: `/login?callbackUrl=${encodeURIComponent(pathname)}` },
        { label: a.register, href: "/login?mode=register" },
      ];
    case "customer":
      return [
        { label: a.upload, href: status },
        { label: a.training, href: "/training" },
      ];
    case "pending":
      return [{ label: a.viewStatus, href: status }];
    case "approved":
      return [
        { label: a.viewStatus, href: status },
        { label: a.training, href: "/training" },
      ];
    case "rejected":
      return [
        { label: a.reupload, href: status },
        { label: a.training, href: "/training" },
      ];
    case "admin":
      return [];
  }
}

export function ShopAiAccount({
  block,
  copy,
  language,
  onNavigate,
}: {
  block: ShopAiAccountBlock;
  copy: ShopAiCopy;
  language: "en" | "pt";
  onNavigate: () => void;
}) {
  const pathname = usePathname() || "/";
  const tone = TONES[block.state];
  const Icon = tone.icon;
  const actions = actionsFor(block.state, copy, pathname);
  const refusedOn = block.rejectedAt
    ? new Date(block.rejectedAt).toLocaleDateString(language === "pt" ? "pt-PT" : "en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-[#ebe6df] bg-white">
      <div className="flex gap-3 p-3.5">
        <span className={cn("inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full", tone.badge)}>
          <Icon className="h-4 w-4" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold leading-snug text-[#211f1c]">
            {copy.account.titles[block.state]}
          </p>
          {block.certificationName && block.state !== "guest" && block.state !== "customer" ? (
            <p className="mt-0.5 text-[12px] font-medium text-[#6b6358]">{block.certificationName}</p>
          ) : null}
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#6b6358]">{copy.account.bodies[block.state]}</p>
        </div>
      </div>

      {block.state === "rejected" && block.rejectionReason ? (
        <div className="mx-3.5 mb-3 rounded-lg bg-red-50/70 px-3 py-2.5 ring-1 ring-red-100">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-red-800/70">
            {copy.account.reason}
          </p>
          <p className="mt-1 whitespace-pre-wrap text-[12.5px] leading-relaxed text-red-950">
            {block.rejectionReason}
          </p>
          {refusedOn ? (
            <p className="mt-1.5 text-[11px] text-red-800/60">
              {copy.account.refusedOn} {refusedOn}
            </p>
          ) : null}
        </div>
      ) : null}

      {block.locked.length ? (
        <div className="mx-3.5 mb-3">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-brand-champagne">
            {copy.account.stillLocked}
          </p>
          <ul className="mt-1.5 flex flex-wrap gap-1">
            {block.locked.map((name) => (
              <li
                key={name}
                className="rounded-full bg-[#f5f1ec] px-2 py-0.5 text-[11px] font-medium text-[#5d5850]"
              >
                {name}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {actions.length ? (
        <div className="flex flex-wrap gap-2 border-t border-[#f1ede7] bg-[#fbfaf8] px-3.5 py-2.5">
          {actions.map((action, i) => (
            <Link
              key={action.href}
              href={action.href}
              onClick={onNavigate}
              className={cn(
                "inline-flex h-8 items-center rounded-full px-3.5 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-champagne/60",
                i === 0
                  ? "bg-[#211f1c] text-white hover:bg-black"
                  : "border border-[#e3ddd4] bg-white text-[#211f1c] hover:border-[#cfc6ba]"
              )}
            >
              {action.label}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
