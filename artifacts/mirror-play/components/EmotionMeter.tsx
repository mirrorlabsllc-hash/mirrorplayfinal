import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { StateTrend } from "@/lib/emotion-ui";

type EmotionMeterProps = {
  label: string;
  value: number;
  trend?: StateTrend;
};

export default function EmotionMeter({ label, value, trend = "flat" }: EmotionMeterProps) {
  const normalizedValue = Math.max(0, Math.min(100, value));

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.metricsGroup}>
          <Text style={styles.value}>{Math.round(normalizedValue)}</Text>
          {trend === "up" && (
            <Feather name="arrow-up" size={12} color={Colors.palette.success} style={styles.icon} />
          )}
          {trend === "down" && (
            <Feather name="arrow-down" size={12} color={Colors.palette.danger} style={styles.icon} />
          )}
          {trend === "flat" && (
            <Feather name="minus" size={12} color={Colors.palette.textSecondary} style={styles.icon} />
          )}
        </View>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${normalizedValue}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.textPrimary,
  },
  metricsGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  value: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.textSecondary,
  },
  icon: {
    marginLeft: 2,
    marginTop: 1,
  },
  track: {
    height: 6,
    backgroundColor: Colors.palette.glassBorder,
    borderRadius: 3,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    backgroundColor: Colors.palette.indigo,
    borderRadius: 3,
  },
});
