import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated as RNAnimated,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import AnimatedCounter from "@/components/AnimatedCounter";
import XpBar from "@/components/XpBar";
import StreakBadge from "@/components/StreakBadge";
import DailyLimitBar from "@/components/DailyLimitBar";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import AnimatedPressable from "@/components/AnimatedPressable";
import ScenarioCard from "@/components/ScenarioCard";
import Colors from "@/constants/colors";
import { getApiUrl } from "@/lib/query-client";
import { authHeaders } from "@/lib/supabase";
import { fallbackScenarioCatalog } from "@/lib/scenario-catalog";
import { loadScenarios } from "@/lib/scenarios";
import type { Scenario, UserStats, GamificationProfile } from "@/lib/types";
import {
  ONBOARDING_COMPLETE_KEY,
  consumeSkippedOnboardingAllowance,
} from "./onboarding";

const CATEGORIES = ["All", "Career", "Personal", "Family", "Relationships"];

const DIFFICULTY_ORDER: Record<string, number> = { easy: 0, medium: 1, hard: 2 };

function getSkillLevel(sessionsCompleted: number): { label: string; color: string } {
  if (sessionsCompleted >= 10) return { label: "Advanced", color: Colors.palette.hard };
  if (sessionsCompleted >= 3) return { label: "Intermediate", color: Colors.palette.medium };
  return { label: "Beginner", color: Colors.palette.easy };
}

function getUnlockHint(
  scenario: Scenario,
  completedIds: string[],
  scenarios: Scenario[],
  totalSessionsCount: number
): string {
  const completedByDifficulty: Record<string, number> = { easy: 0, medium: 0, hard: 0 };
  for (const id of completedIds) {
    const sc = scenarios.find((s) => s.id === id);
    if (sc) completedByDifficulty[sc.difficulty]++;
  }

  if (scenario.difficulty === "medium") {
    return "1 more practice to unlock";
  }
  if (scenario.difficulty === "hard") {
    const sessionsToGo = Math.max(0, 3 - totalSessionsCount);
    if (completedByDifficulty.medium === 0 && sessionsToGo > 0) {
      return `${sessionsToGo} more practice${sessionsToGo !== 1 ? "s" : ""} to unlock`;
    }
    return "Complete 1 intermediate skill to unlock";
  }
  return "";
}

function computeUnlockedIds(
  completedIds: string[],
  scenarios: Scenario[],
  totalSessionsCount: number
): string[] {
  const completedByDifficulty: Record<string, number> = { easy: 0, medium: 0, hard: 0 };
  for (const id of completedIds) {
    const sc = scenarios.find((scenario) => scenario.id === id);
    if (sc) completedByDifficulty[sc.difficulty]++;
  }

  const totalCompleted = completedIds.length;
  const mediumUnlocked = totalCompleted >= 1;
  const hardUnlocked = completedByDifficulty.medium >= 1 || totalSessionsCount >= 3;

  const unlocked: string[] = [];
  for (const scenario of scenarios) {
    if (scenario.difficulty === "easy") {
      unlocked.push(scenario.id);
    } else if (scenario.difficulty === "medium" && mediumUnlocked) {
      unlocked.push(scenario.id);
    } else if (scenario.difficulty === "hard" && hardUnlocked) {
      unlocked.push(scenario.id);
    }
  }

  return unlocked;
}

function getProgressToNextTier(
  completedIds: string[],
  unlockedIds: string[],
  scenarios: Scenario[],
  totalSessionsCount: number
): { current: number; total: number; label: string } | null {
  const completedByDifficulty: Record<string, number> = { easy: 0, medium: 0, hard: 0 };
  for (const id of completedIds) {
    const sc = scenarios.find((s) => s.id === id);
    if (sc) completedByDifficulty[sc.difficulty]++;
  }

  const hasMedium = scenarios.some((s) => s.difficulty === "medium");
  const hasHard = scenarios.some((s) => s.difficulty === "hard");
  const mediumUnlocked = scenarios
    .filter((s) => s.difficulty === "medium")
    .every((s) => unlockedIds.includes(s.id));
  const hardUnlocked = scenarios
    .filter((s) => s.difficulty === "hard")
    .every((s) => unlockedIds.includes(s.id));

  if (hasMedium && !mediumUnlocked) {
    const totalCompleted = completedIds.length;
    return { current: Math.min(totalCompleted, 1), total: 1, label: "to unlock Intermediate" };
  }

  if (hasHard && !hardUnlocked) {
    if (completedByDifficulty.medium >= 1) {
      return null;
    }
    return { current: Math.min(totalSessionsCount, 3), total: 3, label: "to unlock Advanced" };
  }

  return null;
}

