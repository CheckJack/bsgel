import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCrmAdmin, backfillCrmPeopleFromUsers } from "@/lib/crm";

const DEFAULT_TAGS: Array<{ name: string; group: string; color: string }> = [
  { name: "Lisboa", group: "GEO", color: "#857D71" },
  { name: "Porto", group: "GEO", color: "#857D71" },
  { name: "Braga", group: "GEO", color: "#857D71" },
  { name: "Coimbra", group: "GEO", color: "#857D71" },
  { name: "Faro", group: "GEO", color: "#857D71" },
  { name: "Setúbal", group: "GEO", color: "#857D71" },
  { name: "Aveiro", group: "GEO", color: "#857D71" },
  { name: "Leiria", group: "GEO", color: "#857D71" },
  { name: "Viseu", group: "GEO", color: "#857D71" },
  { name: "Évora", group: "GEO", color: "#857D71" },
  { name: "Açores", group: "GEO", color: "#857D71" },
  { name: "Madeira", group: "GEO", color: "#857D71" },
  { name: "Técnica de unhas", group: "PROFESSION", color: "#9B6B5A" },
  { name: "Proprietária de salão", group: "PROFESSION", color: "#9B6B5A" },
  { name: "Trabalhadora independente", group: "PROFESSION", color: "#9B6B5A" },
  { name: "Formadora", group: "PROFESSION", color: "#9B6B5A" },
  { name: "Nail Artist", group: "PROFESSION", color: "#9B6B5A" },
  { name: "Interesse em Bio Gel", group: "INTEREST", color: "#6B7B5A" },
  { name: "Interesse em Verniz Gel", group: "INTEREST", color: "#6B7B5A" },
  { name: "Interesse em Formação", group: "INTEREST", color: "#6B7B5A" },
  { name: "Interesse em Kits", group: "INTEREST", color: "#6B7B5A" },
  { name: "Cliente VIP", group: "COMMERCIAL", color: "#8B5A6B" },
  { name: "Cliente frequente", group: "COMMERCIAL", color: "#8B5A6B" },
  { name: "Lead quente", group: "COMMERCIAL", color: "#8B5A6B" },
  { name: "Contactar por telefone", group: "RELATIONSHIP", color: "#5A6B8B" },
  { name: "Contactar por email", group: "RELATIONSHIP", color: "#5A6B8B" },
  { name: "Enviar catálogo", group: "RELATIONSHIP", color: "#5A6B8B" },
];

export async function POST() {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  try {
    let tagsCreated = 0;
    for (const t of DEFAULT_TAGS) {
      try {
        await db.crmTag.create({
          data: {
            name: t.name,
            group: t.group as any,
            color: t.color,
          },
        });
        tagsCreated += 1;
      } catch {
        // unique name — skip
      }
    }

    const people = await backfillCrmPeopleFromUsers();

    // Suggest GEO tags from district when person has none of that name
    const geoTags = await db.crmTag.findMany({ where: { group: "GEO" } });
    const tagByName = new Map(geoTags.map((t) => [t.name.toLowerCase(), t]));
    const peopleWithDistrict = await db.crmPerson.findMany({
      where: { district: { not: null } },
      select: { id: true, district: true, tags: { select: { tagId: true } } },
    });
    let geoLinked = 0;
    for (const p of peopleWithDistrict) {
      if (!p.district) continue;
      const tag = tagByName.get(p.district.toLowerCase());
      if (!tag) continue;
      if (p.tags.some((x) => x.tagId === tag.id)) continue;
      try {
        await db.crmTagOnPerson.create({
          data: { personId: p.id, tagId: tag.id },
        });
        geoLinked += 1;
      } catch {
        // ignore
      }
    }

    return NextResponse.json({ tagsCreated, people, geoLinked });
  } catch (e) {
    console.error("crm backfill", e);
    return NextResponse.json({ error: "Backfill failed" }, { status: 500 });
  }
}
