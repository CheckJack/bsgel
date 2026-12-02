"use client";

import dynamic from "next/dynamic";
import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { canUseShopAi, isShopAiEnabledClient, isShopAiHiddenPath } from "@/lib/shop-ai/config";

// Loaded only after the gate passes, so people outside the audience never download the assistant.
const ShopAiAssistant = dynamic(() => import("@/components/shop-ai/shop-ai-assistant"), {
  ssr: false,
});

export function ShopAiGate() {
  const { data: session, status } = useSession();
  const pathname = usePathname();

  if (!isShopAiEnabledClient() || status === "loading") return null;
  const user = status === "authenticated" && session?.user?.id ? session.user : null;
  if (!canUseShopAi({ signedIn: !!user, role: user?.role })) return null;
  if (isShopAiHiddenPath(pathname)) return null;

  return (
    <ShopAiAssistant
      userId={user?.id ?? null}
      firstName={user?.name?.trim().split(/\s+/)[0] || null}
      isAdmin={user?.role === "ADMIN"}
    />
  );
}
