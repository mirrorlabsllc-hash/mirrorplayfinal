import React, { useEffect, useState } from "react";
import {
  Dimensions,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import AnimatedPressable from "@/components/AnimatedPressable";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  SlideInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import ConfettiOverlay from "@/components/ConfettiOverlay";
import Colors from "@/constants/colors";
import type { SessionReward } from "@/lib/types";

interface Props {
  visible: boolean;
  reward: SessionReward;
  onDismiss: () => void;
}

const { width: SW } = Dimensions.get("window");

export default function RewardOverlay({ visible, reward, onDismiss }: Props) {
  const [confetti, setConfetti] = useState(false);
  const xpFill = useSharedValue(0);

  useEffect(() => {
    if (!visible) return;
    if (reward.leveledUp || reward.newAchievements.length > 0) {
      setConfetti(true);
    }
    const pct =
      reward.nextLevelXp > 0
        ? Math.min(reward.currentLevelXp / reward.nextLevelXp, 1)
        : 0;
    xpFill.value = 0;
    xpFill.value = withDelay(
      600,
      withTiming(pct, { duration: 1000, easing: Easing.out(Easing.cubic) }),
    );
  }, [visible]);

  const barStyle = useAnimatedStyle(() => ({
    width: `${xpFill.value * 100}%`,
  }));

  if (!visible) return null;

  return (
    <Modal transparent animationType="fade" visible={visible}>
      <View style={styles.backdrop}>
        <ConfettiOverlay trigger={confetti} />

        <Animated.View
          entering={SlideInDown.duration(500).easing(Easing.out(Easing.cubic))}
          style={styles.sheet}
        >
          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Header */}
            <Animated.View entering={FadeInUp.delay(200)} style={styles.headerArea}>
              {reward.leveledUp ? (
                <>
                  <Text style={styles.levelUpEmoji}>{`\u{1F389}`}</Text>
                  <Text style={styles.levelUpTitle}>Level Up!</Text>
                  <Text style={styles.levelUpSub}>
                    You reached Level {reward.newLevel}
                  </Text>
                </>
              ) : (
                <>
                  <Text style={styles.xpEmoji}>{`\u26A1`}</Text>
                  <Text style={styles.xpTitle}>+{reward.xpEarned} XP</Text>
                </>
              )}
            </Animated.View>

            {/* XP Bar */}
            <Animated.View entering={FadeIn.delay(400)} style={styles.xpBarSection}>
              <View style={styles.xpLevelRow}>
                <View style={styles.levelBadge}>
                  <Text style={styles.levelText}>Lv {reward.newLevel}</Text>
                </View>
                <Text style={styles.xpNumbers}>
                  {reward.currentLevelXp} / {reward.nextLevelXp} XP
                </Text>
              </View>
              <View style={styles.xpBarBg}>
                <Animated.View style={[styles.xpBarFill, barStyle]}>
                  <LinearGradient
                    colors={[Colors.palette.indigo, Colors.palette.indigoLight]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={StyleSheet.absoluteFill}
                  />
                </Animated.View>
              </View>
            </Animated.View>

            {/* XP Breakdown */}
            <Animated.View entering={FadeInDown.delay(600)} style={styles.breakdownCard}>
              <Text style={styles.breakdownTitle}>XP Breakdown</Text>
              {reward.xpBreakdown.map((item, i) => (
                <View key={i} style={styles.breakdownRow}>
                  <Text style={styles.breakdownLabel}>{item.label}</Text>
                  <Text style={styles.breakdownAmount}>+{item.amount}</Text>
                </View>
              ))}
              <View style={styles.breakdownDivider} />
              <View style={styles.breakdownRow}>
                <Text style={styles.breakdownTotalLabel}>Total</Text>
                <Text style={styles.breakdownTotalAmount}>
                  +{reward.xpEarned}
                </Text>
              </View>
            </Animated.View>

            {/* Streak */}
            {reward.currentStreak > 0 && (
              <Animated.View entering={FadeInDown.delay(750)} style={styles.streakCard}>
                  <Text style={styles.streakEmoji}>{`\u{1F525}`}</Text>
                <View style={styles.streakInfo}>
                  <Text style={styles.streakCount}>
                    {reward.currentStreak} Day Streak
                  </Text>
                  {reward.currentStreak >= reward.longestStreak && reward.currentStreak > 1 && (
                    <Text style={styles.streakRecord}>New record!</Text>
                  )}
                </View>
              </Animated.View>
            )}

            {/* New Achievements */}
            {reward.newAchievements.length > 0 && (
              <Animated.View entering={FadeInDown.delay(900)} style={styles.achieveSection}>
                <Text style={styles.achieveTitle}>
                  {`\u{1F3C6}`} Achievement{reward.newAchievements.length > 1 ? "s" : ""} Unlocked!
                </Text>
                {reward.newAchievements.map((a, i) => (
                  <View key={i} style={styles.achieveRow}>
                    <Text style={styles.achieveIcon}>{a.icon}</Text>
                    <View style={styles.achieveInfo}>
                      <Text style={styles.achieveName}>{a.title}</Text>
                      <Text style={styles.achieveDesc}>{a.description}</Text>
                    </View>
                    <Text style={styles.achieveXp}>+{a.xpReward}</Text>
                  </View>
                ))}
              </Animated.View>
            )}

            {/* Daily sessions */}
            <Animated.View entering={FadeInDown.delay(1000)} style={styles.dailyRow}>
              <Feather name="clock" size={14} color={Colors.palette.textMuted} />
              <Text style={styles.dailyText}>
                {reward.dailySessionsUsed}/{reward.dailySessionsLimit} sessions used today
              </Text>
            </Animated.View>
          </ScrollView>

          {/* Dismiss */}
          <AnimatedPressable
            onPress={onDismiss}
            style={styles.dismissBtn}
            scaleDown={0.96}
            accessibilityHint="Dismiss reward panel"
            accessibilityLabel="Continue after reward"
          >
            <Text style={styles.dismissText}>Continue</Text>
            <Feather name="arrow-right" size={16} color="#FFF" />
          </AnimatedPressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: Colors.palette.glassSurface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: "85%",
    paddingBottom: 34,
  },
  scrollContent: {
    padding: 24,
    gap: 16,
  },

  /* Header */
  headerArea: {
    alignItems: "center",
    gap: 4,
    paddingVertical: 12,
  },
  levelUpEmoji: { fontSize: 48 },
  levelUpTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    color: Colors.palette.gold,
    textShadowColor: Colors.palette.goldGlow,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  levelUpSub: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.palette.textSecondary,
  },
  xpEmoji: { fontSize: 40 },
  xpTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 32,
    color: Colors.palette.indigoLight,
  },

  /* XP Bar */
  xpBarSection: { gap: 8 },
  xpLevelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  levelBadge: {
    backgroundColor: Colors.palette.gold + "22",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.palette.gold + "44",
  },
  levelText: {
    fontFamily: "Inter_700Bold",
    fontSize: 12,
    color: Colors.palette.gold,
  },
  xpNumbers: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
  xpBarBg: {
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.palette.glassSurfaceStrong,
    overflow: "hidden",
  },
  xpBarFill: {
    height: 10,
    borderRadius: 5,
    overflow: "hidden",
  },

  /* Breakdown */
  breakdownCard: {
    backgroundColor: `${Colors.palette.glassSurface}E8`,
    borderRadius: 16,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
  },
  breakdownTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.textPrimary,
    marginBottom: 2,
  },
  breakdownRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  breakdownLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textSecondary,
  },
  breakdownAmount: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.success,
  },
  breakdownDivider: {
    height: 1,
    backgroundColor: Colors.palette.glassBorder,
    marginVertical: 2,
  },
  breakdownTotalLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textPrimary,
  },
  breakdownTotalAmount: {
    fontFamily: "Inter_700Bold",
    fontSize: 15,
    color: Colors.palette.indigoLight,
  },

  /* Streak */
  streakCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: `${Colors.palette.glassSurface}C8`,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
  },
  streakEmoji: { fontSize: 28 },
  streakInfo: { gap: 2 },
  streakCount: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.palette.warning,
  },
  streakRecord: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.warning,
    opacity: 0.8,
  },

  /* Achievements */
  achieveSection: {
    gap: 10,
  },
  achieveTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.palette.gold,
    textAlign: "center",
    marginBottom: 4,
  },
  achieveRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: `${Colors.palette.glassSurface}E4`,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.palette.indigo + "44",
  },
  achieveIcon: { fontSize: 28 },
  achieveInfo: { flex: 1, gap: 2 },
  achieveName: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textPrimary,
  },
  achieveDesc: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
  achieveXp: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
    color: Colors.palette.indigo,
  },

  /* Daily */
  dailyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  dailyText: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textMuted,
  },

  /* Dismiss */
  dismissBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.palette.indigo,
    marginHorizontal: 24,
    borderRadius: 16,
    paddingVertical: 16,
  },
  dismissText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: "#FFF",
  },
});
