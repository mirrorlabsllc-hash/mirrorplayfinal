import {
  analyzeMessageBehavior,
  type BehaviorCategory,
  type BehaviorScores,
  type TurnAnalysis,
  isNegativeCategory,
  isPositiveCategory,
} from "./behavior-taxonomy";
import {
  getScenarioBehaviorProfile,
  type ScenarioKind,
  type ScenarioProfile,
} from "./scenario-behavior-profiles";

export interface ConversationState {
  trust: number;
  defensiveness: number;
  openness: number;
  frustration: number;
  respect: number;
  patience: number;
  relationshipTrend: number;
  willingness_to_continue: number;
  felt_safety: number;
  rapport: number;
  power_tension: number;
}

export type { ScenarioKind };

type StateMetric =
  | "trust"
  | "defensiveness"
  | "openness"
  | "frustration"
  | "respect"
  | "patience"
  | "willingness_to_continue"
  | "felt_safety"
  | "rapport"
  | "power_tension";

type MetricDelta = Partial<Record<StateMetric, number>>;

const DEFAULT_INITIAL_STATE: ConversationState = {
  trust: 50,
  defensiveness: 35,
  openness: 45,
  frustration: 25,
  respect: 60,
  patience: 60,
  relationshipTrend: 0,
  willingness_to_continue: 55,
  felt_safety: 58,
  rapport: 55,
  power_tension: 35,
};

function clamp(value: number): number {
  return Math.max(0, Math.min(100, value));
}

function clampState(state: ConversationState): ConversationState {
  return {
    trust: clamp(state.trust),
    defensiveness: clamp(state.defensiveness),
    openness: clamp(state.openness),
    frustration: clamp(state.frustration),
    respect: clamp(state.respect),
    patience: clamp(state.patience),
    relationshipTrend: Math.max(-100, Math.min(100, state.relationshipTrend)),
    willingness_to_continue: clamp(state.willingness_to_continue),
    felt_safety: clamp(state.felt_safety),
    rapport: clamp(state.rapport),
    power_tension: clamp(state.power_tension),
  };
}

const EMPTY_IMPACT: MetricDelta = {
  trust: 0,
  defensiveness: 0,
  openness: 0,
  frustration: 0,
  respect: 0,
  patience: 0,
  willingness_to_continue: 0,
  felt_safety: 0,
  rapport: 0,
  power_tension: 0,
};

