import { notFound } from "next/navigation";
import { HomeMainHero } from "@/components/layout/home-main-hero";
import { getHomeHeroByPreviewToken } from "@/lib/home-hero";

export const dynamic = "force-dynamic";

type Props = {
  params: { token: string };
  searchParams?: { embed?: string };
};

export default async function HomeHeroPreviewPage({ params, searchParams }: Props) {
  const hero = await getHomeHeroByPreviewToken(params.token);
  if (!hero) notFound();

  const embed = searchParams?.embed === "1";

  return (
    <div className="min-h-screen bg-brand-white">
      {!embed ? (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium uppercase tracking-wider text-amber-900">
          Hero preview — not live on the homepage
        </div>
      ) : null}
      <HomeMainHero content={hero} entryRevealed />
    </div>
  );
}
