import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import type { Session } from "@supabase/supabase-js";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { CTAButton } from "@/components/onboarding/CTAButton";
import { ScreenShell } from "@/components/onboarding/ScreenShell";
import { funnelStyles as styles } from "@/components/onboarding/styles";
import { getSession } from "@/lib/mirrorAgent-auth";

const heroCopy = {
  headline: "How you communicate determines your future.",
  subtext: "Mess up here\u2014so you don\u2019t mess it up when it matters.",
  bullets: ["Practice real scenarios", "See how your words land", "Improve every time"],
  primaryCta: "Start Training \u2192",
};

const heroTheme = {
  bg: "#0F0F1A",
  border: "rgba(255,255,255,0.12)",
  text: "#F8F6F2",
  textSoft: "rgba(248,246,242,0.72)",
  textMuted: "rgba(248,246,242,0.48)",
  gold: "#E8A93A",
};

const heroStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: heroTheme.bg },
  layer: { ...StyleSheet.absoluteFillObject, pointerEvents: "none" },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  brandRow: {
    marginBottom: 20,
    alignItems: "flex-start",
  },
  brand: {
    color: heroTheme.text,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  headlineWrap: { alignItems: "center", paddingHorizontal: 16 },
  headline: {
    color: heroTheme.text,
    textAlign: "center",
    fontSize: 40,
    lineHeight: 46,
    fontWeight: "800",
    letterSpacing: -0.4,
    marginBottom: 22,
    maxWidth: "80%",
  },
  subtext: {
    color: heroTheme.textSoft,
    textAlign: "center",
    fontSize: 16,
    lineHeight: 24,
    maxWidth: "86%",
  },
  featureCard: {
    marginTop: 42,
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
    borderColor: heroTheme.border,
    backgroundColor: "rgba(21,21,40,0.62)",
    overflow: "hidden",
  },
  featureCardGlow: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.38,
  },
  bulletRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    gap: 12,
  },
  bulletLast: { marginBottom: 0 },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: heroTheme.gold,
  },
  bulletText: {
    color: heroTheme.textSoft,
    fontSize: 16,
    fontWeight: "600",
    lineHeight: 24,
  },
  ctaArea: { marginTop: 44 },
  ctaGlow: {
    width: "100%",
    shadowColor: heroTheme.gold,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.38,
    shadowRadius: 18,
    elevation: 10,
  },
  secondaryArea: {
    marginTop: 16,
    alignItems: "center",
    gap: 10,
  },
  secondary: { paddingVertical: 4 },
  secondaryText: {
    color: heroTheme.textMuted,
    fontSize: 14,
    fontWeight: "600",
  },
});

