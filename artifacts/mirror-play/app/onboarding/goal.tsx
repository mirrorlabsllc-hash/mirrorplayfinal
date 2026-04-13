import React from "react";
import { View } from "react-native";
import { router } from "expo-router";

import { CTAButton } from "@/components/onboarding/CTAButton";
import { OptionCard } from "@/components/onboarding/OptionCard";
import { ScreenShell } from "@/components/onboarding/ScreenShell";
import { SectionTitle } from "@/components/onboarding/SectionTitle";
import { funnelStyles as styles } from "@/components/onboarding/styles";
import { useOnboardingStore } from "@/lib/onboarding-store";
import type { GoalOption } from "@/components/onboarding/types";

const goals = [
  { title: "Staying calm under pressure", subtitle: "Respond without spiraling" },
  { title: "Saying things more clearly", subtitle: "Get your point across better" },
  { title: "Handling conflict better", subtitle: "Deal with tension more effectively" },
  { title: "Practicing hard conversations", subtitle: "Rehearse what feels high-stakes" },
  { title: "Building confidence", subtitle: "Feel more sure of yourself when speaking" },
  { title: "All of the above", subtitle: "Improve across the board" },
];

export default function GoalScreen() {
  const goal = useOnboardingStore((s) => s.answers.improvementGoal);
  const setAnswer = useOnboardingStore((s) => s.setAnswer);

  return (
    <ScreenShell showProgress={true}>
      <SectionTitle
        title="What do you want to get better at?"
        body="Pick what matters most right now. We'll shape your experience around it."
      />
      <View style={styles.stack12}>
        {goals.map((item) => (
          <OptionCard
            key={item.title}
            title={item.title as any}
            subtitle={item.subtitle}
            selected={goal === item.title}
            onPress={() => setAnswer("improvementGoal", item.title as GoalOption)}
          />
        ))}
      </View>
      <View style={styles.bottomCtaWrap}>
        <CTAButton
          title="Continue"
          disabled={!goal}
          onPress={() => router.push("/onboarding/intensity")}
        />
      </View>
    </ScreenShell>
  );
}
