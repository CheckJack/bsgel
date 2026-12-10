import { z } from "zod";
import { db } from "@/lib/db";
import type { ShopAiViewer } from "@/lib/shop-ai/auth";
import type { Catalogue } from "@/lib/shop-ai/catalogue";
import { accessFor, type ShopperAccess } from "@/lib/shop-ai/catalogue/access";
import type { ShopAiAccountState } from "@/lib/shop-ai/types";
import {
  isCertificationApproved,
  isCertificationPending,
  isCertificationRejected,
} from "@/lib/certification-status";

export const shopAiViewAsSchema = z.object({
  state: z.enum(["guest", "customer", "pending", "approved", "rejected"]),
  certificationId: z.string().max(64).nullish(),
});
export type ShopAiViewAs = z.infer<typeof shopAiViewAsSchema>;

export type ShopperProfile = {
  state: ShopAiAccountState;
  signedIn: boolean;
  firstName: string | null;
  /** The certification this state is about: approved, under review, or refused. */
  certificationName: string | null;
  /** Categories that certification covers (once approved, for pending ones). */
  certificationCategoryIds: Set<string> | null;
  rejectionReason: string | null;
  rejectedAt: Date | null;
  access: ShopperAccess;
  /** True when an admin is previewing another kind of shopper. */
  simulated: boolean;
};

const SAMPLE_REJECTION = {
  pt: "O certificado enviado não está legível. Envie uma fotografia nítida do certificado completo, com o seu nome visível.",
  en: "The certificate you sent is not legible. Please upload a clear photo of the full certificate with your name visible.",
} as const;

function simulate(
  viewAs: ShopAiViewAs,
  viewer: ShopAiViewer,
  catalogue: Catalogue,
  language: "en" | "pt"
): ShopperProfile {
  const cert =
    catalogue.certifications.find((c) => c.id === viewAs.certificationId) ?? catalogue.certifications[0] ?? null;
  const base = {
    signedIn: viewAs.state !== "guest",
    firstName: viewAs.state === "guest" ? null : viewer.firstName,
    certificationName: null,
    certificationCategoryIds: null,
    rejectionReason: null,
    rejectedAt: null,
    access: accessFor(catalogue),
    simulated: true,
  };

  switch (viewAs.state) {
    case "guest":
    case "customer":
      return { ...base, state: viewAs.state };
    case "pending":
      return {
        ...base,
        state: "pending",
        certificationName: cert?.name ?? null,
        certificationCategoryIds: cert?.categoryIds ?? null,
      };
    case "approved":
      return {
        ...base,
        state: "approved",
        certificationName: cert?.name ?? null,
        certificationCategoryIds: cert?.categoryIds ?? null,
        access: accessFor(catalogue, cert?.categoryIds),
      };
    case "rejected":
      return {
        ...base,
        state: "rejected",
        certificationName: cert?.name ?? null,
        certificationCategoryIds: cert?.categoryIds ?? null,
        rejectionReason: SAMPLE_REJECTION[language],
        rejectedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      };
  }
}

/**
 * Who the assistant is talking to, resolved the same way as the account status
 * page (/api/users/profile). Admins may preview another shopper type; the
 * simulation never reads or changes anyone's real account.
 */
export async function resolveShopperProfile({
  viewer,
  viewAs,
  catalogue,
  language,
}: {
  viewer: ShopAiViewer;
  viewAs?: ShopAiViewAs | null;
  catalogue: Catalogue;
  language: "en" | "pt";
}): Promise<ShopperProfile> {
  if (viewAs && viewer.signedIn && viewer.role === "ADMIN") {
    return simulate(viewAs, viewer, catalogue, language);
  }

  const guest: ShopperProfile = {
    state: "guest",
    signedIn: false,
    firstName: null,
    certificationName: null,
    certificationCategoryIds: null,
    rejectionReason: null,
    rejectedAt: null,
    access: accessFor(catalogue),
    simulated: false,
  };
  if (!viewer.signedIn) return guest;

  const user = await db.user.findUnique({
    where: { id: viewer.userId },
    select: {
      role: true,
      certificateUrl: true,
      certificationStatus: true,
      certificationRejectionReason: true,
      certificationRejectedAt: true,
      certificationRejectedName: true,
      certification: {
        select: { name: true, isSystem: true, certificationCategories: { select: { categoryId: true } } },
      },
    },
  });
  if (!user) return guest;

  const base = { ...guest, signedIn: true, firstName: viewer.firstName };

  if (user.role === "ADMIN") return { ...base, state: "admin", access: { kind: "all" } };

  const isPending = isCertificationPending(user);
  const isApproved =
    isCertificationApproved(user) && !!user.certification && !user.certification.isSystem;
  const isRejected = isCertificationRejected(user);

  const certCategoryIds = user.certification
    ? new Set(user.certification.certificationCategories.map((cc) => cc.categoryId))
    : null;

  if (isPending) {
    return {
      ...base,
      state: "pending",
      certificationName: user.certification?.name ?? null,
      certificationCategoryIds: certCategoryIds,
    };
  }
  if (isApproved) {
    return {
      ...base,
      state: "approved",
      certificationName: user.certification!.name,
      certificationCategoryIds: certCategoryIds,
      access: accessFor(catalogue, certCategoryIds),
    };
  }
  if (isRejected) {
    const refused = catalogue.certifications.find((c) => c.name === user.certificationRejectedName);
    return {
      ...base,
      state: "rejected",
      certificationName: user.certificationRejectedName,
      certificationCategoryIds: refused?.categoryIds ?? null,
      rejectionReason: user.certificationRejectionReason,
      rejectedAt: user.certificationRejectedAt,
    };
  }
  return { ...base, state: "customer" };
}
