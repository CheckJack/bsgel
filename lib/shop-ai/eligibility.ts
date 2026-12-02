import type { Catalogue, CatalogueProduct } from "@/lib/shop-ai/catalogue";
import { canPurchaseCategory, productTier } from "@/lib/shop-ai/catalogue/access";
import { SHOP_AI_SYSTEMS, type ShopAiSystem } from "@/lib/shop-ai/catalogue/search";
import type { ShopperProfile } from "@/lib/shop-ai/profile";
import type { ShopAiAccountBlock } from "@/lib/shop-ai/types";

function lockedRanges(profile: ShopperProfile, catalogue: Catalogue): string[] {
  return catalogue.professionalCategories
    .filter((c) => !canPurchaseCategory(c.id, profile.access))
    .map((c) => c.name);
}

function unlockedRanges(profile: ShopperProfile, catalogue: Catalogue): string[] {
  return catalogue.professionalCategories
    .filter((c) => canPurchaseCategory(c.id, profile.access))
    .map((c) => c.name);
}

function rangesOf(categoryIds: Set<string> | null, catalogue: Catalogue): string[] {
  if (!categoryIds) return [];
  return catalogue.professionalCategories.filter((c) => categoryIds.has(c.id)).map((c) => c.name);
}

function certificationsUnlocking(categoryId: string, catalogue: Catalogue): string[] {
  return catalogue.certifications.filter((c) => c.categoryIds.has(categoryId)).map((c) => c.name);
}

export function accountBlock(profile: ShopperProfile, catalogue: Catalogue): ShopAiAccountBlock {
  return {
    state: profile.state,
    certificationName: profile.certificationName,
    rejectionReason: profile.rejectionReason,
    rejectedAt: profile.rejectedAt?.toISOString() ?? null,
    locked: profile.state === "admin" ? [] : lockedRanges(profile, catalogue),
  };
}

const NEXT_STEPS: Record<ShopperProfile["state"], string[]> = {
  guest: [
    "Not signed in. Buying anything needs an account: sign in at /login or create one at /login?mode=register.",
    "Professionals choose 'Professional' when registering, pick their certification and upload their certificate; the team reviews it.",
    "No certificate yet? Bio Sculpture training leads to certification: /training.",
  ],
  customer: [
    "Signed in as a customer without a professional certification: retail ranges only.",
    "To unlock professional ranges, upload a professional certificate at /dashboard/account-status; the team reviews it.",
    "No certificate yet? Bio Sculpture training leads to certification: /training.",
  ],
  pending: [
    "Certificate submitted and under review by the Bio Sculpture team. Nothing else to do right now.",
    "Until it is approved, only retail ranges can be bought. Status is on /dashboard/account-status.",
    "If approved, exactly the ranges in certificationWouldUnlock open up — not necessarily everything.",
    "Never promise approval or a review time.",
  ],
  approved: [
    "Approved professional. Can buy the unlocked ranges listed.",
    "For ranges still locked, a different certification is needed (see which ones unlock them); it can be requested at /dashboard/account-status after the matching training (/training).",
  ],
  rejected: [
    "The last certificate was refused. Share the reason given, kindly and without blame.",
    "They can upload a new certificate at /dashboard/account-status. If the reason is unclear, they can message the team at /dashboard/messages.",
    "Until approved, only retail ranges can be bought.",
  ],
  admin: ["Admin account: can buy every range."],
};

/** What the model learns from get_my_account. */
export function describeAccount(profile: ShopperProfile, catalogue: Catalogue) {
  return {
    signedIn: profile.signedIn,
    status: profile.state,
    certification: profile.certificationName ?? undefined,
    rejectionReason: profile.state === "rejected" ? profile.rejectionReason ?? "No reason recorded." : undefined,
    rejectedOn: profile.rejectedAt?.toISOString().slice(0, 10),
    professionalRangesUnlocked: profile.state === "admin" ? "all" : unlockedRanges(profile, catalogue),
    professionalRangesLocked: profile.state === "admin" ? [] : lockedRanges(profile, catalogue),
    certificationWouldUnlock:
      profile.state === "pending" || profile.state === "rejected"
        ? rangesOf(profile.certificationCategoryIds, catalogue)
        : undefined,
    nextSteps: NEXT_STEPS[profile.state],
    note: "A status card with the right buttons is already shown to the user; don't repeat every detail.",
  };
}

type EligibilityReason =
  | "admin"
  | "retail"
  | "covered_by_certification"
  | "needs_sign_in"
  | "under_review"
  | "not_covered_by_certification"
  | "needs_certification";

function reasonFor(categoryId: string | null, profile: ShopperProfile, catalogue: Catalogue): EligibilityReason {
  if (profile.state === "admin") return "admin";
  if (!categoryId || catalogue.openCategoryIds.has(categoryId)) {
    return profile.signedIn ? "retail" : "needs_sign_in";
  }
  if (canPurchaseCategory(categoryId, profile.access)) return "covered_by_certification";
  if (profile.state === "pending") return "under_review";
  if (profile.state === "approved") return "not_covered_by_certification";
  return "needs_certification";
}

/** Can this shopper buy a product or a whole product line, and if not, what unlocks it. */
export function checkEligibility(
  target: { product?: CatalogueProduct | null; system?: ShopAiSystem | null },
  profile: ShopperProfile,
  catalogue: Catalogue
) {
  if (target.product) {
    const p = target.product;
    const reason = reasonFor(p.categoryId, profile, catalogue);
    return {
      subject: p.name,
      tier: productTier(p, catalogue),
      userCanBuy: reason === "admin" || reason === "retail" || reason === "covered_by_certification",
      reason,
      unlockedBy:
        p.categoryId && !catalogue.openCategoryIds.has(p.categoryId)
          ? certificationsUnlocking(p.categoryId, catalogue)
          : undefined,
    };
  }

  if (target.system) {
    const slugs = new Set<string>(SHOP_AI_SYSTEMS[target.system].categories);
    const categories = catalogue.professionalCategories.filter((c) => slugs.has(c.slug));
    if (!categories.length) {
      return {
        subject: target.system,
        tier: "retail",
        userCanBuy: profile.signedIn,
        reason: profile.state === "admin" ? "admin" : profile.signedIn ? "retail" : "needs_sign_in",
      };
    }
    return {
      subject: target.system,
      tier: "professional",
      ranges: categories.map((c) => {
        const reason = reasonFor(c.id, profile, catalogue);
        return {
          range: c.name,
          userCanBuy: reason === "admin" || reason === "covered_by_certification",
          reason,
          unlockedBy: certificationsUnlocking(c.id, catalogue),
        };
      }),
    };
  }

  return { error: "Give a product slug or a system." };
}

/** Public certification options, described by what each one unlocks. */
export function listCertifications(catalogue: Catalogue) {
  return {
    certifications: catalogue.certifications.map((c) => ({
      name: c.name,
      description: c.description ?? undefined,
      unlocks: catalogue.professionalCategories.filter((cat) => c.categoryIds.has(cat.id)).map((cat) => cat.name),
    })),
    retailRangesForEveryone: Array.from(
      new Set(
        catalogue.products
          .filter((p) => p.categoryId && catalogue.openCategoryIds.has(p.categoryId) && p.categoryName)
          .map((p) => p.categoryName!)
      )
    ),
    howToApply:
      "New professionals choose 'Professional' when registering (/login?mode=register), pick their certification and upload the certificate. Existing customers upload it at /dashboard/account-status. The Bio Sculpture team reviews every certificate.",
  };
}
