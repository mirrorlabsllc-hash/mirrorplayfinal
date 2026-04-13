import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import Colors from "@/constants/colors";

export default function PremiumHero() {
  return (
    <View style={styles.hero}>
      <View style={styles.eyebrowWrap}>
        <Feather name="award" size={18} color={Colors.palette.sandstone} />
        <Text style={styles.eyebrow}>Mirror Play Community Premium</Text>
      </View>
      <Text style={styles.title}>Unlock the full Mirror Play community</Text>
      <Text style={styles.subtitle}>
        Read deeper. Post freely. Learn from real conversations.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
    padding: 18,
    gap: 6,
  },
  eyebrowWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  eyebrow: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    letterSpacing: 0.3,
    color: Colors.palette.sandstone,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    color: Colors.palette.textPrimary,
    lineHeight: 34,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textSecondary,
    lineHeight: 20,
  },
});
