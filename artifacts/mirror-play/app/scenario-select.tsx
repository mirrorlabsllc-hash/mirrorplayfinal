import React, { useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AnimatedPressable from "@/components/AnimatedPressable";
import ScenarioCard from "@/components/ScenarioCard";
import Colors from "@/constants/colors";
import { loadScenarios } from "@/lib/scenarios";
import type { Scenario } from "@/lib/types";

const CATEGORIES = ["Work", "Dating", "Family", "Boundaries", "Conflict", "Wins", "Custom"] as const;

type Category = (typeof CATEGORIES)[number];

type CategoryMap = Record<Category, string[]>;

const CATEGORY_ALIASES: CategoryMap = {
  Work: ["Career", "Work", "Professional", "Office", "Workplace"],
  Dating: ["Relationship", "Relationships", "Partner", "Dating", "Personal"],
  Family: ["Family", "Parent", "Sibling"],
  Boundaries: ["Boundary", "Boundaries", "Personal", "Family", "Relationship"],
  Conflict: ["Argument", "Conflict", "Disagree", "Personal", "Work", "Family"],
  Wins: ["Positive", "Win", "Success", "Achievement", "Personal"],
  Custom: [],
};

function matchesCategory(scenario: Scenario, category: Category) {
  if (category === "Custom") return true;

  const aliases = CATEGORY_ALIASES[category].map((item) => item.toLowerCase());
  const source = scenario.category.toLowerCase();

  return aliases.some((alias) => source.includes(alias));
}

export default function ScenarioSelectScreen() {
  const insets = useSafeAreaInsets();
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<Category>("Work");

  React.useEffect(() => {
    let active = true;

    loadScenarios()
      .then((loaded) => {
        if (!active) return;
        setScenarios(loaded);
      })
      .catch((loadErr) => {
        if (!active) return;
        console.warn("Could not load scenarios", loadErr);
        setError("Unable to load scenarios. Try again in a moment.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(
    () => scenarios.filter((scenario) => matchesCategory(scenario, selectedCategory)),
    [scenarios, selectedCategory]
  );

  const primaryStartScenario = filtered[0] ?? scenarios[0] ?? null;

  const handleStart = () => {
    if (!primaryStartScenario) return;

    router.push({
      pathname: "/session/start",
      params: { scenarioId: primaryStartScenario.slug },
    });
  };

  const handleCreateScenario = () => {
    router.push("/create-scenario");
  };

  const goHome = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace("/home");
  };

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
      style={styles.screen}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{
          paddingTop: (insets.top || 16) + 16,
          paddingBottom: (insets.bottom || 16) + 16,
          gap: 14,
          paddingHorizontal: 20,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroRow}>
          <AnimatedPressable
            onPress={goHome}
            scaleDown={0.95}
            style={styles.backPill}
          >
            <Feather name="arrow-left" size={14} color={Colors.palette.textSecondary} />
            <Text style={styles.backText}>Back</Text>
          </AnimatedPressable>

          <Text style={styles.title}>Pick a scenario</Text>
          <Text style={styles.subtitle}>Start your first practice run or continue from your flow.</Text>
        </View>

        <ScrollView horizontal contentContainerStyle={styles.categories}>
          {CATEGORIES.map((category) => (
            <AnimatedPressable
              key={category}
              onPress={() => setSelectedCategory(category)}
              scaleDown={0.95}
              style={[
                styles.chip,
                selectedCategory === category ? styles.chipSelected : null,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  selectedCategory === category ? styles.chipTextSelected : null,
                ]}
              >
                {category}
              </Text>
            </AnimatedPressable>
          ))}
        </ScrollView>

        <AnimatedPressable
          onPress={handleStart}
          disabled={!primaryStartScenario}
          haptic
          scaleDown={0.97}
          style={[
            styles.primaryCta,
            !primaryStartScenario || loading ? styles.primaryDisabled : null,
          ]}
        >
          <Feather name="play" size={16} color={Colors.palette.textPrimary} />
          <Text style={styles.primaryCtaText}>Start first session</Text>
        </AnimatedPressable>

        <AnimatedPressable
          onPress={handleCreateScenario}
          scaleDown={0.97}
          haptic
          style={styles.secondaryCta}
        >
          <Feather name="plus-circle" size={16} color={Colors.palette.textPrimary} />
          <Text style={styles.secondaryCtaText}>Create custom scenario</Text>
        </AnimatedPressable>

        {loading ? (
          <View style={styles.loaderWrap}>
            <ActivityIndicator size="large" color={Colors.palette.sandstone} />
          </View>
        ) : error ? (
          <Text style={styles.helperText}>{error}</Text>
        ) : (
          filtered.map((scenario) => (
            <ScenarioCard
              key={scenario.slug}
              scenario={scenario}
              onPress={() =>
                router.push({
                  pathname: "/session/start",
                  params: { scenarioId: scenario.slug },
                })
              }
            />
          ))
        )}
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  heroRow: {
    gap: 8,
    marginBottom: 4,
  },
  backPill: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Colors.palette.surfaceWhite,
  },
  backText: {
    color: Colors.palette.textSecondary,
    fontFamily: "Inter_500Medium",
    fontSize: 12,
  },
  title: {
    color: Colors.palette.textPrimary,
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    lineHeight: 34,
  },
  subtitle: {
    color: Colors.palette.textSecondary,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  categories: {
    gap: 8,
    flexDirection: "row",
    paddingBottom: 4,
  },
  chip: {
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.surfaceWhite,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    marginRight: 8,
  },
  chipSelected: {
    backgroundColor: Colors.palette.sandstoneSoft,
    borderColor: Colors.palette.sandstone,
  },
  chipText: {
    color: Colors.palette.textSecondary,
    fontFamily: "Inter_500Medium",
    fontSize: 12,
  },
  chipTextSelected: {
    color: Colors.palette.textPrimary,
  },
  primaryCta: {
    marginBottom: 4,
    backgroundColor: Colors.palette.sandstone,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  primaryCtaText: {
    color: Colors.palette.surface,
    fontFamily: "Inter_700Bold",
    fontSize: 15,
  },
  secondaryCta: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  secondaryCtaText: {
    color: Colors.palette.textPrimary,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
  },
  primaryDisabled: {
    opacity: 0.5,
  },
  loaderWrap: {
    marginTop: 20,
    alignItems: "center",
  },
  helperText: {
    color: Colors.palette.textSecondary,
    fontFamily: "Inter_400Regular",
    fontSize: 13,
  },
});
