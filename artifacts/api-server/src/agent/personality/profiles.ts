import { PersonalityProfile, PersonalityType } from "./types";

export const defensiveProfile: PersonalityProfile = {
  id: "defensive",
  label: "Defensive",
  description:
    "Protects self quickly, sensitive to blame, pushes back when feeling criticized, and does not trust repair instantly.",
  baselineState: {
    frustration: 20,
    defensiveness: 35,
    warmth: 45,
    trust: 40,
    openness: 35,
    pressure: 20,
  },
  escalationBias: 1.2,
  recoveryBias: 0.75,
  triggerResponse: {
    blame: { defensiveness: 22, frustration: 13, trust: -10 },
    criticism: { defensiveness: 18, frustration: 11, openness: -10, warmth: -3 },
    pressure: { pressure: 11, defensiveness: 9, trust: -6 },
    vulnerability: { warmth: 4, trust: 5, defensiveness: -5 },
    apology: { defensiveness: -8, warmth: 6, trust: 8 },
    empathy: { trust: 7, warmth: 5, defensiveness: -4 },
    reassurance: { trust: 7, warmth: 5, pressure: -4 },
    rejection: { frustration: 13, trust: -11, defensiveness: 10 },
    disrespect: { frustration: 19, defensiveness: 21, warmth: -10, openness: -4 },
    affection: { warmth: 7, trust: 5, pressure: -3 },
    control: { pressure: 13, defensiveness: 15, trust: -7 },
    dismissal: { frustration: 16, trust: -14, openness: -10 },
  },
};

export const avoidantProfile: PersonalityProfile = {
  id: "avoidant",
  label: "Avoidant",
  description:
    "Avoids emotional intensity, withdraws under pressure, resists emotional exposure, and becomes less available rather than openly confrontational.",
  baselineState: {
    frustration: 10,
    defensiveness: 20,
    warmth: 35,
    trust: 45,
    openness: 25,
    pressure: 25,
  },
  escalationBias: 1.0,
  recoveryBias: 0.82,
  triggerResponse: {
    blame: { pressure: 18, openness: -16, warmth: -6, trust: -4 },
    criticism: { pressure: 16, openness: -13, trust: -6, warmth: -3 },
    pressure: { pressure: 22, openness: -16, warmth: -5 },
    vulnerability: { pressure: 10, warmth: 2, openness: -6 },
    apology: { pressure: -5, warmth: 3, trust: 4 },
    empathy: { pressure: -6, trust: 5, openness: 4 },
    reassurance: { pressure: -8, trust: 6, openness: 5 },
    rejection: { pressure: 11, trust: -9, openness: -8, warmth: -4 },
    disrespect: { pressure: 15, warmth: -8, trust: -8, openness: -5 },
    affection: { warmth: 5, trust: 5, pressure: 2 },
    control: { pressure: 22, openness: -14, trust: -8 },
    dismissal: { trust: -11, openness: -10, warmth: -7 },
  },
};

export const aggressiveProfile: PersonalityProfile = {
  id: "aggressive",
  label: "Aggressive",
  description:
    "Confrontational, reactive, direct, quick to challenge, and slow to soften once activated.",
  baselineState: {
    frustration: 30,
    defensiveness: 30,
    warmth: 20,
    trust: 35,
    openness: 25,
    pressure: 15,
  },
  escalationBias: 1.35,
  recoveryBias: 0.65,
  triggerResponse: {
    blame: { frustration: 21, defensiveness: 16, trust: -8 },
    criticism: { frustration: 19, defensiveness: 14, warmth: -6, openness: -3 },
    pressure: { frustration: 13, pressure: 9, defensiveness: 10 },
    vulnerability: { warmth: 2, openness: 2, frustration: -2 },
    apology: { frustration: -5, trust: 4, defensiveness: -3 },
    empathy: { frustration: -3, warmth: 3, trust: 3 },
    reassurance: { trust: 4, pressure: -4, warmth: 3 },
    rejection: { frustration: 17, trust: -10, defensiveness: 12, openness: -4 },
    disrespect: { frustration: 26, defensiveness: 20, warmth: -14, openness: -6 },
    affection: { warmth: 6, trust: 4, frustration: -3 },
    control: { frustration: 18, pressure: 12, defensiveness: 12 },
    dismissal: { frustration: 19, trust: -11, warmth: -8, openness: -4 },
  },
};

export const emotionallyIntelligentProfile: PersonalityProfile = {
  id: "emotionally_intelligent",
  label: "Emotionally Intelligent",
  description:
    "Grounded, emotionally aware, responsive without being robotic, but still human enough to have limits and accumulate strain.",
  baselineState: {
    frustration: 10,
    defensiveness: 10,
    warmth: 65,
    trust: 60,
    openness: 70,
    pressure: 10,
  },
  escalationBias: 0.75,
  recoveryBias: 1.1,
  triggerResponse: {
    blame: { frustration: 6, openness: 2, trust: -2 },
    criticism: { frustration: 5, defensiveness: 3, openness: 2 },
    pressure: { pressure: 8, frustration: 4, openness: -2 },
    vulnerability: { warmth: 8, trust: 10, openness: 8 },
    apology: { trust: 10, warmth: 7, frustration: -6 },
    empathy: { warmth: 8, trust: 10, defensiveness: -4 },
    reassurance: { trust: 8, warmth: 6, pressure: -4 },
    rejection: { frustration: 8, trust: -6, openness: -3 },
    disrespect: { frustration: 14, warmth: -8, trust: -8, pressure: 8 },
    affection: { warmth: 10, trust: 8, openness: 6 },
    control: { pressure: 12, trust: -7, openness: -5 },
    dismissal: { frustration: 10, trust: -8, openness: -5, warmth: -3 },
  },
};

export const passiveAggressiveProfile: PersonalityProfile = {
  id: "passive_aggressive",
  label: "Passive-Aggressive",
  description:
    "Indirect frustration, subtle digs, avoids direct conflict while still expressing irritation, and tends to cool rather than fully repair.",
  baselineState: {
    frustration: 18,
    defensiveness: 22,
    warmth: 30,
    trust: 38,
    openness: 28,
    pressure: 18,
  },
  escalationBias: 1.1,
  recoveryBias: 0.72,
  triggerResponse: {
    blame: { frustration: 14, defensiveness: 10, warmth: -5 },
    criticism: { frustration: 13, defensiveness: 13, openness: -7, warmth: -4 },
    pressure: { pressure: 10, frustration: 8, warmth: -4 },
    vulnerability: { warmth: 4, trust: 5, defensiveness: -3 },
    apology: { frustration: -4, trust: 4, warmth: 3 },
    empathy: { warmth: 5, trust: 6, defensiveness: -3 },
    reassurance: { trust: 5, warmth: 4, pressure: -3 },
    rejection: { frustration: 12, trust: -9, openness: -6 },
    disrespect: { frustration: 18, defensiveness: 14, warmth: -8, openness: -4 },
    affection: { warmth: 6, trust: 5, frustration: -2 },
    control: { pressure: 12, defensiveness: 10, trust: -5 },
    dismissal: { frustration: 15, trust: -12, openness: -8, warmth: -5 },
  },
};

export const personalityProfiles: Record<PersonalityType, PersonalityProfile> = {
  defensive: defensiveProfile,
  avoidant: avoidantProfile,
  aggressive: aggressiveProfile,
  emotionally_intelligent: emotionallyIntelligentProfile,
  passive_aggressive: passiveAggressiveProfile,
};