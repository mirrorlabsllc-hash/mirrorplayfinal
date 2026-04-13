import React, { useEffect, useMemo, useRef } from "react";
import {
  Animated,
  Easing,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import Colors from "@/constants/colors";
import type { FeedbackResponse, SessionReward } from "@/lib/types";
import { buildFeedbackStory, type FeedbackTimelineMessage } from "@/lib/feedback-story";

function safeParse<T>(value: string | string[] | undefined, fallback: T): T {
  try {
    const raw = Array.isArray(value) ? value[0] : value;
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function deltaText(delta: number, positiveIsGood = true): string {
  if (delta === 0) return "No change";
  const abs = Math.abs(delta);

  if (positiveIsGood) {
    return delta > 0 ? `+${abs}` : `-${abs}`;
  }

  return delta < 0 ? `-${abs}` : `+${abs}`;
}

function deltaTone(delta: number, positiveIsGood = true): "good" | "bad" | "neutral" {
  if (delta === 0) return "neutral";
  if (positiveIsGood) return delta > 0 ? "good" : "bad";
  return delta < 0 ? "good" : "bad";
}

type AnimatedMetricBarProps = {
  value: number;
  delay?: number;
};

function AnimatedMetricBar({ value, delay = 0 }: AnimatedMetricBarProps) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    progress.setValue(0);

    Animated.timing(progress, {
      toValue: Math.max(0.04, Math.min(1, value / 100)),
      duration: 850,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress, value, delay]);

  const width = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={styles.barTrack}>
      <Animated.View style={[styles.barFill, { width }]} />
    </View>
  );
}

export default function FeedbackScreen() {
  const params = useLocalSearchParams<{
    scenarioName?: string;
    feedbackJson?: string;
    timelineJson?: string;
    rewardsJson?: string;
    scenarioId?: string;
    previousBreakdownJson?: string;
  }>();

  const scenarioName = Array.isArray(params.scenarioName)
    ? params.scenarioName[0]
    : params.scenarioName ?? "Conversation";

  const feedback = safeParse<FeedbackResponse>(
    params.feedbackJson,
    {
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
    },
  );

  const timeline = safeParse<FeedbackTimelineMessage[]>(params.timelineJson, []);
  const rewards = safeParse<SessionReward | null>(params.rewardsJson, null);

  const story = useMemo(() => buildFeedbackStory(feedback, timeline), [feedback, timeline]);

  const headlineOpacity = useRef(new Animated.Value(0)).current;
  const headlineTranslate = useRef(new Animated.Value(12)).current;
  const replayScale = useRef(new Animated.Value(0.96)).current;

  const metricOpacitiesRef = useRef<Animated.Value[]>([]);
  if (metricOpacitiesRef.current.length !== story.metrics.length) {
    metricOpacitiesRef.current = story.metrics.map(() => new Animated.Value(0));
  }
  const metricOpacities = metricOpacitiesRef.current;

  useEffect(() => {
    headlineOpacity.setValue(0);
    headlineTranslate.setValue(12);
    replayScale.setValue(0.96);
    metricOpacities.forEach((v) => v.setValue(0));

    Animated.parallel([
      Animated.timing(headlineOpacity, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(headlineTranslate, {
        toValue: 0,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(replayScale, {
          toValue: 1.02,
          duration: 260,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(replayScale, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    Animated.stagger(
      120,
      metricOpacities.map((opacity) =>
        Animated.timing(opacity, {
          toValue: 1,
          duration: 320,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ),
    ).start();
  }, [
    headlineOpacity,
    headlineTranslate,
    replayScale,
    metricOpacities,
    story.metrics.length,
  ]);

  const handleReplay = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.replace({
      pathname: "/session/[scenarioId]",
      params: {
        scenarioId: params.scenarioId,
      },
    });
  };

  const handleDone = async () => {
    await Haptics.selectionAsync();
    router.replace("/(tabs)");
  };

  return (
    <LinearGradient
      colors={Colors.palette.gradientCosmic}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradientBg}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <Text style={styles.eyebrow}>Feedback</Text>
          <Text style={styles.scenarioName}>{scenarioName}</Text>

          <Animated.View
            style={{
              opacity: headlineOpacity,
              transform: [{ translateY: headlineTranslate }],
            }}
          >
            <Text style={styles.headline}>{story.headline}</Text>
            <Text style={styles.summary}>{story.summary}</Text>
          </Animated.View>
        </View>

        {story.turningPoint && (
          <View style={[styles.card, styles.turningCard]}>
            <Text style={styles.cardEyebrow}>The moment it shifted</Text>
            <Text style={styles.cardTitle}>{story.turningPoint.title}</Text>
            <Text style={styles.cardBody}>{story.turningPoint.description}</Text>
            {story.turningPoint.triggerLine ? (
              <View style={styles.quoteBlock}>
                <Text style={styles.quoteLabel}>Your line</Text>
                <Text style={styles.quoteText}>“{story.turningPoint.triggerLine}”</Text>
              </View>
            ) : null}
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Emotional outcome</Text>

          {story.metrics.map((metric, index) => {
            const positiveIsGood = metric.label !== "How tense it got";
            const tone = deltaTone(metric.delta, positiveIsGood);
            const opacity = metricOpacities[index];

            return (
              <Animated.View
                key={metric.label}
                style={{
                  opacity,
                  transform: [
                    {
                      translateY: opacity.interpolate({
                        inputRange: [0, 1],
                        outputRange: [8, 0],
                      }),
                    },
                  ],
                }}
              >
                <View style={styles.metricBlock}>
                  <View style={styles.metricHeader}>
                    <Text style={styles.metricLabel}>{metric.label}</Text>
                    <Text
                      style={[
                        styles.metricDelta,
                        tone === "good" && styles.deltaGood,
                        tone === "bad" && styles.deltaBad,
                      ]}
                    >
                      {deltaText(metric.delta, positiveIsGood)}
                    </Text>
                  </View>

                  <Text style={styles.metricRange}>
                    {metric.start} → {metric.end}
                  </Text>

                  <AnimatedMetricBar value={metric.end} delay={index * 180} />
                </View>
              </Animated.View>
            );
          })}
        </View>

        <View style={styles.twoColumnRow}>
          <View style={[styles.card, styles.halfCard]}>
            <Text style={styles.cardTitle}>What worked</Text>
            {story.worked.map((item) => (
              <Text key={item} style={styles.bulletItem}>
                • {item}
              </Text>
            ))}
          </View>

          <View style={[styles.card, styles.halfCard]}>
            <Text style={styles.cardTitle}>What hurt</Text>
            {story.hurt.map((item) => (
              <Text key={item} style={styles.bulletItem}>
                • {item}
              </Text>
            ))}
          </View>
        </View>

        {(story.bestLine || story.worstLine) && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>What to keep / what to cut</Text>

            {story.bestLine && (
              <View style={styles.lineSection}>
                <Text style={styles.lineLabel}>Best line</Text>
                <Text style={styles.lineQuote}>“{story.bestLine.line}”</Text>
                <Text style={styles.lineReason}>{story.bestLine.reason}</Text>
              </View>
            )}

            {story.worstLine && (
              <View style={styles.lineSection}>
                <Text style={styles.lineLabel}>Worst line</Text>
                <Text style={styles.lineQuote}>“{story.worstLine.line}”</Text>
                <Text style={styles.lineReason}>{story.worstLine.reason}</Text>
              </View>
            )}
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>Next run, fix this</Text>
          <Text style={styles.replayFix}>{story.nextRunFix}</Text>
          <Text style={styles.cardBody}>{story.replayHook.subtitle}</Text>

          <Animated.View style={{ transform: [{ scale: replayScale }] }}>
            <Pressable style={styles.replayButton} onPress={handleReplay}>
              <LinearGradient
                colors={[Colors.palette.indigo, Colors.palette.indigoLight]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.replayButtonGradient}
              >
                <Feather name="rotate-ccw" size={18} color="#fff" />
                <Text style={styles.replayButtonText}>{story.replayHook.cta}</Text>
              </LinearGradient>
            </Pressable>
          </Animated.View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Score breakdown</Text>

          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>Clarity</Text>
            <Text style={styles.breakdownValue}>{feedback.breakdown.clarity}</Text>
          </View>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>Emotional control</Text>
            <Text style={styles.breakdownValue}>{feedback.breakdown.emotionalControl}</Text>
          </View>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>Assertiveness</Text>
            <Text style={styles.breakdownValue}>{feedback.breakdown.assertiveness}</Text>
          </View>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>Empathy</Text>
            <Text style={styles.breakdownValue}>{feedback.breakdown.empathy}</Text>
          </View>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>Effectiveness</Text>
            <Text style={styles.breakdownValue}>{feedback.breakdown.effectiveness}</Text>
          </View>
        </View>

        {rewards && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Progress</Text>
            <Text style={styles.progressText}>+{rewards.xpEarned} XP</Text>
            {rewards.leveledUp ? (
              <Text style={styles.progressAccent}>Level up: {rewards.newLevel}</Text>
            ) : null}
            <Text style={styles.progressSubtle}>
              Streak: {rewards.currentStreak} • Total XP: {rewards.totalXp}
            </Text>
          </View>
        )}

        <Pressable style={styles.doneButton} onPress={handleDone}>
          <Text style={styles.doneButtonText}>Done</Text>
        </Pressable>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientBg: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 40,
    gap: 14,
  },
  heroCard: {
    borderRadius: 24,
    padding: 20,
    backgroundColor: Colors.palette.glassSurfaceStrong,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorderStrong,
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.22,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 26,
    elevation: 8,
  },
  eyebrow: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.indigoLight,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  scenarioName: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.textSecondary,
    marginBottom: 8,
  },
  headline: {
    fontFamily: "Inter_700Bold",
    fontSize: 30,
    color: Colors.palette.textPrimary,
    marginBottom: 8,
    lineHeight: 36,
  },
  summary: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    lineHeight: 22,
    color: Colors.palette.textSecondary,
  },
  card: {
    borderRadius: 22,
    padding: 18,
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    gap: 10,
  },
  turningCard: {
    borderColor: Colors.palette.indigo + "66",
  },
  cardEyebrow: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    color: Colors.palette.indigoLight,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  cardTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: Colors.palette.textPrimary,
  },
  cardBody: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 21,
    color: Colors.palette.textSecondary,
  },
  quoteBlock: {
    marginTop: 4,
    padding: 12,
    borderRadius: 16,
    backgroundColor: Colors.palette.glassSurfaceStrong,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
  },
  quoteLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    color: Colors.palette.textMuted,
    marginBottom: 4,
    textTransform: "uppercase",
  },
  quoteText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    lineHeight: 21,
    color: Colors.palette.textPrimary,
  },
  metricBlock: {
    gap: 6,
    marginTop: 4,
  },
  metricHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  metricLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.palette.textPrimary,
  },
  metricDelta: {
    fontFamily: "Inter_700Bold",
    fontSize: 13,
    color: Colors.palette.textMuted,
  },
  deltaGood: {
    color: "#6ee7b7",
  },
  deltaBad: {
    color: Colors.palette.danger,
  },
  metricRange: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textMuted,
  },
  barTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: Colors.palette.glassSurfaceStrong,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: Colors.palette.indigo,
  },
  twoColumnRow: {
    flexDirection: "row",
    gap: 12,
  },
  halfCard: {
    flex: 1,
  },
  bulletItem: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 21,
    color: Colors.palette.textSecondary,
  },
  lineSection: {
    gap: 6,
    marginTop: 4,
  },
  lineLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.textMuted,
    textTransform: "uppercase",
  },
  lineQuote: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    lineHeight: 22,
    color: Colors.palette.textPrimary,
  },
  lineReason: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 20,
    color: Colors.palette.textSecondary,
  },
  replayFix: {
    fontFamily: "Inter_700Bold",
    fontSize: 20,
    color: Colors.palette.textPrimary,
  },
  replayButton: {
    marginTop: 8,
    borderRadius: 18,
    overflow: "hidden",
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.45,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
    elevation: 10,
  },
  replayButtonGradient: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  replayButtonText: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: "#fff",
  },
  breakdownRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
  },
  breakdownLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.palette.textSecondary,
  },
  breakdownValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
    color: Colors.palette.textPrimary,
  },
  progressText: {
    fontFamily: "Inter_700Bold",
    fontSize: 22,
    color: Colors.palette.textPrimary,
  },
  progressAccent: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: "#6ee7b7",
  },
  progressSubtle: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textMuted,
  },
  doneButton: {
    marginTop: 6,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    opacity: 0.72,
  },
  doneButtonText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textSecondary,
  },
});