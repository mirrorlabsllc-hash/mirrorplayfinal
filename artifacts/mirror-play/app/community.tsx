import React from "react";
import { FlatList, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, FadeInRight, FadeInUp } from "react-native-reanimated";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import SocialFeedCard, { SocialFeedKind } from "@/components/SocialFeedCard";
import AnimatedPressable from "@/components/AnimatedPressable";
import ScoreRing from "@/components/ScoreRing";
import Colors from "@/constants/colors";

interface ScoreSnapshot {
  scenarioId?: string;
  scenarioName: string;
  overall: number;
  messageCount: number;
  clarity: number;
  emotionalControl: number;
  assertiveness: number;
  empathy: number;
  effectiveness: number;
  createdAt: string;
}

interface CommunitySeed {
  id: string;
  kind: SocialFeedKind;
  author: string;
  title: string;
  body: string;
  score?: number;
  category: string;
  reaction?: string;
  scenarioId?: string;
}

interface ScenarioJump {
  id: string;
  title: string;
  category: string;
  difficulty: "easy" | "medium" | "hard";
  snippet: string;
}

const COMMUNITY_FEED: CommunitySeed[] = [
  {
    id: "seed-1",
    kind: "highlight",
    author: "Maya - 2h ago",
    title: "Turned pressure into clarity in a promotion convo",
    body: "Used a soft-then-clear structure and defused defensiveness from their first pushback.",
    score: 92,
    category: "Career",
    reaction: "I stayed calm and asked a specific question back.",
    scenarioId: "salary-negotiation",
  },
  {
    id: "seed-2",
    kind: "reaction",
    author: "Iris - 3h ago",
    title: "Roommate feedback felt surprisingly sharp today",
    body: "Great boundary language helped avoid escalation when the topic got tense.",
    score: 84,
    category: "Personal",
    reaction: "I used repeat-back instead of arguing.",
    scenarioId: "roommate-conflict",
  },
  {
    id: "seed-3",
    kind: "praise",
    author: "Theo - 4h ago",
    title: "Great recovery move: acknowledged emotion before correction",
    body: "That line lifted the tone and kept the relationship repairable.",
    score: 88,
    category: "Relationships",
    scenarioId: "expressing-hurt",
  },
  {
    id: "seed-4",
    kind: "highlight",
    author: "Ari - 6h ago",
    title: "Difficult feedback delivered without a shutdown",
    body: "Paused before answering objections and checked assumptions before asserting.",
    score: 76,
    category: "Career",
    reaction: "I acknowledged the concern without surrendering.",
    scenarioId: "giving-critical-feedback",
  },
];

const QUICK_SCENARIOS: ScenarioJump[] = [
  {
    id: "salary-negotiation",
    title: "Negotiating Your Value",
    category: "Career",
    difficulty: "medium",
    snippet: "Ask for compensation clarity without losing tone.",
  },
  {
    id: "breakup-conversation",
    title: "Ending with Compassion",
    category: "Relationships",
    difficulty: "hard",
    snippet: "Close difficult conversations with empathy and boundaries.",
  },
  {
    id: "declining-favor",
    title: "Saying No with Kindness",
    category: "Personal",
    difficulty: "easy",
    snippet: "Protect time and energy while staying relational.",
  },
];

const DIFFICULTY_META: Record<ScenarioJump["difficulty"], { color: string; label: string }> = {
  easy: { color: Colors.palette.easy, label: "Easy" },
  medium: { color: Colors.palette.medium, label: "Medium" },
  hard: { color: Colors.palette.hard, label: "Hard" },
};

const SCORE_DIMENSIONS: Array<{
  key: keyof Omit<ScoreSnapshot, "scenarioId" | "scenarioName" | "messageCount" | "createdAt" | "overall">;
  label: string;
  color: string;
}> = [
  { key: "clarity", label: "Clarity", color: Colors.palette.success },
  { key: "emotionalControl", label: "Emotional Control", color: Colors.palette.warning },
  { key: "assertiveness", label: "Assertiveness", color: Colors.palette.indigo },
  { key: "empathy", label: "Empathy", color: Colors.palette.indigoLight },
  { key: "effectiveness", label: "Effectiveness", color: Colors.palette.lavender },
];

function parseScoreSnapshot(raw?: string): ScoreSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof parsed.scenarioName === "string" &&
      typeof parsed.overall === "number"
    ) {
      return parsed;
    }
  } catch {}
  return null;
}

