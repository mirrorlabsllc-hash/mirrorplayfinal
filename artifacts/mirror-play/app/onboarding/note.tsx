import React, { useState } from "react";
import { View, TextInput, Alert, StyleSheet } from "react-native";
import { router } from "expo-router";

import { CTAButton } from "@/components/onboarding/CTAButton";
import { ScreenShell } from "@/components/onboarding/ScreenShell";
import { SectionTitle } from "@/components/onboarding/SectionTitle";
import { funnelStyles as styles } from "@/components/onboarding/styles";
import { useOnboardingStore } from "@/lib/onboarding-store";
import Colors from "@/constants/colors";

export default function NoteScreen() {
  const note = useOnboardingStore((s) => s.answers.optionalNote);
  const setAnswer = useOnboardingStore((s) => s.setAnswer);
  const complete = useOnboardingStore((s) => s.complete);
  const [submitting, setSubmitting] = useState(false);

  const handleComplete = async () => {
    setSubmitting(true);
    try {
      complete();
      // Onboarding complete -> straight to home, skipping paywall
      router.replace("/home");
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Failed to save onboarding. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenShell showProgress={true}>
      <SectionTitle
        title="Anything else we should know?"
        body="Any specific triggers or phrases you want the AI to use or avoid? (Optional)"
      />
      <View style={styles.stack12}>
        <TextInput
          style={inputStyles.input}
          placeholder="E.g., I struggle when someone raises their voice..."
          placeholderTextColor="rgba(255,255,255,0.4)"
          multiline
          value={note}
          onChangeText={(val) => setAnswer("optionalNote", val)}
        />
      </View>
      <View style={styles.bottomCtaWrap}>
        <CTAButton
          title={submitting ? "Saving..." : "Finish"}
          disabled={submitting}
          onPress={handleComplete}
        />
      </View>
    </ScreenShell>
  );
}

const inputStyles = StyleSheet.create({
  input: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 16,
    padding: 16,
    color: "#fff",
    fontSize: 16,
    minHeight: 120,
    textAlignVertical: "top",
  },
});
