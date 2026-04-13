import React from "react";
import { Pressable, Text } from "react-native";

import { funnelStyles as styles } from "@/components/onboarding/styles";

export function CTAButton({
  title,
  onPress,
  disabled,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.cta, disabled && styles.ctaDisabled]}
    >
      <Text style={[styles.ctaText, disabled && styles.ctaTextDisabled]}>{title}</Text>
    </Pressable>
  );
}
