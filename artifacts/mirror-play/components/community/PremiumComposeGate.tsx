import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";

interface PremiumComposeGateProps {
  onPrimary: () => void;
  onSecondary: () => void;
}

export default function PremiumComposeGate({
  onPrimary,
  onSecondary,
}: PremiumComposeGateProps) {
  return (
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <Feather name="lock" size={24} color={Colors.palette.sandstone} />
        <Text style={styles.title}>Posting is a Premium feature</Text>
        <Text style={styles.body}>
          Share your story, ask for perspective, and get responses from the community with Premium.
        </Text>
        <AnimatedPressable onPress={onPrimary} style={styles.primary} scaleDown={0.94}>
          <Text style={styles.primaryText}>Unlock Premium</Text>
        </AnimatedPressable>
        <AnimatedPressable onPress={onSecondary} style={styles.secondary} scaleDown={0.94}>
          <Text style={styles.secondaryText}>Back</Text>
        </AnimatedPressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(7,7,10,0.82)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  card: {
    width: "100%",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorderStrong,
    backgroundColor: Colors.palette.glassSurfaceStrong,
    padding: 18,
    alignItems: "center",
    gap: 12,
  },
  title: {
    fontFamily: "Inter_700Bold",
    color: Colors.palette.textPrimary,
    fontSize: 18,
    textAlign: "center",
  },
  body: {
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    color: Colors.palette.textSecondary,
    lineHeight: 20,
    fontSize: 13,
  },
  primary: {
    width: "100%",
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.palette.sandstone + "88",
    backgroundColor: Colors.palette.sandstone,
  },
  primaryText: {
    fontFamily: "Inter_700Bold",
    color: Colors.palette.cosmicDepth,
    fontSize: 15,
  },
  secondary: {
    width: "100%",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
  },
  secondaryText: {
    fontFamily: "Inter_600SemiBold",
    color: Colors.palette.textMuted,
    fontSize: 14,
  },
});
