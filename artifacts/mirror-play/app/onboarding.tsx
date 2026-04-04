import React, { useMemo, useRef, useState } from "react";
import {
  PanResponder,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";
import { getApiUrl } from "@/lib/query-client";
import { authHeaders } from "@/lib/supabase";

export const ONBOARDING_COMPLETE_KEY = "mirror_play_onboarding_completed_at";

let skippedOnboardingAllowance = false;

export function consumeSkippedOnboardingAllowance(): boolean {
  if (!skippedOnboardingAllowance) return false;
  skippedOnboardingAllowance = false;
  return true;
}

const BREAKDOWN_OPTIONS = [
  { value: "defensive", label: "I get defensive fast" },
  { value: "ramble", label: "I ramble and lose the point" },
  { value: "go_silent", label: "I shut down and go quiet" },
  { value: "escalate", label: "I escalate when pressure rises" },
  { value: "avoid_clarifying", label: "I avoid clarifying what I mean" },
] as const;

const FOCUS_OPTIONS = [
  { value: "stay_calm", label: "Stay calm under pressure" },
  { value: "be_clear", label: "Be clearer and more direct" },
  { value: "listen_better", label: "Listen before reacting" },
  { value: "hold_boundaries", label: "Hold boundaries without fighting" },
  { value: "repair_tension", label: "Repair tension faster" },
] as const;

const INTENSITY_LABELS = [
  { max: 20, label: "Low-stakes" },
  { max: 45, label: "Manageable" },
  { max: 70, label: "Heated" },
  { max: 100, label: "Volatile" },
];

function getIntensityLabel(value: number): string {
  return INTENSITY_LABELS.find((item) => value <= item.max)?.label ?? "Volatile";
}

function OptionCard({
  selected,
  label,
  onPress,
}: {
  selected: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <AnimatedPressable onPress={onPress} scaleDown={0.98}>
      <View style={[styles.optionCard, selected && styles.optionCardSelected]}>
        <View style={[styles.optionDot, selected && styles.optionDotSelected]}>
          {selected ? <View style={styles.optionDotInner} /> : null}
        </View>
        <Text style={[styles.optionLabel, selected && styles.optionLabelSelected]}>
          {label}
        </Text>
      </View>
    </AnimatedPressable>
  );
}

function IntensitySlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  const trackWidthRef = useRef(0);

  const updateFromLocation = (locationX: number) => {
    const width = trackWidthRef.current;
    if (!width) return;
    const pct = Math.max(0, Math.min(1, locationX / width));
    onChange(Math.round(pct * 100));
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (event) => updateFromLocation(event.nativeEvent.locationX),
        onPanResponderMove: (event) => updateFromLocation(event.nativeEvent.locationX),
      }),
    [],
  );

  const onLayout = (event: LayoutChangeEvent) => {
    trackWidthRef.current = event.nativeEvent.layout.width;
  };

  const onPressTrack = (event: GestureResponderEvent) => {
    updateFromLocation(event.nativeEvent.locationX);
  };

  return (
    <View style={styles.sliderWrap}>
      <Pressable onPress={onPressTrack}>
        <View onLayout={onLayout} style={styles.sliderTrack} {...responder.panHandlers}>
          <View style={[styles.sliderFill, { width: `${value}%` }]} />
          <View style={[styles.sliderThumb, { left: `${value}%` }]} />
        </View>
      </Pressable>
      <View style={styles.sliderScale}>
        <Text style={styles.sliderScaleText}>Calm</Text>
        <Text style={styles.sliderScaleText}>Intense</Text>
      </View>
    </View>
  );
}

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [breakdownArea, setBreakdownArea] = useState<string | null>(null);
  const [focusArea, setFocusArea] = useState<string | null>(null);
  const [intensity, setIntensity] = useState(55);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  async function handleSkip() {
    skippedOnboardingAllowance = true;
    await Haptics.selectionAsync();
    router.replace("/");
  }

  async function handleNext() {
    setError(null);

    if (step === 1 && (!breakdownArea || !focusArea)) {
      setError("Choose both answers so the agent can tune your practice.");
      return;
    }

    if (step < 2) {
      await Haptics.selectionAsync();
      setStep((current) => current + 1);
      return;
    }

    if (!breakdownArea || !focusArea) {
      setError("Your focus answers are required.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(`${getApiUrl()}api/mirror-play/profile/preferences`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(await authHeaders()),
        },
        body: JSON.stringify({
          breakdownArea,
          focusArea,
          intensity,
          note,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const payload = (await response.json()) as {
        preferences?: { onboardingCompletedAt?: string | null };
      };
      const completedAt =
        payload.preferences?.onboardingCompletedAt ?? new Date().toISOString();

      await AsyncStorage.setItem(ONBOARDING_COMPLETE_KEY, completedAt);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/");
    } catch (err) {
      console.error("Failed to save onboarding preferences", err);
      setError("Couldn't save your setup. Try again or skip for now.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.container, { paddingTop: topPad, paddingBottom: bottomPad + 20 }]}>
      <View style={styles.headerRow}>
        <View style={styles.progressDots}>
          {[0, 1, 2].map((index) => (
            <View
              key={index}
              style={[styles.progressDot, index === step && styles.progressDotActive]}
            />
          ))}
        </View>
        <Pressable onPress={handleSkip} style={styles.skipBtn}>
          <Text style={styles.skipText}>Skip for now</Text>
        </Pressable>
      </View>

      <View style={styles.content}>
        {step === 0 ? (
          <Animated.View entering={FadeIn.duration(300)} style={styles.stepWrap}>
            <Animated.View entering={FadeInDown.duration(400)} style={styles.heroIcon}>
              <Feather name="shield" size={32} color={Colors.palette.indigoLight} />
            </Animated.View>
            <Text style={styles.eyebrow}>Meet your training partner</Text>
            <Text style={styles.title}>Practice the conversations that usually throw you off balance.</Text>
            <Text style={styles.body}>
              Mirror Play tunes the agent to your pressure points so the response and feedback feel like rehearsal, not generic chat.
            </Text>
            <View style={styles.benefitsCard}>
              <Benefit icon="message-circle" text="Realistic back-and-forth under pressure" />
              <Benefit icon="activity" text="Live meta on tone, state, and conversation drift" />
              <Benefit icon="target" text="Feedback focused on emotional control and clarity" />
            </View>
          </Animated.View>
        ) : null}

        {step === 1 ? (
          <Animated.View entering={FadeIn.duration(250)} style={styles.stepWrap}>
            <Text style={styles.eyebrow}>Quick setup</Text>
            <Text style={styles.title}>Where do your conversations usually break down?</Text>
            <Text style={styles.sectionLabel}>Pick the pressure point that shows up most.</Text>
            <View style={styles.optionList}>
              {BREAKDOWN_OPTIONS.map((option) => (
                <OptionCard
                  key={option.value}
                  selected={breakdownArea === option.value}
                  label={option.label}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setBreakdownArea(option.value);
                  }}
                />
              ))}
            </View>

            <Text style={[styles.sectionLabel, styles.sectionSpacing]}>
              What do you want to improve first?
            </Text>
            <View style={styles.optionList}>
              {FOCUS_OPTIONS.map((option) => (
                <OptionCard
                  key={option.value}
                  selected={focusArea === option.value}
                  label={option.label}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setFocusArea(option.value);
                  }}
                />
              ))}
            </View>
          </Animated.View>
        ) : null}

        {step === 2 ? (
          <Animated.View entering={FadeIn.duration(250)} style={styles.stepWrap}>
            <Text style={styles.eyebrow}>Calibration</Text>
            <Text style={styles.title}>How intense are your typical conversations?</Text>
            <Text style={styles.body}>
              Set the baseline so the agent can match the emotional temperature you want to train for.
            </Text>

            <View style={styles.intensityCard}>
              <View style={styles.intensityHeader}>
                <Text style={styles.intensityValue}>{intensity}</Text>
                <Text style={styles.intensityLabel}>{getIntensityLabel(intensity)}</Text>
              </View>
              <IntensitySlider value={intensity} onChange={setIntensity} />
            </View>

            <View style={styles.noteCard}>
              <Text style={styles.sectionLabel}>Optional note</Text>
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="Anything the agent should know before your first scenario?"
                placeholderTextColor={Colors.palette.textMuted}
                style={styles.noteInput}
                multiline
                maxLength={220}
                textAlignVertical="top"
              />
            </View>
          </Animated.View>
        ) : null}
      </View>

      <View style={styles.footer}>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        <AnimatedPressable onPress={handleNext} scaleDown={0.97} disabled={saving}>
          <View style={[styles.primaryBtn, saving && styles.primaryBtnDisabled]}>
            <Text style={styles.primaryBtnText}>
              {step === 2 ? (saving ? "Saving..." : "Start training") : "Continue"}
            </Text>
            {!saving ? <Feather name="arrow-right" size={18} color="#FFFFFF" /> : null}
          </View>
        </AnimatedPressable>
      </View>
    </View>
  );
}

