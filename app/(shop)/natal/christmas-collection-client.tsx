"use client";

import Image from "next/image";
import { ProductCard } from "@/components/product/product-card";
import { useLanguage } from "@/contexts/language-context";
import { CHRISTMAS_HERO } from "@/lib/christmas-collection";
import { cn } from "@/lib/utils";

export type ChristmasProductCard = {
  id: string;
  slug?: string | null;
  name: string;
  price: string;
  salePrice?: string | null;
  image: string | null;
  images?: string[];
  featured?: boolean;
  outOfStock?: boolean;
  hemaFree?: boolean;
  rating?: number;
  reviewCount?: number;
};

type Props = {
  colours: ChristmasProductCard[];
  packs: ChristmasProductCard[];
};

function SectionHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <div className="mx-auto mb-10 max-w-3xl text-center md:mb-12">
      <h2 className="font-futura text-xl font-medium uppercase tracking-[0.02em] text-brand-black sm:text-2xl md:text-[1.75rem]">
        {title}
      </h2>
      <p className="mt-3 font-header text-sm leading-relaxed text-brand-black/60 sm:text-base">
        {subtitle}
      </p>
    </div>
  );
}

export function ChristmasCollectionClient({ colours, packs }: Props) {
  const { language } = useLanguage();
  const isEn = language === "en";

  const heroEyebrow = isEn ? "A WORLD OF WONDERS" : "UM MUNDO DE MARAVILHAS";
  const heroTitleLine1 = isEn ? "CHRISTMAS" : "COLEÇÃO";
  const heroTitleLine2 = isEn ? "COLLECTION" : "NATALÍCIA";
  const heroSub = isEn
    ? "Discover limited editions and Christmas promotions. Limited stock — shop now!"
    : "Descubra as edições limitadas e as promoções de Natal. Stock limitado, aproveite agora!";

  const coloursTitleLine1 = isEn ? "CHRISTMAS COLOURS" : "CORES NATALÍCIAS";
  const coloursTitleLine2 = isEn ? "UP TO 50%" : "ATÉ 50%";
  const coloursSub = isEn
    ? "Selected festive shades on promotion."
    : "Cores de festa selecionadas em promoção.";

  const packsTitle = isEn ? "CHRISTMAS PACKS" : "PACKS NATAL";
  const packsSub = isEn
    ? "Ready-to-gift packs with special prices for the season."
    : "Packs prontos a oferecer com preços especiais para a época.";

  return (
    <div className="bg-brand-white text-brand-black">
      {/* Hero — 280 / 320 / 360px */}
      <section className="relative isolate h-[280px] w-full overflow-hidden md:h-[320px] lg:h-[360px]">
        <Image
          src={CHRISTMAS_HERO.image}
          alt=""
          fill
          priority
          unoptimized
          className="object-cover object-center"
          sizes="100vw"
        />
        <div className="relative z-10 flex h-full flex-col items-center justify-center px-6 py-6 text-center">
          <p className="font-futura text-[11px] font-medium uppercase tracking-[0.22em] text-pink-900 sm:text-xs">
            {heroEyebrow}
          </p>
          <h1 className="mt-2 font-futura text-3xl font-medium uppercase leading-[1.05] tracking-[0.06em] text-pink-900 sm:mt-3 sm:text-4xl md:text-5xl">
            <span className="block">{heroTitleLine1}</span>
            <span className="block">{heroTitleLine2}</span>
          </h1>
          <p className="mt-3 max-w-[220px] font-futura text-sm leading-relaxed text-pink-900 sm:mt-4 sm:max-w-[260px] sm:text-base">
            {heroSub}
          </p>
        </div>
      </section>

      {/* Christmas colours */}
      <section className="px-4 pb-8 pt-14 sm:px-6 md:pb-10 md:pt-20 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto mb-10 text-center md:mb-12">
            <h2 className="font-futura text-xl font-medium uppercase leading-[1.2] tracking-[0.02em] text-brand-black sm:text-2xl md:text-[1.75rem]">
              {isEn ? (
                <>
                  <span className="block whitespace-nowrap md:inline">
                    {coloursTitleLine1}
                  </span>
                  <span className="block whitespace-nowrap md:ml-2 md:inline">
                    {coloursTitleLine2}
                  </span>
                </>
              ) : (
                <span className="whitespace-nowrap">
                  {coloursTitleLine1} {coloursTitleLine2}
                </span>
              )}
            </h2>
            <p className="mx-auto mt-3 max-w-[260px] font-header text-sm leading-relaxed text-brand-black/60 sm:max-w-[300px] sm:text-base">
              {coloursSub}
            </p>
          </div>
          <div
            className={cn(
              "grid grid-cols-2 justify-items-stretch gap-x-3 gap-y-8",
              "sm:gap-x-5 sm:gap-y-10",
              "md:grid-cols-3 md:gap-x-6 md:gap-y-12",
              "xl:grid-cols-4 xl:gap-x-8 xl:gap-y-14"
            )}
          >
            {colours.map((product, index) => (
              <ProductCard
                key={product.id}
                id={product.id}
                slug={product.slug}
                name={product.name}
                price={product.price}
                salePrice={product.salePrice}
                image={product.image}
                images={product.images}
                featured={product.featured}
                outOfStock={product.outOfStock}
                hemaFree={product.hemaFree}
                rating={product.rating}
                reviewCount={product.reviewCount}
                priority={index < 4}
                showNailTryOn
                mobileGallery
              />
            ))}
          </div>
        </div>
      </section>

      {/* Christmas packs + Mini Kit Experiência */}
      <section className="px-4 pb-14 pt-8 sm:px-6 md:pb-20 md:pt-10 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <SectionHeading title={packsTitle} subtitle={packsSub} />
          <div className="grid grid-cols-2 justify-items-stretch gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 md:gap-x-6 md:gap-y-12 lg:grid-cols-4 lg:gap-x-8 lg:gap-y-14">
            {packs.map((product, index) => (
              <ProductCard
                key={product.id}
                id={product.id}
                slug={product.slug}
                name={product.name}
                price={product.price}
                salePrice={product.salePrice}
                image={product.image}
                images={product.images}
                featured={product.featured}
                outOfStock={product.outOfStock}
                hemaFree={product.hemaFree}
                rating={product.rating}
                reviewCount={product.reviewCount}
                priority={index < 2}
                mobileGallery
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
