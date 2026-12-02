"use client";

import { BlogFaq } from "@/components/blog/blog-faq";
import { useLanguage } from "@/contexts/language-context";
import type { FaqItem } from "@/lib/faq";

/** Maps /[section] slug → productPages.*Faq* key prefix. */
export const SHOP_SECTION_FAQ_KEY: Record<string, string> = {
  bases: "bases",
  builders: "builders",
  softs: "softs",
  extensao: "extensao",
  eletronicos: "eletronicos",
  solventes: "solventes",
  "nail-art": "nailArt",
  tips: "tips",
  utensilios: "utensilios",
  pinceis: "pinceis",
  "lima-buffs": "limaBuffs",
};

type ShopCategoryFaqProps = {
  /** Key prefix under productPages, e.g. "bioGel", "bases", "nailArt". */
  faqKey: string;
  questionCount?: number;
};

export function ShopCategoryFaq({
  faqKey,
  questionCount = 3,
}: ShopCategoryFaqProps) {
  const { t } = useLanguage();
  const titleKey = `productPages.${faqKey}FaqTitle`;
  const introKey = `productPages.${faqKey}FaqIntro`;
  const title = t(titleKey);
  const intro = t(introKey);

  if (!title || title === titleKey) return null;

  const items: FaqItem[] = [];
  for (let i = 1; i <= questionCount; i++) {
    const qKey = `productPages.${faqKey}FaqQ${i}`;
    const aKey = `productPages.${faqKey}FaqA${i}`;
    const question = t(qKey);
    const answer = t(aKey);
    if (
      question &&
      answer &&
      question !== qKey &&
      answer !== aKey
    ) {
      items.push({ question, answer });
    }
  }

  if (!items.length) return null;

  return (
    <section className="w-full bg-brand-white pb-12 pt-4 md:pb-16">
      <div className="container mx-auto max-w-7xl px-4">
        <BlogFaq
          title={title}
          intro={intro !== introKey ? intro : undefined}
          keepOneOpen
          layout="split"
          items={items}
        />
      </div>
    </section>
  );
}
