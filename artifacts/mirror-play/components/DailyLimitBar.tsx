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
      <View style={styles.container}>
        <Text style={styles.premiumText}>✨ Unlimited sessions</Text>
      </View>
    );
  }

  const remaining = Math.max(limit - used, 0);
  const dots = Array.from({ length: limit }, (_, i) => i < used);

  return (
    <View style={styles.container}>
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
  },
  dotEmpty: {
    backgroundColor: Colors.palette.slateBorder,
    borderWidth: 1,
    borderColor: Colors.palette.textMuted + "44",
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
    fontSize: 12,
    color: "#FFD700",
  },
});
