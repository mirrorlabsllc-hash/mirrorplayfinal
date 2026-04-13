import React from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";

import { CTAButton } from "@/components/onboarding/CTAButton";
import { ScreenShell } from "@/components/onboarding/ScreenShell";
import { SectionTitle } from "@/components/onboarding/SectionTitle";
import { funnelStyles as styles } from "@/components/onboarding/styles";

export default function MethodScreen() {
  return (
    <ScreenShell>
      <SectionTitle
        title="Here's how Mirror Play works"
        body="A simple loop: practice, reflect, improve."
      />
      <View style={styles.stack12}>
        <View style={styles.stepCard}>
          <Text style={styles.stepCardTitle}>Choose a conversation</Text>
          <Text style={styles.cardSubtitle}>Pick a situation you want to work on.</Text>
        </View>
        <View style={styles.stepCard}>
          <Text style={styles.stepCardTitle}>Respond in real time</Text>
          <Text style={styles.cardSubtitle}>
            Practice in a safe space without real-world consequences.
          </Text>
        </View>
        <View style={styles.stepCard}>
          <Text style={styles.stepCardTitle}>Get feedback that actually helps</Text>
          <Text style={styles.cardSubtitle}>
            See what worked, what missed, and how to improve next time.
          </Text>
        </View>
      </View>
      <Text style={styles.proofText}>No vague advice. No guessing. Just clearer reps.</Text>
      <View style={styles.bottomCtaWrap}>
        <CTAButton
          title="Show me how it works"
          onPress={() => router.push("/onboarding/demo-select")}
        />
      </View>
    </ScreenShell>
  );
}
