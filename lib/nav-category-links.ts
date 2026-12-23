import { isNailTryOnEnabledClient } from "@/lib/nail-tryon/config";

type T = (key: string) => string;

export const MINI_KIT_PRODUCT_URL = "/products/mini-kit-experiencia-bio-sculpture-formacao";

export type NavMenuLink = {
  href: string;
  label: string;
  badge?: string;
  external?: boolean;
};

export type NavMenuColumn = {
  title: string;
  links: NavMenuLink[];
};

export type NavMenuFeature = {
  href: string;
  image: string;
  eyebrow: string;
  title: string;
  text: string;
  cta: string;
  /** Opens the nail try-on browse popup instead of navigating. */
  action?: "nail-tryon";
};

export type NavMenuGroup = {
  id: string;
  label: string;
  href: string;
  viewAllLabel: string;
  columns: NavMenuColumn[];
  feature: NavMenuFeature;
};

export function getNavMenuGroups(t: T): NavMenuGroup[] {
  const tryOnEnabled = isNailTryOnEnabledClient();

  return [
    {
      id: "offers",
      label: t("nav.menu.groups.offers"),
      href: "/promocoes",
      viewAllLabel: t("nav.menu.viewAll.offers"),
      columns: [
        {
          title: t("nav.menu.columns.offers"),
          links: [
            { href: "/natal", label: t("nav.menu.links.christmasCollection") },
            { href: "/promocoes", label: t("nav.shopMenu.promocoes") },
            { href: MINI_KIT_PRODUCT_URL, label: t("nav.menu.links.miniKit") },
          ],
        },
        {
          title: t("nav.menu.columns.discover"),
          links: [
            {
              href: "/products?sortBy=newest",
              label: t("nav.menu.links.newIn"),
              badge: t("nav.menu.badges.new"),
            },
            { href: "/products", label: t("nav.shopMenu.allProducts") },
          ],
        },
      ],
      feature: {
        href: "/natal",
        image: "/christmas/hero-desktop.jpg",
        eyebrow: t("nav.menu.features.christmas.eyebrow"),
        title: t("nav.menu.features.christmas.title"),
        text: t("nav.menu.features.christmas.text"),
        cta: t("nav.menu.features.christmas.cta"),
      },
    },
    {
      id: "colours",
      label: t("nav.menu.groups.colours"),
      href: "/colours",
      viewAllLabel: t("nav.menu.viewAll.colours"),
      columns: [
        {
          title: t("nav.menu.columns.byShade"),
          links: [
            { href: "/colours?tone=reds", label: t("nav.menu.shades.redsBrowns") },
            { href: "/colours?tone=pinks", label: t("nav.menu.shades.pinksPurples") },
            { href: "/colours?tone=nudes", label: t("nav.menu.shades.whitesNudes") },
            { href: "/colours?tone=oranges", label: t("nav.menu.shades.orangesYellows") },
            { href: "/colours?tone=blues-greens", label: t("nav.menu.shades.bluesGreens") },
            { href: "/colours?tone=brights", label: t("nav.menu.shades.brights") },
            { href: "/colours?tone=fluorescents", label: t("nav.menu.shades.fluorescents") },
            { href: "/colours?tone=greys-blacks", label: t("nav.menu.shades.greyBlack") },
          ],
        },
        {
          title: t("nav.menu.columns.byProduct"),
          links: [
            { href: "/colours?brand=evo", label: t("nav.shopMenu.evo") },
            { href: "/colours?brand=gemini", label: t("nav.shopMenu.gemini") },
            { href: "/colours?brand=biogel", label: t("nav.menu.links.bioGelColours") },
          ],
        },
      ],
      feature: tryOnEnabled
        ? {
            href: "/colours",
            image: "/Biogel Colours.webp",
            eyebrow: t("nav.menu.features.tryOn.eyebrow"),
            title: t("nav.menu.features.tryOn.title"),
            text: t("nav.menu.features.tryOn.text"),
            cta: t("nav.menu.features.tryOn.cta"),
            action: "nail-tryon",
          }
        : {
            href: "/colours",
            image: "/Biogel Colours.webp",
            eyebrow: t("nav.menu.features.colours.eyebrow"),
            title: t("nav.menu.features.colours.title"),
            text: t("nav.menu.features.colours.text"),
            cta: t("nav.menu.features.colours.cta"),
          },
    },
    {
      id: "gel",
      label: t("nav.menu.groups.gel"),
      href: "/builders",
      viewAllLabel: t("nav.menu.viewAll.gel"),
      columns: [
        {
          title: t("nav.menu.columns.prep"),
          links: [
            { href: "/bases", label: t("nav.shopMenu.bases") },
            { href: "/aderencia", label: t("nav.menu.links.aderencia") },
          ],
        },
        {
          title: t("nav.menu.columns.build"),
          links: [
            { href: "/builders", label: t("nav.shopMenu.builders") },
            { href: "/extensao", label: t("nav.shopMenu.extensao") },
            { href: "/tips", label: t("nav.menu.links.tipos") },
          ],
        },
        {
          title: t("nav.menu.columns.finish"),
          links: [
            { href: "/colours?brand=biogel", label: t("nav.menu.links.bioGelColours") },
            { href: "/colours?brand=evo", label: t("nav.menu.links.vernigel") },
          ],
        },
      ],
      feature: {
        href: "/builders",
        image: "/Bases.webp",
        eyebrow: t("nav.menu.features.builders.eyebrow"),
        title: t("nav.menu.features.builders.title"),
        text: t("nav.menu.features.builders.text"),
        cta: t("nav.menu.features.builders.cta"),
      },
    },
    {
      id: "care",
      label: t("nav.menu.groups.care"),
      href: "/ethos",
      viewAllLabel: t("nav.menu.viewAll.care"),
      columns: [
        {
          title: t("nav.menu.columns.nails"),
          links: [{ href: "/ethos", label: t("nav.shopMenu.ethos") }],
        },
        {
          title: t("nav.menu.columns.spa"),
          links: [{ href: "/spa", label: t("nav.menu.links.spaAll") }],
        },
      ],
      feature: {
        href: "/spa",
        image: "/SPA.webp",
        eyebrow: t("nav.menu.features.spa.eyebrow"),
        title: t("nav.menu.features.spa.title"),
        text: t("nav.menu.features.spa.text"),
        cta: t("nav.menu.features.spa.cta"),
      },
    },
    {
      id: "equipment",
      label: t("nav.menu.groups.equipment"),
      href: "/eletronicos",
      viewAllLabel: t("nav.menu.viewAll.equipment"),
      columns: [
        {
          title: t("nav.menu.columns.equipment"),
          links: [
            { href: "/eletronicos", label: t("nav.menu.links.lamps") },
            { href: "/pinceis", label: t("nav.shopMenu.pinceis") },
            { href: "/lima-buffs", label: t("nav.menu.links.limaBuffs") },
            { href: "/utensilios", label: t("nav.shopMenu.utensilios") },
          ],
        },
        {
          title: t("nav.menu.columns.consumables"),
          links: [
            { href: "/solventes", label: t("nav.shopMenu.solventes") },
            { href: "/softs", label: t("nav.shopMenu.softs") },
            { href: "/nail-art", label: t("nav.shopMenu.nailArt") },
          ],
        },
      ],
      feature: {
        href: "/eletronicos",
        image: "/Electronics.webp",
        eyebrow: t("nav.menu.features.lamps.eyebrow"),
        title: t("nav.menu.features.lamps.title"),
        text: t("nav.menu.features.lamps.text"),
        cta: t("nav.menu.features.lamps.cta"),
      },
    },
    {
      id: "training",
      label: t("nav.menu.groups.training"),
      href: "/training",
      viewAllLabel: t("nav.menu.viewAll.training"),
      columns: [
        {
          title: t("nav.menu.columns.training"),
          links: [
            { href: "/training", label: t("nav.menu.links.courses") },
            { href: MINI_KIT_PRODUCT_URL, label: t("nav.menu.links.miniKit") },
            {
              href: "/portal-formacao",
              label: t("nav.aboutMenu.trainingPortal"),
            },
          ],
        },
      ],
      feature: {
        href: "/training",
        image: "/Training_1.webp",
        eyebrow: t("nav.menu.features.training.eyebrow"),
        title: t("nav.menu.features.training.title"),
        text: t("nav.menu.features.training.text"),
        cta: t("nav.menu.features.training.cta"),
      },
    },
  ];
}

export function getNavQuickLinks(t: T): NavMenuLink[] {
  return [
    { href: "/promocoes", label: t("nav.shopMenu.promocoes") },
    { href: "/products?sortBy=newest", label: t("nav.menu.links.newIn") },
    { href: "/colours", label: t("nav.menu.groups.colours") },
  ];
}

export type NavLearnLink = {
  href: string;
  label: string;
  external?: boolean;
};

export function getNavLearnLinks(t: T): NavLearnLink[] {
  return [
    { href: "/about", label: t("nav.about") },
    { href: "/blog", label: t("nav.aboutMenu.blog") },
    { href: "/salons", label: t("nav.aboutMenu.findSalon") },
    { href: "/contact", label: t("nav.aboutMenu.contact") },
  ];
}
