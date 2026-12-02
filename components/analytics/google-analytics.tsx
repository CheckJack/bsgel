"use client";

import { useEffect } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import {
  allowsAnalytics,
  allowsMarketing,
} from "@/lib/cookie-consent";

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() || "";
const GOOGLE_ADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID?.trim() || "";
const GOOGLE_ADS_PURCHASE_SEND_TO =
  process.env.NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_SEND_TO?.trim() || "";

const PRIMARY_TAG_ID = GA_MEASUREMENT_ID || GOOGLE_ADS_ID;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function pushConsentUpdate() {
  if (typeof window.gtag !== "function") return;

  const analyticsOk = allowsAnalytics();
  const marketingOk = allowsMarketing();

  window.gtag("consent", "update", {
    ad_storage: marketingOk ? "granted" : "denied",
    ad_user_data: marketingOk ? "granted" : "denied",
    ad_personalization: marketingOk ? "granted" : "denied",
    analytics_storage: analyticsOk ? "granted" : "denied",
  });
}

/**
 * Fires the Google Ads purchase conversion once per transaction.
 * Waits for marketing consent + gtag readiness (retries), and only
 * marks the event as sent after a successful gtag call.
 * Returns a cancel function for React effect cleanup.
 */
export function trackGoogleAdsPurchase(opts: {
  transactionId: string;
  value: number;
  currency?: string;
}): () => void {
  if (typeof window === "undefined") return () => {};
  if (!GOOGLE_ADS_PURCHASE_SEND_TO || !GOOGLE_ADS_ID) return () => {};
  if (!opts.transactionId) return () => {};

  const value = Number(opts.value);
  if (!Number.isFinite(value) || value < 0) return () => {};

  const storageKey = `gads_purchase_${opts.transactionId}`;
  try {
    if (sessionStorage.getItem(storageKey)) return () => {};
  } catch {
    /* ignore */
  }

  let cancelled = false;
  let attempts = 0;
  const maxAttempts = 60; // ~30s at 500ms
  let timer: number | undefined;

  const alreadySent = () => {
    try {
      return sessionStorage.getItem(storageKey) === "1";
    } catch {
      return false;
    }
  };

  const markSent = () => {
    try {
      sessionStorage.setItem(storageKey, "1");
    } catch {
      /* ignore */
    }
  };

  const trySend = () => {
    if (cancelled || alreadySent()) return;
    attempts += 1;

    if (!allowsMarketing() || typeof window.gtag !== "function") {
      if (attempts < maxAttempts) {
        timer = window.setTimeout(trySend, 500);
      }
      return;
    }

    pushConsentUpdate();
    window.gtag("config", GOOGLE_ADS_ID);
    window.gtag("event", "conversion", {
      send_to: GOOGLE_ADS_PURCHASE_SEND_TO,
      value,
      currency: opts.currency || "EUR",
      transaction_id: opts.transactionId,
    });
    markSent();
  };

  const onConsent = () => {
    if (cancelled || alreadySent()) return;
    attempts = Math.min(attempts, maxAttempts - 10);
    if (timer) window.clearTimeout(timer);
    trySend();
  };

  window.addEventListener("cookieConsentChanged", onConsent);
  trySend();

  return () => {
    cancelled = true;
    if (timer) window.clearTimeout(timer);
    window.removeEventListener("cookieConsentChanged", onConsent);
  };
}

export function GoogleAnalytics() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!PRIMARY_TAG_ID) return;
    if (pathname?.startsWith("/admin")) return;

    const sync = () => {
      pushConsentUpdate();

      if (allowsAnalytics() && GA_MEASUREMENT_ID) {
        const query = searchParams?.toString();
        const pagePath =
          pathname && query ? `${pathname}?${query}` : pathname || undefined;
        window.gtag?.("config", GA_MEASUREMENT_ID, {
          anonymize_ip: true,
          ...(pagePath ? { page_path: pagePath } : {}),
        });
      }

      if (allowsMarketing() && GOOGLE_ADS_ID) {
        window.gtag?.("config", GOOGLE_ADS_ID);
      }
    };

    sync();
    window.addEventListener("cookieConsentChanged", sync);
    return () => window.removeEventListener("cookieConsentChanged", sync);
  }, [pathname, searchParams]);

  if (!PRIMARY_TAG_ID) return null;
  if (pathname?.startsWith("/admin")) return null;

  const gaConfig = GA_MEASUREMENT_ID
    ? `gtag('config', '${GA_MEASUREMENT_ID}', { anonymize_ip: true });`
    : "";
  const adsConfig = GOOGLE_ADS_ID ? `gtag('config', '${GOOGLE_ADS_ID}');` : "";

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${PRIMARY_TAG_ID}`}
        strategy="afterInteractive"
      />
      <Script id="gtag-consent-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;

          gtag('consent', 'default', {
            ad_storage: 'denied',
            ad_user_data: 'denied',
            ad_personalization: 'denied',
            analytics_storage: 'denied',
            wait_for_update: 500
          });

          (function applyStoredConsent() {
            try {
              var row = document.cookie.split('; ').find(function (r) {
                return r.indexOf('bsg_cookie_consent=') === 0;
              });
              if (!row) return;
              var parsed = JSON.parse(decodeURIComponent(row.split('=').slice(1).join('=')));
              gtag('consent', 'update', {
                ad_storage: parsed.marketing ? 'granted' : 'denied',
                ad_user_data: parsed.marketing ? 'granted' : 'denied',
                ad_personalization: parsed.marketing ? 'granted' : 'denied',
                analytics_storage: parsed.analytics ? 'granted' : 'denied'
              });
            } catch (e) {}
          })();

          gtag('js', new Date());
          ${gaConfig}
          ${adsConfig}
        `}
      </Script>
    </>
  );
}
