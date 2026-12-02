import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE } from "@/lib/seo/og-image";

const SITE_NAME = "Bio Sculpture";
const TITLE_MAX = 65;
const DESC_MAX = 160;

function truncate(text: string, max: number) {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= max) return cleaned;
  return `${cleaned.slice(0, max - 1).trim()}…`;
}

function stripHtml(html: string | null | undefined) {
  if (!html) return "";
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function getSiteOrigin() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXTAUTH_URL || "";
  return base.replace(/\/$/, "");
}

export function absoluteUrl(path: string) {
  const origin = getSiteOrigin();
  if (!origin) return path;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

export function buildProductMetadata(product: {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  image?: string | null;
  images?: string[];
}): Metadata {
  const title = truncate(`${product.name} | ${SITE_NAME}`, TITLE_MAX);
  // Prefix with product name so size variants sharing the same body copy
  // still get unique meta descriptions (GSC/Ahrefs duplicate-meta check).
  const body =
    stripHtml(product.description) ||
    `Compre na Bio Sculpture — produtos profissionais para unhas, salões e técnicas certificadas.`;
  const nameNorm = product.name.trim().toLowerCase();
  const bodyStartsWithName = body.toLowerCase().startsWith(nameNorm);
  const description = truncate(
    bodyStartsWithName ? body : `${product.name}. ${body}`,
    DESC_MAX
  );
  const canonicalPath = `/products/${encodeURIComponent(product.slug || product.id)}`;
  const canonical = absoluteUrl(canonicalPath);
  const ogImage = product.image || product.images?.[0] || DEFAULT_OG_IMAGE;
  const ogImageAbs = absoluteUrl(ogImage);

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: SITE_NAME,
      type: "website",
      images: [{ url: ogImageAbs, alt: product.name }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageAbs],
    },
  };
}

export function buildProductJsonLd(product: {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  price: unknown;
  salePrice?: unknown | null;
  image?: string | null;
  images?: string[];
  outOfStock?: boolean;
  rating?: number;
  reviewCount?: number;
  category?: { name: string } | null;
}) {
  const origin = getSiteOrigin() || "https://biosculpture.pt";
  const url = `${origin}/products/${encodeURIComponent(product.slug || product.id)}`;
  const images = [
    ...(product.image ? [absoluteUrl(product.image)] : []),
    ...((product.images || []).map((src) => absoluteUrl(src)) || []),
  ].filter(Boolean);
  const priceRaw = product.salePrice ?? product.price;
  const price =
    typeof priceRaw === "number"
      ? priceRaw.toFixed(2)
      : String(priceRaw ?? "").replace(",", ".");

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: stripHtml(product.description) || undefined,
    sku: product.id,
    url,
    image: images.length ? images : undefined,
    brand: {
      "@type": "Brand",
      name: SITE_NAME,
    },
    category: product.category?.name || undefined,
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "EUR",
      price: price || undefined,
      availability: product.outOfStock
        ? "https://schema.org/OutOfStock"
        : "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      // Google Merchant listings — return window matches /terms-and-returns (14 days).
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "PT",
        returnPolicyCategory:
          "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: 14,
        returnMethod: "https://schema.org/ReturnByMail",
        returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
        refundType: "https://schema.org/FullRefund",
        url: `${origin}/terms-and-returns`,
      },
      // Shipping zones match Admin → Shipping (Continental / Madeira / Açores).
      // Handling: up to 4 business days after payment (terms of sale).
      shippingDetails: [
        {
          "@type": "OfferShippingDetails",
          shippingDestination: {
            "@type": "DefinedRegion",
            addressCountry: "PT",
            name: "Portugal Continental",
            postalCodeRange: [
              {
                "@type": "PostalCodeRangeSpecification",
                postalCodeRangeBegin: "1000-000",
                postalCodeRangeEnd: "8999-999",
              },
            ],
          },
          shippingRate: {
            "@type": "MonetaryAmount",
            value: "7.35",
            currency: "EUR",
          },
          deliveryTime: {
            "@type": "ShippingDeliveryTime",
            handlingTime: {
              "@type": "QuantitativeValue",
              minValue: 1,
              maxValue: 4,
              unitCode: "DAY",
            },
            transitTime: {
              "@type": "QuantitativeValue",
              minValue: 1,
              maxValue: 3,
              unitCode: "DAY",
            },
          },
        },
        {
          "@type": "OfferShippingDetails",
          shippingDestination: {
            "@type": "DefinedRegion",
            addressCountry: "PT",
            name: "Madeira",
            postalCodeRange: [
              {
                "@type": "PostalCodeRangeSpecification",
                postalCodeRangeBegin: "9000-000",
                postalCodeRangeEnd: "9400-999",
              },
            ],
          },
          shippingRate: {
            "@type": "MonetaryAmount",
            value: "16.50",
            currency: "EUR",
          },
          deliveryTime: {
            "@type": "ShippingDeliveryTime",
            handlingTime: {
              "@type": "QuantitativeValue",
              minValue: 1,
              maxValue: 4,
              unitCode: "DAY",
            },
            transitTime: {
              "@type": "QuantitativeValue",
              minValue: 2,
              maxValue: 5,
              unitCode: "DAY",
            },
          },
        },
        {
          "@type": "OfferShippingDetails",
          shippingDestination: {
            "@type": "DefinedRegion",
            addressCountry: "PT",
            name: "Açores",
            postalCodeRange: [
              {
                "@type": "PostalCodeRangeSpecification",
                postalCodeRangeBegin: "9500-000",
                postalCodeRangeEnd: "9990-999",
              },
            ],
          },
          shippingRate: {
            "@type": "MonetaryAmount",
            value: "16.50",
            currency: "EUR",
          },
          deliveryTime: {
            "@type": "ShippingDeliveryTime",
            handlingTime: {
              "@type": "QuantitativeValue",
              minValue: 1,
              maxValue: 4,
              unitCode: "DAY",
            },
            transitTime: {
              "@type": "QuantitativeValue",
              minValue: 2,
              maxValue: 5,
              unitCode: "DAY",
            },
          },
        },
      ],
    },
  };

  if (product.reviewCount && product.reviewCount > 0 && product.rating) {
    jsonLd.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(product.rating).toFixed(1),
      reviewCount: product.reviewCount,
      bestRating: "5",
      worstRating: "1",
    };
  }

  return jsonLd;
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>
) {
  const origin = getSiteOrigin() || "https://biosculpture.pt";
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${origin}${item.path.startsWith("/") ? item.path : `/${item.path}`}`,
    })),
  };
}
