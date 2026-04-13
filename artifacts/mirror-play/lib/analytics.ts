export type MirrorPlayAnalyticsEvent =
  | "user_authenticated"
  | "demo_feedback_generated"
  | "onboarding_completed"
  | "paywall_viewed"
  | "paywall_plan_selected"
  | "paywall_purchase_intent"
  | "paywall_purchase_started"
  | "paywall_purchase_completed"
  | "paywall_purchase_cancelled"
  | "paywall_purchase_failed"
  | "paywall_restore_attempted"
  | "paywall_restore_completed"
  | "paywall_restore_failed"
  | "paywall_exited";

export type MirrorPlayAnalyticsPayload = Record<string, unknown>;

export async function trackAnalyticsEvent(
  event: MirrorPlayAnalyticsEvent,
  payload: MirrorPlayAnalyticsPayload = {},
): Promise<void> {
  // Stub implementation for instrumentation wiring.
  console.info(`[analytics] ${event}`, payload);
}