function Benefit({ icon, text }: { icon: keyof typeof Feather.glyphMap; text: string }) {
  return (
    <View style={styles.benefitRow}>
      <View style={styles.benefitIcon}>
        <Feather name={icon} size={16} color={Colors.palette.indigoLight} />
      </View>
      <Text style={styles.benefitText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.palette.surface,
    paddingHorizontal: 20,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  progressDots: {
    flexDirection: "row",
    gap: 8,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: Colors.palette.slateBorder,
  },
  progressDotActive: {
    width: 24,
    backgroundColor: Colors.palette.indigo,
  },
  skipBtn: {
    paddingVertical: 6,
  },
  skipText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.textSecondary,
  },
  content: {
    flex: 1,
  },
  stepWrap: {
    flex: 1,
  },
  heroIcon: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: Colors.palette.slateCard,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  eyebrow: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: Colors.palette.indigoLight,
    marginBottom: 10,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    lineHeight: 34,
    color: Colors.palette.textPrimary,
    marginBottom: 10,
    letterSpacing: -0.8,
  },
  body: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    lineHeight: 24,
    color: Colors.palette.textSecondary,
    marginBottom: 18,
  },
  benefitsCard: {
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    padding: 18,
    gap: 14,
  },
  benefitRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  benefitIcon: {
    width: 32,
    height: 32,
    borderRadius: 12,
    backgroundColor: Colors.palette.indigo + "22",
    alignItems: "center",
    justifyContent: "center",
  },
  benefitText: {
    flex: 1,
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    lineHeight: 21,
    color: Colors.palette.textPrimary,
  },
  sectionLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.textSecondary,
    marginBottom: 10,
  },
  sectionSpacing: {
    marginTop: 18,
  },
  optionList: {
    gap: 10,
  },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  optionCardSelected: {
    borderColor: Colors.palette.indigo,
    backgroundColor: Colors.palette.indigo + "18",
  },
  optionDot: {
    width: 18,
    height: 18,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: Colors.palette.textMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  optionDotSelected: {
    borderColor: Colors.palette.indigoLight,
  },
  optionDotInner: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: Colors.palette.indigoLight,
  },
  optionLabel: {
    flex: 1,
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    lineHeight: 20,
    color: Colors.palette.textPrimary,
  },
  optionLabelSelected: {
    color: "#FFFFFF",
  },
  intensityCard: {
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    padding: 18,
    marginBottom: 16,
  },
  intensityHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  intensityValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 44,
    color: Colors.palette.textPrimary,
    letterSpacing: -1.2,
  },
  intensityLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.warning,
  },
  sliderWrap: {
    gap: 12,
  },
  sliderTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: Colors.palette.slateBorder,
    justifyContent: "center",
  },
  sliderFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 999,
    backgroundColor: Colors.palette.indigo,
  },
  sliderThumb: {
    position: "absolute",
    marginLeft: -14,
    width: 28,
    height: 28,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    borderWidth: 4,
    borderColor: Colors.palette.indigo,
    top: -9,
  },
  sliderScale: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  sliderScaleText: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textMuted,
  },
  noteCard: {
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    padding: 18,
  },
  noteInput: {
    minHeight: 110,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    backgroundColor: Colors.palette.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
    color: Colors.palette.textPrimary,
  },
  footer: {
    gap: 12,
  },
  errorText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.danger,
    textAlign: "center",
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.palette.indigo,
    borderRadius: 18,
    paddingVertical: 17,
  },
  primaryBtnDisabled: {
    opacity: 0.7,
  },
  primaryBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: "#FFFFFF",
  },
});
