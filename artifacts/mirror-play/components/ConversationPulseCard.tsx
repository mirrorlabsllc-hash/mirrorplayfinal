import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Colors from "@/constants/colors";
import { ToneBucket } from "@/lib/emotion-ui";

type ConversationPulseCardProps = {
  toneBucket: ToneBucket;
  summary: string;
  hint?: string;
};

function getBucketColor(bucket: ToneBucket) {
  switch (bucket) {
    case "open":
      return Colors.palette.success;
    case "guarded":
      return Colors.palette.gold;
    case "strained":
      return Colors.palette.warning;
    case "escalated":
      return Colors.palette.danger;
    case "repairing":
      return Colors.palette.success;
    case "shut_down":
      return Colors.palette.textMuted;
    default:
      return Colors.palette.textSecondary;
  }
}

function getBucketLabel(bucket: ToneBucket): string {
  switch (bucket) {
    case "open": return "Trust building";
    case "guarded": return "Guarded";
    case "strained": return "High tension";
    case "escalated": return "Pressured";
    case "repairing": return "Softening";
    case "shut_down": return "Checking out";
    default: return "";
  }
}

export default function ConversationPulseCard({ toneBucket, summary, hint }: ConversationPulseCardProps) {
  const color = getBucketColor(toneBucket);
  const label = getBucketLabel(toneBucket);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={[styles.indicator, { backgroundColor: color }]} />
        <Text style={[styles.label, { color }]}>{label.toUpperCase()}</Text>
      </View>
      <Text style={styles.summary}>{summary}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    marginBottom: 8,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  indicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  label: {
    fontFamily: "Inter_700Bold",
    fontSize: 11,
    letterSpacing: 0.5,
  },
  summary: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.palette.textPrimary,
    lineHeight: 20,
  },
  hint: {
    marginTop: 6,
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textSecondary,
    fontStyle: "italic",
  },
});
