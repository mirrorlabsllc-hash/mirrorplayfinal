import React, { useCallback, useState } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { router } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import AnimatedPressable from "@/components/AnimatedPressable";
import AnimatedCounter from "@/components/AnimatedCounter";
import XpBar from "@/components/XpBar";
import StreakBadge from "@/components/StreakBadge";
import AchievementCard from "@/components/AchievementCard";
import Colors from "@/constants/colors";
import { getApiUrl } from "@/lib/query-client";
import { authHeaders } from "@/lib/supabase";
import type { ScoreBreakdown, UserStats, GamificationProfile } from "@/lib/types";

const CATEGORY_META: {
  key: keyof ScoreBreakdown;
  label: string;
  color: string;
  icon: React.ComponentProps<typeof Feather>["name"];
}[] = [
  { key: "clarity", label: "Clarity", color: Colors.palette.success, icon: "message-circle" },
  { key: "emotionalControl", label: "Emotional Control", color: Colors.palette.warning, icon: "shield" },
  { key: "assertiveness", label: "Assertiveness", color: Colors.palette.indigo, icon: "zap" },
  { key: "empathy", label: "Empathy", color: Colors.palette.indigoLight, icon: "heart" },
  { key: "effectiveness", label: "Effectiveness", color: Colors.palette.lavender, icon: "target" },
];

function getSkillLevel(sessionsCompleted: number): { label: string; color: string; next: number | null } {
  if (sessionsCompleted >= 10) return { label: "Advanced", color: Colors.palette.hard, next: null };
  if (sessionsCompleted >= 3) return { label: "Intermediate", color: Colors.palette.medium, next: 10 };
  return { label: "Beginner", color: Colors.palette.easy, next: 3 };
}

function getOverallAverage(stats: UserStats): number {
  const sum =
    stats.averageClarity +
    stats.averageEmotionalControl +
    stats.averageAssertiveness +
    stats.averageEmpathy +
    stats.averageEffectiveness;
  return Math.round(sum / 5);
}

function getStrength(stats: UserStats): { label: string; color: string } | null {
  const entries: { key: keyof ScoreBreakdown; value: number }[] = [
    { key: "clarity", value: stats.averageClarity },
    { key: "emotionalControl", value: stats.averageEmotionalControl },
    { key: "assertiveness", value: stats.averageAssertiveness },
    { key: "empathy", value: stats.averageEmpathy },
    { key: "effectiveness", value: stats.averageEffectiveness },
  ];
  if (entries.every((e) => e.value === 0)) return null;
  const best = entries.reduce((a, b) => (a.value >= b.value ? a : b));
  const meta = CATEGORY_META.find((c) => c.key === best.key);
  return meta ? { label: meta.label, color: meta.color } : null;
}

