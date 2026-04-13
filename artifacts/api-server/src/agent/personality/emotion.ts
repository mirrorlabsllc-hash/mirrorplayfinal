import { EmotionalState, EmotionalDelta, PersonalityProfile, TriggerType } from "./types";

export function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

function clampState(state: EmotionalState): EmotionalState {
  return {
    frustration: clamp(state.frustration),
    defensiveness: clamp(state.defensiveness),
    warmth: clamp(state.warmth),
    trust: clamp(state.trust),
    openness: clamp(state.openness),
    pressure: clamp(state.pressure),
  };
}

/**
 * Emotional inertia:
 * higher states decay more slowly.
 */
export function applyEmotionalDecay(state: EmotionalState): EmotionalState {
  const frustrationDecay =
    state.frustration >= 85 ? 1 :
      state.frustration >= 70 ? 1 :
        state.frustration >= 40 ? 2 : 3;

  const defensivenessDecay =
    state.defensiveness >= 85 ? 1 :
      state.defensiveness >= 70 ? 1 :
        state.defensiveness >= 40 ? 2 : 3;

  const pressureDecay =
    state.pressure >= 85 ? 1 :
      state.pressure >= 70 ? 1 :
        state.pressure >= 40 ? 2 : 3;

  return clampState({
    frustration: state.frustration - frustrationDecay,
    defensiveness: state.defensiveness - defensivenessDecay,
    warmth: state.warmth,
    trust: state.trust,
    openness: state.openness,
    pressure: state.pressure - pressureDecay,
  });
}

/**
 * Slight pull toward the personality baseline.
 * This is not a reset, just soft gravity.
 */
export function pullTowardBaseline(
  state: EmotionalState,
  baseline: EmotionalState,
  strength = 0.05,
): EmotionalState {
  const blend = (current: number, target: number) =>
    current + (target - current) * strength;

  return clampState({
    frustration: blend(state.frustration, baseline.frustration),
    defensiveness: blend(state.defensiveness, baseline.defensiveness),
    warmth: blend(state.warmth, baseline.warmth),
    trust: blend(state.trust, baseline.trust),
    openness: blend(state.openness, baseline.openness),
    pressure: blend(state.pressure, baseline.pressure),
  });
}

/**
 * Passive drift gives the emotional system a slight sense of breathing
 * even when there is no exact trigger phrase.
 */
export function applyPassiveDrift(state: EmotionalState): EmotionalState {
  return clampState({
    frustration: state.frustration,
    defensiveness: state.defensiveness,
    warmth:
      state.warmth +
      (state.frustration < 30 && state.pressure < 30 ? 1 : 0) -
      (state.frustration > 70 ? 1 : 0),
    trust:
      state.trust +
      (state.pressure < 30 && state.defensiveness < 30 ? 1 : 0) -
      (state.pressure > 70 ? 1 : 0),
    openness:
      state.openness +
      (state.trust > 60 ? 1 : 0) -
      (state.defensiveness > 65 ? 1 : 0),
    pressure: state.pressure,
  });
}

/**
 * Residue is short-term emotional carryover.
 * It makes recent intensity linger psychologically.
 */
export function updateResidue(state: EmotionalState, previousResidue: number): number {
  const intensity =
    (state.frustration + state.pressure + state.defensiveness) / 3;

  const next = previousResidue * 0.85 + intensity * 0.25;
  return clamp(next);
}

/**
 * Emotional resistance:
 * repair lands less when someone is defensive, frustrated, pressured,
 * and also when recent residue is high.
 */
export function getResistance(state: EmotionalState, residue = 0): number {
  const base =
    (state.defensiveness * 0.4 +
      state.frustration * 0.3 +
      state.pressure * 0.3) / 100;

  const residueEffect = (residue / 100) * 0.25;
  return clamp(base + residueEffect, 0, 0.95);
}