function normalizeSessionResponse(value: unknown): { scenarioId: string }[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is { scenarioId: string } => {
    return (
      typeof item === "object" &&
      item !== null &&
      typeof (item as { scenarioId?: unknown }).scenarioId === "string"
    );
  });
}

export default function ScenariosScreen() {
  const insets = useSafeAreaInsets();
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [unlockedIds, setUnlockedIds] = useState<string[]>([]);
  const [totalSessionsCount, setTotalSessionsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [stats, setStats] = useState<UserStats | null>(null);
  const [statsLoaded, setStatsLoaded] = useState(false);
  const [gamificationProfile, setGamificationProfile] = useState<GamificationProfile | null>(null);
  const [onboardingChecked, setOnboardingChecked] = useState(false);

  const [lockedModalScenario, setLockedModalScenario] = useState<Scenario | null>(null);

  const [celebrationIds, setCelebrationIds] = useState<string[]>([]);
  const [showUnlockBanner, setShowUnlockBanner] = useState(false);
  const bannerOpacity = useRef(new RNAnimated.Value(0)).current;
  const bannerTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevUnlockedIds = useRef<string[]>([]);

  useEffect(() => {
    checkOnboarding();
    return () => {
      if (bannerTimeout.current) clearTimeout(bannerTimeout.current);
    };
  }, []);

  async function checkOnboarding() {
    try {
      const localCompletedAt = await AsyncStorage.getItem(ONBOARDING_COMPLETE_KEY);
      if (localCompletedAt) {
        setOnboardingChecked(true);
        return;
      }

      const baseUrl = getApiUrl();
      const res = await fetch(`${baseUrl}api/mirror-play/profile`, {
        headers: await authHeaders(),
      });

      if (res.ok) {
        const profile = (await res.json()) as GamificationProfile;
        const completedAt = profile.preferences?.onboardingCompletedAt;
        if (completedAt) {
          await AsyncStorage.setItem(ONBOARDING_COMPLETE_KEY, completedAt);
          setGamificationProfile(profile);
          setOnboardingChecked(true);
          return;
        }
      }

      if (!consumeSkippedOnboardingAllowance()) {
        router.replace("/onboarding" as Parameters<typeof router.replace>[0]);
        return;
      }
    } catch {
      // If onboarding cannot be verified, allow the home screen instead of trapping users.
    }
    setOnboardingChecked(true);
  }

  useFocusEffect(
    useCallback(() => {
      const previousIds = prevUnlockedIds.current;
      fetchScenarios(previousIds);
      fetchStats();
      fetchGamificationProfile();
    }, [])
  );

  async function fetchStats() {
    try {
      const baseUrl = getApiUrl();
      const res = await fetch(`${baseUrl}api/mirror-play/stats`, { headers: await authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch {} finally {
      setStatsLoaded(true);
    }
  }

  async function fetchGamificationProfile() {
    try {
      const baseUrl = getApiUrl();
      const res = await fetch(`${baseUrl}api/mirror-play/profile`, { headers: await authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setGamificationProfile(data);
      }
    } catch {}
  }

  async function fetchScenarios(previousIds?: string[]) {
    try {
      setLoading(true);
      setError(null);
      const baseUrl = getApiUrl();
      const [rawScenarios, sessionData] = await Promise.all([
        loadScenarios().catch((error) => {
          console.error("Failed to load scenarios", error);
          return fallbackScenarioCatalog;
        }),
        fetch(`${baseUrl}api/mirror-play/sessions`, { headers: await authHeaders() })
          .then(async (res) => {
            if (!res.ok) {
              return [] as { scenarioId: string }[];
            }
            const raw = await res.json().catch(() => []);
            return normalizeSessionResponse(raw);
          })
          .catch(() => [] as { scenarioId: string }[]),
      ]);

      const scenarioData = rawScenarios.length > 0 ? rawScenarios : fallbackScenarioCatalog;

      if (scenarioData.length === 0) {
        throw new Error("Failed to load scenarios");
      }

      const completedScenarioIds = [...new Set(sessionData.map((session) => session.scenarioId))];
      const newTotalSessions = sessionData.length;
      const newUnlockedIds = computeUnlockedIds(
        completedScenarioIds,
        scenarioData,
        newTotalSessions
      );

      setScenarios(scenarioData);
      setCompletedIds(completedScenarioIds);
      setUnlockedIds(newUnlockedIds);
      setTotalSessionsCount(newTotalSessions);

      if (previousIds && previousIds.length > 0) {
        const newlyUnlocked = newUnlockedIds.filter((id) => !previousIds.includes(id));
        if (newlyUnlocked.length > 0) {
          setCelebrationIds(newlyUnlocked);
          triggerUnlockBanner();
        }
      }
      prevUnlockedIds.current = newUnlockedIds;
    } catch {
      setError("Could not load scenarios. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function triggerUnlockBanner() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (bannerTimeout.current) clearTimeout(bannerTimeout.current);
    setShowUnlockBanner(true);
    bannerOpacity.setValue(0);
    RNAnimated.timing(bannerOpacity, {
      toValue: 1,
      duration: 350,
      useNativeDriver: true,
    }).start();
    bannerTimeout.current = setTimeout(() => {
      RNAnimated.timing(bannerOpacity, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }).start(() => {
        setShowUnlockBanner(false);
        setCelebrationIds([]);
      });
    }, 3500);
  }

  const filtered = (
    selectedCategory === "All"
      ? scenarios
      : scenarios.filter((s) => s.category === selectedCategory)
  ).slice().sort((a, b) => {
    const aLocked = !unlockedIds.includes(a.id) ? 2 : 0;
    const bLocked = !unlockedIds.includes(b.id) ? 2 : 0;
    const aCompleted = completedIds.includes(a.id) ? 1 : 0;
    const bCompleted = completedIds.includes(b.id) ? 1 : 0;
    const aSort = aLocked || aCompleted;
    const bSort = bLocked || bCompleted;
    if (aSort !== bSort) return aSort - bSort;
    return (DIFFICULTY_ORDER[a.difficulty] ?? 0) - (DIFFICULTY_ORDER[b.difficulty] ?? 0);
  });

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const progressInfo = getProgressToNextTier(
    completedIds,
    unlockedIds,
    scenarios,
    totalSessionsCount
  );

  if (!onboardingChecked) return null;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.appName}>Mirror Play</Text>
          <Text style={styles.subtitle}>Practice real conversations</Text>
        </View>
        <View style={styles.headerBtns}>
          <AnimatedPressable
            onPress={() => {
              Haptics.selectionAsync();
              router.push("/history");
            }}
            style={styles.historyBtn}
            scaleDown={0.9}
          >
            <Feather name="clock" size={20} color={Colors.palette.textSecondary} />
          </AnimatedPressable>
          <AnimatedPressable
            onPress={() => {
              Haptics.selectionAsync();
              router.push("/profile");
            }}
            style={styles.historyBtn}
            scaleDown={0.9}
          >
            <Feather name="user" size={20} color={Colors.palette.textSecondary} />
          </AnimatedPressable>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoriesContent}
        style={styles.categoriesBar}
      >
        {CATEGORIES.map((item) => {
          const active = item === selectedCategory;
          return (
            <CategoryPill
              key={item}
              label={item}
              active={active}
              onPress={() => {
                Haptics.selectionAsync();
                setSelectedCategory(item);
              }}
            />
          );
        })}
      </ScrollView>

      {loading ? (
        <View style={styles.centered}>
          <SkeletonLoader />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Feather name="alert-circle" size={40} color={Colors.palette.danger} />
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => fetchScenarios()} style={styles.retryBtn}>
            <Text style={styles.retryText}>Try Again</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.listContent, { paddingBottom: bottomPad + 20 }]}
          ListHeaderComponent={
            <>
              {gamificationProfile && (
                <View style={styles.gamificationRow}>
                  <View style={styles.gamificationTopRow}>
                    <StreakBadge streak={gamificationProfile.currentStreak} compact />
                    <DailyLimitBar
                      used={gamificationProfile.dailySessionsUsed}
                      limit={gamificationProfile.dailySessionsLimit}
                      isPremium={gamificationProfile.isPremium}
                    />
                  </View>
                  <XpBar
                    level={gamificationProfile.level}
                    currentXp={gamificationProfile.currentLevelXp}
                    nextLevelXp={gamificationProfile.nextLevelXp}
                  />
                </View>
              )}
              {gamificationProfile?.preferences?.breakdownArea ? (
                <FocusChips profile={gamificationProfile} />
              ) : null}
              {statsLoaded && stats ? (
                <StatsCard stats={stats} />
              ) : null}
              {progressInfo ? (
                <ProgressBar
                  current={progressInfo.current}
                  total={progressInfo.total}
                  label={progressInfo.label}
                />
              ) : null}
            </>
          }
          renderItem={({ item, index }) => {
            const isLocked = !unlockedIds.includes(item.id);
            const isCompleted = completedIds.includes(item.id);
            const isCelebrating = celebrationIds.includes(item.id);
            return (
              <Animated.View entering={FadeInDown.delay(index * 40).duration(300).springify().damping(18)}>
              <ScenarioCard
                scenario={item}
                completed={isCompleted}
                locked={isLocked}
                celebrating={isCelebrating}
                unlockHint={
                  isLocked
                    ? getUnlockHint(item, completedIds, scenarios, totalSessionsCount)
                    : undefined
                }
                onPress={() => {
                  if (isLocked) {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setLockedModalScenario(item);
                    return;
                  }
                  // Check daily limit for free users
                  if (
                    gamificationProfile &&
                    !gamificationProfile.isPremium &&
                    gamificationProfile.dailySessionsUsed >= gamificationProfile.dailySessionsLimit
                  ) {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                    router.push({ pathname: "/paywall", params: { source: "daily-limit" } });
                    return;
                  }
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.push({
                    pathname: "/session/[scenarioId]",
                    params: { scenarioId: item.id },
                  });
                }}
              />
              </Animated.View>
            );
          }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {showUnlockBanner && (
        <RNAnimated.View
          style={[styles.unlockBanner, { opacity: bannerOpacity, top: topPad + 10 }]}
        >
          <Feather name="unlock" size={16} color={Colors.palette.success} />
          <Text style={styles.unlockBannerText}>New scenario unlocked!</Text>
        </RNAnimated.View>
      )}

      {lockedModalScenario && (
        <LockedScenarioModal
          scenario={lockedModalScenario}
          hint={getUnlockHint(lockedModalScenario, completedIds, scenarios, totalSessionsCount)}
          onClose={() => setLockedModalScenario(null)}
        />
      )}
    </View>
  );
}

function formatPreferenceLabel(value: string | null | undefined): string | null {
  if (!value) return null;
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function FocusChips({ profile }: { profile: GamificationProfile }) {
  const chips = [
    {
      icon: "alert-circle" as const,
      label: "Breakdown",
      value: formatPreferenceLabel(profile.preferences.breakdownArea),
    },
    {
      icon: "target" as const,
      label: "Focus",
      value: formatPreferenceLabel(profile.preferences.focusArea),
    },
    {
      icon: "activity" as const,
      label: "Intensity",
      value: `${profile.preferences.intensity}/100`,
    },
  ].filter((chip) => chip.value);

  if (chips.length === 0) return null;

  return (
    <View style={styles.focusSection}>
      <View style={styles.focusSectionHeader}>
        <Text style={styles.focusSectionTitle}>Personal focus</Text>
        <Text style={styles.focusSectionSubtitle}>Set from onboarding</Text>
      </View>
      <View style={styles.focusChipRow}>
        {chips.map((chip) => (
          <View key={chip.label} style={styles.focusChip}>
            <Feather name={chip.icon} size={13} color={Colors.palette.indigoLight} />
            <Text style={styles.focusChipLabel}>{chip.label}:</Text>
            <Text style={styles.focusChipValue}>{chip.value}</Text>
          </View>
        ))}
      </View>
      {profile.preferences.note ? (
        <Text style={styles.focusNote} numberOfLines={2}>
          "{profile.preferences.note}"
        </Text>
      ) : null}
    </View>
  );
}

function ProgressBar({
  current,
  total,
  label,
}: {
  current: number;
  total: number;
  label: string;
}) {
  const pct = Math.min(1, current / total);
  return (
    <View style={styles.progressContainer}>
      <View style={styles.progressLabelRow}>
        <Text style={styles.progressLabel}>
          {current}/{total} conversations {label}
        </Text>
        <Text style={styles.progressPct}>{Math.round(pct * 100)}%</Text>
      </View>
      <View style={styles.progressBarBg}>
        <View style={[styles.progressBarFill, { width: `${pct * 100}%` }]} />
      </View>
    </View>
  );
}

function LockedScenarioModal({
  scenario,
  hint,
  onClose,
}: {
  scenario: Scenario;
  hint: string;
  onClose: () => void;
}) {
  const difficultyColor: Record<string, string> = {
    easy: Colors.palette.easy,
    medium: Colors.palette.medium,
    hard: Colors.palette.hard,
  };
  const diffColor = difficultyColor[scenario.difficulty] ?? Colors.palette.textMuted;

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable style={styles.modalSheet} onPress={() => {}}>
          <View style={styles.modalHandle} />

          <View style={styles.modalDiffRow}>
            <View style={[styles.modalDiffBadge, { backgroundColor: diffColor + "22" }]}>
              <Feather name="lock" size={11} color={diffColor} />
              <Text style={[styles.modalDiffText, { color: diffColor }]}>
                {scenario.difficulty.charAt(0).toUpperCase() + scenario.difficulty.slice(1)}
              </Text>
            </View>
            <Text style={styles.modalCategory}>{scenario.category}</Text>
          </View>

          <Text style={styles.modalName}>{scenario.title}</Text>
          <Text style={styles.modalDescription}>{scenario.description}</Text>

          <View style={styles.modalPersonaRow}>
            <View style={styles.modalAvatar}>
              <Feather name="user" size={14} color={Colors.palette.textSecondary} />
            </View>
            <Text style={styles.modalPersona}>{scenario.persona}</Text>
          </View>

          <View style={styles.modalHintBox}>
            <Feather name="zap" size={14} color={Colors.palette.warning} />
            <Text style={styles.modalHintText}>
              {hint ? `You're close — ${hint}` : "Keep practicing to unlock this skill"}
            </Text>
          </View>

          <Pressable onPress={onClose} style={styles.modalCloseBtn}>
            <Text style={styles.modalCloseBtnText}>Got it</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function CategoryPill({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <AnimatedPressable onPress={onPress} scaleDown={0.93}>
      <View
        style={[
          styles.categoryPill,
          {
            backgroundColor: active ? Colors.palette.indigo : Colors.palette.slateCard,
            borderColor: active ? Colors.palette.indigo : Colors.palette.slateBorder,
          },
        ]}
      >
        <Text
          style={[
            styles.categoryPillText,
            { color: active ? "#FFFFFF" : Colors.palette.textSecondary },
          ]}
        >
          {label}
        </Text>
      </View>
    </AnimatedPressable>
  );
}

function SkeletonPulse({ style, delay = 0 }: { style: any; delay?: number }) {
  const opacity = useRef(new RNAnimated.Value(0.3)).current;
  useEffect(() => {
    const anim = RNAnimated.loop(
      RNAnimated.sequence([
        RNAnimated.timing(opacity, { toValue: 0.7, duration: 800, delay, useNativeDriver: true }),
        RNAnimated.timing(opacity, { toValue: 0.3, duration: 800, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, []);
  return <RNAnimated.View style={[style, { opacity }]} />;
}

function SkeletonLoader() {
  return (
    <View style={styles.skeletonContainer}>
      {[0, 1, 2].map((i) => (
        <Animated.View
          key={i}
          entering={FadeInDown.delay(i * 80).duration(300)}
          style={styles.skeletonCard}
        >
          <View style={styles.skeletonHeader}>
            <SkeletonPulse style={styles.skeletonBadge} delay={i * 100} />
            <SkeletonPulse style={styles.skeletonBadgeSmall} delay={i * 100 + 50} />
          </View>
          <SkeletonPulse style={styles.skeletonTitle} delay={i * 100 + 100} />
          <SkeletonPulse style={styles.skeletonDesc} delay={i * 100 + 150} />
          <SkeletonPulse style={styles.skeletonDescShort} delay={i * 100 + 200} />
        </Animated.View>
      ))}
    </View>
  );
}

function StatBar({
  value,
  color,
}: {
  value: number;
  color: string;
}) {
  const pct = value;

  return (
    <View style={styles.statBarBg}>
      <View style={[styles.statBarFill, { width: `${pct}%` }]}>
        <LinearGradient
          colors={[color, color + "88"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </View>
    </View>
  );
}

function StatRow({
  label,
  value,
  delta,
  color,
  delay = 0,
}: {
  label: string;
  value: number;
  delta: number | null;
  color: string;
  delay?: number;
}) {
  return (
    <View style={styles.statRow}>
      <View style={styles.statLabelRow}>
        <Text style={styles.statLabel}>{label}</Text>
        <View style={styles.statValues}>
          {delta !== null && delta !== 0 && (
            <Text
              style={[
                styles.statDelta,
                { color: delta > 0 ? Colors.palette.success : Colors.palette.danger },
              ]}
            >
              {delta > 0 ? "+" : ""}
              {delta.toFixed(1)}
            </Text>
          )}
          <AnimatedCounter
            value={value}
            duration={900}
            decimals={0}
            delay={delay}
            style={[styles.statValue, { color }]}
          />
        </View>
      </View>
      <StatBar value={value} color={color} />
    </View>
  );
}

function StatsCard({ stats }: { stats: UserStats }) {
  const hasPrev = stats.previousBreakdown !== null && stats.lastBreakdown !== null;
  const scores = [
    {
      label: "Clarity",
      value: stats.averageClarity,
      delta: hasPrev ? stats.lastBreakdown!.clarity - stats.previousBreakdown!.clarity : null,
      color: Colors.palette.success,
    },
    {
      label: "Emotional Control",
      value: stats.averageEmotionalControl,
      delta: hasPrev ? stats.lastBreakdown!.emotionalControl - stats.previousBreakdown!.emotionalControl : null,
      color: Colors.palette.warning,
    },
    {
      label: "Assertiveness",
      value: stats.averageAssertiveness,
      delta: hasPrev ? stats.lastBreakdown!.assertiveness - stats.previousBreakdown!.assertiveness : null,
      color: Colors.palette.indigo,
    },
    {
      label: "Empathy",
      value: stats.averageEmpathy,
      delta: hasPrev ? stats.lastBreakdown!.empathy - stats.previousBreakdown!.empathy : null,
      color: Colors.palette.indigoLight,
    },
    {
      label: "Effectiveness",
      value: stats.averageEffectiveness,
      delta: hasPrev ? stats.lastBreakdown!.effectiveness - stats.previousBreakdown!.effectiveness : null,
      color: "#E06CFF",
    },
  ];

  const skillLevel = getSkillLevel(stats.sessionsCompleted);

  return (
    <GradientBorder>
      <LinearGradient
        colors={[Colors.palette.indigo + "12", "transparent"]}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      <View style={styles.statsHeader}>
        <View>
          <Text style={styles.statsTitle}>Your Communication Score</Text>
          <View style={styles.statsSubtitleRow}>
            <Text style={styles.statsSubtitle}>
              {stats.sessionsCompleted} session{stats.sessionsCompleted !== 1 ? "s" : ""} completed
            </Text>
            <View style={[styles.skillLevelBadge, { backgroundColor: skillLevel.color + "22" }]}>
              <Text style={[styles.skillLevelText, { color: skillLevel.color }]}>
                {skillLevel.label}
              </Text>
            </View>
          </View>
        </View>
        <Feather name="trending-up" size={20} color={Colors.palette.indigo} />
      </View>
      {scores.map((s, i) => (
        <StatRow
          key={s.label}
          label={s.label}
          value={s.value}
          delta={s.delta}
          color={s.color}
          delay={200 + i * 150}
        />
      ))}
    </GradientBorder>
  );
}

function GradientBorder({ children }: { children: React.ReactNode }) {
  return (
    <View style={[styles.statsCard, { borderColor: Colors.palette.indigo + "44", borderWidth: 2 }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.palette.surface,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerBtns: {
    flexDirection: "row",
    gap: 8,
  },
  appName: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    color: Colors.palette.textPrimary,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textSecondary,
    marginTop: 2,
  },
  historyBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.palette.slateCard,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  categoriesBar: {
    flexGrow: 0,
    flexShrink: 0,
    marginBottom: 12,
    overflow: "visible",
  },
  categoriesContent: {
    paddingHorizontal: 20,
    paddingVertical: 4,
    gap: 8,
  },
  categoryPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: Colors.palette.slateCard,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
  },
  categoryPillText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  gamificationRow: {
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    gap: 14,
  },
  gamificationTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 32,
  },
  skeletonContainer: {
    width: "100%",
    paddingHorizontal: 20,
    gap: 12,
  },
  skeletonCard: {
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    gap: 12,
  },
  skeletonHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  skeletonBadge: {
    width: 70,
    height: 24,
    borderRadius: 8,
    backgroundColor: Colors.palette.slateBorder,
  },
  skeletonBadgeSmall: {
    width: 50,
    height: 24,
    borderRadius: 8,
    backgroundColor: Colors.palette.slateBorder,
  },
  skeletonTitle: {
    width: "75%",
    height: 18,
    borderRadius: 6,
    backgroundColor: Colors.palette.slateBorder,
  },
  skeletonDesc: {
    width: "100%",
    height: 14,
    borderRadius: 4,
    backgroundColor: Colors.palette.slateBorder,
  },
  skeletonDescShort: {
    width: "60%",
    height: 14,
    borderRadius: 4,
    backgroundColor: Colors.palette.slateBorder,
  },
  errorText: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textSecondary,
    textAlign: "center",
  },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: Colors.palette.indigo,
    borderRadius: 12,
    marginTop: 4,
  },
  retryText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: "#FFFFFF",
  },
  statsCard: {
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    gap: 12,
    overflow: "hidden",
  },
  statsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  statsTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.textPrimary,
  },
  statsSubtitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  statsSubtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
  skillLevelBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  skillLevelText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    letterSpacing: 0.3,
  },
  statRow: {
    gap: 4,
  },
  statLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.textSecondary,
  },
  statValues: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statDelta: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
  },
  statValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  statBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.palette.slateBorder,
    overflow: "hidden",
  },
  statBarFill: {
    height: 6,
    borderRadius: 3,
  },
  progressContainer: {
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    gap: 8,
  },
  focusSection: {
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    gap: 12,
  },
  focusSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  focusSectionTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.textPrimary,
  },
  focusSectionSubtitle: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textMuted,
  },
  focusChipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  focusChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: Colors.palette.surface,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
  },
  focusChipLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
  focusChipValue: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textPrimary,
  },
  focusNote: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 19,
    color: Colors.palette.textSecondary,
  },
  progressLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  progressLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
  progressPct: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.indigo,
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.palette.slateBorder,
    overflow: "hidden",
  },
  progressBarFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.palette.indigo,
  },
  unlockBanner: {
    position: "absolute",
    left: 20,
    right: 20,
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.palette.success + "55",
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    elevation: 10,
  },
  unlockBannerText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.success,
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: Colors.palette.slateCard,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
    gap: 14,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.palette.slateBorder,
    alignSelf: "center",
    marginBottom: 4,
  },
  modalDiffRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalDiffBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  modalDiffText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    letterSpacing: 0.3,
  },
  modalCategory: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textMuted,
  },
  modalName: {
    fontFamily: "Inter_700Bold",
    fontSize: 20,
    color: Colors.palette.textPrimary,
    letterSpacing: -0.3,
  },
  modalDescription: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textSecondary,
    lineHeight: 21,
  },
  modalPersonaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  modalAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.palette.slateBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  modalPersona: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textSecondary,
  },
  modalHintBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.palette.warning + "18",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.palette.warning + "33",
    padding: 12,
  },
  modalHintText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.warning,
    flex: 1,
    lineHeight: 18,
  },
  modalCloseBtn: {
    backgroundColor: Colors.palette.indigo,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  modalCloseBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: "#FFFFFF",
  },
});