const NEGATIVE_IMPACTS: Partial<Record<BehaviorCategory, MetricDelta>> = {
  blame: {
    trust: -2.8,
    defensiveness: 3.0,
    openness: -1.2,
    frustration: 2.4,
    respect: -2.2,
    patience: -1.6,
    willingness_to_continue: -1.8,
    felt_safety: -1.8,
    rapport: -1.5,
    power_tension: 2.1,
  },
  accusation: {
    trust: -2.5,
    defensiveness: 2.6,
    openness: -1.5,
    frustration: 2.3,
    respect: -2.0,
    patience: -1.2,
    felt_safety: -2.1,
    power_tension: 1.9,
    rapport: -1.2,
    willingness_to_continue: -1.2,
  },
  contempt: {
    trust: -3.2,
    defensiveness: 3.4,
    openness: -2.1,
    frustration: 2.8,
    respect: -3.1,
    patience: -2.0,
    felt_safety: -2.7,
    power_tension: 2.8,
    rapport: -2.0,
    willingness_to_continue: -1.7,
  },
  insult: {
    trust: -2.4,
    defensiveness: 2.8,
    openness: -1.7,
    frustration: 2.2,
    respect: -2.2,
    patience: -1.5,
    felt_safety: -2.0,
    power_tension: 2.1,
    rapport: -1.8,
    willingness_to_continue: -1.3,
  },
  mockery: {
    trust: -2.0,
    defensiveness: 2.1,
    openness: -1.3,
    frustration: 1.8,
    respect: -2.0,
    patience: -1.1,
    power_tension: 1.5,
    rapport: -1.4,
  },
  sarcasm: {
    trust: -1.0,
    defensiveness: 1.6,
    openness: -0.8,
    frustration: 1.3,
    patience: -1.0,
    power_tension: 1.3,
    rapport: -0.9,
    felt_safety: -1.0,
    willingness_to_continue: -0.8,
  },
  dismissal: {
    trust: -1.2,
    defensiveness: 1.8,
    openness: -1.1,
    frustration: 1.5,
    patience: -1.4,
    felt_safety: -1.2,
    power_tension: 1.4,
  },
  invalidation: {
    trust: -1.8,
    defensiveness: 2.2,
    openness: -1.3,
    frustration: 1.7,
    respect: -1.2,
    felt_safety: -1.8,
    power_tension: 1.5,
    patience: -1.0,
  },
  defensiveness: {
    trust: -1.1,
    defensiveness: 1.4,
    frustration: 1.5,
    openness: -0.6,
    rapport: -1.0,
    power_tension: 1.1,
    patience: -1.0,
  },
  excuse_making: {
    trust: -1.6,
    defensiveness: 2.1,
    openness: -1.2,
    frustration: 1.8,
    patience: -1.2,
    felt_safety: -1.2,
  },
  minimization: {
    trust: -1.5,
    defensiveness: 1.6,
    openness: -1.4,
    respect: -1.2,
    felt_safety: -1.3,
    power_tension: 1.1,
    rapport: -0.9,
  },
  gaslighting_like_reframing: {
    trust: -2.4,
    defensiveness: 2.2,
    openness: -1.8,
    frustration: 2.1,
    respect: -2.0,
    felt_safety: -2.3,
    power_tension: 2.0,
    rapport: -1.8,
  },
  stonewalling: {
    trust: -1.5,
    defensiveness: 2.0,
    openness: -1.6,
    frustration: 1.2,
    patience: -1.0,
    willingness_to_continue: -1.8,
    felt_safety: -1.5,
    power_tension: 1.2,
    rapport: -1.0,
  },
  shutdown: {
    trust: -1.8,
    defensiveness: 0.9,
    openness: -2.1,
    willingness_to_continue: -2.4,
    patience: -1.0,
    felt_safety: -1.5,
    rapport: -1.0,
    power_tension: 1.1,
  },
  avoidance: {
    trust: -1.1,
    openness: -1.2,
    patience: -0.8,
    felt_safety: -1.0,
    power_tension: 1.0,
    rapport: -1.1,
    willingness_to_continue: -1.0,
  },
  passive_aggression: {
    trust: -1.6,
    defensiveness: 2.0,
    openness: -1.4,
    frustration: 1.7,
    power_tension: 1.5,
    patience: -1.3,
    rapport: -1.3,
  },
  guilt_tripping: {
    trust: -1.6,
    defensiveness: 1.8,
    openness: -1.0,
    respect: -1.3,
    felt_safety: -1.2,
    rapport: -1.4,
    power_tension: 1.3,
  },
  manipulation: {
    trust: -1.8,
    defensiveness: 1.9,
    openness: -1.3,
    frustration: 1.6,
    power_tension: 1.4,
    rapport: -1.4,
    felt_safety: -1.3,
  },
  pressure: {
    trust: -1.6,
    defensiveness: 1.8,
    frustration: 1.9,
    patience: -1.9,
    openness: -1.1,
    power_tension: 1.8,
    felt_safety: -1.4,
    willingness_to_continue: -1.3,
  },
  intimidation: {
    trust: -2.2,
    defensiveness: 2.8,
    frustration: 2.2,
    patience: -1.4,
    power_tension: 2.4,
    rapport: -2.0,
    felt_safety: -2.3,
  },
  threat: {
    trust: -2.6,
    defensiveness: 2.8,
    frustration: 2.1,
    power_tension: 2.4,
    felt_safety: -2.4,
    rapport: -1.8,
    patience: -1.3,
  },
  vulgarity: {
    trust: -2.4,
    respect: -2.7,
    defensiveness: 2.3,
    frustration: 1.8,
    power_tension: 2.1,
    felt_safety: -2.0,
    rapport: -1.7,
    patience: -1.2,
  },
  sexual_impropriety: {
    trust: -2.8,
    respect: -3.0,
    defensiveness: 2.9,
    frustration: 2.2,
    power_tension: 2.7,
    felt_safety: -2.9,
    rapport: -2.3,
    openness: -1.8,
    willingness_to_continue: -1.8,
  },
  disrespect: {
    trust: -1.8,
    defensiveness: 2.2,
    openness: -1.1,
    respect: -2.0,
    patience: -1.2,
    power_tension: 1.6,
    rapport: -1.6,
  },
  condescension: {
    trust: -1.5,
    defensiveness: 1.6,
    openness: -1.2,
    respect: -1.4,
    felt_safety: -1.2,
    rapport: -1.2,
    power_tension: 1.2,
  },
  hostility: {
    trust: -1.9,
    defensiveness: 2.1,
    frustration: 2.1,
    patience: -1.4,
    power_tension: 2.0,
    felt_safety: -1.7,
    openness: -1.3,
    rapport: -1.6,
  },
  impatience: {
    trust: -1.2,
    defensiveness: 1.4,
    patience: -1.7,
    openness: -0.9,
    power_tension: 1.2,
    rapport: -0.8,
    willingness_to_continue: -1.1,
  },
  controlling_language: {
    trust: -1.3,
    defensiveness: 1.8,
    openness: -1.0,
    patience: -1.1,
    power_tension: 1.4,
    felt_safety: -1.3,
  },
  exaggeration_absolutes: {
    trust: -1.0,
    defensiveness: 1.0,
    frustration: 1.1,
    openness: -0.7,
    power_tension: 0.9,
  },
  emotional_dumping: {
    trust: -1.1,
    defensiveness: 1.2,
    openness: -0.9,
    patience: -1.1,
    felt_safety: -1.0,
    rapport: -1.0,
    willingness_to_continue: -1.0,
    power_tension: 1.1,
  },
};

