import posthog from "posthog-js";

// ---------------------------------------------------------------------------
// Event name constants
// ---------------------------------------------------------------------------

export const AnalyticsEvent = {
  // Paywall funnel
  PAYWALL_VIEWED: "paywall_viewed",
  PAYWALL_CTA_CLICKED: "paywall_cta_clicked",
  PURCHASE_STARTED: "purchase_started",
  PURCHASE_SUCCESS: "purchase_success",
  PURCHASE_FAILED: "purchase_failed",
  RESTORE_CLICKED: "restore_clicked",
  RESTORE_SUCCESS: "restore_success",

  // Behaviour triggers
  META_TRIGGERED: "meta_triggered",
  META_LOCKED: "meta_locked",
  META_UNLOCKED: "meta_unlocked",
  FREE_LIMIT_HIT: "free_limit_hit",

  // Session quality
  SESSION_STARTED: "session_started",
  SESSION_COMPLETED: "session_completed",
  FEEDBACK_VIEWED: "feedback_viewed",
} as const;

export type AnalyticsEventName =
  (typeof AnalyticsEvent)[keyof typeof AnalyticsEvent];

// ---------------------------------------------------------------------------
// Initialisation
// ---------------------------------------------------------------------------

let initialized = false;

export function initAnalytics() {
  const key = import.meta.env.VITE_POSTHOG_KEY as string | undefined;

  if (key) {
    posthog.init(key, {
      api_host: (import.meta.env.VITE_POSTHOG_HOST as string) || "https://us.i.posthog.com",
      autocapture: false,
      capture_pageview: false,
      persistence: "localStorage",
    });
    initialized = true;
  }

  if (import.meta.env.DEV && !key) {
    console.info("[analytics] PostHog key not set — events will be logged to console only");
  }
}

// ---------------------------------------------------------------------------
// Core tracker
// ---------------------------------------------------------------------------

export function track(event: AnalyticsEventName, props?: Record<string, unknown>) {
  if (import.meta.env.DEV) {
    console.info(`[analytics] ${event}`, props ?? {});
  }

  if (initialized) {
    posthog.capture(event, props);
  }

  // Fire-and-forget push to backend analytics store
  fetch("/api/analytics/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, props: props ?? {} }),
  }).catch(() => {
    // Silently ignore — analytics should never block the UI
  });
}

// ---------------------------------------------------------------------------
// Identity helpers
// ---------------------------------------------------------------------------

export function identifyUser(userId: string, traits?: Record<string, unknown>) {
  if (import.meta.env.DEV) {
    console.info("[analytics] identify", userId, traits ?? {});
  }

  if (initialized) {
    posthog.identify(userId, traits);
  }
}

export function resetAnalytics() {
  if (initialized) {
    posthog.reset();
  }
}
