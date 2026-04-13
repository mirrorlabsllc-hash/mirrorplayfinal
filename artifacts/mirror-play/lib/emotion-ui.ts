import { ConversationStateSnapshot } from "./types";

export type ToneBucket =
  | "open"
  | "guarded"
  | "strained"
  | "escalated"
  | "repairing"
  | "shut_down";

export type StateTrend = "up" | "down" | "flat";

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

export function getSafetyScore(state: ConversationStateSnapshot) {
  return clamp(Math.round(state.trust * 0.6 + state.warmth * 0.4));
}

export function getTensionScore(state: ConversationStateSnapshot) {
  return clamp(
    Math.round(state.frustration * 0.4 + state.pressure * 0.35 + state.defensiveness * 0.25)
  );
}

export function getReceptivityScore(state: ConversationStateSnapshot) {
  return clamp(
    Math.round(state.openness * 0.5 + state.trust * 0.3 + state.warmth * 0.2)
  );
}

export function getShutdownRisk(state: ConversationStateSnapshot) {
  return clamp(
    Math.round(state.defensiveness * 0.4 + state.pressure * 0.35 + state.frustration * 0.25 - state.openness * 0.25)
  );
}

export function getToneBucket(state: ConversationStateSnapshot): ToneBucket {
  const { frustration, defensiveness, warmth, trust, openness, pressure } = state;

  if (openness < 30 && trust < 35 && defensiveness > 65) return "shut_down";
  if (warmth > 60 && trust > 60 && openness > 55 && frustration < 45) return "open";
  if (trust > 50 && warmth > 50 && frustration < 50 && defensiveness < 55) return "repairing";
  if (frustration > 70 || pressure > 75) return "escalated";
  if (defensiveness > 60 || trust < 40) return "guarded";

  return "strained";
}

export function getTrend(current: number, previous?: number): StateTrend {
  if (previous == null) return "flat";
  const delta = current - previous;
  if (delta >= 6) return "up";
  if (delta <= -6) return "down";
  return "flat";
}

export function getRepairOutcome(
  stateStart: ConversationStateSnapshot,
  stateEnd: ConversationStateSnapshot
) {
  const startSafety = getSafetyScore(stateStart);
  const endSafety = getSafetyScore(stateEnd);
  const startTension = getTensionScore(stateStart);
  const endTension = getTensionScore(stateEnd);

  const safetyGain = endSafety - startSafety;
  const tensionDrop = startTension - endTension;

  if (safetyGain >= 12 && tensionDrop >= 10) return "strong_repair";
  if (safetyGain >= 6 || tensionDrop >= 6) return "partial_repair";
  if (endTension > startTension + 10) return "damage";
  return "stalled";
}
