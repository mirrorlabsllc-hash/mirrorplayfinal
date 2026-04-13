import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";

interface CommunityInlinePaywallCardProps {
  onPrimary: () => void;
  onSecondary: () => void;
}

export default function CommunityInlinePaywallCard({
  onPrimary,
  onSecondary,
}: CommunityInlinePaywallCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.iconWrap}>
        <Feather name="unlock" size={16} color={Colors.palette.sandstone} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.title}>Unlock the full community</Text>
        <Text style={styles.body}>See every conversation, every reply, and every insight.</Text>
      </View>
      <View style={styles.actions}>
        <AnimatedPressable onPress={onPrimary} style={styles.primaryCta} scaleDown={0.94}>
          <Text style={styles.primaryText}>Unlock Premium</Text>
        </AnimatedPressable>
        <AnimatedPressable onPress={onSecondary} style={styles.secondaryCta} scaleDown={0.94}>
          <Text style={styles.secondaryText}>Maybe Later</Text>
        </AnimatedPressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.palette.sandstone + "66",
    backgroundColor: Colors.palette.glassSurface,
    padding: 16,
    gap: 10,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.palette.sandstone + "1A",
    borderWidth: 1,
    borderColor: Colors.palette.sandstone + "44",
    alignSelf: "flex-start",
  },
  copy: {
    gap: 4,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.palette.textPrimary,
  },
  body: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textSecondary,
    lineHeight: 19,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
  },
  primaryCta: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: Colors.palette.sandstone,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.palette.sandstone + "88",
  },
  primaryText: {
    fontFamily: "Inter_700Bold",
    color: Colors.palette.cosmicDepth,
    fontSize: 13,
  },
  secondaryCta: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurfaceStrong,
    paddingVertical: 12,
    alignItems: "center",
  },
  secondaryText: {
    fontFamily: "Inter_600SemiBold",
    color: Colors.palette.textSecondary,
    fontSize: 13,
  },
});
