import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import AnimatedPressable from "@/components/AnimatedPressable";
import { CTAButton } from "@/components/onboarding/CTAButton";
import { OptionCard } from "@/components/onboarding/OptionCard";
import { PricingCard } from "@/components/onboarding/PricingCard";
import { SectionTitle } from "@/components/onboarding/SectionTitle";
import { funnelStyles as styles } from "@/components/onboarding/styles";
import type { FunnelVariant } from "@/components/onboarding/types";
import { setCompletedOnboarding } from "@/lib/first-practice-flow";
import { trackCommunityEvent } from "@/lib/community-analytics";
import { trackAnalyticsEvent } from "@/lib/analytics";
import { getOfferings, initPurchases, purchasePackage, restorePurchases } from "@/lib/purchases";
import { getSession } from "@/lib/mirrorAgent-auth";
import { revenueCat } from "@/lib/revenuecat";
import type { PurchasesPackage } from "react-native-purchases";

function firstParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export default function PaywallScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    source?: string | string[];
    context?: string | string[];
    variant?: FunnelVariant | FunnelVariant[];
    goal?: string | string[];
    contexts?: string | string[];
  }>();

  const source = firstParam(params.source);
  const context = firstParam(params.context);
  const variant = (firstParam(params.variant) as FunnelVariant | undefined) ?? "relief";
  const goal = firstParam(params.goal);
  const contextsParam = firstParam(params.contexts);

  const [packages, setPackages] = useState<PurchasesPackage[]>([]);
  const [purchasing, setPurchasing] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<"yearly" | "monthly">("yearly");
  const [purchasesReady, setPurchasesReady] = useState(false);
  const [isUnavailable, setIsUnavailable] = useState(false);

  const isFromOnboarding = source === "onboarding";
  const isFromLimit = source === "daily-limit";
  const selectedContexts = useMemo(
    () =>
      (contextsParam ?? "")
        .split("|")
        .map((item) => item.trim())
        .filter(Boolean),
    [contextsParam],
  );

  useEffect(() => {
    let isActive = true;

    trackAnalyticsEvent("paywall_viewed", {
      source: source ?? "unknown",
      context: context ?? null,
      fromOnboarding: isFromOnboarding,
    }).catch(() => {});

    (async () => {
      if (Platform.OS === "web") {
        return;
      }

      const existingSession = await getSession();
      if (!existingSession?.user?.id) {
        if (isActive) {
          setIsUnavailable(true);
        }
        return;
      }

      const initialized = await initPurchases(existingSession.user.id);
      if (!isActive) return;

      setPurchasesReady(initialized);
      setIsUnavailable(!initialized);

      if (!initialized) {
        return;
      }

      try {
        const fetchedPackages = await getOfferings();
        if (isActive) {
          setPackages(fetchedPackages);
        }
      } catch {
        if (isActive) {
          setIsUnavailable(true);
        }
      }
    })();

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    if (purchasesReady) return;
    if (Platform.OS === "web") {
      setIsUnavailable(true);
    }
  }, [purchasesReady]);

  const yearlyPkg = packages.find((pkg) => pkg.packageType === "ANNUAL");
  const monthlyPkg = packages.find((pkg) => pkg.packageType === "MONTHLY");

  const headlineMap: Record<FunnelVariant, string> = {
    mastery: "Train how you respond under pressure.",
    relief: "Stop replaying conversations after they happen.",
    identity: "Become someone who knows what to say.",
  };

  const subtitle = isFromLimit
    ? "You've used all 3 free sessions today. Upgrade to keep practicing."
    : goal && selectedContexts.length > 0
      ? `Built for people working on ${goal.toLowerCase()} in ${selectedContexts
          .slice(0, 2)
          .join(" and ")
          .toLowerCase()}.`
      : "Built for people who want more control, clarity, and confidence in difficult conversations.";

  const isCommunityPaywall = source
    ? source.includes("community") || source === "community-room"
    : context
      ? context.includes("community")
      : false;

  const savePct =
    yearlyPkg && monthlyPkg && monthlyPkg.product.price > 0
      ? Math.round(
          ((monthlyPkg.product.price * 12 - yearlyPkg.product.price) /
            (monthlyPkg.product.price * 12)) *
            100,
        )
      : 58;

  function emitCommunityUpgradeCompleted(metadata: Record<string, unknown>) {
    if (!isCommunityPaywall) return;
    trackCommunityEvent("community_upgrade_completed", {
      source: source ?? "community",
      context: context ?? "paywall",
      ...metadata,
    });
  }

  async function exitPaywall() {
    await trackAnalyticsEvent("paywall_exited", {
      source: source ?? "unknown",
      context: context ?? null,
      fromOnboarding: isFromOnboarding,
      selectedPlan,
      screen: "paywall",
    }).catch(() => {});

    if (isFromOnboarding) {
      await setCompletedOnboarding(true);
      await trackAnalyticsEvent("onboarding_completed", {
        source: "paywall_exit",
      });
      router.replace("/home");
      return;
    }

    router.back();
  }

  async function handlePurchase() {
    const pkg = selectedPlan === "yearly" ? yearlyPkg : monthlyPkg;

    if (Platform.OS === "web" || !pkg) {
      await trackAnalyticsEvent("paywall_purchase_failed", {
        source: source ?? "unknown",
        reason: Platform.OS === "web" ? "web_platform" : "missing_package",
      }).catch(() => {});
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      Alert.alert("Purchases unavailable", "In-app purchases are available on iOS and Android.");
      return;
    }

    setPurchasing(true);
    await trackAnalyticsEvent("paywall_purchase_intent", {
      source: source ?? "unknown",
      selectedPlan,
      packageIdentifier: pkg.identifier,
      fromOnboarding: isFromOnboarding,
    }).catch(() => {});
    await trackAnalyticsEvent("paywall_purchase_started", {
      source: source ?? "unknown",
      selectedPlan,
      packageIdentifier: pkg.identifier,
      fromOnboarding: isFromOnboarding,
    }).catch(() => {});

    try {
      await revenueCat.purchasePackage(pkg.identifier);
      if (!purchasesReady) {
        throw new Error("Billing is not ready on this device.");
      }
      const result = await purchasePackage(pkg);
      if (result.success) {
        await trackAnalyticsEvent("paywall_purchase_completed", {
          source: source ?? "unknown",
          selectedPlan,
          packageIdentifier: pkg.identifier,
          tier: result.tier ?? null,
          fromOnboarding: isFromOnboarding,
        }).catch(() => {});
        emitCommunityUpgradeCompleted({
          selectedPlan,
          productType: pkg.packageType,
          method: "purchase",
          success: true,
        });
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        await exitPaywall();
      } else {
        await trackAnalyticsEvent("paywall_purchase_cancelled", {
          source: source ?? "unknown",
          selectedPlan,
          packageIdentifier: pkg.identifier,
          fromOnboarding: isFromOnboarding,
        }).catch(() => {});
      }
    } catch (error) {
      const isCancellation =
        (error instanceof Error && error.name === "PurchaseCancelled") ||
        error instanceof Error && error.message.includes("cancel");
      await trackAnalyticsEvent(
        isCancellation ? "paywall_purchase_cancelled" : "paywall_purchase_failed",
        {
          source: source ?? "unknown",
          selectedPlan,
          packageIdentifier: pkg.identifier,
          fromOnboarding: isFromOnboarding,
          error: error instanceof Error ? error.message : "unknown",
        },
      ).catch(() => {});
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      if (!isCancellation) {
        Alert.alert("Purchase failed", "Please try again.");
      }
    } finally {
      setPurchasing(false);
    }
  }

  async function handleRestore() {
    setRestoring(true);
    await Haptics.selectionAsync();
    await trackAnalyticsEvent("paywall_restore_attempted", {
      source: source ?? "unknown",
      fromOnboarding: isFromOnboarding,
    }).catch(() => {});
    try {
      const restored = await restorePurchases();
      if (restored) {
        await trackAnalyticsEvent("paywall_restore_completed", {
          source: source ?? "unknown",
          fromOnboarding: isFromOnboarding,
        }).catch(() => {});
        emitCommunityUpgradeCompleted({
          method: "restore",
          success: true,
        });
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        await exitPaywall();
      } else {
        await trackAnalyticsEvent("paywall_restore_failed", {
          source: source ?? "unknown",
          fromOnboarding: isFromOnboarding,
          reason: "none_found",
        }).catch(() => {});
        Alert.alert("No subscription found", "No active subscription was found to restore.");
      }
    } catch (error) {
      await trackAnalyticsEvent("paywall_restore_failed", {
        source: source ?? "unknown",
        fromOnboarding: isFromOnboarding,
        reason: "error",
        error: error instanceof Error ? error.message : "unknown",
      }).catch(() => {});
      Alert.alert("Restore failed", "Please try again.");
    } finally {
      setRestoring(false);
    }
  }

  function handlePlanSelect(plan: "yearly" | "monthly") {
    setSelectedPlan(plan);
    trackAnalyticsEvent("paywall_plan_selected", {
      source: source ?? "unknown",
      fromOnboarding: isFromOnboarding,
      selectedPlan: plan,
      packageType: plan === "yearly" ? "ANNUAL" : "MONTHLY",
    }).catch(() => {});
  }

  return (
    <SafeAreaView
      style={[
        styles.safe,
        {
          paddingTop: Math.max(insets.top, 12),
          paddingBottom: Math.max(insets.bottom, 16),
        },
      ]}
    >
      <View style={styles.container}>
        <View style={styles.restoreRow}>
          <AnimatedPressable onPress={handleRestore} scaleDown={0.96} disabled={restoring || isUnavailable}>
            <Text style={styles.restoreText}>
              {restoring ? "Restoring..." : "Restore purchase"}
            </Text>
          </AnimatedPressable>
          <AnimatedPressable onPress={exitPaywall} scaleDown={0.96}>
            <Text style={styles.restoreText}>Maybe later</Text>
          </AnimatedPressable>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <SectionTitle
            title={headlineMap[variant]}
            body={subtitle}
          />

          <View style={styles.heroCard}>
            <Text style={styles.heroLabel}>You just saw how the feedback works</Text>
            <Text style={styles.cardSubtitle}>
              Unlock the full version to keep training, go deeper, and build real momentum.
            </Text>
          </View>

          <View style={styles.stack12}>
            <OptionCard
              title="Unlimited practice"
              subtitle="Train as often as you want without hitting a wall."
              onPress={() => {}}
            />
            <OptionCard
              title="Premium scenarios"
              subtitle="Unlock harder, more realistic conversation challenges."
              onPress={() => {}}
            />
            <OptionCard
              title="Deeper feedback"
              subtitle="See what's helping, hurting, and repeating."
              onPress={() => {}}
            />
            <OptionCard
              title="AI coaching notes"
              subtitle="Get clearer guidance after every session."
              onPress={() => {}}
            />
          </View>

          <Text style={styles.valueBridge}>
            The difference between winning and losing is usually one conversation.
          </Text>

          <View style={styles.stack12}>
              <AnimatedPressable
              onPress={() => handlePlanSelect("yearly")}
              scaleDown={0.98}
              haptic
              disabled={purchasing}
            >
              <PricingCard
                title="Yearly"
                price={yearlyPkg?.product.pricePerMonthString ?? "$4.99/mo"}
                note={
                  yearlyPkg
                    ? `${yearlyPkg.product.priceString} billed annually`
                    : "Billed annually • Less than $0.17/day"
                }
                badge={`SAVE ${savePct}%`}
                selected={selectedPlan === "yearly"}
              />
            </AnimatedPressable>
              <AnimatedPressable
              onPress={() => handlePlanSelect("monthly")}
              scaleDown={0.98}
              haptic
              disabled={purchasing}
            >
              <PricingCard
                title="Monthly"
                price={monthlyPkg?.product.priceString ?? "$9.99/mo"}
                note="Cancel anytime"
                selected={selectedPlan === "monthly"}
              />
            </AnimatedPressable>
          </View>

          <View style={styles.bottomCtaWrap}>
            {isUnavailable ? (
              <Text style={styles.valueBridge}>
                Billing is not currently available. You can continue and return to unlock premium features.
              </Text>
            ) : null}
            {purchasing ? (
              <View style={styles.cta}>
                <ActivityIndicator />
              </View>
            ) : (
              <CTAButton title="Start Training Now" onPress={handlePurchase} disabled={isUnavailable} />
            )}
            <Text style={styles.trustLine}>No pressure. Cancel anytime.</Text>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

