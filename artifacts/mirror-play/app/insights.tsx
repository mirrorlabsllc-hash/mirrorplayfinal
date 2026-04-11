import React from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";

import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";
import {
  DAILY_INSIGHTS,
  InsightCardFull,
  getTodaysInsight,
} from "@/components/InsightCard";

export default function InsightsScreen() {
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const todaysInsight = getTodaysInsight();
  const otherInsights = DAILY_INSIGHTS.filter((i) => i.id !== todaysInsight.id);

  return (
    <LinearGradient
      colors={[
        Colors.palette.cosmicDepth,
        Colors.palette.surface,
        Colors.palette.cosmicSurface,
      ]}
      style={styles.gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <View style={[styles.container, { paddingTop: topPad }]}>
        {/* ── Header ── */}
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
          <View style={styles.headerTextWrap}>
            <Animated.Text
              entering={FadeInUp.delay(40).duration(350)}
              style={styles.headerTitle}
            >
              Daily Insights
            </Animated.Text>
            <Animated.Text
              entering={FadeInUp.delay(90).duration(350)}
              style={styles.headerSubtitle}
            >
              Short-form tips to sharpen your communication
            </Animated.Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad + 24 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* ── Featured Insight (Today) ── */}
          <View style={styles.sectionHeader}>
            <View style={styles.todayBadge}>
              <Feather name="sun" size={12} color={Colors.palette.warning} />
              <Text style={styles.todayBadgeText}>Today's insight</Text>
            </View>
          </View>
          <InsightCardFull
            insight={todaysInsight}
            featured
            delay={120}
          />

          {/* ── More Insights ── */}
          <Animated.View
            entering={FadeInDown.delay(200).duration(350)}
            style={styles.sectionHeader}
          >
            <Text style={styles.sectionTitle}>More insights</Text>
            <Text style={styles.sectionSubtitle}>
              New insights rotate daily. Keep checking back.
            </Text>
          </Animated.View>

          {otherInsights.map((insight, i) => (
            <InsightCardFull
              key={insight.id}
              insight={insight}
              delay={280 + i * 60}
            />
          ))}
        </ScrollView>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  container: { flex: 1, backgroundColor: "transparent" },

  /* ── Header ── */
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface + "80",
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
  headerTextWrap: { flex: 1, gap: 2 },
  headerTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 22,
    color: Colors.palette.textPrimary,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textSecondary,
  },

  /* ── Content ── */
  scrollContent: { paddingHorizontal: 20, paddingTop: 16 },

  sectionHeader: { marginBottom: 12, gap: 2 },
  todayBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: Colors.palette.warning + "18",
    borderWidth: 1,
    borderColor: Colors.palette.warning + "33",
    marginBottom: 4,
  },
  todayBadgeText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.warning,
    letterSpacing: 0.2,
  },
  sectionTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.palette.textPrimary,
    marginTop: 8,
  },
  sectionSubtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
});
