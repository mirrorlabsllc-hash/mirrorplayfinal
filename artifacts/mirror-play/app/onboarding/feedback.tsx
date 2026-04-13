import React, { useMemo } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";

import { CTAButton } from "@/components/onboarding/CTAButton";
import { ScoreCard } from "@/components/onboarding/ScoreCard";
import { ScreenShell } from "@/components/onboarding/ScreenShell";
import { SectionTitle } from "@/components/onboarding/SectionTitle";
import { funnelStyles as styles } from "@/components/onboarding/styles";
import type { OnboardingAgentFeedback } from "@/components/onboarding/types";
import { useFunnel } from "@/components/onboarding/FunnelProvider";

function clampScoreOutOf10(value: unknown): number {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.max(0, Math.min(10, Math.round(numeric / 10)));
}

function isOnboardingAgentFeedback(value: unknown): value is OnboardingAgentFeedback {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const breakdown = (value as { breakdown?: unknown }).breakdown;
  return Boolean(breakdown && typeof breakdown === "object" && !Array.isArray(breakdown));
}

export default function FeedbackScreen() {
  const { agentResult, analysisError } = useFunnel();

  const feedback = useMemo(() => {
    const raw = agentResult?.meta?.feedback;
    return isOnboardingAgentFeedback(raw) ? raw : undefined;
  }, [agentResult?.meta]);

  const calmness = clampScoreOutOf10(feedback?.breakdown?.emotionalControl);
  const clarity = clampScoreOutOf10(feedback?.breakdown?.clarity);
  const effectiveness = clampScoreOutOf10(feedback?.breakdown?.effectiveness);

  const helpedMessage =
    feedback?.feedback.find((item) => item.type === "positive")?.message ??
    "You stayed in the conversation and gave yourself a chance to improve.";
  const hurtMessage =
    feedback?.feedback.find((item) => item.type === "improvement")?.message ??
    "Push for more direct language and less reactive phrasing.";
  const betterVersion =
    feedback?.suggestions[0]?.improved ??
    "I'm not trying to fight. I'm being clear about what I'm okay with.";
  const summary = agentResult?.response || feedback?.summary || "Keep practicing to build calmer, clearer responses.";
  const usedFallback = Boolean(agentResult?.meta?.fallback);

  return (
    <ScreenShell>
      <SectionTitle
        title="Here's what Mirror Play picked up"
        body="This feedback came from your latest demo turn and agent analysis."
      />

      {usedFallback ? (
        <View style={styles.stepCard}>
          <Text style={styles.stepCardTitle}>Quick fallback analysis</Text>
          <Text style={styles.cardSubtitle}>
            Network or server response was slow, so we generated instant backup feedback to keep you moving.
          </Text>
        </View>
      ) : null}

      {!feedback ? (
        <View style={styles.stepCard}>
          <Text style={styles.stepCardTitle}>No analysis available yet</Text>
          <Text style={styles.cardSubtitle}>
            {analysisError ??
              "Run a demo response first so the agent can score your tone, clarity, and effectiveness."}
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.scoreRow}>
            <ScoreCard label="Calmness" value={calmness} />
            <ScoreCard label="Clarity" value={clarity} />
            <ScoreCard label="Effectiveness" value={effectiveness} />
          </View>
          <View style={styles.stack12}>
            <View style={styles.stepCard}>
              <Text style={styles.stepCardTitle}>What helped</Text>
              <Text style={styles.cardSubtitle}>{helpedMessage}</Text>
            </View>
            <View style={styles.stepCard}>
              <Text style={styles.stepCardTitle}>What hurt</Text>
              <Text style={styles.cardSubtitle}>{hurtMessage}</Text>
            </View>
            <View style={[styles.stepCard, styles.betterCard]}>
              <Text style={styles.stepCardTitle}>Better version</Text>
              <Text style={styles.cardSubtitle}>"{betterVersion}"</Text>
            </View>
          </View>
          <Text style={styles.proofText}>{summary}</Text>
        </>
      )}

      <View style={styles.bottomCtaWrap}>
        <CTAButton title="Keep going" onPress={() => router.push("/onboarding/growth")} />
      </View>
    </ScreenShell>
  );
}
