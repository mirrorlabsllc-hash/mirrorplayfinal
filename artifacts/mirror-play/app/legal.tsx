import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";

type Tab = "privacy" | "faq";

const FAQ_ITEMS = [
  {
    q: "What is Mirror Play?",
    a: "Mirror Play is an AI-powered communication practice app. You role-play realistic scenarios and receive feedback on clarity, empathy, assertiveness, and emotional control.",
  },
  {
    q: "Is my conversation data stored?",
    a: "Session transcripts are stored securely in your account so you can review your progress. We never share your data with third parties for advertising.",
  },
  {
    q: "How does the scoring system work?",
    a: "After each practice session, the AI evaluates five dimensions of your communication and provides a per-category score from 0-100 along with actionable suggestions.",
  },
  {
    q: "What is the Community Pulse?",
    a: "Community Pulse surfaces anonymized highlights from other users\u2019 practice sessions so you can learn from different communication styles. It is available to premium subscribers.",
  },
  {
    q: "How do I cancel my subscription?",
    a: "You can manage or cancel your subscription through your device\u2019s app store settings at any time. Your premium features remain active until the end of the billing period.",
  },
];

export default function LegalScreen() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>("privacy");

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.cosmicSurface]}
      style={styles.gradientBg}
    >
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <AnimatedPressable
          onPress={() => {
            Haptics.selectionAsync();
            router.back();
          }}
          scaleDown={0.9}
        >
          <Feather name="arrow-left" size={22} color={Colors.palette.textSecondary} />
        </AnimatedPressable>
        <Text style={styles.headerTitle}>Legal &amp; Help</Text>
        <View style={{ width: 22 }} />
      </View>

      {/* Tab bar */}
      <View style={styles.tabBar}>
        {(["privacy", "faq"] as Tab[]).map((t) => (
          <AnimatedPressable
            key={t}
            onPress={() => {
              Haptics.selectionAsync();
              setTab(t);
            }}
            scaleDown={0.95}
          >
            <View style={[styles.tab, tab === t && styles.tabActive]}>
              <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                {t === "privacy" ? "Privacy Policy" : "FAQ"}
              </Text>
            </View>
          </AnimatedPressable>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {tab === "privacy" ? (
          <Animated.View entering={FadeInDown.duration(250)}>
            <Text style={styles.body}>
              <Text style={styles.bold}>Last updated:</Text> June 2025{"\n\n"}
              Mirror Play (&quot;we&quot;, &quot;us&quot;) respects your privacy and is committed
              to protecting any personal data you share while using the app.{"\n\n"}
              <Text style={styles.bold}>Data we collect{"\n"}</Text>
              We collect your email address during sign-up, anonymized practice session transcripts,
              and aggregated scores. We do not collect location data, contacts, or device identifiers
              beyond what is required for authentication.{"\n\n"}
              <Text style={styles.bold}>How we use your data{"\n"}</Text>
              Your data is used solely to power your feedback experience and track your communication
              growth. We do not sell your data or share it with third-party advertisers.{"\n\n"}
              <Text style={styles.bold}>Data retention{"\n"}</Text>
              You may delete your account and all associated data at any time from Profile &gt;
              Delete Account. Upon deletion, all records are permanently removed within 30 days.
              {"\n\n"}
              <Text style={styles.bold}>Contact{"\n"}</Text>
              For privacy-related inquiries, email privacy@mirrorplay.app.
            </Text>
          </Animated.View>
        ) : (
          <Animated.View entering={FadeInDown.duration(250)} style={styles.faqList}>
            {FAQ_ITEMS.map((item, i) => (
              <View key={i} style={styles.faqItem}>
                <Text style={styles.faqQ}>{item.q}</Text>
                <Text style={styles.faqA}>{item.a}</Text>
              </View>
            ))}
          </Animated.View>
        )}
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientBg: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface + "80",
  },
  headerTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: Colors.palette.textPrimary,
  },
  tabBar: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 8,
  },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
  },
  tabActive: {
    backgroundColor: Colors.palette.indigo + "22",
    borderColor: Colors.palette.indigo + "66",
  },
  tabText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.palette.textSecondary,
  },
  tabTextActive: {
    color: Colors.palette.indigo,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  body: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 22,
    color: Colors.palette.textPrimary,
  },
  bold: {
    fontFamily: "Inter_700Bold",
  },
  faqList: {
    gap: 16,
  },
  faqItem: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    gap: 6,
  },
  faqQ: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.textPrimary,
  },
  faqA: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 21,
    color: Colors.palette.textSecondary,
  },
});
