import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import AnimatedPressable from "@/components/AnimatedPressable";
import ScoreRing from "@/components/ScoreRing";
import ShareCard from "@/components/ShareCard";
import RewardOverlay from "@/components/RewardOverlay";
import Colors from "@/constants/colors";
import { getApiUrl } from "@/lib/query-client";
import { authHeaders } from "@/lib/supabase";
import { captureAndShare } from "@/lib/share-utils";
import type {
  Difficulty,
  FeedbackResponse,
  ScoreBreakdown,
  SessionReward,
  Suggestion,
  TurnMeta,
} from "@/lib/types";

interface NextChallenge {
  id: string;
  slug: string;
  title: string;
  name: string;
  category: string;
  difficulty: Difficulty;
  description: string;
}

const CATEGORY_META: Record<keyof ScoreBreakdown, { label: string; color: string }> = {
  clarity: { label: "Clarity", color: Colors.palette.success },
  emotionalControl: { label: "Emotional Control", color: Colors.palette.warning },
  assertiveness: { label: "Assertiveness", color: Colors.palette.indigo },
  empathy: { label: "Empathy", color: Colors.palette.indigoLight },
  effectiveness: { label: "Effectiveness", color: "#E06CFF" },
};

const CATEGORY_ORDER: (keyof ScoreBreakdown)[] = [
  "clarity",
  "emotionalControl",
  "assertiveness",
  "empathy",
  "effectiveness",
];

function getOverallColor(score: number): string {
  if (score >= 80) return Colors.palette.success;
  if (score >= 60) return Colors.palette.indigo;
  if (score >= 40) return Colors.palette.warning;
  return Colors.palette.danger;
}

