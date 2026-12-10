import type { Metadata } from "next";
import {
  CHRISTMAS_COLOUR_SLUGS,
  CHRISTMAS_PACK_SLUGS,
} from "@/lib/christmas-collection";
import { getProductsBySlugs } from "@/lib/products/by-slugs";
import { ChristmasCollectionClient } from "./christmas-collection-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Coleção Natalícia | Bio Sculpture",
  description:
    "Descubra as edições limitadas e as promoções de Natal — cores natalícias até 50% e packs especiais.",
  robots: {
    index: true,
    follow: true,
  },
};

export default async function NatalPage() {
  const [colours, packs] = await Promise.all([
    getProductsBySlugs(CHRISTMAS_COLOUR_SLUGS, { fullGallery: true }),
    getProductsBySlugs(CHRISTMAS_PACK_SLUGS, { fullGallery: true }),
  ]);

  return <ChristmasCollectionClient colours={colours} packs={packs} />;
}
