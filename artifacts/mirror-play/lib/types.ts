export type Difficulty = "easy" | "medium" | "hard";

export interface Scenario {
  id: string;
  slug: string;
  title: string;
  /** @deprecated Use `title` instead */
  name: string;
  category: string;
  difficulty: Difficulty;
  description: string;
  persona: string;
  openingMessage: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export interface ConversationStateSnapshot {
  trust: number;
  defensiveness: number;
  openness: number;
  frustration: number;
  respect: number;
  patience: number;
  relationshipTrend: number;
}

export interface TurnMeta {
  responseType?: string;
  time: number;
  state?: Partial<ConversationStateSnapshot>;
  topics?: unknown[];
  metaEnabled?: boolean;
  metaDisabledReason?: MetaDisabledReason;
  metaPreview?: LiveMetaPreview | null;
}

export interface LiveMetaPreview {
  toneBand: string;
  topicCount: number;
  sampleInsight: string;
  scoreBucket: "calm" | "steady" | "tense" | "volatile";
  relationshipTrend?: number;
  trustHint?: number;
  topicSample?: unknown[];
  stateTrend?: number;
}

export interface ScoreBreakdown {
  clarity: number;
  emotionalControl: number;
  assertiveness: number;
  empathy: number;
  effectiveness: number;
}

export interface FeedbackItem {
  type: "positive" | "improvement";
  message: string;
}

export interface Suggestion {
  original: string;
  improved: string;
}

export interface FeedbackResponse {
  overall: number;
  breakdown: ScoreBreakdown;
  feedback: FeedbackItem[];
  suggestions: Suggestion[];
  summary: string;
}

export type MetaDisabledReason =
  | "premium_required"
  | "free_meta_limit_reached"
  | null;

/** @deprecated Use ScoreBreakdown instead */
export interface FeedbackScore {
  empathy: number;
  clarity: number;
  defensiveness: number;
  effectiveness: number;
}

export interface Session {
  id: string;
  scenarioId: string;
  scenarioName: string;
  scenarioSlug: string;
  messages: { role: "user" | "assistant"; content: string }[];
  feedback: FeedbackResponse;
  createdAt: string;
}

export interface UserStats {
  sessionsCompleted: number;
  averageClarity: number;
  averageEmotionalControl: number;
  averageAssertiveness: number;
  averageEmpathy: number;
  averageEffectiveness: number;
  lastBreakdown: ScoreBreakdown | null;
  previousBreakdown: ScoreBreakdown | null;
}

// ── Gamification Types ────────────────────────────────────────

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  xpReward: number;
  earned: boolean;
}

export interface GamificationProfile {
  xp: number;
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  currentStreak: number;
  longestStreak: number;
  totalSessions: number;
  subscriptionTier: string;
  dailySessionsUsed: number;
  dailySessionsLimit: number;
  isPremium: boolean;
  preferences: {
    onboardingCompletedAt: string | null;
    breakdownArea: string;
    focusArea: string | null;
    intensity: number;
    note: string | null;
  };
  achievements: Achievement[];
}

export interface SessionReward {
  xpEarned: number;
  xpBreakdown: { label: string; amount: number }[];
  newLevel: number;
  previousLevel: number;
  leveledUp: boolean;
  newAchievements: { id: string; title: string; description: string; icon: string; xpReward: number }[];
  currentStreak: number;
  longestStreak: number;
  dailySessionsUsed: number;
  dailySessionsLimit: number;
  totalXp: number;
  currentLevelXp: number;
  nextLevelXp: number;
}
