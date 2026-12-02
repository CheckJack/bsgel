/**
 * Server-only Performance integration config.
 * Client tags (NEXT_PUBLIC_GA_*) are not enough for reporting APIs.
 */

export type IntegrationId =
  | "ga4"
  | "search_console"
  | "google_ads"
  | "meta_ads"
  | "instagram"
  | "facebook"
  | "linkedin"
  | "tiktok";

export type IntegrationStatus = "connected" | "not_connected" | "misconfigured";

function env(name: string) {
  return (process.env[name] || "").trim();
}

/** Meta Graph token for organic IG/FB (falls back to Ads token). */
export function getMetaGraphAccessToken() {
  return env("META_GRAPH_ACCESS_TOKEN") || env("META_ADS_ACCESS_TOKEN");
}

/** Parse service account JSON from env (raw JSON or base64). */
export function getGoogleServiceAccount(): {
  client_email: string;
  private_key: string;
  project_id?: string;
} | null {
  const raw = env("GOOGLE_SERVICE_ACCOUNT_JSON");
  if (raw) {
    try {
      const decoded = raw.startsWith("{")
        ? raw
        : Buffer.from(raw, "base64").toString("utf8");
      const json = JSON.parse(decoded);
      if (json?.client_email && json?.private_key) {
        return {
          client_email: String(json.client_email),
          private_key: String(json.private_key).replace(/\\n/g, "\n"),
          project_id: json.project_id ? String(json.project_id) : undefined,
        };
      }
    } catch {
      /* fall through */
    }
  }

  const email = env("GOOGLE_SERVICE_ACCOUNT_EMAIL");
  const key = env("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY");
  if (email && key) {
    return {
      client_email: email,
      private_key: key.replace(/\\n/g, "\n"),
      project_id: env("GOOGLE_CLOUD_PROJECT_ID") || undefined,
    };
  }
  return null;
}

