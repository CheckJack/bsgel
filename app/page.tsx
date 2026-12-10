import { HomePageClient } from "@/components/layout/home-page-client";
import { getPublishedHomeHero } from "@/lib/home-hero";

export const dynamic = "force-dynamic";

export default async function Home() {
  const hero = await getPublishedHomeHero();
  return <HomePageClient hero={hero} />;
}
