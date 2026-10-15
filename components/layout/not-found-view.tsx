"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { useLanguage } from "@/contexts/language-context";

const HERO_IMAGE = "/home-main-hero-desktop.jpg";
const LOGO = "/bio-sculpture-black.png";

export function NotFoundView() {
  const { t } = useLanguage();

  return (
    <main className="relative flex min-h-[calc(100dvh-var(--site-header-height,113px))] w-full items-center justify-center overflow-hidden bg-brand-white">
      <div className="absolute inset-0" aria-hidden>
        <Image
          src={HERO_IMAGE}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-[0.28]"
          unoptimized
        />
        <div className="absolute inset-0 bg-gradient-to-b from-brand-white via-brand-white/88 to-[color-mix(in_srgb,var(--brand-sweet-bianca)_55%,white)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_20%,rgba(255,255,255,0.55)_75%)]" />
      </div>

      <div className="relative z-10 flex w-full max-w-2xl flex-col items-center px-6 py-16 text-center sm:px-10 sm:py-20">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <Image
            src={LOGO}
            alt={t("notFoundPage.brand")}
            width={1200}
            height={200}
            sizes="(max-width: 640px) 160px, 200px"
            className="mx-auto h-auto w-[160px] object-contain sm:w-[200px]"
            priority
            unoptimized
          />
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="mt-10 font-header text-[11px] uppercase tracking-[0.2em] text-brand-champagne-dark sm:text-xs"
        >
          {t("notFoundPage.eyebrow")}
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="mt-3 font-display text-[2.35rem] font-normal leading-[1.05] tracking-tight text-brand-black sm:text-5xl md:text-[3.25rem]"
        >
          {t("notFoundPage.title")}
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="mt-5 max-w-md font-header text-sm leading-relaxed text-brand-black/65 sm:mt-6 sm:text-base"
        >
          {t("notFoundPage.body")}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="mt-9 flex w-full flex-col items-stretch justify-center gap-3 sm:mt-10 sm:w-auto sm:flex-row sm:items-center"
        >
          <Link
            href="/"
            className="font-header inline-flex min-h-12 items-center justify-center rounded-full bg-brand-black px-8 text-xs uppercase tracking-[0.14em] text-brand-white transition-colors hover:bg-brand-champagne-dark sm:min-h-[3.25rem] sm:text-[13px]"
          >
            {t("notFoundPage.goHome")}
          </Link>
          <Link
            href="/products"
            className="font-header inline-flex min-h-12 items-center justify-center rounded-full border border-brand-black px-8 text-xs uppercase tracking-[0.14em] text-brand-black transition-colors hover:bg-brand-black hover:text-brand-white sm:min-h-[3.25rem] sm:text-[13px]"
          >
            {t("notFoundPage.exploreProducts")}
          </Link>
        </motion.div>
      </div>
    </main>
  );
}
