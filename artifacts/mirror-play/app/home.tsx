import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated as RNAnimated,
  FlatList,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeInDown, FadeInUp, ZoomIn } from "react-native-reanimated";
import XpBar from "@/components/XpBar";
import StreakBadge from "@/components/StreakBadge";
import DailyLimitBar from "@/components/DailyLimitBar";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import AnimatedPressable from "@/components/AnimatedPressable";
import ScenarioCard from "@/components/ScenarioCard";
import Colors from "@/constants/colors";
import { getApiUrl } from "@/lib/query-client";
import { authHeaders } from "@/lib/supabase";
import { fallbackScenarioCatalog } from "@/lib/scenario-catalog";
import { loadScenarios } from "@/lib/scenarios";
import type { Scenario, GamificationProfile } from "@/lib/types";
import { InsightCardCompact, getTodaysInsight } from "@/components/InsightCard";

const CATEGORIES = ["All", "Career", "Personal", "Family", "Relationships"];

const QUICK_NAV_CARDS = [
  {
    id: "community-link",
    title: "Join the social feed",
    subtitle: "See how others practice pressure situations",
    button: "Go to Community",
    route: "/community" as const,
    icon: "users" as const,
    premiumOnly: true,
  },
  {
    id: "progress-link",
    title: "Your progress",
    subtitle: "Review history and track your profile growth",
    button: "View Progress",
    route: "/profile" as const,
    icon: "trending-up" as const,
    premiumOnly: false,
  },
];

