import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { COMMUNITY_PREMIUM_FEATURES, type CommunityPremiumFeature } from "@/lib/community-data";

export default function PremiumBenefitsList() {
  return (
    <View style={styles.card}>
      {COMMUNITY_PREMIUM_FEATURES.map((feature: CommunityPremiumFeature) => (
        <View key={feature.title} style={styles.item}>
          <Feather name="check" size={16} color={Colors.palette.sandstone} />
          <View style={styles.textWrap}>
            <Text style={styles.itemTitle}>{feature.title}</Text>
            <Text style={styles.itemDescription}>{feature.description}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
    padding: 16,
    gap: 12,
  },
  item: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  itemTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textPrimary,
  },
  itemDescription: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 18,
    color: Colors.palette.textSecondary,
  },
});
