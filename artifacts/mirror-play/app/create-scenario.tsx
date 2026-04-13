import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";
import { getApiUrl } from "@/lib/query-client";
import { authHeaders } from "@/lib/supabase";

const MAX_TOPIC_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 1200;
const MAX_PERSONA_LENGTH = 1200;

export default function CreateScenarioScreen() {
  const insets = useSafeAreaInsets();
  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");
  const [personaInstructions, setPersonaInstructions] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = topic.trim().length >= 3 && topic.trim().length <= MAX_TOPIC_LENGTH;

  const submit = async () => {
    setError(null);

    const normalizedTopic = topic.trim();
    if (normalizedTopic.length < 3) {
      setError("Please enter a topic with at least 3 characters.");
      return;
    }

    if (normalizedTopic.length > MAX_TOPIC_LENGTH) {
      setError(`Topic must be ${MAX_TOPIC_LENGTH} characters or fewer.`);
      return;
    }

    setIsSubmitting(true);

    try {
      const baseUrl = getApiUrl();
      const payload = {
        topic: normalizedTopic,
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(personaInstructions.trim()
          ? { personaInstructions: personaInstructions.trim() }
          : {}),
      };

      const response = await fetch(`${baseUrl}api/mirror-play/custom-scenarios`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(await authHeaders()),
        },
        body: JSON.stringify(payload),
      });

      const result = (await response.json().catch(() => null)) as { slug?: string; id?: string; error?: string } | null;
      if (!response.ok) {
        setError(result?.error ?? "Could not create scenario. Try again.");
        return;
      }

      const scenarioId = result?.slug ?? result?.id;
      if (!scenarioId) {
        setError("Scenario was created, but no scenario ID was returned.");
        return;
      }

      router.replace({
        pathname: "/session/[scenarioId]",
        params: { scenarioId },
      });
    } catch (err) {
      console.error("Failed to create scenario:", err);
      setError("Something went wrong while creating the scenario.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
      style={styles.gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 64 : 0}
        style={styles.container}
      >
        <ScrollView
          style={styles.content}
          contentContainerStyle={[
            styles.contentInner,
            { paddingTop: (insets.top || 16) + 16, paddingBottom: (insets.bottom || 16) + 16 },
          ]}
        >
          <View style={styles.headerRow}>
            <AnimatedPressable
              onPress={() => router.back()}
              scaleDown={0.95}
              style={styles.backPill}
            >
              <Feather name="arrow-left" size={14} color={Colors.palette.textSecondary} />
              <Text style={styles.backText}>Back</Text>
            </AnimatedPressable>
            <Text style={styles.title}>Create custom scenario</Text>
            <Text style={styles.subtitle}>
              Start a scenario from a topic you want to practice.
            </Text>
          </View>

          <Text style={styles.label}>Topic</Text>
          <TextInput
            style={styles.input}
            value={topic}
            onChangeText={setTopic}
            placeholder="e.g., Setting boundaries with a teammate"
            placeholderTextColor={Colors.palette.textMuted}
            maxLength={MAX_TOPIC_LENGTH}
            autoCapitalize="sentences"
            autoCorrect
            returnKeyType="next"
          />

          <Text style={styles.label}>Description (optional)</Text>
          <TextInput
            style={styles.textArea}
            value={description}
            onChangeText={setDescription}
            placeholder="What is the specific situation you want to practice?"
            placeholderTextColor={Colors.palette.textMuted}
            maxLength={MAX_DESCRIPTION_LENGTH}
            multiline
            textAlignVertical="top"
            autoCapitalize="sentences"
          />

          <Text style={styles.label}>Persona / tone instructions (optional)</Text>
          <TextInput
            style={styles.textArea}
            value={personaInstructions}
            onChangeText={setPersonaInstructions}
            placeholder="How should the other person sound and react?"
            placeholderTextColor={Colors.palette.textMuted}
            maxLength={MAX_PERSONA_LENGTH}
            multiline
            textAlignVertical="top"
            autoCapitalize="sentences"
          />

          <View style={styles.meta}>
            <Text style={styles.metaText}>
              {description.trim().length}/{MAX_DESCRIPTION_LENGTH} description chars
            </Text>
            <Text style={styles.metaText}>
              {personaInstructions.trim().length}/{MAX_PERSONA_LENGTH} persona chars
            </Text>
          </View>

          {error ? (
            <View style={styles.errorWrap}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <AnimatedPressable
            onPress={submit}
            disabled={!canSubmit || isSubmitting}
            scaleDown={0.96}
            haptic
            style={[styles.submitBtn, !canSubmit || isSubmitting ? styles.submitBtnDisabled : null]}
          >
            <Text style={styles.submitText}>
              {isSubmitting ? "Creating scenario..." : "Create and start"}
            </Text>
          </AnimatedPressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  contentInner: {
    paddingHorizontal: 20,
    gap: 14,
  },
  headerRow: {
    gap: 6,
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
    fontSize: 30,
    lineHeight: 36,
  },
  subtitle: {
    color: Colors.palette.textSecondary,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    marginBottom: 6,
  },
  label: {
    color: Colors.palette.textPrimary,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    borderRadius: 14,
    backgroundColor: Colors.palette.glassSurface,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Colors.palette.textPrimary,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
  },
  textArea: {
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    borderRadius: 14,
    backgroundColor: Colors.palette.glassSurface,
    minHeight: 140,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Colors.palette.textPrimary,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    lineHeight: 21,
  },
  meta: {
    gap: 4,
    marginBottom: 2,
  },
  metaText: {
    color: Colors.palette.textSecondary,
    fontFamily: "Inter_500Medium",
    fontSize: 11,
  },
  errorWrap: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.palette.danger + "55",
    backgroundColor: Colors.palette.danger + "20",
    padding: 10,
  },
  errorText: {
    color: Colors.palette.danger,
    fontFamily: "Inter_500Medium",
    fontSize: 13,
  },
  submitBtn: {
    marginTop: 8,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    backgroundColor: Colors.palette.sandstone,
  },
  submitBtnDisabled: {
    opacity: 0.65,
  },
  submitText: {
    color: Colors.palette.cosmicDepth,
    fontFamily: "Inter_700Bold",
    fontSize: 15,
  },
});