export function getGa4PropertyId() {
  // Numeric property id, e.g. 123456789 (not G-XXXXXXXX)
  return env("GA4_PROPERTY_ID").replace(/^properties\//, "");
}

export function getGscSiteUrl() {
  const site =
    env("GSC_SITE_URL") ||
    env("NEXT_PUBLIC_SITE_URL") ||
    env("NEXTAUTH_URL") ||
    "https://biosculpture.pt";
  const normalized = site.replace(/\/$/, "");
  // Search Console property URLs usually end with /
  return `${normalized}/`;
}

export function getGoogleAdsConfig() {
  return {
    customerId: env("GOOGLE_ADS_CUSTOMER_ID").replace(/-/g, ""),
    developerToken: env("GOOGLE_ADS_DEVELOPER_TOKEN"),
    clientId: env("GOOGLE_ADS_CLIENT_ID"),
    clientSecret: env("GOOGLE_ADS_CLIENT_SECRET"),
    refreshToken: env("GOOGLE_ADS_REFRESH_TOKEN"),
    loginCustomerId: env("GOOGLE_ADS_LOGIN_CUSTOMER_ID").replace(/-/g, "") || undefined,
  };
}

export function getMetaAdsConfig() {
  return {
    accessToken: env("META_ADS_ACCESS_TOKEN"),
    accountId: env("META_ADS_ACCOUNT_ID").replace(/^act_/, ""),
  };
}

export function getInstagramConfig() {
  return {
    accessToken: getMetaGraphAccessToken(),
    accountId: env("INSTAGRAM_BUSINESS_ACCOUNT_ID"),
  };
}

export function getFacebookPageConfig() {
  return {
    accessToken: getMetaGraphAccessToken(),
    pageId: env("FACEBOOK_PAGE_ID"),
  };
}

export function getLinkedInConfig() {
  return {
    accessToken: env("LINKEDIN_ACCESS_TOKEN"),
    organizationId: env("LINKEDIN_ORGANIZATION_ID"),
  };
}

export function getTikTokConfig() {
  return {
    accessToken: env("TIKTOK_ACCESS_TOKEN"),
    openId: env("TIKTOK_OPEN_ID") || undefined,
  };
}

export function integrationStatuses(): Array<{
  id: IntegrationId;
  name: string;
  status: IntegrationStatus;
  feeds: string[];
  missing: string[];
}> {
  const sa = getGoogleServiceAccount();
  const ga4Property = getGa4PropertyId();
  const gads = getGoogleAdsConfig();
  const meta = getMetaAdsConfig();
  const ig = getInstagramConfig();
  const fb = getFacebookPageConfig();
  const li = getLinkedInConfig();
  const tt = getTikTokConfig();

  const ga4Missing: string[] = [];
  if (!sa) ga4Missing.push("GOOGLE_SERVICE_ACCOUNT_JSON");
  if (!ga4Property) ga4Missing.push("GA4_PROPERTY_ID");

  const gscMissing: string[] = [];
  if (!sa) gscMissing.push("GOOGLE_SERVICE_ACCOUNT_JSON");
  // site URL always has a default

  const gadsMissing: string[] = [];
  // GOOGLE_ADS_DEVELOPER_TOKEN no longer required (sunset Sept 2026; Cloud project access).
  if (!gads.clientId) gadsMissing.push("GOOGLE_ADS_CLIENT_ID");
  if (!gads.clientSecret) gadsMissing.push("GOOGLE_ADS_CLIENT_SECRET");
  if (!gads.refreshToken) gadsMissing.push("GOOGLE_ADS_REFRESH_TOKEN");
  if (!gads.customerId) gadsMissing.push("GOOGLE_ADS_CUSTOMER_ID");

  const metaMissing: string[] = [];
  if (!meta.accessToken) metaMissing.push("META_ADS_ACCESS_TOKEN");
  if (!meta.accountId) metaMissing.push("META_ADS_ACCOUNT_ID");

  const igMissing: string[] = [];
  if (!ig.accessToken) {
    igMissing.push("META_GRAPH_ACCESS_TOKEN (or META_ADS_ACCESS_TOKEN)");
  }
  if (!ig.accountId) igMissing.push("INSTAGRAM_BUSINESS_ACCOUNT_ID");

  const fbMissing: string[] = [];
  if (!fb.accessToken) {
    fbMissing.push("META_GRAPH_ACCESS_TOKEN (or META_ADS_ACCESS_TOKEN)");
  }
  if (!fb.pageId) fbMissing.push("FACEBOOK_PAGE_ID");

  const liMissing: string[] = [];
  if (!li.accessToken) liMissing.push("LINKEDIN_ACCESS_TOKEN");
  if (!li.organizationId) liMissing.push("LINKEDIN_ORGANIZATION_ID");

  const ttMissing: string[] = [];
  if (!tt.accessToken) ttMissing.push("TIKTOK_ACCESS_TOKEN");

  return [
    {
      id: "ga4",
      name: "Google Analytics 4",
      status: ga4Missing.length === 0 ? "connected" : "not_connected",
      feeds: ["Traffic & SEO", "Overview", "Content"],
      missing: ga4Missing,
    },
    {
      id: "search_console",
      name: "Google Search Console",
      status: gscMissing.length === 0 ? "connected" : "not_connected",
      feeds: ["Traffic & SEO"],
      missing: gscMissing,
    },
    {
      id: "google_ads",
      name: "Google Ads",
      status: gadsMissing.length === 0 ? "connected" : "not_connected",
      feeds: ["Paid ads", "Overview"],
      missing: gadsMissing,
    },
    {
      id: "meta_ads",
      name: "Meta Ads",
      status: metaMissing.length === 0 ? "connected" : "not_connected",
      feeds: ["Paid ads", "Overview"],
      missing: metaMissing,
    },
    {
      id: "instagram",
      name: "Instagram",
      status: igMissing.length === 0 ? "connected" : "not_connected",
      feeds: ["Social"],
      missing: igMissing,
    },
    {
      id: "facebook",
      name: "Facebook Page",
      status: fbMissing.length === 0 ? "connected" : "not_connected",
      feeds: ["Social"],
      missing: fbMissing,
    },
    {
      id: "linkedin",
      name: "LinkedIn",
      status: liMissing.length === 0 ? "connected" : "not_connected",
      feeds: ["Social"],
      missing: liMissing,
    },
    {
      id: "tiktok",
      name: "TikTok",
      status: ttMissing.length === 0 ? "connected" : "not_connected",
      feeds: ["Social"],
      missing: ttMissing,
    },
  ];
}

export function toGa4Date(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function toUnixSeconds(d: Date) {
  return Math.floor(d.getTime() / 1000);
}