const DIFFICULTY_ORDER: Record<string, number> = { easy: 0, medium: 1, hard: 2 };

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

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [unlockedIds, setUnlockedIds] = useState<string[]>([]);
  const [totalSessionsCount, setTotalSessionsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [gamificationProfile, setGamificationProfile] = useState<GamificationProfile | null>(null);

  const [lockedModalScenario, setLockedModalScenario] = useState<Scenario | null>(null);

  const [celebrationIds, setCelebrationIds] = useState<string[]>([]);
  const [showUnlockBanner, setShowUnlockBanner] = useState(false);
  const bannerOpacity = useRef(new RNAnimated.Value(0)).current;
  const bannerTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevUnlockedIds = useRef<string[]>([]);

  useEffect(() => {
    return () => {
      if (bannerTimeout.current) clearTimeout(bannerTimeout.current);
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      const previousIds = prevUnlockedIds.current;
      fetchScenarios(previousIds);
      fetchGamificationProfile();
    }, [])
  );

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
  const isPremium = gamificationProfile?.isPremium ?? false;
  const socialBoosters = QUICK_NAV_CARDS.filter(
    (c) => !c.premiumOnly || isPremium
  );

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
      style={styles.gradientBg}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.headerRow}>
        <View style={styles.headerBrand}>
          <Text style={styles.appName}>Mirror Play</Text>
          <View style={styles.appNameAccent} />
          <Text style={styles.subtitle}>Practice with social momentum</Text>
        </View>
        <View style={styles.headerBtns}>
          <AnimatedPressable
            onPress={() => {
              Haptics.selectionAsync();
              router.replace("/");
            }}
            style={styles.historyBtn}
            scaleDown={0.9}
          >
            <Feather name="home" size={20} color={Colors.palette.textSecondary} />
          </AnimatedPressable>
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
              router.push("/community");
            }}
            style={styles.historyBtn}
            scaleDown={0.9}
          >
            <Feather name="users" size={20} color={Colors.palette.textSecondary} />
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
          <AnimatedPressable
            onPress={() => {
              Haptics.selectionAsync();
              router.push("/settings" as Parameters<typeof router.push>[0]);
            }}
            style={styles.historyBtn}
            scaleDown={0.9}
          >
            <Feather name="settings" size={20} color={Colors.palette.textSecondary} />
          </AnimatedPressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <SkeletonLoader />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Feather name="alert-circle" size={40} color={Colors.palette.danger} />
          <Text style={styles.errorText}>{error}</Text>
          <AnimatedPressable
            onPress={() => fetchScenarios()}
            style={styles.retryBtn}
            haptic
            scaleDown={0.94}
          >
            <Text style={styles.retryText}>Try Again</Text>
          </AnimatedPressable>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.listContent, { paddingBottom: bottomPad + 20 }]}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <>
              {isPremium && (
              <Animated.View entering={FadeInUp.delay(50).duration(450).springify().damping(14).stiffness(100)}>
                <LinearGradient
                  colors={[Colors.palette.glassSurface, Colors.palette.glassSurfaceHover]}
                  style={styles.heroCard}
                >
                  <View style={styles.heroTextWrap}>
                    <Text style={styles.heroEyebrow}>Social feed preview</Text>
                    <Text style={styles.heroTitle}>Practice the scenario. Share the momentum.</Text>
                    <Text style={styles.heroSubcopy}>
                      Tap a scenario, post challenge reflections, and jump into follow-up drills.
                    </Text>
                  </View>
                  <View style={styles.heroActions}>
                    {gamificationProfile ? (
                      <View style={styles.heroStatPill}>
                        <Text style={styles.heroStatLabel}>Streak</Text>
                        <Text style={styles.heroStatValue}>{gamificationProfile.currentStreak}</Text>
                      </View>
                    ) : null}
                    <AnimatedPressable
                      onPress={() => router.push("/community")}
                      style={styles.heroCommunityBtn}
                      scaleDown={0.96}
                    >
                      <Feather name="users" size={15} color={Colors.palette.textPrimary} />
                      <Text style={styles.heroCommunityText}>Open Community</Text>
                    </AnimatedPressable>
                  </View>
                </LinearGradient>
              </Animated.View>
              )}

              <InsightCardCompact
                insight={getTodaysInsight()}
                onPress={() => {
                  Haptics.selectionAsync();
                  router.push("/insights" as Parameters<typeof router.push>[0]);
                }}
                delay={90}
              />

              <View style={styles.quickNavRow}>
                {socialBoosters.map((item, i) => (
                  <Animated.View key={item.id} entering={FadeInUp.delay(120 + i * 70).duration(350).springify().damping(16)}>
                  <AnimatedPressable
                    onPress={() => {
                      Haptics.selectionAsync();
                      if (item.route === "/community") {
                        router.push("/community");
                      } else {
                        router.push(item.route);
                      }
                    }}
                    style={styles.quickNavCard}
                    scaleDown={0.97}
                    haptic
                  >
                    <View style={styles.quickNavIconWrap}>
                      <Feather name={item.icon} size={15} color={Colors.palette.indigo} />
                    </View>
                    <View style={styles.quickNavTextWrap}>
                      <Text style={styles.quickNavTitle} numberOfLines={2}>
                        {item.title}
                      </Text>
                      <Text style={styles.quickNavSub} numberOfLines={2}>
                        {item.subtitle}
                      </Text>
                    </View>
                    <Text style={styles.quickNavBtn}>{item.button}</Text>
                  </AnimatedPressable>
                  </Animated.View>
                ))}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoriesContent}
                style={styles.categoriesBar}
                nestedScrollEnabled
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
    </LinearGradient>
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
        <AnimatedPressable
          style={styles.modalBackdrop}
          onPress={onClose}
          haptic
          scaleDown={0.99}
        >
        <AnimatedPressable style={styles.modalSheet} onPress={() => {}} scaleDown={1} accessibilityLabel="Close lock details">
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
              {hint ? `You're close - ${hint}` : "Keep practicing to unlock this skill"}
            </Text>
          </View>

          <AnimatedPressable onPress={onClose} style={styles.modalCloseBtn} scaleDown={0.96}>
            <Text style={styles.modalCloseBtnText}>Got it</Text>
          </AnimatedPressable>
        </AnimatedPressable>
      </AnimatedPressable>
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
            ...(active
              ? {
                  shadowColor: Colors.palette.indigo,
                  shadowOpacity: 0.4,
                  shadowOffset: { width: 0, height: 2 },
                  shadowRadius: 8,
                  elevation: 3,
                }
              : {}),
          },
        ]}
      >
        <Text
          style={[
            styles.categoryPillText,
            { color: active ? Colors.palette.textPrimary : Colors.palette.textSecondary },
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

const styles = StyleSheet.create({
  gradientBg: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingHorizontal: 20,
    paddingBottom: 16,
    paddingTop: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface + "80",
  },
  headerBrand: {
    flex: 1,
  },
  heroCard: {
    marginBottom: 14,
    borderRadius: 26,
    padding: 24,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorderStrong,
    backgroundColor: Colors.palette.glassSurface,
    gap: 16,
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 12 },
    shadowRadius: 36,
    elevation: 10,
    overflow: "hidden",
  },
  heroTextWrap: {
    gap: 6,
  },
  heroEyebrow: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    letterSpacing: 0.3,
    color: Colors.palette.indigo,
  },
  heroTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.4,
    color: Colors.palette.textPrimary,
  },
  heroSubcopy: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 19,
    color: Colors.palette.textSecondary,
  },
  heroActions: {
    marginTop: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  heroStatPill: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
    flex: 1,
    maxWidth: 140,
    gap: 2,
  },
  heroStatLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 10.5,
    color: Colors.palette.textMuted,
  },
  heroStatValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 22,
    color: Colors.palette.textPrimary,
    lineHeight: 22,
  },
  heroCommunityBtn: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: Colors.palette.indigo + "22",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  heroCommunityText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.textPrimary,
  },
  quickNavRow: {
    gap: 10,
    marginBottom: 12,
  },
  quickNavCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    padding: 14,
    gap: 8,
  },
  quickNavIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.palette.indigo + "20",
  },
  quickNavTextWrap: {
    gap: 2,
  },
  quickNavTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.textPrimary,
  },
  quickNavSub: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textSecondary,
    lineHeight: 16,
  },
  quickNavBtn: {
    fontFamily: "Inter_500Medium",
    fontSize: 11.5,
    color: Colors.palette.indigo,
  },
  headerBtns: {
    flexDirection: "row",
    gap: 8,
  },
  appName: {
    fontFamily: "Inter_700Bold",
    fontSize: 34,
    color: Colors.palette.textPrimary,
    letterSpacing: -1,
  },
  appNameAccent: {
    height: 3,
    width: 48,
    borderRadius: 2,
    backgroundColor: Colors.palette.indigo,
    marginTop: 4,
    marginBottom: 2,
    opacity: 0.8,
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.6,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 8,
    elevation: 2,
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
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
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
    paddingVertical: 4,
    gap: 8,
  },
  categoryPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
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
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 22,
    padding: 20,
    marginHorizontal: 2,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorderStrong,
    gap: 16,
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 24,
    elevation: 6,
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
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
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
    borderWidth: 1,
    borderColor: Colors.palette.indigo + "66",
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    marginTop: 4,
  },
  retryText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textPrimary,
  },
  progressContainer: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    gap: 8,
  },
  focusSection: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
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
    borderColor: Colors.palette.glassBorder,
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
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.palette.slateBorder,
    overflow: "hidden",
  },
  progressBarFill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.palette.indigo,
  },
  unlockBanner: {
    position: "absolute",
    left: 20,
    right: 20,
    backgroundColor: Colors.palette.glassSurfaceStrong,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.palette.success + "55",
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    elevation: 10,
    shadowColor: Colors.palette.success,
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 16,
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
    backgroundColor: Colors.palette.glassSurface,
    borderTopWidth: 1,
    borderTopColor: Colors.palette.glassBorderStrong,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 26,
    paddingBottom: 44,
    gap: 16,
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
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 4,
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.45,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 20,
    elevation: 8,
  },
  modalCloseBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.textPrimary,
  },
});