export default function FeedbackScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    scenarioId?: string;
    scenarioName: string;
    feedbackJson: string;
    timelineJson?: string;
    messageCount: string;
    previousBreakdownJson?: string;
    rewardsJson?: string;
  }>();

  let fb: FeedbackResponse & { focusTip?: string };
  try {
    fb = JSON.parse(params.feedbackJson ?? "{}");
  } catch {
    fb = {
      overall: 0,
      breakdown: { clarity: 0, emotionalControl: 0, assertiveness: 0, empathy: 0, effectiveness: 0 },
      feedback: [],
      suggestions: [],
      summary: "",
    };
  }

  let rewards: SessionReward | null = null;
  if (params.rewardsJson) {
    try {
      rewards = JSON.parse(params.rewardsJson);
    } catch {}
  }
  const [showReward, setShowReward] = useState(!!rewards);

  const breakdown = fb.breakdown ?? { clarity: 0, emotionalControl: 0, assertiveness: 0, empathy: 0, effectiveness: 0 };
  const overall = fb.overall ?? 0;
  const timeline = parseTimeline(params.timelineJson);

  let previousBreakdown: ScoreBreakdown | null = null;
  if (params.previousBreakdownJson) {
    try {
      previousBreakdown = JSON.parse(params.previousBreakdownJson);
    } catch {}
  }

  const isRetry = !!previousBreakdown;
  const prevOverall = previousBreakdown
    ? Math.round(Object.values(previousBreakdown).reduce((a, b) => a + b, 0) / 5)
    : null;
  const overallDelta = prevOverall !== null ? overall - prevOverall : null;
  const didImprove = overallDelta !== null && overallDelta > 0;
  const didRegress = overallDelta !== null && overallDelta < 0;

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const currentScenarioId = params.scenarioId;

  const positiveItems = (fb.feedback ?? []).filter((f) => f.type === "positive");
  const improvementItems = (fb.feedback ?? []).filter((f) => f.type === "improvement");

  const shareCardRef = useRef<View>(null);
  const [sharing, setSharing] = useState(false);

  const handleShare = useCallback(async () => {
    setSharing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      await captureAndShare(shareCardRef);
    } finally {
      setSharing(false);
    }
  }, []);

  const [nextChallenge, setNextChallenge] = useState<NextChallenge | null>(null);
  const [isHarder, setIsHarder] = useState(false);

  useEffect(() => {
    if (params.scenarioId) {
      const baseUrl = getApiUrl();
      authHeaders().then((hdrs) =>
        fetch(
          `${baseUrl}api/mirror-play/next-challenge?completedScenarioId=${params.scenarioId}`,
          { headers: hdrs }
        )
          .then((r) => r.json())
          .then((data) => {
            if (data.suggestion) {
              setNextChallenge(data.suggestion);
              setIsHarder(!!data.isHarder);
            }
          })
          .catch(() => {})
      );
    }
  }, [params.scenarioId]);

  const difficultyLabel: Record<string, string> = {
    easy: "Easy",
    medium: "Medium",
    hard: "Hard",
  };
  const difficultyColor: Record<string, string> = {
    easy: Colors.palette.easy,
    medium: Colors.palette.medium,
    hard: Colors.palette.hard,
  };

  const retryHeaderTitle = didImprove
    ? "You Improved"
    : didRegress
    ? "Keep Practicing"
    : "Consistent Performance";

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            router.replace("/");
          }}
          style={styles.closeBtn}
          hitSlop={12}
        >
          <Feather name="x" size={20} color={Colors.palette.textSecondary} />
        </Pressable>
        <Text style={styles.headerTitle}>
          {isRetry ? retryHeaderTitle : "Session Feedback"}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: bottomPad + 24 }]}
      >
        {/* Improvement badge for retries */}
        {isRetry && overallDelta !== null && (
          <ImprovementBadge improvement={overallDelta} />
        )}

        {timeline.length > 0 ? <TimelineCard timeline={timeline} /> : null}

        {/* Hero: Overall Score Ring */}
        <Animated.View entering={FadeInUp.duration(400).springify().damping(18)}>
        <View style={styles.heroCard}>
          <ScoreRing
            label="Communication Score"
            value={overall}
            color={getOverallColor(overall)}
            size={100}
            maxValue={100}
          />
          <View style={styles.heroText}>
            <Text style={styles.scenarioName}>{params.scenarioName}</Text>
            <Text style={styles.exchangeCount}>
              {params.messageCount} exchanges
            </Text>
          </View>
        </View>
        </Animated.View>

        {/* Breakdown Bars */}
        <Animated.View entering={FadeInDown.delay(150).duration(350).springify().damping(18)}>
        <View style={styles.breakdownCard}>
          <Text style={styles.breakdownTitle}>Score Breakdown</Text>
          {CATEGORY_ORDER.map((key) => {
            const meta = CATEGORY_META[key];
            const value = breakdown[key];
            const prev = previousBreakdown?.[key];
            const delta = prev !== undefined ? value - prev : null;
            return (
              <BreakdownBar
                key={key}
                label={meta.label}
                value={value}
                delta={delta}
                color={meta.color}
              />
            );
          })}
        </View>
        </Animated.View>

        {/* Summary */}
        {fb.summary ? (
          <View style={styles.summaryCard}>
            <Text style={styles.summaryText}>{fb.summary}</Text>
          </View>
        ) : null}

        {/* Focus Tip */}
        {fb.focusTip ? (
          <View style={styles.focusTipCard}>
            <Feather name="target" size={16} color={Colors.palette.indigo} />
            <Text style={styles.focusTipText}>{fb.focusTip}</Text>
          </View>
        ) : null}

        {/* Share */}
        <Animated.View entering={FadeInDown.delay(200).duration(300)}>
        <AnimatedPressable
          onPress={handleShare}
          disabled={sharing}
          scaleDown={0.96}
        >
          <View style={[styles.shareBtn, sharing && { opacity: 0.6 }]}>
            <Feather name="share" size={16} color="#FFF" />
            <Text style={styles.shareBtnText}>
              {sharing ? "Preparing..." : "Share Score Card"}
            </Text>
          </View>
        </AnimatedPressable>
        </Animated.View>

        {/* What you did well */}
        {positiveItems.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Feather name="check-circle" size={16} color={Colors.palette.success} />
              <Text style={styles.sectionTitle}>What you did well</Text>
            </View>
            {positiveItems.map((item, i) => (
              <View key={i} style={styles.bulletItem}>
                <View style={[styles.bullet, { backgroundColor: Colors.palette.success }]} />
                <Text style={styles.bulletText}>{item.message}</Text>
              </View>
            ))}
          </View>
        )}

        {/* What hurt you */}
        {improvementItems.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Feather name="alert-triangle" size={16} color={Colors.palette.warning} />
              <Text style={styles.sectionTitle}>What hurt you</Text>
            </View>
            {improvementItems.map((item, i) => (
              <View key={i} style={styles.bulletItem}>
                <View style={[styles.bullet, { backgroundColor: Colors.palette.warning }]} />
                <Text style={styles.bulletText}>{item.message}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Say this instead */}
        {(fb.suggestions ?? []).length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Feather name="repeat" size={16} color={Colors.palette.indigoLight} />
              <Text style={styles.sectionTitle}>Say this instead</Text>
            </View>
            {fb.suggestions.map((s, i) => (
              <SuggestionCard key={i} suggestion={s} />
            ))}
          </View>
        )}

        {/* Next Challenge */}
        {nextChallenge && (
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              router.replace({
                pathname: "/session/[scenarioId]",
                params: { scenarioId: nextChallenge.id },
              });
            }}
            style={({ pressed }) => [
              styles.nextChallengeCard,
              pressed && { opacity: 0.85 },
            ]}
          >
            <View style={styles.nextChallengeHeader}>
              <Feather name="zap" size={16} color={Colors.palette.warning} />
              <Text style={styles.nextChallengeTitle}>
                {isHarder ? "Try a harder challenge" : "Try another challenge"}
              </Text>
            </View>
            <Text style={styles.nextChallengeName}>{nextChallenge.title}</Text>
            <Text style={styles.nextChallengeDesc} numberOfLines={2}>
              {nextChallenge.description}
            </Text>
            <View style={styles.nextChallengeMeta}>
              <View
                style={[
                  styles.nextChallengeDiff,
                  {
                    backgroundColor:
                      (difficultyColor[nextChallenge.difficulty] ?? Colors.palette.textMuted) + "22",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.nextChallengeDiffText,
                    {
                      color:
                        difficultyColor[nextChallenge.difficulty] ?? Colors.palette.textMuted,
                    },
                  ]}
                >
                  {difficultyLabel[nextChallenge.difficulty] ?? nextChallenge.difficulty}
                </Text>
              </View>
              <Feather
                name="arrow-right"
                size={14}
                color={Colors.palette.indigo}
              />
            </View>
          </Pressable>
        )}

        {/* Action Buttons */}
        <Animated.View entering={FadeInDown.delay(300).duration(350).springify().damping(18)}>
        <View style={styles.buttonRow}>
          {currentScenarioId && (
            <AnimatedPressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                router.replace({
                  pathname: "/session/[scenarioId]",
                  params: {
                    scenarioId: currentScenarioId,
                    previousBreakdownJson: JSON.stringify(breakdown),
                  },
                });
              }}
              scaleDown={0.96}
            >
              <View style={styles.tryAgainBtn}>
                <Feather name="rotate-ccw" size={16} color={Colors.palette.indigo} />
                <Text style={styles.tryAgainText}>Try Again</Text>
              </View>
            </AnimatedPressable>
          )}
          <AnimatedPressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              router.replace("/");
            }}
            scaleDown={0.96}
          >
            <View style={styles.practiceAgainBtn}>
              <Feather name="refresh-cw" size={16} color="#FFF" />
              <Text style={styles.practiceAgainText}>Practice Another</Text>
            </View>
          </AnimatedPressable>
        </View>
        </Animated.View>
      </ScrollView>

      {/* Offscreen share card */}
      <View style={styles.offscreen} pointerEvents="none">
        <View ref={shareCardRef} collapsable={false}>
          <ShareCard
            scenarioName={params.scenarioName}
            breakdown={breakdown}
            overall={overall}
            insight={positiveItems[0]?.message ?? fb.summary ?? ""}
            previousBreakdown={previousBreakdown ?? undefined}
          />
        </View>
      </View>

      {/* Gamification reward overlay */}
      {rewards && (
        <RewardOverlay
          visible={showReward}
          reward={rewards}
          onDismiss={() => setShowReward(false)}
        />
      )}
    </View>
  );
}

