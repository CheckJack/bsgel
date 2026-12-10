/**
 * Hardcoded Christmas / Natal collection page config.
 * Route: /natal — intentionally not linked in site navigation.
 */

/** Gel colour skus for “Cores Natalícias”. */
export const CHRISTMAS_COLOUR_SLUGS = [
  "copy-of-no-137-embellished-onyx", // No.138 Melting Mercury
  "copy-of-no-220-shine-like-a-disco-ball", // No.222 Tinsel
  "copy-of-no-138-melting-mercury", // No.220 Shine Like A Disco Ball
  "no-282-poco-pop",
  "no-247-mermaids-tale",
  "no-106-duchess",
  "copy-of-no-128-princess", // No.137 Embellished Onyx
  "no-233-flirty",
  "no-251-angelic-statue",
  "copy-of-no-222-tinsel", // CGS239 Candy Crust (name still says No.222)
  "no-264-sapphire-song",
  "no-295-icebergs",
] as const;

export const CHRISTMAS_PACK_SLUGS = [
  "pack-natal-erica-top-coat-rose-quartz",
  "pack-natal-donna-top-coat-rose-quartz",
  "pack-natal-donna-verde",
  "mini-kit-experiencia-bio-sculpture-formacao",
] as const;

/** Single landscape creative for all breakpoints (1774×887). */
export const CHRISTMAS_HERO = {
  image: "/christmas/hero.png",
} as const;
