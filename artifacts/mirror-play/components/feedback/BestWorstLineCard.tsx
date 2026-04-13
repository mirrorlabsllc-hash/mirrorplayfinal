import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Colors from "@/constants/colors";
import type { LineInsight } from "@/lib/feedback-story";

type BestWorstLineCardProps = {
  bestLine: LineInsight | null;
  worstLine: LineInsight | null;
};

export default function BestWorstLineCard({ bestLine, worstLine }: BestWorstLineCardProps) {
  if (!bestLine && !worstLine) return null;

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>What to keep / what to cut</Text>

      {bestLine && (
        <View style={styles.section}>
          <Text style={[styles.lineLabel, { color: Colors.palette.success }]}>Best move</Text>
          <Text style={styles.quoteLine}>“{bestLine.line}”</Text>
          <Text style={styles.lineReason}>{bestLine.reason}</Text>
        </View>
      )}

      {worstLine && (
        <View style={[styles.section, { borderTopWidth: bestLine ? 1 : 0, borderTopColor: "rgba(255,255,255,0.05)" }]}>
          <Text style={[styles.lineLabel, { color: Colors.palette.danger }]}>Needs work</Text>
          <Text style={styles.quoteLine}>“{worstLine.line}”</Text>
          <Text style={styles.lineReason}>{worstLine.reason}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 24,
    backgroundColor: "rgba(255,255,255,0.03)",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    marginBottom: 24,
  },
  cardTitle: {
    fontFamily: "Outfit_600SemiBold",
    fontSize: 18,
    color: Colors.palette.textPrimary,
    marginBottom: 20,
  },
  section: {
    paddingVertical: 16,
  },
  lineLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  quoteLine: {
    fontFamily: "Outfit_500Medium",
    fontSize: 16,
    color: Colors.palette.textPrimary,
    lineHeight: 24,
    fontStyle: "italic",
    marginBottom: 8,
    paddingLeft: 12,
    borderLeftWidth: 2,
    borderLeftColor: "rgba(255,255,255,0.2)",
  },
  lineReason: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textSecondary,
    lineHeight: 22,
  },
});
