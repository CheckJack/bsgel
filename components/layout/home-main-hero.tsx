"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import { motion } from "framer-motion";
import { useLanguage } from "@/contexts/language-context";
import { useMotionEnabled } from "@/lib/use-motion-enabled";
import { PressLogoMarquee } from "@/components/layout/press-logo-marquee";
import { cn } from "@/lib/utils";
import {
  HOME_HERO_FALLBACK_ASSETS,
  type HomeHeroPublicContent,
} from "@/lib/home-hero-shared";

const EASE = [0.22, 1, 0.36, 1] as const;

function pickLocalized(
  language: string,
  en: string,
  pt: string,
  fallback: string
) {
  const value = language === "en" ? en : pt;
  return (value || fallback).trim() || fallback;
}

export function HomeMainHero({
  onImageReady,
  entryRevealed = true,
  content = null,
}: {
  onImageReady?: () => void;
  entryRevealed?: boolean;
  /** When null, render the hardcoded live hero (translations + /public assets). */
  content?: HomeHeroPublicContent | null;
}) {
  const { t, language } = useLanguage();
  const motionEnabled = useMotionEnabled();
  const [imageLoaded, setImageLoaded] = useState(false);

  const markImageReady = () => setImageLoaded(true);

  useEffect(() => {
    if (imageLoaded) onImageReady?.();
  }, [imageLoaded, onImageReady]);

  useEffect(() => {
    const timer = window.setTimeout(() => setImageLoaded(true), 800);
    return () => window.clearTimeout(timer);
  }, []);

  const showEntrance = entryRevealed && motionEnabled;

  const heroImageClass = cn(
    "!object-cover object-center transition-opacity duration-500",
    imageLoaded ? "opacity-100" : "opacity-0"
  );

  const imageMobile = content?.imageMobileUrl || HOME_HERO_FALLBACK_ASSETS.imageMobile;
  const imageTablet = content?.imageTabletUrl || HOME_HERO_FALLBACK_ASSETS.imageTablet;
  const imageDesktop = content?.imageDesktopUrl || HOME_HERO_FALLBACK_ASSETS.imageDesktop;
  const badgeImage = content?.badgeImageUrl || HOME_HERO_FALLBACK_ASSETS.badgeImage;

  const imageAlt = content
    ? pickLocalized(language, content.imageAltEn, content.imageAltPt, t("home.mainHeroImageAlt"))
    : t("home.mainHeroImageAlt");
  const badgeAlt = content
    ? pickLocalized(language, content.badgeAltEn, content.badgeAltPt, t("home.mainHeroBadgeAlt"))
    : t("home.mainHeroBadgeAlt");
  const eyebrow = content
    ? pickLocalized(language, content.eyebrowEn, content.eyebrowPt, t("home.mainHeroEyebrow"))
    : t("home.mainHeroEyebrow");
  const eyebrowMobile = content
    ? pickLocalized(
        language,
        content.eyebrowMobileEn,
        content.eyebrowMobilePt,
        t("home.mainHeroEyebrowMobile")
      )
    : t("home.mainHeroEyebrowMobile");
  const title1 = content
    ? pickLocalized(language, content.titleLine1En, content.titleLine1Pt, t("home.mainHeroTitleLine1"))
    : t("home.mainHeroTitleLine1");
  // Empty line 2 is intentional — do not fall back to the default translation.
  const title2 = content
    ? (language === "en" ? content.titleLine2En : content.titleLine2Pt).trim()
    : t("home.mainHeroTitleLine2");
  const subtitle = content
    ? pickLocalized(language, content.subtitleEn, content.subtitlePt, t("home.mainHeroSubtext"))
    : t("home.mainHeroSubtext");
  const ctaLabel = content
    ? pickLocalized(language, content.ctaLabelEn, content.ctaLabelPt, t("home.mainHeroCta"))
    : t("home.mainHeroCta");
  const ctaHref = content?.ctaHref || HOME_HERO_FALLBACK_ASSETS.ctaHref;

  const showEyebrowRow =
    content == null
      ? true
      : content.showEyebrow && content.starsMode !== "HIDDEN" && Boolean(eyebrow || eyebrowMobile);
  const showStars = content == null ? true : content.starsMode === "STARS";
  const showBadge = content == null ? true : content.showBadge && Boolean(badgeImage);

  return (
    <section
      aria-labelledby="home-main-hero-heading"
      className={cn(
        "home-main-hero flex w-full flex-col bg-brand-white",
        "lg:h-[calc(97dvh-var(--site-header-height,113px))] lg:overflow-visible"
      )}
    >
      <div className="home-main-hero__body flex flex-col lg:min-h-0 lg:flex-1 lg:grid lg:grid-cols-2">
        <div
          className={cn(
            "home-main-hero__media relative order-1 h-[min(46svh,420px)] min-h-[240px] flex-none overflow-hidden bg-[#8ec4e8] [transform:translateZ(0)]",
            "lg:order-2 lg:h-full lg:min-h-0 lg:max-h-none"
          )}
        >
          {showBadge ? (
            <div className="home-main-hero__badge pointer-events-none absolute right-4 top-4 z-10 sm:right-6 sm:top-6 lg:right-8 lg:top-8">
              <Image
                src={badgeImage}
                alt={badgeAlt}
                width={450}
                height={459}
                className="h-auto w-[5.75rem] sm:w-28 lg:w-36 xl:w-40"
                unoptimized
              />
            </div>
          ) : null}
          <Image
            src={imageMobile}
            alt={imageAlt}
            fill
            priority
            unoptimized
            sizes="100vw"
            className={cn(heroImageClass, "md:hidden")}
            onLoad={markImageReady}
            onLoadingComplete={markImageReady}
            onError={markImageReady}
          />
          <Image
            src={imageTablet}
            alt={imageAlt}
            fill
            priority
            unoptimized
            sizes="100vw"
            className={cn(heroImageClass, "hidden md:block lg:hidden")}
            onLoad={markImageReady}
            onLoadingComplete={markImageReady}
            onError={markImageReady}
          />
          <Image
            src={imageDesktop}
            alt={imageAlt}
            fill
            priority
            unoptimized
            sizes="50vw"
            className={cn(heroImageClass, "hidden lg:block")}
            onLoad={markImageReady}
            onLoadingComplete={markImageReady}
            onError={markImageReady}
          />
        </div>

        <div
          className={cn(
            "home-main-hero__copy order-2 flex shrink-0 flex-col items-center justify-center px-6 py-6 max-lg:px-6 max-lg:pt-11 max-lg:pb-11 sm:px-10",
            "lg:order-1 lg:shrink lg:flex-none lg:px-14 lg:py-14 xl:px-20 xl:py-14"
          )}
        >
          <motion.div
            className="home-main-hero__copy-inner mx-auto w-full max-w-xl translate-x-0 text-center sm:max-w-2xl lg:max-w-2xl lg:translate-x-10 lg:px-2 lg:text-left xl:translate-x-12"
            initial={false}
            animate={showEntrance ? { opacity: 1, y: 0 } : { opacity: 1, y: 0 }}
            transition={{ duration: showEntrance ? 0.35 : 0, ease: EASE }}
          >
            {showEyebrowRow ? (
              <div className="mb-4 flex items-center justify-center gap-2 sm:mb-5 lg:justify-start">
                {showStars ? (
                  <div className="flex items-center gap-0.5" aria-hidden>
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star
                        key={index}
                        className="size-3 fill-pink-500 text-pink-500 sm:size-3.5"
                      />
                    ))}
                  </div>
                ) : null}
                <p className="font-header text-[10px] uppercase tracking-[0.16em] text-brand-black/55 sm:text-[11px]">
                  <span className="lg:hidden">{eyebrowMobile}</span>
                  <span className="hidden lg:inline">{eyebrow}</span>
                </p>
              </div>
            ) : null}

            <h1
              id="home-main-hero-heading"
              className="home-main-hero__title font-display text-[2.6rem] font-normal leading-[1.02] tracking-tight text-brand-black sm:text-[3.15rem] lg:text-left lg:text-[3.75rem] xl:text-[4.25rem]"
            >
              {title1}
              {title2 ? <span className="block">{title2}</span> : null}
            </h1>

            <div className="mx-auto mt-7 inline-flex w-full max-w-md flex-col items-center sm:mt-8 lg:mx-0 lg:w-fit lg:items-start">
              <Link
                href={ctaHref}
                className="font-header inline-flex min-h-12 w-full max-w-md items-center justify-center rounded-full bg-brand-black px-8 text-center text-sm uppercase tracking-[0.14em] text-brand-white sm:min-h-[3.25rem] sm:w-fit sm:max-w-none sm:px-16 sm:text-[13px]"
              >
                {ctaLabel}
              </Link>

              {subtitle ? (
                <p className="mt-4 text-center font-header text-xs text-brand-black/50 sm:text-sm">
                  {subtitle}
                </p>
              ) : null}
            </div>
          </motion.div>
        </div>
      </div>

      <div className="home-main-hero__press shrink-0 lg:relative lg:z-10">
        <PressLogoMarquee />
      </div>
    </section>
  );
}
