import { type BehaviorCategory, type BehaviorSignal, type TurnAnalysis } from "./behavior-taxonomy";

export interface SessionSkillProfile {
  tendencyTowardBlame: number;
  tendencyTowardShutdown: number;
  tendencyTowardRespectfulRepair: number;
  tendencyTowardOverExplaining: number;
  tendencyTowardEscalationUnderPressure: number;
}

export interface TurnSkillSignals {
  blame: number;
  shutdown: number;
  respectfulRepair: number;
  overExplaining: number;
  escalation: number;
  sampleSignalStrength: number;
}

const LOW_DEFAULT = 0.25;

const DECAY = 0.9;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function computeScore(value?: BehaviorSignal): number {
  if (!value) return 0;
  return clamp01(value.score / 6);
}

export function buildTurnSkillSignals(analysis: TurnAnalysis): TurnSkillSignals {
  const topNegativeByCategory = new Map<BehaviorCategory, number>(
    analysis.topNegative.map((entry) => [entry.category, entry.score]),
  );

  const blame = topNegativeByCategory.get("blame") ?? 0;
  const shutdown = topNegativeByCategory.get("shutdown") ?? 0;
  const escalation = Math.max(
    topNegativeByCategory.get("contempt") ?? 0,
    topNegativeByCategory.get("insult") ?? 0,
    topNegativeByCategory.get("threat") ?? 0,
    topNegativeByCategory.get("hostility") ?? 0,
  );
  const overExplaining = topNegativeByCategory.get("exaggeration_absolutes") ?? 0;
  const respectfulRepair =
    Math.max(
      ...analysis.topPositive
        .filter(
          (signal) =>
            signal.category === "repair_attempt" ||
            signal.category === "apology" ||
            signal.category === "ownership",
        )
        .map((entry) => entry.score),
      0,
    );

  const maxSignal = Math.max(
    analysis.signalIntensity,
    blame,
    shutdown,
    escalation,
    overExplaining,
    respectfulRepair,
  );

  return {
    blame,
    shutdown,
    respectfulRepair,
    overExplaining,
    escalation,
    sampleSignalStrength: maxSignal,
  };
}

export function decaySkillSignals(profile: SessionSkillProfile): SessionSkillProfile {
  return {
    tendencyTowardBlame: clamp01(profile.tendencyTowardBlame * DECAY),
    tendencyTowardShutdown: clamp01(profile.tendencyTowardShutdown * DECAY),
    tendencyTowardRespectfulRepair: clamp01(profile.tendencyTowardRespectfulRepair * DECAY),
    tendencyTowardOverExplaining: clamp01(profile.tendencyTowardOverExplaining * DECAY),
    tendencyTowardEscalationUnderPressure: clamp01(profile.tendencyTowardEscalationUnderPressure * DECAY),
  };
}

export function mergeTurnSignalsIntoProfile(
  base: SessionSkillProfile,
  signals: TurnSkillSignals,
): SessionSkillProfile {
  const withDecay = decaySkillSignals(base);
  const sampleWeight = clamp01(signals.sampleSignalStrength / 6);

  return {
    tendencyTowardBlame: clamp01(
      withDecay.tendencyTowardBlame + LOW_DEFAULT * computeScore({ category: "blame", score: signals.blame }),
    ),
    tendencyTowardShutdown: clamp01(
      withDecay.tendencyTowardShutdown +
        LOW_DEFAULT * computeScore({ category: "shutdown", score: signals.shutdown }),
    ),
    tendencyTowardRespectfulRepair: clamp01(
      withDecay.tendencyTowardRespectfulRepair +
        0.18 * computeScore({ category: "repair_attempt", score: signals.respectfulRepair }),
    ),
    tendencyTowardOverExplaining: clamp01(
      withDecay.tendencyTowardOverExplaining +
        LOW_DEFAULT * computeScore({ category: "exaggeration_absolutes", score: signals.overExplaining }),
    ),
    tendencyTowardEscalationUnderPressure: clamp01(
      withDecay.tendencyTowardEscalationUnderPressure +
        LOW_DEFAULT * computeScore({ category: "threat", score: signals.escalation }) +
        0.09 * sampleWeight,
    ),
  };
}

export function defaultSessionSkillProfile(): SessionSkillProfile {
  return {
    tendencyTowardBlame: 0.15,
    tendencyTowardShutdown: 0.15,
    tendencyTowardRespectfulRepair: 0.2,
    tendencyTowardOverExplaining: 0.15,
    tendencyTowardEscalationUnderPressure: 0.15,
  };
}
