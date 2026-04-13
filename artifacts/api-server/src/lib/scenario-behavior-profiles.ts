import type { BehaviorCategory } from "./behavior-taxonomy";

export type ScenarioKind = "boss" | "partner" | "friend" | "parent" | "general";

export interface ReactionTraits {
  confrontational_tolerance: number;
  vulgarity_tolerance: number;
  warmth: number;
  rigidity: number;
  forgiveness: number;
  professionalism: number;
  emotional_reactivity: number;
}

export interface ScenarioProfile {
  kind: ScenarioKind;
  label: string;
  baseSensitivity: number;
  positiveBias: number;
  values: {
    respect: number;
    warmth: number;
    accountability: number;
    collaboration: number;
    directness: number;
    professionalism: number;
  };
  reactionTraits: ReactionTraits;
  categorySensitivity: Partial<Record<BehaviorCategory, number>>;
}

const SCENARIO_PROFILES: Record<ScenarioKind, ScenarioProfile> = {
  boss: {
    kind: "boss",
    label: "work context",
    baseSensitivity: 1.15,
    positiveBias: 0.9,
    values: {
      respect: 0.9,
      warmth: 0.6,
      accountability: 0.9,
      collaboration: 0.7,
      directness: 1.0,
      professionalism: 1.2,
    },
    reactionTraits: {
      confrontational_tolerance: 0.5,
      vulgarity_tolerance: 0.2,
      warmth: 0.45,
      rigidity: 0.75,
      forgiveness: 0.4,
      professionalism: 1.2,
      emotional_reactivity: 0.9,
    },
    categorySensitivity: {
      vulgarity: 1.8,
      sexual_impropriety: 2.2,
      contempt: 1.7,
      disrespect: 1.6,
      intimidation: 1.4,
      threat: 1.5,
      pressure: 1.2,
      shutdown: 0.7,
      boundary_setting_respectful: 0.8,
      accusation: 1.3,
      blame: 1.2,
      condescension: 1.2,
    },
  },
  partner: {
    kind: "partner",
    label: "relationship context",
    baseSensitivity: 1.05,
    positiveBias: 1.05,
    values: {
      respect: 0.85,
      warmth: 0.95,
      accountability: 1.05,
      collaboration: 1.1,
      directness: 0.95,
      professionalism: 0.7,
    },
    reactionTraits: {
      confrontational_tolerance: 0.85,
      vulgarity_tolerance: 0.3,
      warmth: 0.75,
      rigidity: 0.55,
      forgiveness: 0.65,
      professionalism: 0.7,
      emotional_reactivity: 0.72,
    },
    categorySensitivity: {
      vulgarity: 1.6,
      sexual_impropriety: 2.0,
      threat: 1.4,
      shutdown: 1.6,
      contempt: 1.2,
      boundary_setting_respectful: 0.95,
      blame: 1.1,
      guilt_tripping: 1.0,
    },
  },
  friend: {
    kind: "friend",
    label: "friend context",
    baseSensitivity: 0.85,
    positiveBias: 1.05,
    values: {
      respect: 0.75,
      warmth: 1.2,
      accountability: 0.95,
      collaboration: 1.0,
      directness: 0.9,
      professionalism: 0.5,
    },
    reactionTraits: {
      confrontational_tolerance: 0.75,
      vulgarity_tolerance: 0.45,
      warmth: 0.9,
      rigidity: 0.55,
      forgiveness: 0.7,
      professionalism: 0.5,
      emotional_reactivity: 0.78,
    },
    categorySensitivity: {
      vulgarity: 0.9,
      sexual_impropriety: 1.6,
      contempt: 0.95,
      disrespect: 0.9,
      pressure: 0.8,
      blame: 0.9,
      shutdown: 0.8,
    },
  },
  parent: {
    kind: "parent",
    label: "family context",
    baseSensitivity: 1.0,
    positiveBias: 0.95,
    values: {
      respect: 0.95,
      warmth: 0.75,
      accountability: 1.05,
      collaboration: 0.85,
      directness: 1.05,
      professionalism: 0.7,
    },
    reactionTraits: {
      confrontational_tolerance: 0.65,
      vulgarity_tolerance: 0.35,
      warmth: 0.55,
      rigidity: 0.7,
      forgiveness: 0.55,
      professionalism: 0.7,
      emotional_reactivity: 0.88,
    },
    categorySensitivity: {
      vulgarity: 1.5,
      sexual_impropriety: 1.6,
      threat: 1.3,
      condescension: 1.0,
      boundary_setting_respectful: 1.3,
      intimidation: 1.2,
      shutdown: 1.05,
      blame: 1.1,
    },
  },
  general: {
    kind: "general",
    label: "general context",
    baseSensitivity: 1.0,
    positiveBias: 1.0,
    values: {
      respect: 0.85,
      warmth: 0.85,
      accountability: 1.0,
      collaboration: 1.0,
      directness: 0.95,
      professionalism: 0.85,
    },
    reactionTraits: {
      confrontational_tolerance: 0.7,
      vulgarity_tolerance: 0.45,
      warmth: 0.8,
      rigidity: 0.6,
      forgiveness: 0.65,
      professionalism: 0.85,
      emotional_reactivity: 0.7,
    },
    categorySensitivity: {
      vulgarity: 1.2,
      sexual_impropriety: 1.5,
      contempt: 1.15,
      disrespect: 1.1,
      threat: 1.1,
      pressure: 0.95,
      shutdown: 1.0,
      boundary_setting_respectful: 1.0,
      blame: 1.05,
    },
  },
};

export function getScenarioBehaviorProfile(scenarioKind: ScenarioKind): ScenarioProfile {
  return SCENARIO_PROFILES[scenarioKind];
}
