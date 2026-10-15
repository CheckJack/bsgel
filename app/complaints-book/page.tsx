"use client";

import { useLanguage } from "@/contexts/language-context";

export default function ComplaintsBookPage() {
  const { t } = useLanguage();

  return (
    <div className="container mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 md:py-24">
      <h1 className="mb-6 text-2xl font-bold leading-tight text-brand-black sm:mb-8 sm:text-3xl md:text-4xl">
        {t("footer.complaintsBook")}
      </h1>
      <div className="prose prose-slate max-w-none">
        <p className="mb-6 text-base leading-relaxed text-gray-600 sm:text-lg">
          Acesso ao Livro de Reclamações Eletrónico.
        </p>
        <p className="text-sm leading-relaxed text-gray-700 sm:text-base">
          Pode aceder ao Livro de Reclamações Eletrónico através do link oficial:{" "}
          <a
            href="https://www.livroreclamacoes.pt"
            target="_blank"
            rel="noopener noreferrer"
            className="break-all text-brand-black underline underline-offset-2 hover:text-brand-champagne-dark"
          >
            www.livroreclamacoes.pt
          </a>
        </p>
      </div>
    </div>
  );
}