const POSITIVE_IMPACTS: Partial<Record<BehaviorCategory, MetricDelta>> = {
  accountability: {
    trust: 2.4,
    openness: 1.0,
    defensiveness: -1.0,
    frustration: -1.2,
    respect: 2.0,
    patience: 1.2,
    felt_safety: 1.4,
    rapport: 1.2,
    willingness_to_continue: 1.3,
    power_tension: -0.9,
  },
  apology: {
    trust: 2.2,
    openness: 1.2,
    defensiveness: -1.2,
    frustration: -1.5,
    respect: 1.8,
    patience: 1.1,
    felt_safety: 1.6,
    rapport: 1.5,
    willingness_to_continue: 1.4,
    power_tension: -1.1,
  },
  repair_attempt: {
    trust: 2.6,
    openness: 2.0,
    defensiveness: -1.6,
    frustration: -1.8,
    respect: 1.9,
    patience: 1.3,
    felt_safety: 1.8,
    rapport: 1.8,
    willingness_to_continue: 1.2,
    power_tension: -1.6,
  },
  validation: {
    trust: 1.6,
    openness: 1.8,
    patience: 1.0,
    respect: 1.4,
    felt_safety: 1.6,
    rapport: 1.4,
  },
  empathy: {
    trust: 1.8,
    openness: 1.4,
    defensiveness: -0.8,
    frustration: -1.0,
    respect: 1.8,
    patience: 1.0,
    felt_safety: 1.8,
    rapport: 1.8,
    power_tension: -1.1,
  },
  curiosity: {
    trust: 1.1,
    openness: 1.2,
    defensiveness: -0.8,
    patience: 0.9,
    willingness_to_continue: 0.8,
    rapport: 1.0,
  },
  reflective_listening: {
    trust: 1.4,
    openness: 1.2,
    defensiveness: -0.9,
    frustration: -0.8,
    respect: 1.5,
    patience: 0.8,
    rapport: 1.4,
  },
  clarification: {
    trust: 1.2,
    openness: 1.2,
    frustration: -0.8,
    patience: 1.0,
    rapport: 1.0,
    power_tension: -0.7,
  },
  calmness: {
    trust: 0.9,
    frustration: -1.2,
    defensiveness: -0.8,
    patience: 1.2,
    felt_safety: 1.2,
    openness: 1.0,
    power_tension: -1.1,
    rapport: 0.8,
  },
  tact: {
    trust: 1.0,
    openness: 1.0,
    respect: 1.1,
    patience: 1.0,
    rapport: 1.2,
    felt_safety: 0.9,
    power_tension: -0.8,
  },
  directness_respectful: {
    trust: 1.2,
    openness: 1.2,
    defensiveness: -0.6,
    respect: 1.4,
    patience: 0.7,
    rapport: 1.1,
  },
  collaboration: {
    trust: 1.6,
    openness: 1.8,
    defensiveness: -1.0,
    frustration: -1.1,
    respect: 1.6,
    patience: 1.1,
    rapport: 1.8,
    power_tension: -1.2,
    willingness_to_continue: 1.4,
    felt_safety: 1.3,
  },
  reassurance: {
    trust: 1.0,
    openness: 1.0,
    patience: 1.1,
    felt_safety: 1.2,
    rapport: 1.3,
  },
  encouragement: {
    trust: 0.8,
    openness: 0.8,
    patience: 1.2,
    rapport: 1.0,
    felt_safety: 0.8,
  },
  appreciation: {
    trust: 1.0,
    rapport: 1.2,
    respect: 1.1,
    openness: 0.7,
    felt_safety: 0.7,
  },
  gratitude: {
    trust: 1.0,
    rapport: 1.1,
    openness: 0.6,
    felt_safety: 0.9,
    willingness_to_continue: 0.5,
  },
  ownership: {
    trust: 1.3,
    defensiveness: -1.1,
    openness: 1.0,
    patience: 0.8,
    respect: 1.3,
    rapport: 1.1,
    power_tension: -0.8,
  },
  vulnerability: {
    trust: 1.1,
    openness: 1.2,
    defensiveness: -0.7,
    patience: 0.7,
    rapport: 1.0,
    felt_safety: 1.0,
    power_tension: -0.6,
  },
  honesty: {
    trust: 1.2,
    openness: 1.0,
    rapport: 1.1,
    respect: 1.0,
    patience: 0.8,
    felt_safety: 1.1,
  },
  emotional_regulation: {
    trust: 0.9,
    frustration: -1.3,
    defensiveness: -0.7,
    patience: 1.4,
    power_tension: -1.1,
    felt_safety: 1.2,
    openness: 0.7,
  },
  boundary_setting_respectful: {
    respect: 1.2,
    trust: 1.0,
    openness: 0.7,
    patience: 1.0,
    rapport: 0.9,
    power_tension: -0.7,
    felt_safety: 0.8,
  },
  de_escalation: {
    trust: 1.3,
    frustration: -1.4,
    defensiveness: -1.0,
    patience: 1.5,
    power_tension: -1.3,
    felt_safety: 1.4,
    rapport: 1.2,
    willingness_to_continue: 1.0,
  },
  problem_solving: {
    trust: 1.4,
    openness: 1.2,
    frustration: -1.0,
    patience: 1.0,
    rapport: 1.2,
    power_tension: -1.1,
    willingness_to_continue: 1.4,
  },
  patience: {
    patience: 1.6,
    defensiveness: -0.7,
    frustration: -1.0,
    trust: 0.6,
    power_tension: -0.9,
    rapport: 0.8,
  },
  compromise: {
    trust: 1.0,
    openness: 0.8,
    patience: 1.1,
    defensiveness: -0.8,
    rapport: 1.1,
    power_tension: -1.0,
  },
  perspective_taking: {
    trust: 1.3,
    openness: 1.1,
    respect: 1.1,
    rapport: 1.3,
    felt_safety: 1.1,
    patience: 0.7,
    power_tension: -0.9,
  },
  invitation_to_dialogue: {
    trust: 1.1,
    openness: 1.5,
    rapport: 1.2,
    willingness_to_continue: 1.1,
    patience: 0.8,
  },
  respect: {
    trust: 1.2,
    openness: 1.0,
    respect: 1.5,
    rapport: 1.2,
    felt_safety: 1.0,
  },
  professionalism: {
    trust: 1.0,
    openness: 0.7,
    respect: 1.2,
    patience: 0.9,
    rapport: 1.0,
    power_tension: -0.6,
  },
  consistency_follow_through: {
    trust: 1.3,
    respect: 1.4,
    patience: 1.1,
    rapport: 1.4,
    willingness_to_continue: 1.2,
  },
};

