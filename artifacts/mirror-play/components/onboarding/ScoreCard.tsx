import React from "react";
import { Text, View } from "react-native";

import { funnelStyles as styles } from "@/components/onboarding/styles";

export function ScoreCard({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.scoreCard}>
      <Text style={styles.scoreValue}>{value}/10</Text>
      <Text style={styles.scoreLabel}>{label}</Text>
    </View>
  );
}
