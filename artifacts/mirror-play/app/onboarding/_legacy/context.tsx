import React from "react";
import { View } from "react-native";
import { router } from "expo-router";

import { CTAButton } from "@/components/onboarding/CTAButton";
import { Chip } from "@/components/onboarding/Chip";
import { ScreenShell } from "@/components/onboarding/ScreenShell";
import { SectionTitle } from "@/components/onboarding/SectionTitle";
import { funnelStyles as styles } from "@/components/onboarding/styles";
import type { ContextOption } from "@/components/onboarding/types";
import { useFunnel } from "@/components/onboarding/FunnelProvider";

const options: ContextOption[] = [
  "Relationships",
  "Family",
  "Work",
  "Co-parenting",
  "Boundaries",
  "Difficult people",
  "High-stakes conversations",
];

export default function ContextScreen() {
  const { contexts, toggleContext } = useFunnel();

  return (
    <ScreenShell>
      <SectionTitle
        title="Where do these conversations matter most?"
        body="Choose the situations that feel most important right now."
      />
      <View style={styles.chipsWrap}>
        {options.map((item) => (
          <Chip
            key={item}
            label={item}
            selected={contexts.includes(item)}
            onPress={() => toggleContext(item)}
          />
        ))}
      </View>
      <View style={styles.bottomCtaWrap}>
        <CTAButton
          title="Continue"
          disabled={contexts.length === 0}
          onPress={() => router.push("/onboarding/method")}
        />
      </View>
    </ScreenShell>
  );
}
