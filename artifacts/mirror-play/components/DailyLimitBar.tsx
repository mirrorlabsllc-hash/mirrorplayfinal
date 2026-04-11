import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";

interface Props {
  used: number;
  limit: number;
  isPremium: boolean;
}

export default function DailyLimitBar({ used, limit, isPremium }: Props) {
  if (isPremium) {
    return (
      <View style={[styles.container, styles.containerPremium]}>
        <Text style={styles.premiumText}>{`\u2B50 Unlimited sessions`}</Text>
      </View>
    );
  }

  const remaining = Math.max(limit - used, 0);
  const dots = Array.from({ length: limit }, (_, i) => i < used);

  return (
    <View style={[styles.container, styles.containerLimited]}>
      <View style={styles.dotsRow}>
        {dots.map((filled, i) => (
          <View
            key={i}
            style={[styles.dot, filled ? styles.dotFilled : styles.dotEmpty]}
          />
        ))}
      </View>
      <Text style={[styles.label, remaining === 0 && styles.labelDanger]}>
        {remaining === 0
          ? "Daily limit reached"
          : `${remaining} session${remaining !== 1 ? "s" : ""} left today`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    gap: 6,
    minWidth: 148,
  },
  containerLimited: {
    backgroundColor: `${Colors.palette.glassSurface}D0`,
    borderColor: Colors.palette.glassBorder,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 14,
    elevation: 4,
  },
  containerPremium: {
    padding: 6,
    backgroundColor: `${Colors.palette.glassSurface}D0`,
    borderRadius: 999,
  },
  dotsRow: {
    flexDirection: "row",
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  dotFilled: {
    backgroundColor: Colors.palette.indigo,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  dotEmpty: {
    backgroundColor: Colors.palette.glassSurfaceStrong,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
  },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: Colors.palette.textSecondary,
  },
  labelDanger: {
    color: Colors.palette.danger,
  },
  premiumText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    color: Colors.palette.gold,
    letterSpacing: 0.3,
  },
});
