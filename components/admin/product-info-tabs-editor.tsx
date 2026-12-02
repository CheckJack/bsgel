"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { useLanguage } from "@/contexts/language-context";
import { hasRichTextContent, type ProductInfoTabField } from "@/lib/products/info-tabs";
import { cn } from "@/lib/utils";

export type ProductInfoTabsValue = Record<ProductInfoTabField, string>;

export const EMPTY_PRODUCT_INFO_TABS: ProductInfoTabsValue = {
  howToUse: "",
  ingredients: "",
  specifications: "",
};

const COPY = {
  pt: {
    title: "Separadores da página do produto",
    hint: "Opcional. Cada separador só aparece na loja quando tiver conteúdo; vazio = escondido.",
    filled: "Preenchido",
    empty: "Vazio",
    fields: {
      howToUse: { label: "Modo de utilização", placeholder: "Passos de aplicação, dicas, tempos de cura…" },
      ingredients: { label: "Ingredientes", placeholder: "Lista de ingredientes / composição…" },
      specifications: { label: "Especificações", placeholder: "Volume, compatibilidade, sistema, cura LED/UV…" },
    },
  },
  en: {
    title: "Product page tabs",
    hint: "Optional. Each tab only appears in the shop when it has content; empty = hidden.",
    filled: "Filled",
    empty: "Empty",
    fields: {
      howToUse: { label: "How to use", placeholder: "Application steps, tips, curing times…" },
      ingredients: { label: "Ingredients", placeholder: "Ingredient list / composition…" },
      specifications: { label: "Specifications", placeholder: "Volume, compatibility, system, LED/UV curing…" },
    },
  },
} as const;

const FIELDS: ProductInfoTabField[] = ["howToUse", "ingredients", "specifications"];

export function ProductInfoTabsEditor({
  value,
  onChange,
}: {
  value: ProductInfoTabsValue;
  onChange: (value: ProductInfoTabsValue) => void;
}) {
  const { language } = useLanguage();
  const copy = COPY[language === "pt" ? "pt" : "en"];
  const [open, setOpen] = useState<ProductInfoTabField | null>(null);

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-medium text-[#211f1c] dark:text-white/80">{copy.title}</h3>
        <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">{copy.hint}</p>
      </div>

      <ul className="divide-y divide-brand-champagne/15 overflow-hidden rounded-lg border border-brand-champagne/15 dark:divide-white/10 dark:border-white/10">
        {FIELDS.map((field) => {
          const isOpen = open === field;
          const filled = hasRichTextContent(value[field]);
          return (
            <li key={field} className="bg-[#f7f5f2]/60 dark:bg-white/[0.03]">
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : field)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left"
              >
                <span className="text-sm font-medium text-[#211f1c] dark:text-white/80">
                  {copy.fields[field].label}
                </span>
                <span className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                      filled
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                        : "bg-white text-brand-champagne dark:bg-white/5 dark:text-white/40"
                    )}
                  >
                    {filled ? copy.filled : copy.empty}
                  </span>
                  <ChevronDown
                    className={cn(
                      "size-4 text-brand-champagne transition-transform",
                      isOpen && "rotate-180"
                    )}
                  />
                </span>
              </button>
              {isOpen ? (
                <div className="bg-white px-3 pb-3 dark:bg-[#211f1c]">
                  <RichTextEditor
                    content={value[field]}
                    onChange={(html) => onChange({ ...value, [field]: html })}
                    placeholder={copy.fields[field].placeholder}
                  />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
