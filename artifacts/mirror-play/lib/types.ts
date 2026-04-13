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

export type ChatMessageStatus = "pending" | "sent" | "typing" | "complete" | "error" | "timed_out";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  status?: ChatMessageStatus;
}

export interface ConversationStateSnapshot {
  frustration: number;
  defensiveness: number;
  warmth: number;
  trust: number;
  openness: number;
  pressure: number;
}

export interface BehaviorSignalPreview {
  category: string;
  score: number;
}

export interface BehaviorRewriteSuggestion {
  behaviorCategory: string;
  improved: string;
  purpose: string;
  originalSnippet?: string;
}

export interface MatchedSignalPreview {
  category: string;
  phrase: string;
  score: number;
  ruleLabel?: string;
  weight?: number;
  label?: string;
}

export interface BehaviorAnalysis {
  topPositive: BehaviorSignalPreview[];
  topNegative: BehaviorSignalPreview[];
  primaryIssue?: string;
  secondaryIssues?: string[];
  matchedSignals?: MatchedSignalPreview[];
  primaryMatchedSignal?: MatchedSignalPreview;
  secondaryMatchedSignals?: MatchedSignalPreview[];
  matches?: Array<{ category: string; phrase: string; weight: number; label?: string }>;
  triggers?: Array<{ category: string; phrase: string; weight: number; label?: string }>;
  explanation?: string;
  primaryBehavior?: string;
  secondaryBehaviors: string[];
  secondaryDrivers: string[];
  coaching?: string[];
  adaptiveReadinessSignals?: {
    tendencyTowardBlame: number;
    tendencyTowardShutdown: number;
    tendencyTowardRespectfulRepair: number;
    tendencyTowardOverExplaining: number;
    tendencyTowardEscalationUnderPressure: number;
  };
  rewriteSuggestions?: BehaviorRewriteSuggestion[];
  coachingHooks: string[];
}

export interface TurnMeta {
  responseType?: string;
  time: number;
  state?: Partial<ConversationStateSnapshot>;
  topics?: unknown[];
  behaviorAnalysis?: BehaviorAnalysis;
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
  behaviorAnalysis?: BehaviorAnalysis;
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

/** Lightweight shape returned by GET /mirror-play/sessions (list endpoint). */
export interface SessionSummary {
  id: string;
  scenarioId: string;
  scenario_name: string;
  status: string;
  last_meta: Record<string, unknown> | null;
  created_at: string;
  completed_at: string | null;
  last_message_preview: string;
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
