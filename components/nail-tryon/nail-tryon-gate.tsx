"use client";

import dynamic from "next/dynamic";
import { useSession } from "next-auth/react";
import { canUseNailTryOn, isNailTryOnEnabledClient } from "@/lib/nail-tryon/config";
import type { NailTryOnProduct } from "@/components/nail-tryon/types";

// Loaded only after the gate passes, so people outside the audience never download the try-on.
const NailTryOnLauncher = dynamic(() => import("@/components/nail-tryon/nail-tryon-launcher"), {
  ssr: false,
});

export function NailTryOnGate({ product }: { product: NailTryOnProduct }) {
  const { data: session } = useSession();

  if (!isNailTryOnEnabledClient()) return null;
  if (
    !canUseNailTryOn({
      signedIn: !!session?.user?.id,
      role: session?.user?.role,
    })
  ) {
    return null;
  }
  if (!product.slug) return null;

  // Short public badge for everyone (no more admin-only testing label).
  return <NailTryOnLauncher product={product} isAdminPreview />;
}
