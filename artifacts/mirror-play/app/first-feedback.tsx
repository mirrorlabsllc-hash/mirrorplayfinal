import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";
import {
  clearDraft,
  clearScenarioForSession,
  setCompletedFirstPractice,
} from "@/lib/first-practice-flow";
import type { FeedbackResponse } from "@/lib/types";

interface FirstFeedbackParams {
  scenarioId?: string;
  scenarioName?: string;
  feedbackJson?: string;
}

const FALLBACK_STRENGTH = "You stayed present and communicated your point clearly.";
const FALLBACK_IMPROVEMENT = "Try a tighter first line to set the frame with less friction.";
const FALLBACK_REWRITE =
  "I can hear you, and I want to understand your point before we continue.";

function parseFeedback(raw?: string): FeedbackResponse {
  if (!raw) {
    return {
      overall: 0,
      breakdown: {
        clarity: 0,
        emotionalControl: 0,
        assertiveness: 0,
        empathy: 0,
        effectiveness: 0,
      },
      feedback: [],
      suggestions: [],
      summary: "",
    };
  }

  try {
    const parsed = JSON.parse(raw) as FeedbackResponse;
    if (parsed && typeof parsed === "object") return parsed;
  } catch {}

  return {
    overall: 0,
    breakdown: {
      clarity: 0,
      emotionalControl: 0,
      assertiveness: 0,
      empathy: 0,
      effectiveness: 0,
    },
    feedback: [],
    suggestions: [],
    summary: "",
  };
}

export default function FirstFeedbackScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams() as unknown as FirstFeedbackParams;
  const [isCommitting, setIsCommitting] = useState(true);
  const feedback = useMemo(() => parseFeedback(params.feedbackJson), [params.feedbackJson]);

  const strengths = useMemo(
    () =>
      (feedback.feedback ?? [])
        .filter((item) => item.type === "positive")
        .map((item) => item.message)
        .filter(Boolean)
        .slice(0, 2),
    [feedback.feedback],
  );
  const improvements = useMemo(
    () =>
      (feedback.feedback ?? [])
        .filter((item) => item.type === "improvement")
        .map((item) => item.message)
        .filter(Boolean),
    [feedback.feedback],
  );
  const rewrite = feedback.suggestions?.[0]?.improved ?? feedback.suggestions?.[0]?.original;

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await setCompletedFirstPractice(true);
      } catch (error) {
        console.error("Failed to persist first-session completion state", error);
      } finally {
        if (params.scenarioId) {
          await clearScenarioForSession(params.scenarioId);
        }
        await clearDraft();
        if (mounted) setIsCommitting(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [params.scenarioId]);

  const goHome = useCallback(() => {
    router.replace("/home");
  }, []);

  const goToPaywall = useCallback(() => {
    router.push({
      pathname: "/paywall",
      params: {
        source: "first-feedback",
      },
    });
  }, []);

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
      style={styles.gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 78 : insets.top + 14 }]}>
        <Text style={styles.eyebrow}>First session</Text>
        <Text style={styles.headline}>Nice start</Text>
        <Text style={styles.subtext}>
          {`Here’s your first-round coaching for ${params.scenarioName || "your scenario"}.`}
        </Text>

        {isCommitting ? (
          <ActivityIndicator size="small" color={Colors.palette.sandstone} />
        ) : null}

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentInner}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Strengths</Text>
            <Text style={styles.point}>• {strengths[0] ?? FALLBACK_STRENGTH}</Text>
            {strengths[1] ? <Text style={styles.point}>• {strengths[1]}</Text> : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>One improvement</Text>
            <Text style={styles.point}>• {improvements[0] ?? FALLBACK_IMPROVEMENT}</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Rewrite this line</Text>
            <Text style={styles.point}>{`"${rewrite ?? FALLBACK_REWRITE}"`}</Text>
          </View>
        </ScrollView>

        <AnimatedPressable
          onPress={goHome}
          haptic
          scaleDown={0.96}
          disabled={isCommitting}
          style={[styles.primaryBtn, isCommitting ? styles.disabled : null]}
        >
          <Text style={styles.primaryText}>Go to Home</Text>
        </AnimatedPressable>

        <AnimatedPressable
          onPress={goToPaywall}
          haptic
          scaleDown={0.96}
          disabled={isCommitting}
          style={[styles.secondaryBtn, isCommitting ? styles.disabled : null]}
        >
          <Text style={styles.secondaryText}>Unlock deeper feedback</Text>
        </AnimatedPressable>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    gap: 10,
  },
  eyebrow: {
    color: Colors.palette.sandstone,
    fontFamily: "Inter_700Bold",
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  headline: {
    color: Colors.palette.textPrimary,
    fontFamily: "Inter_700Bold",
    fontSize: 30,
    lineHeight: 36,
  },
  subtext: {
    color: Colors.palette.textSecondary,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  content: {
    flex: 1,
    marginTop: 10,
  },
  contentInner: {
    gap: 10,
    paddingBottom: 10,
  },
  card: {
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    borderRadius: 18,
    backgroundColor: Colors.palette.glassSurface,
    padding: 14,
    gap: 8,
  },
  cardTitle: {
    color: Colors.palette.textPrimary,
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    marginBottom: 2,
  },
  point: {
    color: Colors.palette.textSecondary,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  primaryBtn: {
    marginTop: 6,
    borderRadius: 14,
    backgroundColor: Colors.palette.sandstone,
    paddingVertical: 15,
    alignItems: "center",
    marginBottom: 8,
  },
  primaryText: {
    color: Colors.palette.cosmicDepth,
    fontFamily: "Inter_700Bold",
    fontSize: 15,
  },
  secondaryBtn: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorderStrong,
    backgroundColor: Colors.palette.glassSurface,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 8,
  },
  secondaryText: {
    color: Colors.palette.textSecondary,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
  },
  disabled: {
    opacity: 0.6,
  },
});
