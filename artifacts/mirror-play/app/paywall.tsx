import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";
import {
  getOfferings,
  purchasePackage,
  restorePurchases,
} from "@/lib/purchases";
import type { PurchasesPackage } from "react-native-purchases";

const PERKS = [
  { icon: "repeat" as const, title: "Unlimited Sessions", desc: "No daily cap — practice as much as you want" },
  { icon: "lock" as const, title: "Exclusive Scenarios", desc: "Access premium conversation challenges" },
  { icon: "bar-chart-2" as const, title: "Advanced Analytics", desc: "Deep-dive into your communication patterns" },
  { icon: "message-circle" as const, title: "AI Coaching Notes", desc: "Personalized tips after every session" },
  { icon: "users" as const, title: "Custom Personas", desc: "Create your own conversation partners" },
  { icon: "zap" as const, title: "2x XP Boost", desc: "Level up twice as fast" },
];

export default function PaywallScreen() {
  const insets = useSafeAreaInsets();
  const { source } = useLocalSearchParams<{ source?: string }>();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const isFromLimit = source === "daily-limit";
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);
  const [purchasing, setPurchasing] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<"yearly" | "monthly">("yearly");

  useEffect(() => {
    if (Platform.OS !== "web") {
      getOfferings().then(setPackages).catch(() => {});
    }
  }, []);

  const yearlyPkg = packages.find((p) => p.packageType === "ANNUAL");
  const monthlyPkg = packages.find((p) => p.packageType === "MONTHLY");

  // Compute save % dynamically from real prices
  const savePct =
    yearlyPkg && monthlyPkg
      ? Math.round(
          ((monthlyPkg.product.price * 12 - yearlyPkg.product.price) /
            (monthlyPkg.product.price * 12)) *
            100
        )
      : 58;

  async function handlePurchase() {
    const pkg = selectedPlan === "yearly" ? yearlyPkg : monthlyPkg;

    if (Platform.OS === "web" || !pkg) {
      // Web fallback or no packages loaded — show placeholder
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      alert("In-app purchases are available on iOS and Android.");
      return;
    }

    setPurchasing(true);
    try {
      const result = await purchasePackage(pkg);
      if (result.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        router.back();
      }
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setPurchasing(false);
    }
  }

  async function handleRestore() {
    setRestoring(true);
    Haptics.selectionAsync();
    try {
      const restored = await restorePurchases();
      if (restored) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        router.back();
      } else {
        alert("No active subscription found.");
      }
    } catch {
      alert("Restore failed. Please try again.");
    } finally {
      setRestoring(false);
    }
  }

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.headerRow}>
        <AnimatedPressable
          onPress={() => {
            Haptics.selectionAsync();
            router.back();
          }}
          style={styles.closeBtn}
          scaleDown={0.9}
        >
          <Feather name="x" size={20} color={Colors.palette.textSecondary} />
        </AnimatedPressable>
        <Text style={styles.headerTitle}>Go Premium</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero */}
        <View style={styles.heroSection}>
          <LinearGradient
            colors={["#FFD70022", "#FFD70008", "transparent"]}
            style={StyleSheet.absoluteFill}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
          />
          <Text style={styles.crown}>👑</Text>
          <Text style={styles.heroTitle}>Mirror Play Pro</Text>
          <Text style={styles.heroSubtitle}>
            {isFromLimit
              ? "You've used all 3 free sessions today.\nUpgrade to keep practicing."
              : "Unlock your full communication potential."}
          </Text>
        </View>

        {/* Perks */}
        <View style={styles.perksCard}>
          {PERKS.map((perk, i) => (
            <View key={i} style={styles.perkRow}>
              <View style={styles.perkIconWrap}>
                <Feather name={perk.icon} size={18} color="#FFD700" />
              </View>
              <View style={styles.perkText}>
                <Text style={styles.perkTitle}>{perk.title}</Text>
                <Text style={styles.perkDesc}>{perk.desc}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Pricing Cards */}
        <View style={styles.pricingSection}>
          {/* Yearly — best value */}
          <AnimatedPressable
            onPress={() => {
              Haptics.selectionAsync();
              setSelectedPlan("yearly");
            }}
            style={[
              styles.pricingCard,
              selectedPlan === "yearly" && styles.pricingCardPrimary,
            ]}
            scaleDown={0.98}
          >
            {selectedPlan === "yearly" && (
              <LinearGradient
                colors={["#FFD70018", "#FFD70005"]}
                style={StyleSheet.absoluteFill}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              />
            )}
            <View style={styles.saveBadge}>
              <Text style={styles.saveBadgeText}>SAVE {savePct}%</Text>
            </View>
            <View style={styles.pricingInfo}>
              <Text style={styles.pricingPlan}>Yearly</Text>
              <View style={styles.priceRow}>
                <Text style={styles.priceAmount}>
                  {yearlyPkg?.product.pricePerMonthString ?? "$4.99"}
                </Text>
                <Text style={styles.pricePeriod}>/month</Text>
              </View>
              <Text style={styles.priceBilled}>
                {yearlyPkg ? `${yearlyPkg.product.priceString} billed annually` : "$59.99 billed annually"}
              </Text>
            </View>
            <Feather
              name={selectedPlan === "yearly" ? "check-circle" : "circle"}
              size={22}
              color={selectedPlan === "yearly" ? "#FFD700" : Colors.palette.textMuted}
            />
          </AnimatedPressable>

          {/* Monthly */}
          <AnimatedPressable
            onPress={() => {
              Haptics.selectionAsync();
              setSelectedPlan("monthly");
            }}
            style={[
              styles.pricingCard,
              selectedPlan === "monthly" && styles.pricingCardPrimary,
            ]}
            scaleDown={0.98}
          >
            <View style={styles.pricingInfo}>
              <Text style={styles.pricingPlan}>Monthly</Text>
              <View style={styles.priceRow}>
                <Text style={styles.priceAmount}>
                  {monthlyPkg?.product.priceString ?? "$11.99"}
                </Text>
                <Text style={styles.pricePeriod}>/month</Text>
              </View>
              <Text style={styles.priceBilled}>Cancel anytime</Text>
            </View>
            <Feather
              name={selectedPlan === "monthly" ? "check-circle" : "circle"}
              size={22}
              color={selectedPlan === "monthly" ? "#FFD700" : Colors.palette.textMuted}
            />
          </AnimatedPressable>
        </View>

        {/* Social proof */}
        <View style={styles.socialProofCard}>
          <Text style={styles.socialProofText}>
            ⭐ "Mirror Play completely changed how I handle difficult conversations at work."
          </Text>
          <Text style={styles.socialProofAuthor}>— Sarah K., Product Manager</Text>
        </View>

        {/* Terms */}
        <Text style={styles.termsText}>
          Payment will be charged to your App Store account. Subscription automatically renews unless
          canceled at least 24 hours before the end of the current period.
        </Text>
      </ScrollView>

      {/* Sticky CTA */}
      <View style={[styles.stickyFooter, { paddingBottom: bottomPad + 12 }]}>
        <AnimatedPressable
          onPress={handlePurchase}
          disabled={purchasing}
          style={[
            styles.ctaBtn,
            purchasing && { opacity: 0.7 },
          ]}
          scaleDown={0.97}
          haptic
        >
          <LinearGradient
            colors={["#FFD700", "#FFA500"]}
            style={StyleSheet.absoluteFill}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          />
          {purchasing ? (
            <ActivityIndicator color="#1A1B2E" />
          ) : (
            <Text style={styles.ctaBtnText}>Start Free Trial</Text>
          )}
        </AnimatedPressable>
        <View style={styles.footerLinks}>
          <Pressable onPress={handleRestore} disabled={restoring}>
            <Text style={styles.restoreText}>
              {restoring ? "Restoring..." : "Restore Purchase"}
            </Text>
          </Pressable>
          <Text style={styles.footerDot}>·</Text>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.skipText}>Maybe later</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.palette.surface,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.palette.slateCard,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: Colors.palette.textPrimary,
  },
  scrollContent: {
    paddingHorizontal: 20,
    gap: 20,
  },

  /* Hero */
  heroSection: {
    alignItems: "center",
    paddingVertical: 28,
    borderRadius: 20,
    overflow: "hidden",
    gap: 8,
  },
  crown: { fontSize: 52 },
  heroTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    color: "#FFD700",
    letterSpacing: -0.5,
    textShadowColor: "#FFD70033",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 16,
  },
  heroSubtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: Colors.palette.textSecondary,
    textAlign: "center",
    lineHeight: 22,
    paddingHorizontal: 20,
  },

  /* Perks */
  perksCard: {
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    padding: 18,
    gap: 16,
  },
  perkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  perkIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#FFD70015",
    borderWidth: 1,
    borderColor: "#FFD70030",
    alignItems: "center",
    justifyContent: "center",
  },
  perkText: {
    flex: 1,
    gap: 1,
  },
  perkTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textPrimary,
  },
  perkDesc: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },

  /* Pricing */
  pricingSection: {
    gap: 10,
  },
  pricingCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    padding: 18,
    overflow: "hidden",
    position: "relative",
  },
  pricingCardPrimary: {
    borderColor: "#FFD70055",
    borderWidth: 2,
  },
  saveBadge: {
    position: "absolute",
    top: 0,
    right: 0,
    backgroundColor: "#FFD700",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderBottomLeftRadius: 10,
  },
  saveBadgeText: {
    fontFamily: "Inter_700Bold",
    fontSize: 10,
    color: "#1A1B2E",
    letterSpacing: 0.5,
  },
  pricingInfo: {
    flex: 1,
    gap: 2,
  },
  pricingPlan: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 2,
  },
  priceAmount: {
    fontFamily: "Inter_700Bold",
    fontSize: 24,
    color: Colors.palette.textPrimary,
  },
  pricePeriod: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textMuted,
  },
  priceBilled: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textMuted,
  },

  /* Social proof */
  socialProofCard: {
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    borderLeftWidth: 3,
    borderLeftColor: "#FFD700",
    gap: 6,
  },
  socialProofText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textSecondary,
    lineHeight: 20,
    fontStyle: "italic",
  },
  socialProofAuthor: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textMuted,
  },

  /* Terms */
  termsText: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.palette.textMuted,
    textAlign: "center",
    lineHeight: 16,
    paddingHorizontal: 10,
  },

  /* Sticky footer */
  stickyFooter: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.palette.slateBorder,
    backgroundColor: Colors.palette.surface,
    gap: 10,
    alignItems: "center",
  },
  ctaBtn: {
    width: "100%",
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  ctaBtnText: {
    fontFamily: "Inter_700Bold",
    fontSize: 17,
    color: "#1A1B2E",
    letterSpacing: -0.2,
  },
  skipText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textMuted,
    paddingVertical: 6,
  },
  footerLinks: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  restoreText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textMuted,
    paddingVertical: 6,
  },
  footerDot: {
    fontSize: 13,
    color: Colors.palette.textMuted,
  },
});