/**
 * Direction bias:
 * if negative states dominate, the system slightly prefers continued escalation.
 * if positive states dominate, the system slightly prefers continued repair.
 * residue reinforces the existing direction.
 */
export function getDirectionBias(state: EmotionalState, residue = 0): number {
  const negative = state.frustration + state.pressure + state.defensiveness;
  const positive = state.trust + state.warmth + state.openness;
  const trend = negative - positive;

  const base =
    trend >= 60 ? 1.15 :
      trend >= 20 ? 1.08 :
        trend <= -60 ? 0.85 :
          trend <= -20 ? 0.92 :
            1.0;

  const residuePush = 1 + (residue / 100) * 0.1;
  return base * residuePush;
}

function applyResistanceToAmount(amount: number, resistance: number): number {
  return amount * (1 - resistance);
}

function isPositiveRepairKey(key: keyof EmotionalState): boolean {
  return key === "trust" || key === "warmth" || key === "openness";
}

function isNegativeStateKey(key: keyof EmotionalState): boolean {
  return key === "frustration" || key === "defensiveness" || key === "pressure";
}

/**
 * Apply a single trigger delta with:
 * - personality escalation/recovery bias
 * - emotional resistance
 * - direction bias
 */
export function splitAndApplyBiasedDelta(
  state: EmotionalState,
  delta: EmotionalDelta,
  escalationBias: number,
  recoveryBias: number,
  residue = 0,
): EmotionalState {
  const next = { ...state };
  const resistance = getResistance(state, residue);
  const directionBias = getDirectionBias(state, residue);

  for (const key of Object.keys(delta) as (keyof EmotionalState)[]) {
    const rawAmount = delta[key] ?? 0;
    if (!rawAmount) continue;

    let adjusted = rawAmount;

    // 1. personality bias
    const multiplier = adjusted >= 0 ? escalationBias : recoveryBias;
    adjusted *= multiplier;

    // 2. resistance blocks repair more than escalation
    if (isPositiveRepairKey(key) && adjusted > 0) {
      adjusted = applyResistanceToAmount(adjusted, resistance);
    } else if (isNegativeStateKey(key) && adjusted < 0) {
      adjusted = -applyResistanceToAmount(Math.abs(adjusted), resistance);
    }

    // 3. direction bias
    if (directionBias > 1) {
      if (
        (isNegativeStateKey(key) && adjusted > 0) ||
        (isPositiveRepairKey(key) && adjusted < 0)
      ) {
        adjusted *= directionBias;
      } else {
        adjusted *= Math.max(0.85, 2 - directionBias);
      }
    } else if (directionBias < 1) {
      if (
        (isPositiveRepairKey(key) && adjusted > 0) ||
        (isNegativeStateKey(key) && adjusted < 0)
      ) {
        adjusted *= 1 + (1 - directionBias);
      } else {
        adjusted *= directionBias;
      }
    }

    next[key] = clamp(next[key] + adjusted);
  }

  return clampState(next);
}

/**
 * Full upgraded emotional engine:
 * 1. decay with inertia
 * 2. slight pull toward baseline
 * 3. passive drift
 * 4. trigger deltas with personality bias + resistance + direction bias
 * 5. update residue
 */
export function updateEmotionalState(
  current: EmotionalState,
  profile: PersonalityProfile,
  triggers: TriggerType[],
  previousResidue = 0,
): { emotion: EmotionalState; residue: number } {
  let next = applyEmotionalDecay(current);
  next = pullTowardBaseline(next, profile.baselineState, 0.05);
  next = applyPassiveDrift(next);

  for (const trigger of triggers) {
    const delta = profile.triggerResponse[trigger];
    if (!delta) continue;

    next = splitAndApplyBiasedDelta(
      next,
      delta,
      profile.escalationBias,
      profile.recoveryBias,
      previousResidue,
    );
  }

  next = clampState(next);
  const residue = updateResidue(next, previousResidue);

  return {
    emotion: next,
    residue,
  };
}