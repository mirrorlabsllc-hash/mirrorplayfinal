import React from "react";
import { StyleSheet, Text, View } from "react-native";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";

interface PremiumCTAFooterProps {
  onPrimary: () => void;
  onRestore: () => void;
}

export default function PremiumCTAFooter({ onPrimary, onRestore }: PremiumCTAFooterProps) {
  return (
    <View style={styles.footer}>
      <AnimatedPressable onPress={onPrimary} style={styles.primary} scaleDown={0.96}>
        <Text style={styles.primaryText}>Start Premium</Text>
      </AnimatedPressable>
      <AnimatedPressable onPress={onRestore} style={styles.secondary} scaleDown={0.95}>
        <Text style={styles.secondaryText}>Restore Purchase</Text>
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    gap: 10,
  },
  primary: {
    borderRadius: 16,
    backgroundColor: Colors.palette.sandstone,
    borderWidth: 1,
    borderColor: Colors.palette.sandstone + "88",
    alignItems: "center",
    paddingVertical: 15,
  },
  primaryText: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.palette.cosmicDepth,
  },
  secondary: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: Colors.palette.glassSurfaceStrong,
  },
  secondaryText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textSecondary,
  },
});
