import {
  getTikTokConfig,
  toGa4Date,
} from "@/lib/performance/integrations/config";
import { withPerformanceCache } from "@/lib/performance/integrations/cache";
import type { SocialChannelSummary } from "@/lib/performance/integrations/instagram";

export async function fetchTikTok(
  _start: Date,
  _end: Date
): Promise<SocialChannelSummary> {
  const empty: SocialChannelSummary = {
    connected: false,
    channel: "TIKTOK",
    followers: null,
    reach: null,
    impressions: null,
    engagements: null,
    views: null,
  };

  const cfg = getTikTokConfig();
  if (!cfg.accessToken) return empty;

  const cacheKey = `tt:${cfg.openId || "me"}:${toGa4Date(_start)}:${toGa4Date(_end)}`;
  return withPerformanceCache(cacheKey, 3600, async () => {
    try {
      const url = new URL("https://open.tiktokapis.com/v2/user/info/");
      url.searchParams.set(
        "fields",
        "display_name,follower_count,likes_count,video_count"
      );

      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${cfg.accessToken}`,
        },
      });
      const json = (await res.json()) as {
        data?: {
          user?: {
            display_name?: string;
            follower_count?: number;
            likes_count?: number;
            video_count?: number;
          };
        };
        error?: { message?: string; code?: string };
      };

      if (!res.ok || json.error?.code) {
        return {
          ...empty,
          connected: true,
          error:
            json.error?.message ||
            `TikTok user info failed (${res.status})`,
        };
      }

      const user = json.data?.user;
      return {
        connected: true,
        channel: "TIKTOK",
        followers:
          user?.follower_count != null ? Number(user.follower_count) : null,
        reach: null,
        impressions: null,
        engagements:
          user?.likes_count != null ? Number(user.likes_count) : null,
        views: null,
        username: user?.display_name || null,
      };
    } catch (err) {
      console.error("[tiktok] failed:", err);
      return {
        ...empty,
        connected: true,
        error: err instanceof Error ? err.message : "TikTok request failed",
      };
    }
  });
}
