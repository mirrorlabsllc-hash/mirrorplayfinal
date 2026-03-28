import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { ScoreBreakdown } from "@/lib/types";

interface ShareCardProps {
  scenarioName: string;
  breakdown: ScoreBreakdown;
  overall: number;
  insight: string;
  previousBreakdown?: ScoreBreakdown;
}

const EMOTIONAL_LINES_IMPROVED = [
  "That would've gone way better.",
  "I wish I said it like this.",
  "Next time, I'm ready.",
  "Growth looks good on me.",
];

const EMOTIONAL_LINES_NOT_IMPROVED = [
  "Some conversations take more than one try.",
  "Still showing up. That's the hard part.",
  "I'll get there.",
];

const EMOTIONAL_LINES_FIRST = [
  "Now I know what to say.",
  "Practice changes everything.",
  "Words matter. I'm learning mine.",
];

function pickEmotionalLine(
  context: "improved" | "not_improved" | "first",
  seed: number,
): string {
  const lines =
    context === "improved"
      ? EMOTIONAL_LINES_IMPROVED
      : context === "not_improved"
        ? EMOTIONAL_LINES_NOT_IMPROVED
        : EMOTIONAL_LINES_FIRST;
  return lines[Math.abs(seed) % lines.length];
}

function ScoreRow({
  label,
  value,
  previous,
}: {
  label: string;
  value: number;
  previous?: number;
}) {
  const hasPrevious = previous !== undefined;
  const diff = hasPrevious ? value - previous : null;

  const displayValue = hasPrevious && diff !== null && diff !== 0
    ? `${value}  ${diff > 0 ? "+" : ""}${diff}`
    : String(value);

  return (
    <View style={rowStyles.row}>
      <Text style={rowStyles.label}>{label}</Text>
      <Text style={rowStyles.value}>{displayValue}</Text>
    </View>
  );
}

const rowStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 2,
  },
  label: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: "rgba(255,255,255,0.7)",
  },
  value: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    letterSpacing: 0.5,
    color: "#34C77B",
  },
});

export default function ShareCard({
  scenarioName,
  breakdown,
  overall,
  insight,
  previousBreakdown,
}: ShareCardProps) {
  const hasPrevious = !!previousBreakdown;
  const prevOverall = previousBreakdown
    ? Math.round(Object.values(previousBreakdown).reduce((a, b) => a + b, 0) / 5)
    : null;
  const didImprove = hasPrevious && prevOverall !== null && overall > prevOverall;
  const emotionalContext: "improved" | "not_improved" | "first" = hasPrevious
    ? didImprove
      ? "improved"
      : "not_improved"
    : "first";
  const seed = scenarioName.length + Math.round(breakdown.empathy);
  const emotionalLine = pickEmotionalLine(emotionalContext, seed);

  return (
    <LinearGradient
      colors={["#000000", "#0a0a0f", "#1a1040"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradient}
    >
      <View style={styles.card}>
        <Text style={styles.brand}>Mirror Play</Text>

        <Text style={styles.headline}>I improved my communication</Text>

        <Text style={styles.scenario}>{scenarioName}</Text>

        <View style={styles.divider} />

        <View style={styles.overallRow}>
          <Text style={styles.overallLabel}>Overall Score</Text>
          <Text style={styles.overallValue}>{overall}</Text>
        </View>

        <View style={styles.scoresBlock}>
          <ScoreRow label="Clarity" value={breakdown.clarity} previous={previousBreakdown?.clarity} />
          <ScoreRow label="Emotional Control" value={breakdown.emotionalControl} previous={previousBreakdown?.emotionalControl} />
          <ScoreRow label="Assertiveness" value={breakdown.assertiveness} previous={previousBreakdown?.assertiveness} />
          <ScoreRow label="Empathy" value={breakdown.empathy} previous={previousBreakdown?.empathy} />
          <ScoreRow label="Effectiveness" value={breakdown.effectiveness} previous={previousBreakdown?.effectiveness} />
        </View>

        <View style={styles.divider} />

        {insight ? (
          <View style={styles.insightBlock}>
            <Text style={styles.insightLabel}>Key Insight</Text>
            <Text style={styles.insightText}>{insight}</Text>
          </View>
        ) : null}

        <Text style={styles.emotionalLine}>"{emotionalLine}"</Text>

        <Text style={styles.footer}>mirrorplay.app</Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: {
    width: 360,
    borderRadius: 16,
    padding: 24,
  },
  card: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    padding: 24,
    gap: 0,
  },
  brand: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: "rgba(255,255,255,0.40)",
    letterSpacing: 1.5,
    textTransform: "uppercase",
    marginBottom: 8,
  },
  headline: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 22,
    color: "#FFFFFF",
    lineHeight: 28,
    marginBottom: 16,
  },
  scenario: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: "rgba(255,255,255,0.60)",
    marginBottom: 24,
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.10)",
    marginBottom: 24,
  },
  overallRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  overallLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: "rgba(255,255,255,0.7)",
  },
  overallValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    color: "#5B5FEF",
  },
  scoresBlock: {
    gap: 12,
    marginBottom: 24,
  },
  insightBlock: {
    marginBottom: 16,
  },
  insightLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 10,
    color: "rgba(255,255,255,0.40)",
    letterSpacing: 1.5,
    textTransform: "uppercase",
    marginBottom: 8,
  },
  insightText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: "rgba(255,255,255,0.90)",
    lineHeight: 20,
  },
  emotionalLine: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    fontStyle: "italic",
    color: "rgba(255,255,255,0.60)",
    marginBottom: 24,
  },
  footer: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: "rgba(255,255,255,0.30)",
  },
});
