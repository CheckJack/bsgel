import type { Metadata } from "next";
import {
  buildTrainingJsonLd,
  buildTrainingMetadata,
  getTrainingProgramForSeo,
} from "@/lib/seo/training-seo";
import TrainingProgramDetailClient from "./training-program-detail-client";

type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const program = await getTrainingProgramForSeo(id);
  if (!program || !program.isActive) {
    return {
      title: "Formação | Bio Sculpture",
      robots: { index: false },
    };
  }
  return buildTrainingMetadata(program);
}

export default async function TrainingProgramDetailPage({ params }: PageProps) {
  const { id } = await params;
  const program = await getTrainingProgramForSeo(id);
  const jsonLd =
    program && program.isActive ? buildTrainingJsonLd(program) : null;

  return (
    <>
      {jsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      ) : null}
      <TrainingProgramDetailClient />
    </>
  );
}
