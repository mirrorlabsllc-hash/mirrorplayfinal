import { useLocalSearchParams } from "expo-router";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { loadScenarios } from "@/lib/scenarios";
import type { Scenario } from "@/lib/types";

const STARTUP_FALLBACK_TIMEOUT_MS = 5000;

export default function SessionStartScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ scenarioId?: string | string[] }>();
  const [loaded, setLoaded] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let active = true;
    const fallbackTimer = setTimeout(() => {
      if (!active) return;
      setMissing(true);
      setLoaded(true);
      router.replace("/scenario-select");
    }, STARTUP_FALLBACK_TIMEOUT_MS);

    const run = async () => {
      try {
        const requestedId = Array.isArray(params.scenarioId)
          ? params.scenarioId[0]
          : params.scenarioId;

        const list = (await loadScenarios()) as Scenario[];

        if (!active) return;
        const found = requestedId
          ? list.find((scenario) => scenario.slug === requestedId || scenario.id === requestedId)
          : list[0];

        if (!found) {
          setMissing(true);
          setLoaded(true);
          setTimeout(() => {
            router.replace("/scenario-select");
          }, 800);
          return;
        }

        router.replace({
          pathname: "/session/[scenarioId]",
          params: { scenarioId: found.slug },
        });
      } catch (error) {
        console.error("Failed to initialize session start route", error);
        if (!active) return;
        setMissing(true);
        setLoaded(true);
        router.replace("/scenario-select");
      }
    };

    run();

    return () => {
      active = false;
      clearTimeout(fallbackTimer);
    };
  }, [params.scenarioId]);

  if (!loaded && !missing) {
    return (
      <LinearGradient
        colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
        style={styles.screen}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={[styles.center, { paddingTop: insets.top }]}> 
          <Text style={styles.text}>Preparing your session…</Text>
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
      style={styles.screen}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <View style={[styles.center, { paddingTop: insets.top }]}> 
        <Text style={styles.text}>
          {missing
            ? "Could not find a scenario yet. Returning to scenario selection."
            : "Starting your session..."}
        </Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  text: {
    color: Colors.palette.textSecondary,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    textAlign: "center",
  },
});
