export type GoalOption =
  | "Staying calm under pressure"
  | "Saying things more clearly"
  | "Handling conflict better"
  | "Practicing hard conversations"
  | "Building confidence"
  | "All of the above";

export type ContextOption =
  | "Relationships"
  | "Family"
  | "Work"
  | "Co-parenting"
  | "Boundaries"
  | "Difficult people"
  | "High-stakes conversations";

export type DemoScenario =
  | "Setting a boundary"
  | "Responding without escalating"
  | "Speaking up at work"
  | "Asking for respect";

export type DemoResponse = "A" | "B" | "C";

export type FunnelVariant = "mastery" | "relief" | "identity";

export interface OnboardingAgentFeedbackItem {
  type: "positive" | "improvement";
  message: string;
}

export interface OnboardingAgentSuggestion {
  original: string;
  improved: string;
}

export interface OnboardingAgentFeedback {
  overall: number;
  breakdown: {
    clarity: number;
    emotionalControl: number;
    assertiveness: number;
    empathy: number;
    effectiveness: number;
  };
  feedback: OnboardingAgentFeedbackItem[];
  suggestions: OnboardingAgentSuggestion[];
  summary: string;
  focusTip?: string;
}

export interface OnboardingAgentEnvelope {
  response: string;
  updatedState: Record<string, unknown>;
  updatedTopics: unknown[];
  meta: Record<string, unknown> & { feedback?: OnboardingAgentFeedback };
}

export interface FunnelState {
  goal?: GoalOption;
  contexts: ContextOption[];
  demoScenario?: DemoScenario;
  demoResponse?: DemoResponse;
  variant: FunnelVariant;
  agentResult?: OnboardingAgentEnvelope;
  analysisLoading: boolean;
  analysisError?: string;
  setGoal: (goal: GoalOption) => void;
  toggleContext: (context: ContextOption) => void;
  setDemoScenario: (scenario: DemoScenario) => void;
  setDemoResponse: (response: DemoResponse) => void;
  setAgentResult: (result?: OnboardingAgentEnvelope) => void;
  setAnalysisLoading: (loading: boolean) => void;
  setAnalysisError: (message?: string) => void;
}
