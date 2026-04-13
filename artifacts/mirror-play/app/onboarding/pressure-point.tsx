import React from "react";
import { View } from "react-native";
import { router } from "expo-router";

import { CTAButton } from "@/components/onboarding/CTAButton";
import { OptionCard } from "@/components/onboarding/OptionCard";
import { ScreenShell } from "@/components/onboarding/ScreenShell";
import { SectionTitle } from "@/components/onboarding/SectionTitle";
import { funnelStyles as styles } from "@/components/onboarding/styles";
import { useOnboardingStore } from "@/lib/onboarding-store";

const points = [
  { title: "Work & Career", subtitle: "Managers, coworkers, salary, feedback" },
  { title: "Romantic Partner", subtitle: "Communication, conflict, boundaries" },
  { title: "Family & Parents", subtitle: "Expectations, tension, independence" },
  { title: "Friends & Social", subtitle: "Awkward talks, saying no, respect" },
  { title: "General", subtitle: "A little bit of everything" },
];

export default function PressurePointScreen() {
  const pressurePoint = useOnboardingStore((s) => s.answers.pressurePoint);
  const setAnswer = useOnboardingStore((s) => s.setAnswer);

  return (
    <ScreenShell showProgress={true}>
      <SectionTitle
        title="Where do you feel the most communication pressure?"
        body="We'll tailor your scenarios to your focus area."
      />
      <View style={styles.stack12}>
        {points.map((item) => (
          <OptionCard
            key={item.title}
            title={item.title as any}
            subtitle={item.subtitle}
            selected={pressurePoint === item.title}
            onPress={() => setAnswer("pressurePoint", item.title)}
          />
        ))}
      </View>
      <View style={styles.bottomCtaWrap}>
        <CTAButton
          title="Continue"
          disabled={!pressurePoint}
          onPress={() => router.push("/onboarding/goal")}
        />
      </View>
    </ScreenShell>
  );
}
