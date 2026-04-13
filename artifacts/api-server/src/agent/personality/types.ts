export type PersonalityType =
  | "defensive"
  | "avoidant"
  | "aggressive"
  | "emotionally_intelligent"
  | "passive_aggressive";

export interface EmotionalState {
  frustration: number;   // 0-100
  defensiveness: number; // 0-100
  warmth: number;        // 0-100
  trust: number;         // 0-100
  openness: number;      // 0-100
  pressure: number;      // 0-100
}

export type TriggerType =
  | "blame"
  | "criticism"
  | "pressure"
  | "vulnerability"
  | "apology"
  | "empathy"
  | "reassurance"
  | "rejection"
  | "disrespect"
  | "affection"
  | "control"
  | "dismissal";

export type EmotionalDelta = Partial<EmotionalState>;

export interface PersonalityProfile {
  id: PersonalityType;
  label: string;
  description: string;
  baselineState: EmotionalState;
  escalationBias: number; // 0.5 to 2.0
  recoveryBias: number;   // 0.5 to 2.0
  triggerResponse: Record<TriggerType, EmotionalDelta>;
}

export interface CharacterSessionState {
  personality: PersonalityType;
  emotion: EmotionalState;
  turnCount: number;
  lastTriggers: TriggerType[];
  residue: number; // 0-100 short-term emotional carryover
}

export interface PersistedConversationState {
  sessionId: string;
  personality: PersonalityType;
  emotionalState: EmotionalState;
  turnCount: number;
  lastTriggers: TriggerType[];
  residue: number;
  updatedAt: number;
}