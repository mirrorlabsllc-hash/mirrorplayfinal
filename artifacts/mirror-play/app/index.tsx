import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { useOnboardingStore } from "@/lib/onboarding-store";
import { getSession } from "@/lib/mirrorAgent-auth";
import type { Session } from "@supabase/supabase-js";

export default function AppEntryGate() {
  const insets = useSafeAreaInsets();
  const [appReady, setAppReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  
  const hydrateStore = useOnboardingStore((s) => s.hydrate);
  const hydrated = useOnboardingStore((s) => s.hydrated);
  const completed = useOnboardingStore((s) => s.completed);

  useEffect(() => {
    let mounted = true;
    
    const initApp = async () => {
      try {
        const currentSession = await getSession();
        if (mounted) setSession(currentSession);
        await hydrateStore();
      } catch (err) {
        console.warn("Initialization error:", err);
      }
    };

    Promise.race([
      initApp(),
      new Promise((res) => setTimeout(res, 2500)),
    ]).finally(() => {
      if (mounted) setAppReady(true);
    });

    return () => {
      mounted = false;
    };
  }, [hydrateStore]);

  useEffect(() => {
    if (!appReady) return;

    if (!hydrated) {
      if (!session) {
        router.replace("/onboarding/auth");
      } else {
        router.replace("/home"); 
      }
      return;
    }

    if (!session) {
      router.replace("/onboarding/auth");
      return;
    }

    if (completed) {
      router.replace("/home");
    } else {
      // By default routing to /onboarding will hit app/onboarding/welcome.tsx
      router.replace("/onboarding");
    }
  }, [appReady, hydrated, completed, session]);

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
      style={styles.gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
        <ActivityIndicator size="large" color={Colors.palette.sandstone} />
        <Text style={styles.fallbackText}>Starting Mirror Play…</Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  fallbackText: {
    marginTop: 10,
    color: Colors.palette.textSecondary,
    fontFamily: "Inter_400Regular",
  },
});
