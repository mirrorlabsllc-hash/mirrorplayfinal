import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Colors from "@/constants/colors";

interface Props {
  streak: number;
  compact?: boolean;
}

export default function StreakBadge({ streak, compact }: Props) {
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (streak < 1) return;
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [streak]);

  const glowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(pulse.value, [0, 1], [0.35, 0.8]),
    transform: [{ scale: interpolate(pulse.value, [0, 1], [1, 1.15]) }],
  }));

  if (streak < 1) {
    return (
      <View style={[styles.container, compact && styles.containerCompact]}>
        <Text style={styles.flame}>{`\u{1F525}`}</Text>
        <Text style={[styles.count, styles.countDead]}>0</Text>
      </View>
    );
  }

  const flameSize = compact ? 16 : 22;

  return (
    <View style={[styles.container, compact && styles.containerCompact]}>
      <Animated.View style={[styles.glow, glowStyle]} />
      <Text style={{ fontSize: flameSize }}>{`\u{1F525}`}</Text>
      <Text style={[styles.count, compact && styles.countCompact]}>{streak}</Text>
      {!compact && streak >= 7 && (
        <Text style={styles.label}>day streak</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.palette.glassSurface,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    position: "relative",
    overflow: "hidden",
  },
  containerCompact: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  glow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255, 107, 0, 0.16)",
    borderRadius: 16,
  },
  flame: {
    fontSize: 16,
    color: Colors.palette.warning,
  },
  count: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.palette.warning,
  },
  countCompact: {
    fontSize: 13,
  },
  countDead: {
    color: Colors.palette.textMuted,
  },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: Colors.palette.warning,
    opacity: 0.8,
    marginLeft: 2,
  },
});
