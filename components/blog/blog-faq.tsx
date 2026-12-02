"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { cn } from "@/lib/utils";
import type { FaqItem } from "@/lib/faq";

type BlogFaqProps = {
  items: FaqItem[];
  /** Override heading; defaults to BIO News FAQ title. */
  title?: string;
  /** Optional intro paragraph shown below the title, before accordion items. */
  intro?: string;
  /** When true, clicking the open item does not collapse it — one panel stays open. */
  keepOneOpen?: boolean;
  /**
   * stack (default): title/intro above accordion.
   * split: title/intro left, accordion right on md+; stacked on mobile.
   */
  layout?: "stack" | "split";
  /** Optional extra classes on the outer section (e.g. tighter spacing on PDP). */
  className?: string;
};

export function BlogFaq({
  items,
  title,
  intro,
  keepOneOpen = false,
  layout = "stack",
  className,
}: BlogFaqProps) {
  const { t } = useLanguage();
  const [openIndex, setOpenIndex] = useState(0);

  if (!items.length) return null;

  const heading = title || t("bioNews.faqTitle");
  const isSplit = layout === "split";

  const handleToggle = (index: number) => {
    if (openIndex === index) {
      if (keepOneOpen) return;
      setOpenIndex(-1);
      return;
    }
    setOpenIndex(index);
  };

  const headingBlock = (
    <div className={isSplit ? "md:pr-8 lg:pr-12" : undefined}>
      <h2
        id="blog-faq-heading"
        className="font-display text-2xl font-normal tracking-tight text-brand-black sm:text-[1.75rem] md:text-[2rem]"
      >
        {heading}
      </h2>

      {intro?.trim() ? (
        <p className="mt-4 max-w-xl font-header text-[15px] leading-relaxed text-brand-black/75 md:text-base">
          {intro.trim()}
        </p>
      ) : null}
    </div>
  );

  const accordion = (
    <div className={`divide-y divide-black/10 ${isSplit ? "md:mt-0" : "mt-5"}`}>
      {items.map((item, index) => {
        const isOpen = openIndex === index;
        const panelId = `blog-faq-panel-${index}`;
        const buttonId = `blog-faq-button-${index}`;

        return (
          <div key={`${index}-${item.question.slice(0, 24)}`}>
            <h3>
              <button
                type="button"
                id={buttonId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => handleToggle(index)}
                className="flex w-full items-center justify-between gap-4 py-4 text-left font-header text-base font-semibold text-brand-black transition-colors hover:text-pink-900"
              >
                <span>{item.question}</span>
                <ChevronDown
                  className={`size-5 shrink-0 text-brand-black/50 transition-transform ${
                    isOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden
                />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              hidden={!isOpen}
              className={isOpen ? "pb-4" : undefined}
            >
              {isOpen && (
                <p className="whitespace-pre-wrap font-header text-[15px] leading-relaxed text-brand-black/75">
                  {item.answer}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <section
      className={cn("mt-10 pt-2", className)}
      aria-labelledby="blog-faq-heading"
    >
      {isSplit ? (
        <div className="grid gap-8 md:grid-cols-2 md:gap-10 lg:gap-16 md:items-start">
          {headingBlock}
          {accordion}
        </div>
      ) : (
        <>
          {headingBlock}
          {accordion}
        </>
      )}
    </section>
  );
}
