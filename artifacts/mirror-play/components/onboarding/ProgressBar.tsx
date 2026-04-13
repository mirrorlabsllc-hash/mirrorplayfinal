import React from "react";
import { View } from "react-native";

import { funnelStyles as styles } from "@/components/onboarding/styles";

export function ProgressBar({ step, total }: { step: number; total: number }) {
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${(step / total) * 100}%` }]} />
    </View>
  );
}
