import { fetchInstagram } from "@/lib/performance/integrations/instagram";
import { fetchFacebookPage } from "@/lib/performance/integrations/facebook-page";
import { fetchLinkedIn } from "@/lib/performance/integrations/linkedin";
import { fetchTikTok } from "@/lib/performance/integrations/tiktok";
import { integrationStatuses } from "@/lib/performance/integrations/config";
import type { SocialChannelSummary } from "@/lib/performance/integrations/instagram";
import {
  PERFORMANCE_SOCIAL_API_CHANNELS,
  PERFORMANCE_SOCIAL_MANUAL_ONLY_CHANNELS,
} from "@/lib/performance/constants";

export type SocialPerformanceBundle = {
  instagram: SocialChannelSummary;
  facebook: SocialChannelSummary;
  linkedin: SocialChannelSummary;
  tiktok: SocialChannelSummary;
  byChannel: Record<string, SocialChannelSummary | null>;
  integrations: ReturnType<typeof integrationStatuses>;
};

export async function loadSocialPerformance(
  start: Date,
  end: Date
): Promise<SocialPerformanceBundle> {
  const [instagram, facebook, linkedin, tiktok] = await Promise.all([
    fetchInstagram(start, end),
    fetchFacebookPage(start, end),
    fetchLinkedIn(start, end),
    fetchTikTok(start, end),
  ]);

  const byChannel: Record<string, SocialChannelSummary | null> = {
    INSTAGRAM: instagram.connected ? instagram : null,
    FACEBOOK: facebook.connected ? facebook : null,
    LINKEDIN: linkedin.connected ? linkedin : null,
    TIKTOK: tiktok.connected ? tiktok : null,
  };
  for (const ch of PERFORMANCE_SOCIAL_MANUAL_ONLY_CHANNELS) {
    byChannel[ch] = null;
  }

  return {
    instagram,
    facebook,
    linkedin,
    tiktok,
    byChannel,
    integrations: integrationStatuses().filter((i) =>
      ["instagram", "facebook", "linkedin", "tiktok"].includes(i.id)
    ),
  };
}

export function mergeSocialTotals(
  live: SocialPerformanceBundle,
  manualTotals: Record<string, Record<string, number>>
): Record<
  string,
  {
    followers: number | null;
    reach: number | null;
    impressions: number | null;
    engagements: number | null;
    views: number | null;
    source: "api" | "manual" | "none";
  }
> {
  const channels = [
    ...PERFORMANCE_SOCIAL_API_CHANNELS,
    ...PERFORMANCE_SOCIAL_MANUAL_ONLY_CHANNELS,
  ];
  const out: Record<
    string,
    {
      followers: number | null;
      reach: number | null;
      impressions: number | null;
      engagements: number | null;
      views: number | null;
      source: "api" | "manual" | "none";
    }
  > = {};

  for (const ch of channels) {
    const api = live.byChannel[ch];
    const man = manualTotals[ch] || {};
    if (api?.connected && (api.followers != null || api.reach != null)) {
      out[ch] = {
        followers: api.followers,
        reach: api.reach,
        impressions: api.impressions,
        engagements: api.engagements,
        views: api.views,
        source: "api",
      };
    } else if (Object.keys(man).length > 0) {
      out[ch] = {
        followers: man.followers ?? null,
        reach: man.reach ?? null,
        impressions: man.impressions ?? null,
        engagements: man.engagements ?? null,
        views: man.views ?? null,
        source: "manual",
      };
    } else {
      out[ch] = {
        followers: null,
        reach: null,
        impressions: null,
        engagements: null,
        views: null,
        source: "none",
      };
    }
  }
  return out;
}
