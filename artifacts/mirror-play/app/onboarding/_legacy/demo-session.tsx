import React, { useMemo } from "react";
import { Alert, Text, View } from "react-native";
import { router } from "expo-router";

import { CTAButton } from "@/components/onboarding/CTAButton";
import { OptionCard } from "@/components/onboarding/OptionCard";
import { ScreenShell } from "@/components/onboarding/ScreenShell";
import { SectionTitle } from "@/components/onboarding/SectionTitle";
import { funnelStyles as styles } from "@/components/onboarding/styles";
import { useFunnel } from "@/components/onboarding/FunnelProvider";
import { analyzeOnboardingTurn } from "@/lib/onboarding-agent";
import { trackAnalyticsEvent } from "@/lib/analytics";

export default function DemoSessionScreen() {
  const {
    demoScenario,
    demoResponse,
    setDemoResponse,
    agentResult,
    setAgentResult,
    analysisLoading,
    setAnalysisLoading,
    setAnalysisError,
    analysisError,
  } = useFunnel();

  const prompt = useMemo(() => {
    if (demoScenario === "Speaking up at work") return "I just don't think this is a priority right now.";
    if (demoScenario === "Asking for respect") return "You're too sensitive. I was just joking.";
    if (demoScenario === "Responding without escalating") {
      return "There you go again, making everything a problem.";
    }
    return "You're making this into a bigger deal than it is.";
  }, [demoScenario]);

  const demoResponseText = useMemo(() => {
    if (demoResponse === "A") return "You always do this. That's the problem.";
    if (demoResponse === "B") return "I'm not trying to fight. I'm telling you what I'm okay with.";
    if (demoResponse === "C") return "Forget it. Never mind.";
    return "";
  }, [demoResponse]);

  const handleAnalyze = async () => {
    if (!demoScenario || !demoResponseText) return;

    try {
      setAnalysisLoading(true);
      setAnalysisError(undefined);
      setAgentResult(undefined);

      const result = await analyzeOnboardingTurn({
        demoScenario,
        prompt,
        userResponse: demoResponseText,
        previousState: agentResult?.updatedState,
        previousTopics: agentResult?.updatedTopics,
      });

      await trackAnalyticsEvent("demo_feedback_generated", {
        demoScenario,
        demoResponse,
        fallback: Boolean(result.meta?.fallback),
        fallbackReason:
          typeof result.meta?.fallbackReason === "string"
            ? result.meta.fallbackReason
            : null,
      });
      setAgentResult(result);
      router.push("/onboarding/feedback");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not analyze this demo response.";
      setAnalysisError(message);
      Alert.alert("Analysis failed", message);
    } finally {
      setAnalysisLoading(false);
    }
  };

  return (
    <ScreenShell>
      <SectionTitle
        title={demoScenario ?? "Mini practice session"}
        body="Pick the response that feels closest to what you'd actually say."
      />
      <View style={styles.personaCard}>
        <Text style={styles.personaLabel}>Demo persona</Text>
        <Text style={styles.personaName}>Friend / partner / coworker</Text>
      </View>
      <View style={styles.messageBubble}>
        <Text style={styles.messageText}>{prompt}</Text>
      </View>
      <View style={styles.stack12}>
        <OptionCard
          title="A"
          subtitle="You always do this. That's the problem."
          selected={demoResponse === "A"}
          onPress={() => setDemoResponse("A")}
        />
        <OptionCard
          title="B"
          subtitle="I'm not trying to fight. I'm telling you what I'm okay with."
          selected={demoResponse === "B"}
          onPress={() => setDemoResponse("B")}
        />
        <OptionCard
          title="C"
          subtitle="Forget it. Never mind."
          selected={demoResponse === "C"}
          onPress={() => setDemoResponse("C")}
        />
      </View>
      <View style={styles.bottomCtaWrap}>
        <CTAButton
          title={analysisLoading ? "Analyzing..." : "See feedback"}
          disabled={!demoResponse || analysisLoading}
          onPress={handleAnalyze}
        />
        {analysisError ? <Text style={{ color: "#ff7a7a", fontSize: 13, lineHeight: 18 }}>{analysisError}</Text> : null}
      </View>
    </ScreenShell>
  );
}
