import type { Metadata } from "next";
import { Jost } from "next/font/google";
import { Suspense } from "react";
import { headers } from "next/headers";
import "./globals.css";
import { getMetadataForPath } from "@/lib/seo/metadata";
import { Providers } from "@/components/providers";
import { ConditionalNavbar } from "@/components/layout/conditional-navbar";
import { ConditionalFooter } from "@/components/layout/conditional-footer";
import { ChatWidget } from "@/components/chat/chat-widget";
import { AdminQuickMenu } from "@/components/admin/admin-quick-menu";
import { ShopAiGate } from "@/components/shop-ai/shop-ai-gate";
import { ReferralTracker } from "@/components/referral-tracker";
import { CookieConsentBanner } from "@/components/layout/cookie-consent-banner";
import { GoogleAnalytics } from "@/components/analytics/google-analytics";

// BIO Sculpture Brand Typography: Jost (Google Fonts alternative to Futura)
// Futura Md BT (Medium) equivalent: Jost Medium (500)
// Futura Lt BT (Light) equivalent: Jost Light (300)
const jost = Jost({ 
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-jost",
});

export async function generateMetadata(): Promise<Metadata> {
  const headersList = await headers();
  const pathname = headersList.get("x-pathname") || "/";
  const base = await getMetadataForPath(pathname);
  return {
    ...base,
    verification: {
      other: {
        "p:domain_verify": "2a6acc175ef0cbc832a78c94963eecb7",
      },
    },
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
        { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
        { url: "/favicon.png", type: "image/png" },
      ],
      apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
      shortcut: "/favicon.ico?v=2",
    },
  };
}

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
  themeColor: "#ffffff",
  interactiveWidget: "overlays-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt" suppressHydrationWarning className="ios-edge-to-edge">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <link
          rel="preload"
          href="/bio-sculpture-white-hires-loader.png"
          as="image"
          type="image/png"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                if (typeof window === 'undefined') return;

                function syncIosViewport() {
                  if (!window.matchMedia('(max-width: 1023px)').matches) return;
                  if (window.location.pathname === '/login' || window.location.pathname === '/register') return;
                  var vv = window.visualViewport;
                  var lvhHeight = 0;
                  var probe = document.createElement('div');
                  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;height:100lvh;top:0;left:0;width:0;';
                  document.documentElement.appendChild(probe);
                  lvhHeight = probe.offsetHeight;
                  probe.remove();
                  var h = Math.max(
                    window.innerHeight,
                    document.documentElement.clientHeight,
                    lvhHeight,
                    vv ? vv.height + (vv.offsetTop || 0) : 0
                  );
                  document.documentElement.style.setProperty('--ios-viewport-height', h + 'px');
                  document.documentElement.style.setProperty('--app-height', h + 'px');
                }

                syncIosViewport();
                window.addEventListener('resize', syncIosViewport, { passive: true });
                if (window.visualViewport && window.location.pathname !== '/login' && window.location.pathname !== '/register') {
                  window.visualViewport.addEventListener('resize', syncIosViewport, { passive: true });
                  window.visualViewport.addEventListener('scroll', syncIosViewport, { passive: true });
                }

                if (window.location.pathname === '/') {
                  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
                  // Only touch documentElement here — body is often still null in <head>.
                  // Touching body throws and skips the loader classes → white flash.
                  var root = document.documentElement;
                  root.style.backgroundColor = '#857D71';
                  root.classList.add('home-entry-loader-scroll-lock', 'home-entry-loader-active');
                  var themeMeta = document.querySelector('meta[name="theme-color"]');
                  if (themeMeta) themeMeta.setAttribute('content', '#857D71');
                  window.scrollTo(0, 0);
                  root.scrollTop = 0;
                  function paintBodyLoader() {
                    if (!document.body) return;
                    document.body.style.backgroundColor = '#857D71';
                    document.body.scrollTop = 0;
                  }
                  if (document.body) paintBodyLoader();
                  else document.addEventListener('DOMContentLoaded', paintBodyLoader, { once: true });
                }

                if (window.location.pathname === '/salons') {
                  document.documentElement.style.backgroundColor = '#ddd';
                }
              })();
            `,
          }}
        />
      </head>
      <body className={`${jost.variable} ios-edge-to-edge-body`}>
        <div className="ios-edge-bleed" aria-hidden />
        <Providers>
          <div className="mobile-app-shell">
            <Suspense fallback={null}>
              <ReferralTracker />
              <GoogleAnalytics />
            </Suspense>
            <ConditionalNavbar />
            <div className="app-scroll-root">
              <main className="min-h-screen min-h-[100svh] min-h-[100lvh] bg-white">{children}</main>
              <ConditionalFooter />
            </div>
            <ChatWidget />
            <AdminQuickMenu />
            <ShopAiGate />
            <CookieConsentBanner />
          </div>
        </Providers>
      </body>
    </html>
  );
}

