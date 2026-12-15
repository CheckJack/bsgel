"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useLanguage } from "@/contexts/language-context";

function SuccessInner() {
  const params = useSearchParams();
  const orderId = params.get("orderId");
  const { language } = useLanguage();
  const isEn = language === "en";

  return (
    <div className="container mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="mb-3 text-2xl font-bold md:text-3xl">
        {isEn ? "Order received" : "Encomenda recebida"}
      </h1>
      <p className="mb-2 text-brand-black/70">
        {isEn
          ? "Thank you. We sent a confirmation to your email."
          : "Obrigado. Enviámos a confirmação para o seu email."}
      </p>
      {orderId ? (
        <p className="mb-8 text-sm text-brand-black/55">
          {isEn ? "Order reference" : "Referência"}: {orderId}
        </p>
      ) : (
        <div className="mb-8" />
      )}
      <Link
        href="/"
        className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand-black px-8 text-sm uppercase tracking-[0.14em] text-white"
      >
        {isEn ? "Back to shop" : "Voltar à loja"}
      </Link>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<div className="container mx-auto px-4 py-16 text-center">…</div>}>
      <SuccessInner />
    </Suspense>
  );
}
