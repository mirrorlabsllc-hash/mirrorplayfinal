import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Colors from "@/constants/colors";
import type { TurningPoint } from "@/lib/feedback-story";

export default function TurningPointCard({ title, description }: { title: string; description: string }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardEyebrow}>The moment it shifted</Text>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={styles.cardBody}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 20,
    backgroundColor: "rgba(255, 193, 7, 0.08)",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 193, 7, 0.3)",
    marginBottom: 24,
  },
  cardEyebrow: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 1.2,
    color: Colors.palette.gold,
    marginBottom: 8,
  },
  cardTitle: {
    fontFamily: "Outfit_600SemiBold",
    fontSize: 20,
    color: Colors.palette.textPrimary,
    marginBottom: 8,
  },
  cardBody: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: Colors.palette.textSecondary,
    lineHeight: 24,
  },
});
