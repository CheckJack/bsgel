"use client";

import { usePathname } from "next/navigation";
import { Footer } from "./footer";

export function ConditionalFooter() {
  const pathname = usePathname();
  
  // Hide footer on admin routes
  if (pathname?.startsWith("/admin")) {
    return null;
  }

  if (pathname?.startsWith("/home-hero/preview")) {
    return null;
  }

  // Hide footer on dashboard/client panel routes
  if (pathname?.startsWith("/dashboard")) {
    return null;
  }
  
  // Hide footer on auth routes (login, register)
  if (pathname === "/login" || pathname === "/register") {
    return null;
  }

  // Maintenance / coming soon
  if (pathname === "/coming-soon") {
    return null;
  }
  
  // Hide footer on diagnosis page
  if (pathname === "/diagnosis") {
    return null;
  }

  // Full-screen map experience
  if (pathname === "/salons") {
    return null;
  }

  return <Footer />;
}

