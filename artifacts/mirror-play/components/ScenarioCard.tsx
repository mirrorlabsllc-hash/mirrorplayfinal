import React, { useEffect, useRef } from "react";
import {
  Animated,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";
import type { Scenario } from "@/lib/types";

interface Props {
  scenario: Scenario;
  onPress: () => void;
  completed?: boolean;
  locked?: boolean;
  unlockHint?: string;
  celebrating?: boolean;
}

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

const categoryIcon: Record<string, "briefcase" | "users" | "heart" | "user"> = {
  Career: "briefcase",
  Personal: "users",
  Family: "heart",
  Relationships: "heart",
};

export default function ScenarioCard({ scenario, onPress, completed, locked, unlockHint, celebrating }: Props) {
  const iconName = categoryIcon[scenario.category] ?? "user";
  const diffColor = difficultyColor[scenario.difficulty] ?? Colors.palette.textMuted;
  const celebrationOpacity = useRef(new Animated.Value(0)).current;
  const pulseOpacity = useRef(new Animated.Value(0)).current;
  const isAccessible = !locked;
  const showPulse = !locked && !completed;

  useEffect(() => {
    if (celebrating) {
      Animated.sequence([
        Animated.timing(celebrationOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.delay(2500),
        Animated.timing(celebrationOpacity, { toValue: 0, duration: 500, useNativeDriver: true }),
      ]).start();
    }
  }, [celebrating]);

  useEffect(() => {
    if (showPulse) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseOpacity, { toValue: 0.12, duration: 2000, useNativeDriver: true }),
          Animated.timing(pulseOpacity, { toValue: 0, duration: 2000, useNativeDriver: true }),
        ]),
      );
      loop.start();
      return () => loop.stop();
    }
  }, [showPulse]);

  return (
    <AnimatedPressable
      onPress={onPress}
      scaleDown={locked ? 0.99 : 0.97}
      haptic
      accessibilityHint={
        isAccessible ? `Open ${scenario.title}` : "This scenario is locked"
      }
    >
      <View style={[styles.card, locked && styles.cardLocked, celebrating && styles.cardCelebrating]}>
        <LinearGradient
          colors={[
            Colors.palette.glassSurfaceStrong + "E8",
            Colors.palette.glassSurface + "44",
            Colors.palette.glassSurfaceStrong + "22",
          ]}
          style={styles.cardGlow}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
        {completed && !locked && (
          <LinearGradient
            colors={[Colors.palette.success + "18", "transparent"]}
            style={styles.completedGlow}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          />
        )}

        {showPulse && (
          <Animated.View
            style={[styles.pulseGlow, { opacity: pulseOpacity }]}
            pointerEvents="none"
          />
        )}

        {celebrating && (
          <Animated.View
            style={[styles.celebrationOverlay, { opacity: celebrationOpacity }]}
            pointerEvents="none"
          />
        )}
        {locked && (
          <View style={styles.lockOverlay}>
            <View style={styles.lockIconCircle}>
              <Feather name="lock" size={18} color={Colors.palette.textMuted} />
            </View>
            {unlockHint ? (
              <Text style={styles.lockHintText}>{unlockHint}</Text>
            ) : null}
          </View>
        )}

        <View style={locked ? styles.lockedContent : undefined}>
          <View style={styles.header}>
            <View style={[styles.categoryBadge, locked && { backgroundColor: Colors.palette.glassSurfaceStrong }]}>
              <Feather name={iconName} size={12} color={locked ? Colors.palette.textMuted : Colors.palette.indigo} />
              <Text style={[styles.categoryText, locked && styles.mutedText]}>{scenario.category}</Text>
            </View>
              <View style={styles.headerRight}>
                {completed && !locked ? <View style={styles.liveDot} /> : null}
                {completed && !locked && (
                  <View style={styles.completedBadge}>
                    <Feather name="check" size={11} color={Colors.palette.success} />
                    <Text style={styles.completedText}>Done</Text>
                  </View>
                )}
              <View style={[styles.diffBadge, { backgroundColor: (locked ? Colors.palette.textMuted : diffColor) + "22" }]}>
                <Text style={[styles.diffText, { color: locked ? Colors.palette.textMuted : diffColor }]}>
                  {difficultyLabel[scenario.difficulty]}
                </Text>
              </View>
            </View>
          </View>

          <Text style={[styles.name, locked && styles.mutedName]}>{scenario.title}</Text>
          <Text style={[styles.description, locked && styles.mutedDescription]} numberOfLines={2}>
            {scenario.description}
          </Text>

          {!locked && (
            <View style={styles.footer}>
            <View style={styles.personaRow}>
                <View style={styles.avatarPlaceholder}>
                  <Feather name="user" size={12} color={Colors.palette.textSecondary} />
                </View>
                <Text style={styles.personaText}>{scenario.persona}</Text>
              </View>
              <View style={styles.startBtn}>
                <Text style={styles.startBtnText}>
                  {completed ? "Retry" : "Practice"}
                </Text>
                <Feather name="arrow-right" size={13} color={Colors.palette.indigo} />
              </View>
            </View>
          )}
        </View>
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 20,
    padding: 24,
    marginBottom: 16,
    borderWidth: 1.2,
    borderColor: Colors.palette.glassBorderStrong,
    overflow: "hidden",
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 24,
    elevation: 6,
  },
  cardCelebrating: {
    borderColor: `${Colors.palette.success}88`,
    shadowColor: Colors.palette.success,
    shadowOpacity: 0.24,
  },
  cardGlow: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.85,
  },
  cardLocked: {
    borderColor: Colors.palette.glassBorderStrong,
    backgroundColor: Colors.palette.glassSurfaceStrong + "AA",
  },
  completedGlow: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 16,
  },
  pulseGlow: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 16,
    backgroundColor: Colors.palette.indigo + "10",
    borderWidth: 1,
    borderColor: Colors.palette.indigo + "22",
  },
  celebrationOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 16,
    backgroundColor: Colors.palette.success + "18",
    borderWidth: 2,
    borderColor: Colors.palette.success + "55",
    zIndex: 1,
  },
  lockOverlay: {
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 10,
    gap: 6,
  },
  lockIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.palette.glassSurface,
    alignItems: "center",
    justifyContent: "center",
  },
  lockHintText: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textMuted,
    textAlign: "center",
  },
  lockedContent: {
    opacity: 0.45,
  },
  mutedText: {
    color: Colors.palette.textMuted,
  },
  mutedName: {
    color: Colors.palette.textMuted,
  },
  mutedDescription: {
    color: Colors.palette.textMuted,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  completedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.palette.success + "22",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  completedText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    color: Colors.palette.success,
    letterSpacing: 0.3,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.palette.success,
    marginRight: -1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  categoryBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Colors.palette.indigo + "22",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  categoryText: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: Colors.palette.indigo,
    letterSpacing: 0.3,
  },
  diffBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  diffText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    letterSpacing: 0.3,
  },
  name: {
    fontFamily: "Inter_700Bold",
    fontSize: 19,
    color: Colors.palette.textPrimary,
    marginBottom: 8,
    letterSpacing: -0.2,
  },
  description: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textSecondary,
    lineHeight: 21,
    marginBottom: 18,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  personaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  avatarPlaceholder: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.palette.glassSurfaceStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  personaText: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
  startBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.palette.indigo + "1A",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.palette.indigo + "33",
  },
  startBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.indigo,
  },
});
