import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Colors from "@/constants/colors";

interface Props {
  level: number;
  currentXp: number;
  nextLevelXp: number;
  compact?: boolean;
}

export default function XpBar({ level, currentXp, nextLevelXp, compact }: Props) {
  const pct = nextLevelXp > 0 ? Math.min(currentXp / nextLevelXp, 1) : 0;
  const barWidth = useSharedValue(0);

  useEffect(() => {
    barWidth.value = 0;
    barWidth.value = withDelay(
      200,
      withTiming(pct, { duration: 800, easing: Easing.out(Easing.cubic) }),
    );
  }, [pct]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${barWidth.value * 100}%`,
  }));

  if (compact) {
    return (
      <View style={styles.compactRow}>
        <View style={styles.levelBadgeSmall}>
          <Text style={styles.levelTextSmall}>{level}</Text>
        </View>
        <View style={styles.compactBarBg}>
          <Animated.View style={[styles.compactBarFill, fillStyle]}>
            <LinearGradient
              colors={[Colors.palette.indigo, Colors.palette.indigoLight]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        </View>
        <Text style={styles.compactXpText}>
          {currentXp}/{nextLevelXp}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.levelBadge}>
          <Feather name="star" size={12} color={Colors.palette.gold} />
          <Text style={styles.levelText}>Level {level}</Text>
        </View>
        <Text style={styles.xpText}>
          {currentXp} / {nextLevelXp} XP
        </Text>
      </View>
      <View style={styles.barBg}>
        <Animated.View style={[styles.barFill, fillStyle]}>
          <LinearGradient
            colors={[Colors.palette.indigo, Colors.palette.indigoLight]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  levelBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Colors.palette.gold + "22",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.palette.gold + "44",
  },
  levelText: {
    fontFamily: "Inter_700Bold",
    fontSize: 13,
    color: Colors.palette.gold,
  },
  xpText: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
  barBg: {
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    overflow: "hidden",
  },
  barFill: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
  },

  // Compact
  compactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  levelBadgeSmall: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.palette.gold + "22",
    borderWidth: 1,
    borderColor: Colors.palette.gold + "55",
    alignItems: "center",
    justifyContent: "center",
  },
  levelTextSmall: {
    fontFamily: "Inter_700Bold",
    fontSize: 11,
    color: Colors.palette.gold,
  },
  compactBarBg: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    overflow: "hidden",
  },
  compactBarFill: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
  },
  compactXpText: {
    fontFamily: "Inter_500Medium",
    fontSize: 10,
    color: Colors.palette.textMuted,
    width: 52,
    textAlign: "right",
  },
});
