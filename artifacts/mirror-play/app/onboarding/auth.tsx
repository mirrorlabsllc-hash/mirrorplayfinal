import React, { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";

import { CTAButton } from "@/components/onboarding/CTAButton";
import { ScreenShell } from "@/components/onboarding/ScreenShell";
import { SectionTitle } from "@/components/onboarding/SectionTitle";
import { funnelStyles as styles } from "@/components/onboarding/styles";
import {
  signIn,
  signInWithPassword,
  signUpWithPassword,
  type AuthMode,
  type SocialProvider,
} from "@/lib/mirrorAgent-auth";

const authTheme = {
  textMuted: "rgba(248,246,242,0.48)",
  textSoft: "rgba(248,246,242,0.72)",
  border: "rgba(255,255,255,0.14)",
};

const pageStyles = StyleSheet.create({
  input: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: authTheme.border,
    backgroundColor: "rgba(255,255,255,0.04)",
    paddingHorizontal: 14,
    color: "#F8F6F2",
    fontSize: 16,
    marginBottom: 12,
  },
  stackedInputs: { marginTop: 18, marginBottom: 2 },
  tiny: { color: authTheme.textMuted, fontSize: 13, lineHeight: 18 },
  social: { marginTop: 26, gap: 10, alignItems: "center" },
  socialBtn: { paddingVertical: 10 },
  socialBtnText: { color: authTheme.textSoft, fontSize: 14, fontWeight: "600" },
  socialDivider: { color: authTheme.textMuted, fontSize: 12, textAlign: "center", marginVertical: 12 },
  error: { color: "#ff7a7a", marginTop: 8, fontSize: 13, lineHeight: 18 },
});

export default function OnboardingAuthScreen() {
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  const isSignUp = mode === "signup";

  const handleSubmit = async () => {
    setErrorMessage("");
    setNotice("");

    if (!email.trim() || !password.trim()) {
      setErrorMessage("Email and password are required.");
      return;
    }

    if (isSignUp && password.trim().length < 8) {
      setErrorMessage("Password must be at least 8 characters.");
      return;
    }

    if (isSignUp && password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    try {
      setIsLoading(true);

      const session = isSignUp
        ? await signUpWithPassword({ email: email.trim(), password: password.trim() })
        : await signInWithPassword({ email: email.trim(), password: password.trim() });

      if (isSignUp && !session) {
        setNotice("Account created. Check your email to confirm and continue.");
        return;
      }

      if (!session) {
        setErrorMessage("Could not start session. Please try again.");
        return;
      }

      router.push("/onboarding/goal");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not sign in.";
      setErrorMessage(message);
      Alert.alert("Authentication failed", message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSocial = async (provider: SocialProvider) => {
    try {
      setIsLoading(true);
      const session = await signIn(provider);
      if (session) {
        router.push("/onboarding/goal");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not sign in.";
      setErrorMessage(message);
      Alert.alert("Sign in failed", message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScreenShell showProgress={false} allowBack={false}>
      <SectionTitle
        title={isSignUp ? "Create your Mirror Play account" : "Welcome back"}
        body={
          isSignUp
            ? "Sign up with email or use a social account to save progress instantly."
            : "Sign in with email or use a social account to continue."
        }
      />
      <View style={pageStyles.stackedInputs}>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          placeholder="Email"
          placeholderTextColor="rgba(248,246,242,0.4)"
          style={pageStyles.input}
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          secureTextEntry
          autoCapitalize="none"
          placeholder="Password"
          placeholderTextColor="rgba(248,246,242,0.4)"
          style={pageStyles.input}
          value={password}
          onChangeText={setPassword}
        />
        {isSignUp ? (
          <TextInput
            secureTextEntry
            autoCapitalize="none"
            placeholder="Confirm password"
            placeholderTextColor="rgba(248,246,242,0.4)"
            style={pageStyles.input}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
          />
        ) : null}
      </View>
      {errorMessage ? <Text style={pageStyles.error}>{errorMessage}</Text> : null}
      {notice ? <Text style={styles.proofText}>{notice}</Text> : null}
      <View style={styles.bottomCtaWrap}>
        <CTAButton title={isSignUp ? "Create account" : "Sign in"} onPress={handleSubmit} disabled={isLoading} />
        <Pressable onPress={() => setMode(isSignUp ? "signin" : "signup")} style={{ alignItems: "center" }}>
          <Text style={pageStyles.socialBtnText}>
            {isSignUp ? "Already have an account? Sign in" : "Need an account? Create one"}
          </Text>
        </Pressable>
      </View>

      <Text style={pageStyles.socialDivider}>or continue with</Text>
      <View style={pageStyles.social}>
        <Pressable onPress={() => handleSocial("google")} style={pageStyles.socialBtn} disabled={isLoading}>
          <Text style={pageStyles.socialBtnText}>
            Continue with Google
          </Text>
        </Pressable>
        <Pressable onPress={() => handleSocial("apple")} style={pageStyles.socialBtn} disabled={isLoading}>
          <Text style={pageStyles.socialBtnText}>
            Continue with Apple
          </Text>
        </Pressable>
      </View>
    </ScreenShell>
  );
}
