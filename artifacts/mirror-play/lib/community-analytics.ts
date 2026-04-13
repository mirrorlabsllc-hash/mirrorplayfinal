export type CommunityAnalyticsEvent =
  | "community_feed_viewed"
  | "community_locked_post_tapped"
  | "community_reply_gate_opened"
  | "community_post_gate_opened"
  | "community_room_gate_opened"
  | "community_upgrade_cta_clicked"
  | "community_upgrade_completed"
  | "community_thread_viewed"
  | "community_ai_insight_gate_opened";

export function trackCommunityEvent(event: CommunityAnalyticsEvent, payload: Record<string, unknown> = {}): void {
  // Placeholder for production analytics bridge (Segment/PostHog/Amplitude/etc.)
  if (__DEV__) {
    console.log(`[community-analytics] ${event}`, payload);
  }
}
