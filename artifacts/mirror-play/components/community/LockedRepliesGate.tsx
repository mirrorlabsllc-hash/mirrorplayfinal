import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";

interface LockedRepliesGateProps {
  count: number;
  onOpen: () => void;
}

export default function LockedRepliesGate({ count, onOpen }: LockedRepliesGateProps) {
  return (
    <View style={styles.wrapper}>
      <View style={styles.stack}>
        <View style={[styles.stackCard, styles.stackTop]} />
        <View style={[styles.stackCard, styles.stackMid]} />
        <View style={styles.stackCard} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.label}>{count} replies locked</Text>
        <Text style={styles.support}>Unlock full discussions and join the conversation</Text>
      </View>
      <AnimatedPressable onPress={onOpen} style={styles.cta} scaleDown={0.94}>
        <Feather name="unlock" size={14} color={Colors.palette.cosmicDepth} />
        <Text style={styles.ctaText}>Unlock Premium</Text>
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
    padding: 14,
    gap: 10,
  },
  stack: {
    position: "relative",
    height: 84,
    marginBottom: 4,
  },
  stackCard: {
    position: "absolute",
    left: 0,
    right: 0,
    borderRadius: 14,
    height: 60,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.slateCard + "B5",
  },
  stackTop: {
    top: 0,
    transform: [{ translateY: -8 }, { translateX: 4 }],
    opacity: 0.5,
  },
  stackMid: {
    top: 10,
    transform: [{ translateY: 2 }, { translateX: -2 }],
    opacity: 0.75,
  },
  copy: {
    gap: 4,
  },
  label: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textPrimary,
  },
  support: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textSecondary,
    lineHeight: 17,
  },
  cta: {
    marginTop: 2,
    backgroundColor: Colors.palette.sandstone,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 7,
    borderWidth: 1,
    borderColor: Colors.palette.sandstone + "88",
  },
  ctaText: {
    fontFamily: "Inter_600SemiBold",
    color: Colors.palette.cosmicDepth,
    fontSize: 13,
  },
});
