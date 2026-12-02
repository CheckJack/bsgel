"use client";

import Link from "next/link";
import { BadgeCheck, Clock, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export type ProductEligibility =
  | { status: "loading" }
  | { status: "guest" }
  | { status: "eligible"; certificationName?: string | null }
  | { status: "pending" }
  | { status: "blocked"; certificationName?: string | null };

const COPY = {
  pt: {
    guestTitle: "Produto profissional",
    guestBody:
      "Disponível para profissionais com certificação Bio Sculpture aprovada. Inicie sessão para confirmar o acesso.",
    login: "Iniciar sessão",
    register: "Criar conta",
    eligible: "A sua conta pode comprar este produto.",
    pendingTitle: "Certificado em análise",
    pendingBody: "Poderá comprar este produto assim que a nossa equipa aprovar o seu certificado.",
    blockedTitle: "Requer certificação",
    blockedBody: (name?: string | null) =>
      name
        ? `A sua certificação ${name} não inclui este produto.`
        : "Este produto está disponível apenas para profissionais certificados.",
    blockedCta: "Ver estado da conta",
  },
  en: {
    guestTitle: "Professional product",
    guestBody:
      "Available to professionals with an approved Bio Sculpture certification. Sign in to check your access.",
    login: "Sign in",
    register: "Create account",
    eligible: "Your account can purchase this product.",
    pendingTitle: "Certificate under review",
    pendingBody: "You can buy this product as soon as our team approves your certificate.",
    blockedTitle: "Certification required",
    blockedBody: (name?: string | null) =>
      name
        ? `Your ${name} certification does not include this product.`
        : "This product is only available to certified professionals.",
    blockedCta: "View account status",
  },
} as const;

export function ProductEligibilityNotice({
  eligibility,
  language,
  loginHref,
}: {
  eligibility: ProductEligibility;
  language: "pt" | "en";
  loginHref: string;
}) {
  const copy = COPY[language];

  if (eligibility.status === "loading") {
    return <div className="h-[4.5rem] animate-pulse bg-gray-50" aria-hidden />;
  }

  if (eligibility.status === "eligible") {
    return (
      <p className="flex items-center gap-2 text-sm text-emerald-800">
        <BadgeCheck className="size-4 shrink-0" strokeWidth={1.75} />
        {copy.eligible}
      </p>
    );
  }

  const tone = eligibility.status === "blocked" ? "warning" : "neutral";
  const Icon = eligibility.status === "pending" ? Clock : ShieldAlert;
  const title =
    eligibility.status === "guest"
      ? copy.guestTitle
      : eligibility.status === "pending"
        ? copy.pendingTitle
        : copy.blockedTitle;
  const body =
    eligibility.status === "guest"
      ? copy.guestBody
      : eligibility.status === "pending"
        ? copy.pendingBody
        : copy.blockedBody(eligibility.certificationName);

  return (
    <div
      role="note"
      className={cn(
        "flex gap-3 border px-4 py-3.5",
        tone === "warning" ? "border-amber-200 bg-amber-50/70" : "border-gray-200 bg-gray-50/70"
      )}
    >
      <Icon
        className={cn("mt-0.5 size-[18px] shrink-0", tone === "warning" ? "text-amber-700" : "text-brand-black/70")}
        strokeWidth={1.75}
      />
      <div className="min-w-0 text-sm">
        <p className="font-medium text-brand-black">{title}</p>
        <p className="mt-0.5 leading-relaxed text-gray-600">{body}</p>
        {eligibility.status === "guest" ? (
          <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 font-medium">
            <Link href={loginHref} className="text-brand-black underline underline-offset-4 hover:text-brand-champagne">
              {copy.login}
            </Link>
            <Link href="/register" className="text-brand-black underline underline-offset-4 hover:text-brand-champagne">
              {copy.register}
            </Link>
          </div>
        ) : null}
        {eligibility.status === "blocked" ? (
          <Link
            href="/dashboard/account-status"
            className="mt-2.5 inline-block font-medium text-brand-black underline underline-offset-4 hover:text-brand-champagne"
          >
            {copy.blockedCta}
          </Link>
        ) : null}
      </div>
    </div>
  );
}
