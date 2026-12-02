import mobileBasesHero from "../../../egw.png";
import mobileSoftsHero from "../../../egw1111.png";
import mobileBuildersHero from "../../../egwbfgngfn.png";
import mobilePromocoesHero from "../../../egwhfdswrs.png";
import mobileEletronicosHero from "../../../egwjgfkyfkgf.png";
import mobileUtensiliosHero from "../../../egw098.png";
import mobileSolventesHero from "../../../egw142.png";
import mobileNailArtHero from "../../../egw672.png";
import mobilePinceisHero from "../../../egw44.png";
import mobileLimaBuffsHero from "../../../egw77s.png";
import mobileTipsHero from "../../../egwhtykjrt.png";

export type ShopSectionConfig = {
  title?: string;
  titleKey?: string;
  hero: string;
  showcasingSection: string;
  mobileHero?: string;
  heroVideo?: string;
};

export const SHOP_SECTIONS: Record<string, ShopSectionConfig> = {
  bases: {
    title: "Bases",
    hero: "/bases-hero-custom.png",
    heroVideo: "/bases-hero.mp4",
    showcasingSection: "bases",
    mobileHero: mobileBasesHero.src,
  },
  builders: {
    titleKey: "nav.shopMenu.builders",
    hero: "/builders-hero-custom.png",
    heroVideo: "/RREHREHJTWQRQRQWRDAF7aS.mp4",
    showcasingSection: "builders",
    mobileHero: mobileBuildersHero.src,
  },
  softs: {
    title: "Softs",
    hero: "/softs-hero-custom.png",
    showcasingSection: "softs",
    mobileHero: mobileSoftsHero.src,
  },
  extensao: {
    title: "Extensão",
    hero: "/extensao-hero-custom.png",
    showcasingSection: "extensao",
    mobileHero: "/7s6rysrdtj.png",
  },
  eletronicos: {
    title: "Eletrónicos",
    hero: "/eletronicos-hero-custom.png",
    showcasingSection: "eletronicos",
    mobileHero: mobileEletronicosHero.src,
  },
  promocoes: {
    title: "Promoções",
    hero: "/promocoes-hero-custom.png",
    showcasingSection: "promocoes",
    mobileHero: mobilePromocoesHero.src,
  },
  solventes: {
    titleKey: "nav.shopMenu.solventes",
    hero: "/solventes-hero-custom.png",
    showcasingSection: "solventes",
    mobileHero: mobileSolventesHero.src,
  },
  "nail-art": {
    title: "Nail Art",
    hero: "/nail-art-hero-custom.png",
    showcasingSection: "nail-art",
    mobileHero: mobileNailArtHero.src,
  },
  tips: {
    title: "Tips",
    hero: "/tips-hero-custom.png",
    showcasingSection: "tips",
    mobileHero: mobileTipsHero.src,
  },
  utensilios: {
    title: "Utensílios",
    hero: "/utensilios-hero-custom.png",
    showcasingSection: "utensilios",
    mobileHero: mobileUtensiliosHero.src,
  },
  pinceis: {
    title: "Pincéis",
    hero: "/pinceis-hero-custom.png",
    showcasingSection: "pinceis",
    mobileHero: mobilePinceisHero.src,
  },
  "lima-buffs": {
    title: "Lima & Buffs",
    hero: "/lima-buffs-hero-custom.png",
    showcasingSection: "lima-buffs",
    mobileHero: mobileLimaBuffsHero.src,
  },
};

export const SECTIONS_WITH_HOME_BADGE = new Set(["bases", "builders"]);
