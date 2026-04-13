import React from "react";
import { View } from "react-native";
import { router } from "expo-router";

import { CTAButton } from "@/components/onboarding/CTAButton";
import { OptionCard } from "@/components/onboarding/OptionCard";
import { ScreenShell } from "@/components/onboarding/ScreenShell";
import { SectionTitle } from "@/components/onboarding/SectionTitle";
import { funnelStyles as styles } from "@/components/onboarding/styles";
import { useOnboardingStore } from "@/lib/onboarding-store";

const intensities = [
  { value: "low", title: "Gentle practice", subtitle: "Supportive, easy scenarios to start" },
  { value: "medium", title: "Standard challenge", subtitle: "Realistic tension with some pushback" },
  { value: "high", title: "Hard mode", subtitle: "Real stress, harsh pushback, no sugar-coating" },
];

export default function IntensityScreen() {
  const intensity = useOnboardingStore((s) => s.answers.intensity);
  const setAnswer = useOnboardingStore((s) => s.setAnswer);

  return (
    <ScreenShell showProgress={true}>
      <SectionTitle
        title="How intense should the practice be?"
        body="You can change this later for every scenario."
      />
      <View style={styles.stack12}>
        {intensities.map((item) => (
          <OptionCard
            key={item.value}
            title={item.title as any}
            subtitle={item.subtitle}
            selected={intensity === item.value}
            onPress={() => setAnswer("intensity", item.value)}
          />
        ))}
      </View>
      <View style={styles.bottomCtaWrap}>
        <CTAButton
          title="Continue"
          disabled={!intensity}
          onPress={() => router.push("/onboarding/note")}
        />
      </View>
    </ScreenShell>
  );
}
