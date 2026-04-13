import { ConversationStateSnapshot } from "./types";
import { getToneBucket } from "./emotion-ui";

export function getPulseSummary(state: ConversationStateSnapshot): string {
  switch (getToneBucket(state)) {
    case "open":
      return "They’re engaged and still open with you.";
    case "guarded":
      return "They’re listening, but protecting themselves.";
    case "strained":
      return "The conversation feels unstable.";
    case "escalated":
      return "Tension is rising fast.";
    case "repairing":
      return "The tone is starting to recover.";
    case "shut_down":
      return "They may be emotionally checking out.";
  }
}

export function getCoachingHint(
  state: ConversationStateSnapshot,
  trend?: { trustTrend: "up" | "down" | "flat"; warmthTrend: "up" | "down" | "flat" }
): string | undefined {
  if (trend && (trend.trustTrend === "up" || trend.warmthTrend === "up")) {
    return "That helped. Keep this tone.";
  }
  if (state.defensiveness > 68) return "Try reducing blame or pressure.";
  if (state.frustration > 70) return "A calmer tone will help more than more explanation.";
  if (state.trust < 35) return "Show understanding before making your point.";
  if (state.pressure > 75) return "This may feel overwhelming to them.";
  return undefined;
}
