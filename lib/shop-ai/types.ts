/** Data contracts shared by the shop assistant API and UI. */

export type ShopAiProductCard = {
  id: string;
  slug: string;
  name: string;
  href: string;
  image: string | null;
  categoryName: string | null;
  /** Effective unit price (sale price when active). */
  price: number;
  /** Regular price, set only when the product is on sale. */
  compareAtPrice: number | null;
  sizeLabel: string | null;
  inStock: boolean;
  hemaFree: boolean;
  /** Retail = open to everyone; professional = needs an approved certification. */
  tier: "retail" | "professional";
  /** Whether the signed-in user may buy it right now. */
  canPurchase: boolean;
  toneSwatch: string | null;
};

export type ShopAiProductsBlock = {
  heading: string | null;
  items: ShopAiProductCard[];
  moreHref: string | null;
};

export type ShopAiStep = "searching" | "reading" | "preparing" | "checking";

export type ShopAiAccountState = "guest" | "customer" | "pending" | "approved" | "rejected" | "admin";

/** Status card built from account data on the server, never from model text. */
export type ShopAiAccountBlock = {
  state: ShopAiAccountState;
  certificationName: string | null;
  rejectionReason: string | null;
  rejectedAt: string | null;
  /** Professional ranges this shopper can't buy yet. */
  locked: string[];
};
