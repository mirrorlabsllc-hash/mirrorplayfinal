import { getApiUrl } from "@/lib/query-client";
import { authHeaders } from "@/lib/supabase";
import type { GamificationProfile } from "@/lib/types";

export const FREE_FEED_VISIBLE_POSTS = 4;
export const FREE_TEASER_POSTS = 2;
export const FREE_FULL_REPLIES_VISIBLE = 1;

export interface CommunityCapabilities {
  canPost: boolean;
  canReply: boolean;
  canReact: boolean;
  canSave: boolean;
  canAccessRooms: boolean;
  canViewAiInsights: boolean;
}

type PreviewMode = "full" | "teaser" | "hidden";

export function buildCommunityCapabilities(isPremium = false): CommunityCapabilities {
  return {
    canPost: isPremium,
    canReply: isPremium,
    canReact: isPremium,
    canSave: isPremium,
    canAccessRooms: isPremium,
    canViewAiInsights: isPremium,
  };
}

export function postVisibilityState(
  index: number,
  capabilities: CommunityCapabilities,
): PreviewMode {
  if (capabilities.canReply) return "full";
  if (index < FREE_FEED_VISIBLE_POSTS) return "full";
  if (index < FREE_FEED_VISIBLE_POSTS + FREE_TEASER_POSTS) return "teaser";
  return "hidden";
}

export function visibleReplyCount(
  totalReplies: number,
  capabilities: CommunityCapabilities,
): number {
  if (capabilities.canReply) return totalReplies;
  return Math.min(totalReplies, FREE_FULL_REPLIES_VISIBLE);
}

export async function resolveCommunityCapabilitiesFromProfile(): Promise<CommunityCapabilities> {
  try {
    const baseUrl = getApiUrl();
    const res = await fetch(`${baseUrl}api/mirror-play/profile`, {
      headers: await authHeaders(),
    });

    if (!res.ok) {
      return buildCommunityCapabilities(false);
    }

    const profile = (await res.json()) as GamificationProfile;
    return buildCommunityCapabilities(Boolean(profile.isPremium));
  } catch {
    return buildCommunityCapabilities(false);
  }
}
