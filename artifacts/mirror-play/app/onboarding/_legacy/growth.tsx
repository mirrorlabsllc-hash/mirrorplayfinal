import React from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";

import { CTAButton } from "@/components/onboarding/CTAButton";
import { Chip } from "@/components/onboarding/Chip";
import { ScreenShell } from "@/components/onboarding/ScreenShell";
import { SectionTitle } from "@/components/onboarding/SectionTitle";
import { funnelStyles as styles } from "@/components/onboarding/styles";
import { useFunnel } from "@/components/onboarding/FunnelProvider";
import { persistOnboardingData } from "@/lib/onboarding-data";
import { setCompletedOnboarding } from "@/lib/first-practice-flow";
import { trackAnalyticsEvent } from "@/lib/analytics";

export default function GrowthScreen() {
  const { goal, contexts, demoScenario, demoResponse, agentResult } = useFunnel();

  const handleStartTraining = async () => {
    const onboardingSnapshot = {
      goal,
      contexts,
      demoScenario,
      demoResponse,
      feedbackResponse: agentResult?.response,
      updatedState: agentResult?.updatedState,
      updatedTopics: agentResult?.updatedTopics,
      meta: agentResult?.meta,
    };

    try {
      await setCompletedOnboarding(true);
      await trackAnalyticsEvent("onboarding_completed", {
        source: "onboarding_growth_cta",
      });
    } catch (error) {
      console.warn("Failed to finalize onboarding completion state", error);
    }

    router.replace("/home");

    // Persist in the background so navigation never feels blocked.
    void persistOnboardingData(onboardingSnapshot).catch((error) => {
      console.warn("Failed to persist onboarding data", error);
    });
  };

  return (
    <ScreenShell>
      <SectionTitle
        title="This is what you can build over time"
        body="Track your communication patterns, improve your scores, and unlock deeper coaching as you keep practicing."
      />
      <View style={styles.analyticsCard}>
        <Text style={styles.analyticsTitle}>Progress preview</Text>
        <View style={styles.analyticsRow}>
          <Text style={styles.analyticsMetric}>Clarity up</Text>
          <Text style={styles.analyticsMetric}>Defensiveness down</Text>
        </View>
        <View style={styles.analyticsRow}>
          <Text style={styles.analyticsSub}>Sessions completed</Text>
          <Text style={styles.analyticsSub}>Scenario mastery</Text>
        </View>
        <View style={styles.analyticsNoteWrap}>
          <Text style={styles.analyticsNote}>AI coaching notes preview</Text>
        </View>
      </View>
      <View style={styles.chipsWrap}>
        <Chip label="Progress tracking" selected onPress={() => {}} />
        <Chip label="Pattern recognition" selected onPress={() => {}} />
        <Chip label="Deeper coaching" selected onPress={() => {}} />
        <Chip label="Premium scenarios" selected onPress={() => {}} />
      </View>
      <View style={styles.bottomCtaWrap}>
        <CTAButton title="Start training" onPress={handleStartTraining} />
      </View>
    </ScreenShell>
  );
}
