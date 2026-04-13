import React from "react";
import { Text, View } from "react-native";

import { funnelStyles as styles } from "@/components/onboarding/styles";

export function SectionTitle({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.titleBlock}>
      <Text style={styles.h1}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
    </View>
  );
}