const DEFAULT_NEGATIVE_IMPACT: MetricDelta = {
  trust: -1.0,
  defensiveness: 1.2,
  openness: -0.6,
  frustration: 1.1,
  respect: -0.9,
  patience: -0.8,
  willingness_to_continue: -1.0,
  felt_safety: -0.9,
  rapport: -0.8,
  power_tension: 1.1,
};

const DEFAULT_POSITIVE_IMPACT: MetricDelta = {
  trust: 1.0,
  defensiveness: -0.7,
  openness: 0.7,
  frustration: -0.8,
  respect: 0.8,
  patience: 0.8,
  willingness_to_continue: 1.0,
  felt_safety: 0.8,
  rapport: 0.9,
  power_tension: -0.7,
};

function interpretForScenario(rawScores: BehaviorScores, scenarioKind: ScenarioKind): BehaviorScores {
  const profile = getScenarioBehaviorProfile(scenarioKind);
  const output = { ...rawScores } as BehaviorScores;

  for (const category of Object.keys(output) as BehaviorCategory[]) {
    const score = output[category] ?? 0;
    const sensitivity = profile.categorySensitivity[category] ?? 1;
    const signWeight = isNegativeCategory(category) ? profile.baseSensitivity : profile.positiveBias;
    output[category] = Math.max(0, Math.min(6, score * sensitivity * signWeight));
  }

  return output;
}