function getWeakness(stats: UserStats): { label: string; color: string } | null {
  const entries: { key: keyof ScoreBreakdown; value: number }[] = [
    { key: "clarity", value: stats.averageClarity },
    { key: "emotionalControl", value: stats.averageEmotionalControl },
    { key: "assertiveness", value: stats.averageAssertiveness },
    { key: "empathy", value: stats.averageEmpathy },
    { key: "effectiveness", value: stats.averageEffectiveness },
  ];
  if (entries.every((e) => e.value === 0)) return null;
  const worst = entries.reduce((a, b) => (a.value <= b.value ? a : b));
  const meta = CATEGORY_META.find((c) => c.key === worst.key);
  return meta ? { label: meta.label, color: meta.color } : null;
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const [stats, setStats] = useState<UserStats | null>(null);
  const [gamification, setGamification] = useState<GamificationProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      fetchAll();
    }, []),
  );

  async function fetchAll() {
    try {
      setLoading(true);
      const baseUrl = getApiUrl();
      const hdrs = await authHeaders();
      const [statsRes, profileRes] = await Promise.all([
        fetch(`${baseUrl}api/mirror-play/stats`, { headers: hdrs }),
        fetch(`${baseUrl}api/mirror-play/profile`, { headers: hdrs }),
      ]);
      if (statsRes.ok) setStats(await statsRes.json());
      if (profileRes.ok) setGamification(await profileRes.json());
    } catch {
      /* silently fail */
    } finally {
      setLoading(false);
    }
  }

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const skillLevel = stats ? getSkillLevel(stats.sessionsCompleted) : null;
  const overall = stats ? getOverallAverage(stats) : 0;
  const strength = stats ? getStrength(stats) : null;
  const weakness = stats ? getWeakness(stats) : null;

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
      style={styles.gradientBg}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
    >
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.headerRow}>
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
        <Text style={styles.headerTitle}>Profile</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={styles.centered}>
            <Text style={styles.loadingText}>Loading...</Text>
          </View>
        ) : !stats ? (
          <EmptyProfile />
        ) : (
          <>
            {/* Avatar + Level */}
            <Animated.View entering={FadeInUp.duration(400).springify().damping(18)}>
            <View style={styles.avatarSection}>
              <LinearGradient
                colors={[Colors.palette.indigo + "44", Colors.palette.indigoDark + "22"]}
                style={styles.avatarGradient}
              >
                <View style={styles.avatarCircle}>
                  <Feather name="user" size={36} color={Colors.palette.indigo} />
                </View>
              </LinearGradient>

              {skillLevel && (
                <View
                  style={[
                    styles.levelBadge,
                    { backgroundColor: skillLevel.color + "22", borderColor: skillLevel.color + "44" },
                  ]}
                >
                  <Feather name="award" size={13} color={skillLevel.color} />
                  <Text style={[styles.levelText, { color: skillLevel.color }]}>
                    {skillLevel.label}
                  </Text>
                </View>
              )}

              <Text style={styles.sessionCount}>
                {stats.sessionsCompleted} session{stats.sessionsCompleted !== 1 ? "s" : ""} completed
              </Text>

              {skillLevel?.next && (
                <Text style={styles.nextLevelHint}>
                  {skillLevel.next - stats.sessionsCompleted} more to reach{" "}
                  {skillLevel.next === 3 ? "Intermediate" : "Advanced"}
                </Text>
              )}
            </View>
            </Animated.View>

            {/* Gamification: XP + Streak */}
            {gamification && (
              <Animated.View entering={FadeInDown.delay(100).duration(350).springify().damping(18)}>
              <View style={styles.gamificationCard}>
                <View style={styles.gamificationTopRow}>
                  <StreakBadge streak={gamification.currentStreak} />
                  <Text style={styles.totalSessionsLabel}>
                    {gamification.totalSessions} total sessions
                  </Text>
                </View>
                <XpBar
                  level={gamification.level}
                  currentXp={gamification.currentLevelXp}
                  nextLevelXp={gamification.nextLevelXp}
                />
              </View>
              </Animated.View>
            )}

            {/* Overall Score Ring */}
            <Animated.View entering={FadeInDown.delay(200).duration(350).springify().damping(18)}>
            <View style={styles.overallCard}>
              <LinearGradient
                colors={[Colors.palette.indigo + "14", "transparent"]}
                style={StyleSheet.absoluteFill}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              />
              <View style={styles.overallScoreCircle}>
                <AnimatedCounter
                  value={overall}
                  duration={900}
                  decimals={0}
                  style={styles.overallScoreValue}
                />
                <Text style={styles.overallScoreLabel}>Overall</Text>
              </View>
              <View style={styles.overallMeta}>
                {strength && (
                  <View style={styles.metaRow}>
                    <Feather name="trending-up" size={14} color={strength.color} />
                    <Text style={styles.metaLabel}>Strongest:</Text>
                    <Text style={[styles.metaValue, { color: strength.color }]}>
                      {strength.label}
                    </Text>
                  </View>
                )}
                {weakness && (
                  <View style={styles.metaRow}>
                    <Feather name="trending-down" size={14} color={weakness.color} />
                    <Text style={styles.metaLabel}>Focus area:</Text>
                    <Text style={[styles.metaValue, { color: weakness.color }]}>
                      {weakness.label}
                    </Text>
                  </View>
                )}
              </View>
            </View>
            </Animated.View>

            {/* Category Breakdown */}
            <Animated.View entering={FadeInDown.delay(300).duration(350).springify().damping(18)}>
            <Text style={styles.sectionTitle}>Skill Breakdown</Text>
            <View style={styles.breakdownCard}>
              {CATEGORY_META.map((cat, i) => {
                const value = getStatValue(stats, cat.key);
                const delta = getDelta(stats, cat.key);
                return (
                  <View key={cat.key} style={styles.breakdownRow}>
                    <View style={[styles.iconCircle, { backgroundColor: cat.color + "22" }]}>
                      <Feather name={cat.icon} size={14} color={cat.color} />
                    </View>
                    <View style={styles.breakdownContent}>
                      <View style={styles.breakdownLabelRow}>
                        <Text style={styles.breakdownLabel}>{cat.label}</Text>
                        <View style={styles.breakdownValues}>
                          {delta !== null && delta !== 0 && (
                            <Text
                              style={[
                                styles.breakdownDelta,
                                {
                                  color:
                                    delta > 0
                                      ? Colors.palette.success
                                      : Colors.palette.danger,
                                },
                              ]}
                            >
                              {delta > 0 ? "+" : ""}
                              {(typeof delta === "number" ? delta : 0).toFixed(1)}
                            </Text>
                          )}
                          <AnimatedCounter
                            value={value}
                            duration={900}
                            decimals={0}
                            delay={200 + i * 100}
                            style={[styles.breakdownValue, { color: cat.color }]}
                          />
                        </View>
                      </View>
                      <View style={styles.barBg}>
                        <View
                          style={[
                            styles.barFill,
                            { width: `${value}%` },
                          ]}
                        >
                          <LinearGradient
                            colors={[cat.color, cat.color + "88"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={StyleSheet.absoluteFill}
                          />
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
            </Animated.View>

            {/* Quick Links */}
            <Text style={styles.sectionTitle}>Quick Links</Text>
            <View style={styles.linksCard}>
              <AnimatedPressable
                style={styles.linkRow}
                onPress={() => {
                  Haptics.selectionAsync();
                  router.push("/history");
                }}
                scaleDown={0.99}
                haptic
              >
                <View style={[styles.linkIcon, { backgroundColor: Colors.palette.indigo + "22" }]}>
                  <Feather name="clock" size={16} color={Colors.palette.indigo} />
                </View>
                <Text style={styles.linkText}>Session History</Text>
                <Feather name="chevron-right" size={18} color={Colors.palette.textMuted} />
              </AnimatedPressable>
              {gamification && !gamification.isPremium && (
                <>
                  <View style={styles.linkDivider} />
                  <AnimatedPressable
                    style={styles.linkRow}
                    onPress={() => {
                      Haptics.selectionAsync();
                      router.push("/paywall");
                    }}
                    scaleDown={0.99}
                    haptic
                  >
                    <View style={[styles.linkIcon, { backgroundColor: Colors.palette.gold + "22" }]}>
                      <Feather name="star" size={16} color={Colors.palette.gold} />
                    </View>
                    <Text style={[styles.linkText, { color: Colors.palette.gold }]}>Upgrade to Pro</Text>
                    <Feather name="chevron-right" size={18} color={Colors.palette.gold} />
                  </AnimatedPressable>
                </>
              )}
            </View>

            {/* Achievements */}
            {gamification && gamification.achievements.length > 0 && (
              <>
                <Text style={[styles.sectionTitle, { marginTop: 24 }]}>
                  Achievements ({gamification.achievements.filter((a) => a.earned).length}/
                  {gamification.achievements.length})
                </Text>
                <View style={styles.achievementsGrid}>
                  {gamification.achievements
                    .sort((a, b) => (a.earned === b.earned ? 0 : a.earned ? -1 : 1))
                    .map((a) => (
                      <AchievementCard
                        key={a.id}
                        id={a.id}
                        title={a.title}
                        description={a.description}
                        icon={a.icon}
                        xpReward={a.xpReward}
                        earned={a.earned}
                      />
                    ))}
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
    </LinearGradient>
  );
}

function EmptyProfile() {
  return (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyAvatarCircle}>
        <Feather name="user" size={40} color={Colors.palette.textMuted} />
      </View>
      <Text style={styles.emptyTitle}>No sessions yet</Text>
      <Text style={styles.emptySubtitle}>
        Complete your first practice conversation to see your communication profile.
      </Text>
      <AnimatedPressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          router.replace("/");
        }}
        style={styles.emptyBtn}
        scaleDown={0.96}
        haptic
      >
        <Text style={styles.emptyBtnText}>Start practicing</Text>
      </AnimatedPressable>
    </View>
  );
}

function getStatValue(stats: UserStats, key: keyof ScoreBreakdown): number {
  switch (key) {
    case "clarity":
      return stats.averageClarity ?? 0;
    case "emotionalControl":
      return stats.averageEmotionalControl ?? 0;
    case "assertiveness":
      return stats.averageAssertiveness ?? 0;
    case "empathy":
      return stats.averageEmpathy ?? 0;
    case "effectiveness":
      return stats.averageEffectiveness ?? 0;
  }
}

function getDelta(stats: UserStats, key: keyof ScoreBreakdown): number | null {
  if (!stats.lastBreakdown || !stats.previousBreakdown) return null;
  const last = stats.lastBreakdown[key];
  const prev = stats.previousBreakdown[key];
  if (typeof last !== 'number' || typeof prev !== 'number') return null;
  return last - prev;
}

const styles = StyleSheet.create({
  gradientBg: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  headerRow: {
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
  scrollContent: {
    paddingHorizontal: 20,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
  },
  loadingText: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textSecondary,
  },

  /* Avatar Section */
  avatarSection: {
    alignItems: "center",
    paddingTop: 8,
    paddingBottom: 24,
    gap: 10,
  },
  avatarGradient: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 2,
    borderColor: Colors.palette.indigo + "55",
    alignItems: "center",
    justifyContent: "center",
  },
  levelBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
  },
  levelText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    letterSpacing: 0.3,
  },
  sessionCount: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.palette.textSecondary,
  },
  nextLevelHint: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textMuted,
  },

  /* Gamification Card */
  gamificationCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    padding: 16,
    gap: 14,
    marginBottom: 24,
  },
  gamificationTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  totalSessionsLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textMuted,
  },

  /* Overall Score Card */
  overallCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: Colors.palette.indigo + "44",
    padding: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 22,
    marginBottom: 24,
    overflow: "hidden",
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 24,
    elevation: 6,
  },
  overallScoreCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: Colors.palette.indigo,
    alignItems: "center",
    justifyContent: "center",
  },
  overallScoreValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    color: Colors.palette.textPrimary,
    lineHeight: 32,
  },
  overallScoreLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.palette.textSecondary,
    marginTop: -2,
  },
  overallMeta: {
    flex: 1,
    gap: 10,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  metaLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textSecondary,
  },
  metaValue: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
  },

  /* Breakdown */
  sectionTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.textPrimary,
    marginBottom: 12,
  },
  breakdownCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    padding: 20,
    gap: 18,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 3,
  },
  breakdownRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  breakdownContent: {
    flex: 1,
    gap: 6,
  },
  breakdownLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  breakdownLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.textSecondary,
  },
  breakdownValues: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  breakdownDelta: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
  },
  breakdownValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  barBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.palette.slateBorder,
    overflow: "hidden",
  },
  barFill: {
    height: 6,
    borderRadius: 3,
  },

  /* Quick Links */
  linksCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    overflow: "hidden",
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
  },
  linkIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  linkText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.palette.textPrimary,
    flex: 1,
  },
  linkDivider: {
    height: 1,
    backgroundColor: Colors.palette.slateBorder,
    marginHorizontal: 16,
  },

  /* Empty State */
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    gap: 12,
  },
  emptyAvatarCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  emptyTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 20,
    color: Colors.palette.textPrimary,
  },
  emptySubtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textSecondary,
    textAlign: "center",
    paddingHorizontal: 40,
    lineHeight: 21,
  },
  emptyBtn: {
    backgroundColor: Colors.palette.indigo,
    borderRadius: 18,
    paddingHorizontal: 28,
    paddingVertical: 16,
    marginTop: 8,
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.45,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 20,
    elevation: 8,
  },
  emptyBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.textPrimary,
  },

  /* Achievements */
  achievementsGrid: {
    gap: 10,
  },
});

