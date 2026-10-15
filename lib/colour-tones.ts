export type ColourTone = {
  id: string;
  labelKey?: string;
  labelPt: string;
  labelEn: string;
  href?: string;
  showcasingSection: string;
  swatch: string;
  sparkle?: boolean;
  sortOrder?: number;
  isActive?: boolean;
};

/** Fallback if DB is empty / unreachable — matches seeded defaults. */
export const DEFAULT_COLOUR_TONES: ColourTone[] = [
  {
    id: "reds",
    labelKey: "nav.shopMenu.redsBrowns",
    labelPt: "Vermelhos e Castanhos",
    labelEn: "Reds and Browns",
    href: "/colours/reds-browns",
    showcasingSection: "reds",
    swatch: "#8B1E1E",
    sortOrder: 10,
  },
  {
    id: "oranges",
    labelKey: "nav.shopMenu.orangesYellows",
    labelPt: "Laranjas e Amarelos",
    labelEn: "Oranges and Yellows",
    href: "/colours/oranges-yellows",
    showcasingSection: "oranges",
    swatch: "#E87A2E",
    sortOrder: 20,
  },
  {
    id: "brights",
    labelKey: "nav.shopMenu.brights",
    labelPt: "Brights",
    labelEn: "Brights",
    href: "/colours/brights",
    showcasingSection: "brights",
    swatch: "#FF3CAC",
    sparkle: true,
    sortOrder: 30,
  },
  {
    id: "fluorescents",
    labelKey: "nav.shopMenu.fluorescents",
    labelPt: "Fluorescentes",
    labelEn: "Fluorescents",
    href: "/colours/fluorescents",
    showcasingSection: "fluorescents",
    swatch: "#CCFF00",
    sortOrder: 40,
  },
  {
    id: "blues-greens",
    labelKey: "nav.shopMenu.bluesGreens",
    labelPt: "Azuis e Verdes",
    labelEn: "Blues and Greens",
    href: "/colours/blues-greens",
    showcasingSection: "blues-greens",
    swatch: "#2E6B8A",
    sortOrder: 50,
  },
  {
    id: "pinks",
    labelKey: "nav.shopMenu.pinksPurples",
    labelPt: "Rosas e Roxos",
    labelEn: "Pinks and Purples",
    href: "/colours/pinks-purples",
    showcasingSection: "pinks",
    swatch: "#D4568A",
    sortOrder: 60,
  },
  {
    id: "nudes",
    labelKey: "nav.shopMenu.whitesNudes",
    labelPt: "Brancos e Nudes",
    labelEn: "Whites and Nudes",
    href: "/colours/whites-nudes",
    showcasingSection: "nudes",
    swatch: "#E8D5C4",
    sortOrder: 70,
  },
];

/** @deprecated Prefer fetched tones; kept for fallbacks. */
export const COLOUR_TONES = DEFAULT_COLOUR_TONES;

export const COLOUR_TONE_SECTIONS = DEFAULT_COLOUR_TONES.map((tone) => tone.showcasingSection);

export function getColourToneLabel(
  tone: Pick<ColourTone, "labelPt" | "labelEn" | "labelKey">,
  language: string,
  t?: (key: string) => string
): string {
  if (tone.labelKey && t) {
    const translated = t(tone.labelKey);
    if (translated && translated !== tone.labelKey) return translated;
  }
  return language === "en" ? tone.labelEn : tone.labelPt;
}

export function getColourToneForProduct(
  showcasingSections: string[] | undefined,
  tones: ColourTone[] = DEFAULT_COLOUR_TONES
) {
  if (!showcasingSections?.length) return undefined;
  return tones.find((tone) => showcasingSections.includes(tone.showcasingSection));
}

export function getColourToneById(id: string, tones: ColourTone[] = DEFAULT_COLOUR_TONES) {
  return tones.find((tone) => tone.id === id);
}

export function colourToneSections(tones: ColourTone[]): string[] {
  return tones.map((tone) => tone.showcasingSection);
}

const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidToneSwatch(swatch: string): boolean {
  return HEX_RE.test(swatch.trim());
}

export function isValidToneSlug(id: string): boolean {
  return SLUG_RE.test(id.trim());
}

export function normalizeToneSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}
