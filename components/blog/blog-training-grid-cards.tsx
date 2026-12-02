"use client";

import Image from "next/image";
import Link from "next/link";
import { formatPrice } from "@/lib/utils";
import { gridColumnClass } from "@/lib/blog-product-grid";
import { useLanguage } from "@/contexts/language-context";
import { cn } from "@/lib/utils";

export type BlogTrainingSummary = {
  id: string;
  title: string;
  price: string | number;
  image: string | null;
  totalHours?: number | null;
};

type BlogTrainingGridCardsProps = {
  trainings: BlogTrainingSummary[];
  columns: number;
  preview?: boolean;
};

export function BlogTrainingGridCards({
  trainings,
  columns,
  preview = false,
}: BlogTrainingGridCardsProps) {
  const { t } = useLanguage();

  if (trainings.length === 0) {
    return null;
  }

  return (
    <div
      className={cn(
        "blog-training-grid-cards grid items-start gap-6 sm:gap-8",
        gridColumnClass(columns),
        preview && "pointer-events-none"
      )}
    >
      {trainings.map((training) => {
        const href = `/training/${training.id}`;
        const priceLabel =
          training.price != null && training.price !== ""
            ? formatPrice(training.price)
            : null;

        return (
          <article
            key={training.id}
            className="blog-training-grid-card flex w-full flex-col gap-3"
          >
            <Link
              href={href}
              className={cn(
                "blog-training-grid-image-link group relative block aspect-square w-full overflow-hidden bg-brand-sweet-bianca",
                preview && "pointer-events-none"
              )}
              tabIndex={preview ? -1 : undefined}
            >
              {training.image ? (
                <Image
                  src={training.image}
                  alt={training.title}
                  fill
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 220px"
                />
              ) : (
                <div className="flex h-full items-center justify-center px-2 text-center text-xs uppercase tracking-wide text-brand-black/35">
                  {training.title}
                </div>
              )}
            </Link>

            <h3 className="blog-training-grid-name line-clamp-2 font-header text-sm font-semibold leading-snug text-balance text-brand-black">
              {training.title}
            </h3>

            {priceLabel ? (
              <p className="blog-training-grid-price font-header text-sm font-medium leading-none text-pink-900">
                {priceLabel}
              </p>
            ) : null}

            <Link
              href={href}
              className={cn(
                "blog-training-grid-cta mt-auto inline-flex w-full items-center justify-center border border-pink-900 bg-pink-900 px-4 py-2.5 font-header text-xs font-medium uppercase tracking-[0.12em] text-white no-underline transition-colors hover:bg-pink-900/90 hover:text-white",
                preview && "pointer-events-none"
              )}
              tabIndex={preview ? -1 : undefined}
            >
              {t("admin.blogTrainingGrid.learnMore")}
            </Link>
          </article>
        );
      })}
    </div>
  );
}