export default function HookScreen() {
  const insets = useSafeAreaInsets();
  const [session, setSession] = useState<Session | null>(null);
  const [booting, setBooting] = useState(true);
  const headlineFade = useRef(new Animated.Value(0)).current;
  const subtextOpacity = useRef(new Animated.Value(0)).current;
  const subtextShift = useRef(new Animated.Value(14)).current;
  const ctaOpacity = useRef(new Animated.Value(0)).current;
  const ctaScale = useRef(new Animated.Value(0.96)).current;

  const topPadding = useMemo(() => Math.max(120, Math.min(160, insets.top + 96)), [insets.top]);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const existing = await getSession();
        if (!mounted) return;
        setSession(existing);
      } catch (error) {
        if (!mounted) return;
        console.warn("Failed to load auth session", error);
      } finally {
        if (mounted) setBooting(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (booting) return;

    Animated.parallel([
      Animated.timing(headlineFade, {
        toValue: 1,
        duration: 620,
        useNativeDriver: true,
      }),
      Animated.parallel([
        Animated.timing(subtextOpacity, {
          toValue: 1,
          duration: 620,
          delay: 110,
          useNativeDriver: true,
        }),
        Animated.timing(subtextShift, {
          toValue: 0,
          duration: 620,
          delay: 110,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(ctaOpacity, {
          toValue: 1,
          duration: 420,
          delay: 260,
          useNativeDriver: true,
        }),
        Animated.spring(ctaScale, {
          toValue: 1,
          stiffness: 190,
          damping: 16,
          mass: 0.95,
          delay: 260,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [booting, session, ctaOpacity, ctaScale, headlineFade, subtextOpacity, subtextShift]);

  const startTraining = () => {
    if (!session) {
      router.push("/onboarding/auth");
      return;
    }
    router.push("/onboarding/pressure-point");
  };

  if (booting) {
    return (
      <ScreenShell showProgress={false} allowBack={false}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" />
          <Text style={styles.loadingText}>Checking your account...</Text>
        </View>
      </ScreenShell>
    );
  }

  return (
    <SafeAreaView style={heroStyles.safe} edges={["top", "bottom"]}>
      <View style={heroStyles.layer}>
        <LinearGradient
          colors={["rgba(232,169,58,0.16)", "rgba(15,15,26,0.75)", "rgba(15,15,26,0.95)"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={heroStyles.layer}
        />
        <LinearGradient
          colors={["rgba(232,169,58,0.14)", "rgba(232,169,58,0)"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={heroStyles.layer}
        />
      </View>
      <View style={[heroStyles.content, { paddingTop: topPadding, paddingBottom: Math.max(insets.bottom, 24) }]}>
        <View style={heroStyles.brandRow}>
          <Text style={heroStyles.brand}>Mirror Play</Text>
        </View>
        <Animated.View style={{ opacity: headlineFade }}>
          <View style={heroStyles.headlineWrap}>
            <Text style={heroStyles.headline}>{heroCopy.headline}</Text>
          </View>
        </Animated.View>
        <Animated.View style={{ opacity: subtextOpacity, transform: [{ translateY: subtextShift }] }}>
          <View style={heroStyles.headlineWrap}>
            <Text style={heroStyles.subtext}>{heroCopy.subtext}</Text>
          </View>
        </Animated.View>
        <View style={heroStyles.featureCard}>
          <LinearGradient
            colors={["rgba(255,255,255,0.08)", "rgba(255,255,255,0)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={heroStyles.featureCardGlow}
          />
          <View style={{ position: "relative", zIndex: 1, gap: 14 }}>
            {heroCopy.bullets.map((bullet, index) => (
              <View
                key={bullet}
                style={[heroStyles.bulletRow, index === heroCopy.bullets.length - 1 ? heroStyles.bulletLast : null]}
              >
                <View style={heroStyles.bulletDot} />
                <Text style={heroStyles.bulletText}>{bullet}</Text>
              </View>
            ))}
          </View>
        </View>
        <Animated.View style={[heroStyles.ctaArea, heroStyles.ctaGlow, { opacity: ctaOpacity, transform: [{ scale: ctaScale }] }]}>
          <CTAButton
            title={session ? "Continue training" : heroCopy.primaryCta}
            onPress={startTraining}
          />
        </Animated.View>
        <View style={heroStyles.secondaryArea}>
          {session ? (
            <>
              <Text style={heroStyles.secondaryText}>You are signed in as {session.user.email ?? "a guest"}.</Text>
              <Pressable onPress={() => router.push("/onboarding/pressure-point")} style={heroStyles.secondary}>
                <Text style={heroStyles.secondaryText}>Continue to training</Text>
              </Pressable>
              <Pressable onPress={() => router.push("/onboarding/auth")} style={heroStyles.secondary}>
                <Text style={heroStyles.secondaryText}>Use a different account</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={heroStyles.secondaryText}>Create an account or sign in to continue.</Text>
              <Pressable onPress={() => router.push("/onboarding/auth")} style={heroStyles.secondary}>
                <Text style={heroStyles.secondaryText}>Sign up / Sign in</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}
