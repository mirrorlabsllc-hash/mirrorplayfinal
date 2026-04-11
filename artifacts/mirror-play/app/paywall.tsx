import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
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

  const savePct =
    yearlyPkg && monthlyPkg && monthlyPkg.product.price > 0
      ? Math.round(
          ((monthlyPkg.product.price * 12 - yearlyPkg.product.price) /
            (monthlyPkg.product.price * 12)) *
            100
        )
      : 58;

  async function handlePurchase() {
    const pkg = selectedPlan === "yearly" ? yearlyPkg : monthlyPkg;

    if (Platform.OS === "web" || !pkg) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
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
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
      style={styles.gradientBg}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
    >
      <View style={[styles.container, { paddingTop: topPad }]}> 
        <View style={styles.headerRow}>
          <AnimatedPressable
            onPress={() => {
              Haptics.selectionAsync();
              router.back();
            }}
            style={styles.closeBtn}
            scaleDown={0.9}
            haptic
          >
            <Feather name="x" size={20} color={Colors.palette.textSecondary} />
          </AnimatedPressable>
          <Text style={styles.headerTitle}>Go Premium</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad + 32 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroSection}>
            <LinearGradient
              colors={[Colors.palette.gold + "26", Colors.palette.gold + "08", "transparent"]}
              style={StyleSheet.absoluteFill}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
            />
            <View style={styles.crownWrap}><Feather name="award" size={34} color={Colors.palette.gold} /></View>
            <Text style={styles.heroTitle}>Mirror Play Pro</Text>
            <Text style={styles.heroSubtitle}>
              {isFromLimit
                ? "You've used all 3 free sessions today. Upgrade to keep practicing."
                : "Unlock your full communication potential."}
            </Text>
            <View style={styles.heroGlow} />
            {isFromLimit ? (
              <View style={styles.limitBadge}>
                <Text style={styles.limitBadgeText}>Daily cap reached</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.perksCard}>
            {PERKS.map((perk, i) => (
              <View key={perk.title} style={[styles.perkRow, i === PERKS.length - 1 ? {} : styles.perkDivider]}>
                <View style={styles.perkIconWrap}>
                  <Feather name={perk.icon} size={18} color={Colors.palette.gold} />
                </View>
                <View style={styles.perkText}>
                  <Text style={styles.perkTitle}>{perk.title}</Text>
                  <Text style={styles.perkDesc}>{perk.desc}</Text>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.pricingSection}>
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
                  colors={[Colors.palette.gold + "18", Colors.palette.gold + "05"]}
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
                  {yearlyPkg
                    ? `${yearlyPkg.product.priceString} billed annually`
                    : "$59.99 billed annually"}
                </Text>
              </View>
              <Feather
                name={selectedPlan === "yearly" ? "check-circle" : "circle"}
                size={22}
                color={selectedPlan === "yearly" ? Colors.palette.gold : Colors.palette.textMuted}
              />
            </AnimatedPressable>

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
                color={selectedPlan === "monthly" ? Colors.palette.gold : Colors.palette.textMuted}
              />
            </AnimatedPressable>
          </View>

          <View style={styles.socialProofCard}>
            <Text style={styles.socialProofText}>
              “Mirror Play completely changed how I handle difficult conversations at work.”
            </Text>
            <Text style={styles.socialProofAuthor}>— Sarah K., Product Manager</Text>
          </View>

          <Text style={styles.termsText}>
            Payment is charged to your App Store account. Subscription auto-renews unless
            canceled at least 24 hours before period end.
          </Text>
        </ScrollView>

        <View style={[styles.stickyFooter, { paddingBottom: bottomPad + 12 }]}>
          <AnimatedPressable
            onPress={handlePurchase}
            disabled={purchasing}
            style={[styles.ctaBtn, purchasing && { opacity: 0.7 }]}
            scaleDown={0.97}
            haptic
          >
            <LinearGradient
              colors={[Colors.palette.gold, Colors.palette.warning]}
              style={StyleSheet.absoluteFill}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            />
            {purchasing ? (
              <ActivityIndicator color={Colors.palette.surface} />
            ) : (
              <Text style={styles.ctaBtnText}>Start Free Trial</Text>
            )}
          </AnimatedPressable>

          <View style={styles.footerLinks}>
            <AnimatedPressable onPress={handleRestore} disabled={restoring} scaleDown={0.96}>
              <Text style={styles.restoreText}>{restoring ? "Restoring..." : "Restore Purchase"}</Text>
            </AnimatedPressable>
            <Text style={styles.footerDot}>·</Text>
            <AnimatedPressable onPress={() => router.back()} scaleDown={0.96}>
              <Text style={styles.skipText}>Maybe later</Text>
            </AnimatedPressable>
          </View>
        </View>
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
    backgroundColor: "transparent",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: `${Colors.palette.glassSurface}B6`,
  },
  closeBtn: {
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
    fontSize: 18,
    color: Colors.palette.textPrimary,
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 22,
  },
  heroSection: {
    position: "relative",
    overflow: "hidden",
    alignItems: "center",
    paddingTop: 28,
    paddingBottom: 32,
    paddingHorizontal: 22,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
    shadowColor: Colors.palette.gold,
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 16 },
    shadowRadius: 32,
    elevation: 14,
  },
  heroGlow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.palette.gold + "0F",
    borderRadius: 24,
    top: -40,
    transform: [{ scale: 1.2 }],
    shadowColor: Colors.palette.gold,
    shadowOpacity: 0.45,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 32,
  },
  crownWrap: {
    alignSelf: "center",
    justifyContent: "center",
    marginBottom: 10,
    shadowColor: Colors.palette.goldGlow,
    shadowOpacity: 0.45,
    shadowOffset: { width: 0, height: 12 },
    shadowRadius: 18,
    elevation: 6,
  },
  limitBadge: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: Colors.palette.gold + "66",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: Colors.palette.gold + "1F",
  },
  limitBadgeText: {
    textShadowColor: "rgba(0,0,0,0.25)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
    fontFamily: "Inter_600SemiBold",
    fontSize: 10,
    letterSpacing: 0.5,
    color: Colors.palette.gold,
  },
  heroTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 32,
    color: Colors.palette.gold,
    letterSpacing: -0.6,
    textShadowColor: Colors.palette.gold + "38",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  heroSubtitle: {
    marginTop: 8,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: Colors.palette.textSecondary,
    textAlign: "center",
    lineHeight: 22,
  },
  perksCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    paddingTop: 6,
    paddingBottom: 6,
    paddingHorizontal: 6,
    shadowColor: Colors.palette.gold,
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 20,
    elevation: 5,
  },
  perkDivider: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.palette.glassBorder,
  },
  perkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
  },
  perkIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: Colors.palette.gold + "16",
    borderWidth: 1,
    borderColor: Colors.palette.gold + "33",
    alignItems: "center",
    justifyContent: "center",
  },
  perkText: {
    flex: 1,
    gap: 2,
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
    lineHeight: 18,
  },
  pricingSection: {
    gap: 10,
  },
  pricingCard: {
    position: "relative",
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 12 },
    shadowRadius: 20,
    elevation: 8,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    padding: 22,
    overflow: "hidden",
  },
  pricingCardPrimary: {
    transform: [{ scale: 1.005 }],
    shadowColor: Colors.palette.gold,
    shadowOpacity: 0.4,
    shadowRadius: 28,
    elevation: 14,
    borderColor: Colors.palette.gold + "55",
    borderWidth: 2,
    backgroundColor: Colors.palette.gold + "08",
  },
  saveBadge: {
    position: "absolute",
    top: 0,
    right: 0,
    backgroundColor: Colors.palette.gold,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderBottomLeftRadius: 10,
  },
  saveBadgeText: {
    fontFamily: "Inter_700Bold",
    fontSize: 10,
    color: Colors.palette.surface,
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
  socialProofCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    borderLeftWidth: 5,
    borderLeftColor: Colors.palette.gold,
    gap: 10,
    shadowColor: Colors.palette.gold,
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 14,
    elevation: 3,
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
  termsText: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.palette.textMuted,
    textAlign: "center",
    lineHeight: 16,
    paddingHorizontal: 10,
    paddingBottom: 2,
  },
  stickyFooter: {
    shadowColor: "#000",
    shadowOpacity: 0.28,
    shadowOffset: { width: 0, height: -10 },
    shadowRadius: 24,
    elevation: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.surface + "B3",
    gap: 10,
    alignItems: "center",
  },
  ctaBtn: {
    width: "100%",
    borderRadius: 22,
    paddingVertical: 22,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    shadowColor: Colors.palette.gold,
    shadowOpacity: 0.5,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 24,
    elevation: 12,
  },
  ctaBtnText: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: Colors.palette.surface,
    letterSpacing: -0.2,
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
  skipText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textMuted,
    paddingVertical: 6,
  },
});