function impactForCategory(category: BehaviorCategory): MetricDelta {
  if (isNegativeCategory(category)) {
    return {
      ...DEFAULT_NEGATIVE_IMPACT,
      ...(NEGATIVE_IMPACTS[category] ?? {}),
    };
  }
  return {
    ...DEFAULT_POSITIVE_IMPACT,
    ...(POSITIVE_IMPACTS[category] ?? {}),
  };
}

function scenarioMetricWeight(profile: ScenarioProfile, metric: StateMetric): number {
  switch (metric) {
    case "trust":
      return (profile.values.accountability + profile.values.respect + profile.values.professionalism) / 3;
    case "defensiveness":
      return (2 + profile.values.directness + profile.values.professionalism) / 3;
    case "openness":
      return (profile.values.warmth + profile.values.collaboration + profile.values.directness) / 3;
    case "frustration":
      return (profile.values.directness + profile.values.professionalism + profile.values.accountability) / 3;
    case "respect":
      return (profile.values.respect + profile.values.professionalism + profile.values.warmth) / 3;
    case "patience":
      return (2 + profile.values.warmth + profile.values.directness) / 3;
    case "willingness_to_continue":
      return (profile.values.collaboration + profile.values.accountability + profile.values.warmth) / 3;
    case "felt_safety":
      return (profile.values.warmth + profile.values.respect + profile.values.accountability) / 3;
    case "rapport":
      return (profile.values.warmth + profile.values.collaboration + profile.values.respect) / 3;
    case "power_tension":
      return (profile.values.directness + profile.values.professionalism + 2) / 3;
    default:
      return 1;
  }
}

function applyBehaviorLayer(
  next: ConversationState,
  interpretedScores: BehaviorScores,
  scenarioKind: ScenarioKind,
): void {
  const dampen = 0.85;
  const profile = getScenarioBehaviorProfile(scenarioKind);

  for (const category of Object.keys(interpretedScores) as BehaviorCategory[]) {
    const score = interpretedScores[category] ?? 0;
    if (score <= 0) continue;

    const impact = impactForCategory(category);
    const scalar = score * dampen;

    for (const [metric, metricDelta] of Object.entries(impact) as [StateMetric, number][]) {
      if (metricDelta === 0) continue;
      const metricScale = scenarioMetricWeight(profile, metric);
      next[metric] += metricDelta * scalar * metricScale;
    }

    if (isNegativeCategory(category)) {
      next.power_tension += 0.3 * score * profile.baseSensitivity;
    }
  }

  if (scenarioKind === "boss" && interpretedScores.vulgarity > 0.5) {
    next.power_tension += 1.5 * interpretedScores.vulgarity;
    next.respect -= 1.8 * interpretedScores.vulgarity;
    next.felt_safety -= 0.9 * interpretedScores.vulgarity;
  }

  if (scenarioKind === "partner" && interpretedScores.boundary_setting_respectful > 0.5) {
    // boundaries are healthy but can add defensiveness in intimate relationships
    next.defensiveness += 1.0 * interpretedScores.boundary_setting_respectful;
    next.respect += 0.4 * interpretedScores.boundary_setting_respectful;
    next.rapport += 0.5 * interpretedScores.boundary_setting_respectful;
  }

  if (scenarioKind === "friend" && interpretedScores.accountability > 0.5) {
    next.rapport += 1.0 * interpretedScores.accountability;
    next.willingness_to_continue += 0.9 * interpretedScores.accountability;
  }

  if (scenarioKind === "parent" && interpretedScores.boundary_setting_respectful > 0.5) {
    next.defensiveness += 0.9 * interpretedScores.boundary_setting_respectful;
    next.respect -= 0.3 * interpretedScores.boundary_setting_respectful;
  }

  // message-level fatigue still applies across all scenarios
  if (profile.positiveBias > 0) {
    next.patience -= 0.2 * Math.max(0, 10 - profile.baseSensitivity * 2);
  }
}

