import React from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";
import { trackCommunityEvent } from "@/lib/community-analytics";
import PremiumBenefitsList from "@/components/community/PremiumBenefitsList";
import PremiumCTAFooter from "@/components/community/PremiumCTAFooter";
import PremiumHero from "@/components/community/PremiumHero";

const PREVIEW_STACK = [
  "Open, real moments with emotional context.",
  "Reactions and replies that keep your tone sharp.",
  "Premium AI insights for high-stakes moments.",
];

export default function PremiumCommunityPreviewScreen() {
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  function openUpgrade() {
    trackCommunityEvent("community_upgrade_cta_clicked", { source: "premium-community-preview" });
    Haptics.selectionAsync();
    router.push({
      pathname: "/paywall",
      params: {
        source: "community-preview",
      },
    });
  }

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
      style={styles.gradientBg}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <View style={[styles.container, { paddingTop: topPad }]}>
        <View style={styles.header}>
          <AnimatedPressable
            onPress={() => {
              Haptics.selectionAsync();
              router.back();
            }}
            style={styles.backBtn}
            scaleDown={0.9}
          >
            <Feather name="arrow-left" size={20} color={Colors.palette.textSecondary} />
          </AnimatedPressable>
          <Text style={styles.headerTitle}>Premium Preview</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <PremiumHero />

          <View style={styles.stackWrap}>
            <View style={styles.stackCard} />
            <View style={[styles.stackCard, styles.stackCardMid]} />
            <View style={[styles.stackCard, styles.stackCardTop]}>
              <View style={styles.stackCardHeader}>
                <Feather name="layers" size={12} color={Colors.palette.sandstone} />
                <Text style={styles.stackCardTitle}>Premium community stack</Text>
              </View>
              {PREVIEW_STACK.map((line) => (
                <View key={line} style={styles.stackLine}>
                  <View style={styles.stackDot} />
                  <Text style={styles.stackLineText}>{line}</Text>
                </View>
              ))}
            </View>
          </View>

          <PremiumBenefitsList />
          <PremiumCTAFooter
            onPrimary={openUpgrade}
            onRestore={() => {
              router.push({ pathname: "/paywall", params: { source: "community-preview-restore" } });
            }}
          />
        </ScrollView>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientBg: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingBottom: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontFamily: "Inter_700Bold",
    color: Colors.palette.textPrimary,
    fontSize: 16,
  },
  scrollContent: {
    paddingHorizontal: 20,
    gap: 16,
    paddingBottom: 24,
  },
  stackWrap: {
    position: "relative",
    minHeight: 200,
    marginTop: 4,
  },
  stackCard: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 18,
    height: 170,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.slateCard + "A8",
    transform: [{ scale: 0.94 }],
  },
  stackCardMid: {
    top: 30,
    backgroundColor: Colors.palette.slateCard + "D4",
    transform: [{ scale: 0.98 }],
    borderColor: Colors.palette.slateBorder,
    opacity: 0.85,
  },
  stackCardTop: {
    top: 0,
    backgroundColor: Colors.palette.glassSurface,
    transform: [{ scale: 1 }],
    borderColor: Colors.palette.glassBorderStrong,
    padding: 16,
    justifyContent: "center",
    gap: 12,
  },
  stackCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stackCardTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.textPrimary,
  },
  stackLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stackDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.palette.sandstone,
    opacity: 0.9,
  },
  stackLineText: {
    fontFamily: "Inter_500Medium",
    color: Colors.palette.textSecondary,
    fontSize: 12.5,
  },
});
