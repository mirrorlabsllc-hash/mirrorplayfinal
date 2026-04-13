import React, { createContext, useContext, useMemo, useState } from "react";

import { getVariant } from "@/lib/experiment";
import type {
  ContextOption,
  DemoResponse,
  DemoScenario,
  FunnelState,
  OnboardingAgentEnvelope,
  FunnelVariant,
  GoalOption,
} from "@/components/onboarding/types";

const FunnelContext = createContext<FunnelState | null>(null);

export function FunnelProvider({ children }: { children: React.ReactNode }) {
  const [goal, setGoal] = useState<GoalOption | undefined>();
  const [contexts, setContexts] = useState<ContextOption[]>([]);
  const [demoScenario, setDemoScenario] = useState<DemoScenario | undefined>();
  const [demoResponse, setDemoResponse] = useState<DemoResponse | undefined>();
  const [agentResult, setAgentResult] = useState<OnboardingAgentEnvelope | undefined>();
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | undefined>();
  const variant = useMemo<FunnelVariant>(() => getVariant(), []);

  const value: FunnelState = {
    goal,
    contexts,
    demoScenario,
    demoResponse,
    agentResult,
    analysisLoading,
    analysisError,
    variant,
    setGoal,
    toggleContext: (context) => {
      setContexts((prev) =>
        prev.includes(context)
          ? prev.filter((item) => item !== context)
          : [...prev, context].slice(0, 5),
      );
    },
    setDemoScenario,
    setDemoResponse,
    setAgentResult,
    setAnalysisLoading,
    setAnalysisError,
  };

  return <FunnelContext.Provider value={value}>{children}</FunnelContext.Provider>;
}

export function useFunnel() {
  const ctx = useContext(FunnelContext);
  if (!ctx) throw new Error("useFunnel must be used inside FunnelProvider");
  return ctx;
}