function parseTimeline(rawTimeline?: string): Array<{
  role: string;
  content: string;
  meta?: TurnMeta | null;
}> {
  if (!rawTimeline) return [];
  try {
    const parsed = JSON.parse(rawTimeline) as Array<{
      role?: string;
      content?: string;
      meta?: TurnMeta | null;
    }>;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is { role: string; content: string; meta?: TurnMeta | null } =>
        typeof item?.role === "string" && typeof item?.content === "string",
    );
  } catch {
    return [];
  }
}

function TimelineCard({
  timeline,
}: {
  timeline: Array<{ role: string; content: string; meta?: TurnMeta | null }>;
}) {
  return (
    <View style={styles.timelineCard}>
      <View style={styles.sectionHeader}>
        <Feather name="activity" size={16} color={Colors.palette.indigoLight} />
        <Text style={styles.sectionTitle}>Session replay</Text>
      </View>
      {timeline.map((entry, index) => (
        <View key={`${entry.role}-${index}`} style={styles.timelineBubble}>
          <View style={styles.timelineBubbleHeader}>
            <Text style={styles.timelineSpeaker}>
              {entry.role === "assistant" ? "Agent" : "You"}
            </Text>
            {entry.meta?.responseType ? (
              <View style={styles.timelineMetaPill}>
                <Text style={styles.timelineMetaPillText}>{entry.meta.responseType}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.timelineContent}>{entry.content}</Text>

          {entry.meta?.state ? (
            <View style={styles.timelineStateGrid}>
              {Object.entries(entry.meta.state)
                .slice(0, 4)
                .map(([key, value]) => (
                  <Text key={key} style={styles.timelineStateText}>
                    {key}: {Math.round(Number(value))}
                  </Text>
                ))}
            </View>
          ) : null}

          {entry.meta?.topics?.length ? (
            <View style={styles.timelineTopicWrap}>
              {entry.meta.topics.slice(0, 4).map((topic, topicIndex) => (
                <View key={`${topicIndex}-${String(topic)}`} style={styles.timelineTopicChip}>
                  <Text style={styles.timelineTopicText}>{formatTopic(topic)}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

function formatTopic(topic: unknown): string {
  if (typeof topic === "string") return topic;
  if (
    typeof topic === "object" &&
    topic !== null &&
    "label" in topic &&
    typeof (topic as { label?: unknown }).label === "string"
  ) {
    return (topic as { label: string }).label;
  }
  return JSON.stringify(topic);
}

function ImprovementBadge({ improvement }: { improvement: number }) {
  const isPositive = improvement > 0;
  const isNegative = improvement < 0;
  const color = isPositive
    ? Colors.palette.success
    : isNegative
    ? Colors.palette.danger
    : Colors.palette.textMuted;
  const bgColor = isPositive
    ? Colors.palette.success + "22"
    : isNegative
    ? Colors.palette.danger + "22"
    : Colors.palette.slateBorder + "88";
  const icon = isPositive ? "trending-up" : isNegative ? "trending-down" : ("minus" as const);
  const label = isPositive
    ? `+${improvement} Overall Improvement`
    : isNegative
    ? `${improvement} Overall Change`
    : "No Change";

  return (
    <View style={[styles.improvementBadge, { backgroundColor: bgColor, borderColor: color + "44" }]}>
      <Feather name={icon} size={16} color={color} />
      <Text style={[styles.improvementBadgeText, { color }]}>{label}</Text>
    </View>
  );
}

function BreakdownBar({
  label,
  value,
  delta,
  color,
}: {
  label: string;
  value: number;
  delta: number | null;
  color: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  const deltaColor =
    delta === null || delta === 0
      ? Colors.palette.textMuted
      : delta > 0
      ? Colors.palette.success
      : Colors.palette.danger;
  return (
    <View style={styles.barRow}>
      <View style={styles.barLabelRow}>
        <Text style={styles.barLabel}>{label}</Text>
        <View style={styles.barValueRow}>
          <Text style={[styles.barValue, { color }]}>{value}</Text>
          {delta !== null && delta !== 0 && (
            <Text style={[styles.barDelta, { color: deltaColor }]}>
              {delta > 0 ? "+" : ""}{delta}
            </Text>
          )}
        </View>
      </View>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${pct}%` }]}>
          <LinearGradient
            colors={[color, color + "88"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </View>
      </View>
    </View>
  );
}

function SuggestionCard({ suggestion }: { suggestion: Suggestion }) {
  return (
    <View style={styles.suggestionCard}>
      <View style={styles.suggestionRow}>
        <Feather name="x-circle" size={14} color={Colors.palette.danger} />
        <Text style={styles.suggestionOriginal}>"{suggestion.original}"</Text>
      </View>
      <View style={styles.suggestionRow}>
        <Feather name="check-circle" size={14} color={Colors.palette.success} />
        <Text style={styles.suggestionImproved}>"{suggestion.improved}"</Text>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.palette.surface,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.palette.slateBorder,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.palette.slateCard,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.palette.textPrimary,
  },
  content: {
    padding: 20,
    gap: 16,
  },
  timelineCard: {
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 18,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
  },
  timelineBubble: {
    backgroundColor: Colors.palette.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    gap: 8,
  },
  timelineBubbleHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  timelineSpeaker: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
  timelineMetaPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: Colors.palette.indigo + "18",
    borderWidth: 1,
    borderColor: Colors.palette.indigo + "28",
  },
  timelineMetaPillText: {
    fontFamily: "Inter_500Medium",
    fontSize: 10,
    color: Colors.palette.indigoLight,
  },
  timelineContent: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 20,
    color: Colors.palette.textPrimary,
  },
  timelineStateGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  timelineStateText: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: Colors.palette.textSecondary,
  },
  timelineTopicWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  timelineTopicChip: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: Colors.palette.surface,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
  },
  timelineTopicText: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: Colors.palette.textSecondary,
  },
  heroCard: {
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 20,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
  },
  heroText: {
    flex: 1,
    gap: 4,
  },
  scenarioName: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: Colors.palette.textPrimary,
  },
  exchangeCount: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textSecondary,
  },
  improvementBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  improvementBadgeText: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
  },
  breakdownCard: {
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 20,
    padding: 20,
    gap: 14,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
  },
  breakdownTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textPrimary,
    marginBottom: 2,
  },
  barRow: {
    gap: 6,
  },
  barLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  barLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.textSecondary,
  },
  barValueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  barValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  barDelta: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
  },
  barTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.palette.slateBorder,
    overflow: "hidden",
  },
  barFill: {
    height: 8,
    borderRadius: 4,
  },
  summaryCard: {
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    borderLeftWidth: 3,
    borderLeftColor: Colors.palette.indigo,
  },
  summaryText: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textSecondary,
    lineHeight: 22,
  },
  focusTipCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.palette.indigo + "18",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: Colors.palette.indigo + "33",
  },
  focusTipText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.indigo,
    flex: 1,
  },
  section: {
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 16,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 2,
  },
  sectionTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textPrimary,
  },
  bulletItem: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
    flexShrink: 0,
  },
  bulletText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textSecondary,
    lineHeight: 20,
    flex: 1,
  },
  suggestionCard: {
    backgroundColor: Colors.palette.surface,
    borderRadius: 12,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
  },
  suggestionRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
  },
  suggestionOriginal: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.danger,
    lineHeight: 20,
    flex: 1,
    fontStyle: "italic",
  },
  suggestionImproved: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.success,
    lineHeight: 20,
    flex: 1,
  },
  shareBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.palette.indigo,
    borderRadius: 16,
    paddingVertical: 14,
  },
  shareBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: "#FFFFFF",
  },
  nextChallengeCard: {
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 16,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.palette.warning + "44",
  },
  nextChallengeHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 2,
  },
  nextChallengeTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.warning,
  },
  nextChallengeName: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.palette.textPrimary,
  },
  nextChallengeDesc: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textSecondary,
    lineHeight: 20,
  },
  nextChallengeMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  nextChallengeDiff: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  nextChallengeDiffText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
  },
  buttonRow: {
    gap: 10,
  },
  tryAgainBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.palette.indigo + "22",
    borderWidth: 1,
    borderColor: Colors.palette.indigo + "44",
    borderRadius: 16,
    paddingVertical: 16,
  },
  tryAgainText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.palette.indigo,
  },
  practiceAgainBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.palette.indigo,
    borderRadius: 16,
    paddingVertical: 16,
  },
  practiceAgainText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: "#FFFFFF",
  },
  offscreen: {
    position: "absolute",
    left: -9999,
    top: 0,
    opacity: 1,
  },
});
