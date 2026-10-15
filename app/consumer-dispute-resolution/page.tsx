"use client";

import { useLanguage } from "@/contexts/language-context";

export default function ConsumerDisputeResolutionPage() {
  const { t } = useLanguage();

  return (
    <div className="container mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 md:py-24">
      <h1 className="mb-6 text-2xl font-bold leading-tight text-brand-black sm:mb-8 sm:text-3xl md:text-4xl">
        {t("footer.shippingPolicy")}
      </h1>
      <div className="prose prose-slate max-w-none">
        <p className="mb-6 text-base leading-relaxed text-gray-600 sm:text-lg">
          Informações sobre Resolução de Litígios de Consumo. O conteúdo detalhado será atualizado em breve.
        </p>
        <h2 className="mb-3 mt-8 text-lg font-semibold text-brand-black sm:mb-4 sm:text-xl">
          Entidades de Resolução Alternativa de Litígios
        </h2>
        <p className="text-sm leading-relaxed text-gray-700 sm:text-base">
          Em caso de litígio, o consumidor pode recorrer a uma Entidade de Resolução Alternativa de Litígios de Consumo.
        </p>
      </div>
    </div>
  );
}
