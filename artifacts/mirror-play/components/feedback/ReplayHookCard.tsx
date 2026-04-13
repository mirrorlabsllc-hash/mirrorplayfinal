import React from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import Colors from "@/constants/colors";

type ReplayHookCardProps = {
  title: string;
  subtitle: string;
  cta: string;
  onPress: () => void;
};

export default function ReplayHookCard({ title, subtitle, cta, onPress }: ReplayHookCardProps) {
  return (
    <View style={styles.replayCard}>
      <Text style={styles.cardEyebrow}>Next run, focus on this</Text>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={styles.cardBody}>{subtitle}</Text>

      <Pressable style={styles.replayButton} onPress={onPress}>
        <Text style={styles.replayButtonText}>{cta}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  replayCard: {
    padding: 24,
    backgroundColor: "rgba(99, 102, 241, 0.08)", // Indigo tint
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(99, 102, 241, 0.3)",
    marginBottom: 40,
    alignItems: "center",
  },
  cardEyebrow: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 1.2,
    color: Colors.palette.indigo,
    marginBottom: 8,
  },
  cardTitle: {
    fontFamily: "Outfit_600SemiBold",
    fontSize: 22,
    color: Colors.palette.textPrimary,
    marginBottom: 8,
    textAlign: "center",
  },
  cardBody: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: Colors.palette.textSecondary,
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 24,
  },
  replayButton: {
    backgroundColor: Colors.palette.indigo,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
    width: "100%",
    alignItems: "center",
  },
  replayButtonText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.palette.textPrimary,
  },
});