export default function CommunityScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ source?: string; snapshotJson?: string }>();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const snapshot = parseScoreSnapshot(params.snapshotJson);

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
      style={styles.gradientBg}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <View style={[styles.container, { paddingTop: topPad }]}>
        <View style={styles.header}>
          <AnimatedPressable
            onPress={() => {
              Haptics.selectionAsync();
              router.back();
            }}
            style={styles.backBtn}
            scaleDown={0.9}
            haptic
          >
            <Feather name="arrow-left" size={20} color={Colors.palette.textSecondary} />
          </AnimatedPressable>
          <View>
            <Text style={styles.headerTitle}>Community</Text>
            <Text style={styles.headerSubtitle}>Community highlights + next scene</Text>
          </View>
          <AnimatedPressable
            onPress={() => {
              Haptics.selectionAsync();
              router.replace("/");
            }}
            style={styles.backBtn}
            scaleDown={0.9}
          >
            <Feather name="home" size={20} color={Colors.palette.textSecondary} />
          </AnimatedPressable>
        </View>

        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad + 24 }]}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View entering={FadeInUp.duration(350).springify().damping(18)}>
            <View style={styles.communityHero}>
              <View style={styles.heroTextWrap}>
                <Text style={styles.heroPill}>Social-first practice loop</Text>
                <Text style={styles.heroTitle}>Post a win, grab new fire drills.</Text>
                <Text style={styles.heroCopy}>
                  This is a social mirror feed - no mutations, no accounts, just quick challenges.
                </Text>
              </View>
            </View>
          </Animated.View>

          {snapshot && (
            <Animated.View entering={FadeInDown.delay(100).duration(300)}>
              <View style={styles.snapshotCard}>
                <View style={styles.snapshotHeader}>
                  <Text style={styles.snapshotTitle}>Pinned from your latest feedback</Text>
                  <Feather name="star" size={14} color={Colors.palette.warning} />
                </View>
                <ScoreRing
                  label={snapshot.scenarioName}
                  value={snapshot.overall}
                  size={92}
                  maxValue={100}
                  color={snapshot.overall >= 80 ? Colors.palette.success : Colors.palette.warning}
                />
                <View style={styles.snapshotMetrics}>
                  <Text style={styles.snapshotMeta}>
                    {snapshot.messageCount} exchanges | {new Date(snapshot.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Text>
                  <View style={styles.scoreDimensionGrid}>
                    {SCORE_DIMENSIONS.map((dimension) => (
                      <View key={dimension.key} style={styles.dimensionPill}>
                        <Text style={styles.dimensionLabel}>{dimension.label}</Text>
                        <Text style={[styles.dimensionValue, { color: dimension.color }]}>
                          {snapshot[dimension.key]}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            </Animated.View>
          )}

          <Animated.View entering={FadeInDown.delay(160).duration(320)} style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Community feed</Text>
            <Text style={styles.sectionAction}>Live preview</Text>
          </Animated.View>

          <FlatList
            data={COMMUNITY_FEED}
            keyExtractor={(item) => item.id}
            renderItem={({ item, index }) => (
              <Animated.View entering={FadeInRight.delay(index * 60).duration(280)}>
                <SocialFeedCard
                      kind={item.kind}
                      author={item.author}
                      title={item.title}
                  body={item.body}
                  score={item.score}
                  category={item.category}
                  reaction={item.reaction}
                  onPress={item.scenarioId
                    ? () => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        router.push({
                          pathname: "/session/[scenarioId]",
                          params: { scenarioId: item.scenarioId },
                        });
                      }
                    : undefined}
                  style={styles.feedCard}
                />
              </Animated.View>
            )}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.feedList}
          />

          <Animated.View entering={FadeInDown.delay(200).duration(300)} style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Quick jump into practice</Text>
            <Text style={styles.sectionAction}>Open scenario</Text>
          </Animated.View>

          <View style={styles.quickCards}>
            {QUICK_SCENARIOS.map((item, index) => (
              <Animated.View
                key={item.id}
                entering={FadeInDown.delay(220 + index * 60).duration(280)}
              >
                <AnimatedPressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    router.push({
                      pathname: "/session/[scenarioId]",
                      params: { scenarioId: item.id },
                    });
                  }}
                  scaleDown={0.97}
                  haptic
                  style={styles.quickCard}
                >
                  <View style={styles.quickTop}>
                    <Text style={styles.quickTitle}>{item.title}</Text>
                    <View
                      style={[
                        styles.quickDifficulty,
                        { backgroundColor: `${DIFFICULTY_META[item.difficulty].color}22` },
                      ]}
                    >
                      <Text
                        style={[
                          styles.quickDifficultyText,
                          { color: DIFFICULTY_META[item.difficulty].color },
                        ]}
                      >
                        {DIFFICULTY_META[item.difficulty].label}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.quickSnippet}>{item.snippet}</Text>
                  <Text style={styles.quickCategory}>{item.category}</Text>
                <Text style={styles.quickActionLabel}>Practice now {"->"}</Text>
                </AnimatedPressable>
              </Animated.View>
            ))}
          </View>
        </ScrollView>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientBg: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: Colors.palette.textPrimary,
  },
  headerSubtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textSecondary,
    marginTop: 2,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 14,
  },
  communityHero: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 18,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
  },
  heroTextWrap: {
    gap: 6,
  },
  heroPill: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    color: Colors.palette.indigo,
    letterSpacing: 0.3,
  },
  heroTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 20,
    lineHeight: 26,
    color: Colors.palette.textPrimary,
  },
  heroCopy: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 19,
    color: Colors.palette.textSecondary,
  },
  snapshotCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    gap: 12,
  },
  snapshotHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  snapshotTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textPrimary,
  },
  snapshotMetrics: {
    gap: 10,
  },
  snapshotMeta: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
  scoreDimensionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  dimensionPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 3,
    backgroundColor: Colors.palette.surface,
  },
  dimensionLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 10,
    color: Colors.palette.textMuted,
  },
  dimensionValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 13,
  },
  sectionHeader: {
    marginTop: 4,
    marginBottom: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.palette.textPrimary,
  },
  sectionAction: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textMuted,
  },
  feedList: {
    paddingRight: 20,
    gap: 10,
  },
  feedCard: {
    marginRight: 0,
  },
  quickCards: {
    gap: 10,
  },
  quickCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    padding: 14,
    gap: 8,
  },
  quickTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  quickTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textPrimary,
    flex: 1,
    lineHeight: 20,
  },
  quickSnippet: {
    fontFamily: "Inter_400Regular",
    fontSize: 12.5,
    color: Colors.palette.textSecondary,
    lineHeight: 18,
  },
  quickCategory: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textMuted,
  },
  quickDifficulty: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
  },
  quickDifficultyText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 10,
    letterSpacing: 0.2,
  },
  quickActionLabel: {
    marginTop: 2,
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.indigo,
  },
});
