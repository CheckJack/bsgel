import { db } from "@/lib/db";
import {
  DEFAULT_COLOUR_TONES,
  type ColourTone,
} from "@/lib/colour-tones";

function mapRow(row: {
  id: string;
  showcasingSection: string;
  labelPt: string;
  labelEn: string;
  swatch: string;
  sparkle: boolean;
  sortOrder: number;
  isActive: boolean;
}): ColourTone {
  const fallback = DEFAULT_COLOUR_TONES.find((t) => t.id === row.id);
  return {
    id: row.id,
    showcasingSection: row.showcasingSection,
    labelPt: row.labelPt,
    labelEn: row.labelEn,
    swatch: row.swatch,
    sparkle: row.sparkle,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    labelKey: fallback?.labelKey,
    href: fallback?.href,
  };
}

export async function listColourTones(opts?: {
  includeInactive?: boolean;
}): Promise<ColourTone[]> {
  try {
    const rows = await db.colourTone.findMany({
      where: opts?.includeInactive ? undefined : { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { labelPt: "asc" }],
    });
    if (rows.length === 0) {
      return DEFAULT_COLOUR_TONES.filter((t) => t.isActive !== false);
    }
    return rows.map(mapRow);
  } catch (error) {
    console.error("[colour-tones] list failed, using defaults:", error);
    return DEFAULT_COLOUR_TONES;
  }
}
