"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/contexts/language-context";
import type { FaqItem } from "@/lib/faq";

type BlogFaqEditorProps = {
  items: FaqItem[];
  onChange: (items: FaqItem[]) => void;
};

export function BlogFaqEditor({ items, onChange }: BlogFaqEditorProps) {
  const { t } = useLanguage();

  const updateItem = (index: number, patch: Partial<FaqItem>) => {
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const addItem = () => {
    onChange([...items, { question: "", answer: "" }]);
  };

  const removeItem = (index: number) => {
    onChange(items.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-medium text-[#211f1c] dark:text-white/80">
          {t("admin.faq.title")}
        </h3>
        <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">
          {t("admin.faq.hint")}
        </p>
      </div>

      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-brand-champagne/25 px-3 py-4 text-sm text-brand-champagne dark:border-white/10 dark:text-white/45">
          {t("admin.faq.empty")}
        </p>
      ) : (
        <ul className="space-y-3">
          {items.map((item, index) => (
            <li
              key={index}
              className="space-y-2 rounded-lg border border-brand-champagne/15 bg-[#f7f5f2]/80 p-3 dark:border-white/10 dark:bg-white/[0.03]"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-brand-champagne dark:text-white/40">
                  {t("admin.faq.itemLabel", { n: String(index + 1) })}
                </span>
                <button
                  type="button"
                  onClick={() => removeItem(index)}
                  className="inline-flex size-8 items-center justify-center rounded-md text-brand-champagne hover:bg-red-50 hover:text-red-600 dark:text-white/45 dark:hover:bg-red-900/20"
                  aria-label={t("admin.faq.remove")}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-brand-champagne dark:text-white/50">
                  {t("admin.faq.question")}
                </label>
                <Input
                  value={item.question}
                  onChange={(e) => updateItem(index, { question: e.target.value })}
                  placeholder={t("admin.faq.questionPlaceholder")}
                  className="w-full bg-white dark:bg-[#211f1c]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-brand-champagne dark:text-white/50">
                  {t("admin.faq.answer")}
                </label>
                <Textarea
                  value={item.answer}
                  onChange={(e) => updateItem(index, { answer: e.target.value })}
                  placeholder={t("admin.faq.answerPlaceholder")}
                  rows={3}
                  className="w-full bg-white dark:bg-[#211f1c]"
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <Button
        type="button"
        variant="outline"
        onClick={addItem}
        className="flex items-center gap-2"
      >
        <Plus className="h-4 w-4" />
        {t("admin.faq.add")}
      </Button>
    </div>
  );
}
