import React from "react";
import { View } from "react-native";
import { router } from "expo-router";

import { CTAButton } from "@/components/onboarding/CTAButton";
import { OptionCard } from "@/components/onboarding/OptionCard";
import { ScreenShell } from "@/components/onboarding/ScreenShell";
import { SectionTitle } from "@/components/onboarding/SectionTitle";
import { funnelStyles as styles } from "@/components/onboarding/styles";
import type { DemoScenario } from "@/components/onboarding/types";
import { useFunnel } from "@/components/onboarding/FunnelProvider";

export default function DemoSelectScreen() {
  const { demoScenario, setDemoScenario, contexts } = useFunnel();

  let scenarios: Array<{ title: DemoScenario; subtitle: string }> = [
    {
      title: "Setting a boundary",
      subtitle: "Tell someone what you are and aren't okay with",
    },
    {
      title: "Responding without escalating",
      subtitle: "Stay steady when someone pushes your buttons",
    },
    {
      title: "Speaking up at work",
      subtitle: "Say what you need with more confidence",
    },
    {
      title: "Asking for respect",
      subtitle: "Address dismissive or rude behavior directly",
    },
  ];

  if (contexts.includes("Work")) {
    scenarios = [scenarios[2], scenarios[1], scenarios[0], scenarios[3]];
  } else if (contexts.includes("Relationships") || contexts.includes("Family")) {
    scenarios = [scenarios[0], scenarios[3], scenarios[1], scenarios[2]];
  }

  return (
    <ScreenShell>
      <SectionTitle
        title="Try a quick practice round"
        body="Pick one and see how the feedback works in real time."
      />
      <View style={styles.stack12}>
        {scenarios.map((item) => (
          <OptionCard
            key={item.title}
            title={item.title}
            subtitle={item.subtitle}
            selected={demoScenario === item.title}
            onPress={() => setDemoScenario(item.title)}
          />
        ))}
      </View>
      <View style={styles.bottomCtaWrap}>
        <CTAButton
          title="Start demo"
          disabled={!demoScenario}
          onPress={() => router.push("/onboarding/demo-session")}
        />
      </View>
    </ScreenShell>
  );
}