function updateRelationshipTrend(next: ConversationState, previous: ConversationState): void {
  const trustDelta = next.trust - previous.trust;
  const opennessDelta = next.openness - previous.openness;
  const respectDelta = next.respect - previous.respect;
  const patienceDelta = next.patience - previous.patience;
  const defensivenessDelta = next.defensiveness - previous.defensiveness;
  const frustrationDelta = next.frustration - previous.frustration;
  const willingnessDelta = next.willingness_to_continue - previous.willingness_to_continue;
  const safetyDelta = next.felt_safety - previous.felt_safety;
  const rapportDelta = next.rapport - previous.rapport;
  const powerDelta = next.power_tension - previous.power_tension;

  const trendDelta =
    trustDelta * 0.9 +
    opennessDelta * 0.8 +
    respectDelta * 0.9 +
    patienceDelta * 0.5 +
    safetyDelta * 0.45 +
    rapportDelta * 0.4 +
    willingnessDelta * 0.4 -
    defensivenessDelta * 0.8 -
    frustrationDelta * 0.9 -
    Math.max(0, powerDelta);

  next.relationshipTrend = Math.max(-100, Math.min(100, previous.relationshipTrend + trendDelta));
}

export function createInitialState(): ConversationState {
  return { ...DEFAULT_INITIAL_STATE };
}

export function analyzeTurnBehavior(
  userMessage: string,
  scenarioKind: ScenarioKind = "general",
): TurnAnalysis {
  return analyzeMessageBehavior(userMessage, scenarioKind);
}

export function updateState(
  state: ConversationState,
  userMessage: string,
  scenarioKind: ScenarioKind = "general",
  turnAnalysis?: TurnAnalysis,
): ConversationState {
  const previous = { ...state };
  const message = userMessage ?? "";
  const analysis = turnAnalysis ?? analyzeMessageBehavior(message, scenarioKind);

  const interpreted = interpretForScenario(analysis.scores, scenarioKind);
  const next: ConversationState = { ...state };
  applyBehaviorLayer(next, interpreted, scenarioKind);

  if (message.length < 10) {
    next.patience -= 2.5;
    next.willingness_to_continue -= 1.2;
    next.patience = clamp(next.patience);
    next.willingness_to_continue = clamp(next.willingness_to_continue);
  }

  if (message.length > 350) {
    next.felt_safety -= 0.7;
    next.willingness_to_continue -= 0.8;
    next.patience += 0.8;
  }

  if (message.toLowerCase().includes("sorry") || message.toLowerCase().includes("i'm sorry")) {
    const bonus = 1.0;
    next.trust += bonus;
    next.rapport += bonus * 0.6;
    next.defensiveness -= bonus * 0.6;
    next.felt_safety += bonus * 0.6;
  }

  if (
    message.toLowerCase().includes("thank you") ||
    message.toLowerCase().includes("thank you") ||
    message.toLowerCase().includes("thanks")
  ) {
    next.rapport += 0.9;
    next.willingness_to_continue += 0.6;
    next.respect += 0.5;
  }

  updateRelationshipTrend(next, previous);

  return clampState(next);
}

export function getIntensityBand(state: ConversationState): string {
  const intensity = Math.round(
    state.frustration * 0.28 +
      state.defensiveness * 0.28 +
      state.power_tension * 0.22 +
      (100 - state.patience) * 0.1 +
      (100 - state.felt_safety) * 0.12,
  );
  if (intensity <= 30) return "calm";
  if (intensity <= 60) return "guarded";
  if (intensity <= 80) return "frustrated";
  return "upset";
}

export type { TurnAnalysis };
