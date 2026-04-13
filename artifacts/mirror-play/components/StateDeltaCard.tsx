import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import Colors from "@/constants/colors";

type StateDeltaCardProps = {
  label: string;
  delta: number;
  positiveDirection: "up" | "down";
};

export default function StateDeltaCard({ label, delta, positiveDirection }: StateDeltaCardProps) {
  const isIncrease = delta >= 0;
  const absDelta = Math.abs(delta);
  
  const isPositiveOutcome = 
    (positiveDirection === "up" && isIncrease) || 
    (positiveDirection === "down" && !isIncrease);
    
  const color = delta === 0 
    ? Colors.palette.textSecondary 
    : (isPositiveOutcome ? Colors.palette.success : Colors.palette.danger);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.deltaGroup}>
        {isIncrease ? (
          <Feather name="trending-up" size={14} color={color} />
        ) : (
          <Feather name="trending-down" size={14} color={color} />
        )}
        <Text style={[styles.deltaText, { color }]}>
          {isIncrease ? "+" : "-"}{absDelta}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    marginBottom: 8,
  },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.palette.textPrimary,
  },
  deltaGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  deltaText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
  },
});
