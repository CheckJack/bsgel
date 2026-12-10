"use client";

import { usePathname } from "next/navigation";
import { Navbar } from "./navbar";

export function ConditionalNavbar() {
  const pathname = usePathname();

  // Hide navbar on admin routes
  if (pathname?.startsWith("/admin")) {
    return null;
  }

  // Hero campaign preview — hero only (no shop chrome)
  if (pathname?.startsWith("/home-hero/preview")) {
    return null;
  }

  // Maintenance / coming soon — no promo, menu, search, or cart
  if (pathname === "/coming-soon") {
    return null;
  }

  return <Navbar />;
}

