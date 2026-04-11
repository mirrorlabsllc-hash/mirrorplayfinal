import React, { useMemo, useRef, useState } from "react";
import {
  PanResponder,
  type LayoutChangeEvent,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
} from "react-native-reanimated";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";
import { getApiUrl } from "@/lib/query-client";
import { authHeaders } from "@/lib/supabase";

/* ───── Public exports consumed by index.tsx ───── */

export const ONBOARDING_COMPLETE_KEY = "mirror_play_onboarding_completed_at";

let skippedOnboardingAllowance = false;

export function consumeSkippedOnboardingAllowance(): boolean {
  if (!skippedOnboardingAllowance) return false;
  skippedOnboardingAllowance = false;
  return true;
}

/* ───── Data ───── */

const TOTAL_STEPS = 3; // breakdown → focus → intensity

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

/* ───── Sub-components ───── */

function ProgressDots({ current, total }: { current: number; total: number }) {
  return (
    <View style={styles.dotsRow}>
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            i === current && styles.dotActive,
            i < current && styles.dotDone,
          ]}
        />
      ))}
    </View>
  );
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
    const next = Math.round(pct * 100);
    if (next !== value) {
      Haptics.selectionAsync();
      onChange(next);
    }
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

  return (
    <View style={styles.sliderWrap}>
      <View onLayout={onLayout} style={styles.sliderTrack} {...responder.panHandlers}>
        <View style={[styles.sliderFill, { width: `${value}%` }]} />
        <View style={[styles.sliderThumb, { left: `${value}%` }]} />
      </View>
      <View style={styles.sliderScale}>
        <Text style={styles.sliderScaleText}>Calm</Text>
        <Text style={styles.sliderScaleText}>Intense</Text>
      </View>
    </View>
  );
}

/* ───── Main screen ───── */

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

  /* ── Actions ── */

  async function handleSkip() {
    skippedOnboardingAllowance = true;
    await Haptics.selectionAsync();
    router.replace("/");
  }

  async function handleNext() {
    setError(null);

    if (step === 0 && !breakdownArea) {
      setError("Pick the one that shows up most.");
      return;
    }
    if (step === 1 && !focusArea) {
      setError("Choose what you want to work on first.");
      return;
    }

    // Advance if not last step
    if (step < TOTAL_STEPS - 1) {
      await Haptics.selectionAsync();
      setStep((s) => s + 1);
      return;
    }

    // Final step — save preferences
    if (!breakdownArea || !focusArea) {
      setError("Your focus answers are required.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(
        `${getApiUrl()}api/mirror-play/profile/preferences`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(await authHeaders()),
          },
          body: JSON.stringify({ breakdownArea, focusArea, intensity, note }),
        },
      );

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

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
      setError("Couldn\u2019t save your setup. Try again or skip for now.");
    } finally {
      setSaving(false);
    }
  }

  const isLastStep = step === TOTAL_STEPS - 1;

  /* ── Render ── */

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradientBg}
    >
      <View style={[styles.container, { paddingTop: topPad + 16, paddingBottom: bottomPad + 12 }]}>

        {/* Minimal progress */}
        <Animated.View entering={FadeIn.duration(300)} style={styles.headerRow}>
          <ProgressDots current={step} total={TOTAL_STEPS} />
          <Text style={styles.stepLabel}>Step {step + 1} of {TOTAL_STEPS}</Text>
        </Animated.View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentInner}
          showsVerticalScrollIndicator={false}
          bounces
          keyboardShouldPersistTaps="handled"
        >
          {/* Screen 1 — Breakdown area */}
          {step === 0 ? (
            <Animated.View entering={FadeInDown.duration(350).springify().damping(16)} style={styles.stepWrap}>
              <Text style={styles.eyebrow}>Quick setup</Text>
              <Text style={styles.title}>Where do your conversations{"\n"}usually break down?</Text>
              <Text style={styles.sectionHint}>Pick the pressure point that shows up most.</Text>
              <View style={styles.optionList}>
                {BREAKDOWN_OPTIONS.map((option, i) => (
                  <Animated.View
                    key={option.value}
                    entering={FadeInDown.delay(40 + i * 50).duration(280).springify().damping(18)}
                  >
                    <OptionCard
                      selected={breakdownArea === option.value}
                      label={option.label}
                      onPress={() => { Haptics.selectionAsync(); setBreakdownArea(option.value); }}
                    />
                  </Animated.View>
                ))}
              </View>
            </Animated.View>
          ) : null}

          {/* Screen 2 — Focus area */}
          {step === 1 ? (
            <Animated.View entering={FadeInDown.duration(350).springify().damping(16)} style={styles.stepWrap}>
              <Text style={styles.eyebrow}>Quick setup</Text>
              <Text style={styles.title}>What do you want to{"\n"}improve first?</Text>
              <Text style={styles.sectionHint}>This shapes how the agent challenges you.</Text>
              <View style={styles.optionList}>
                {FOCUS_OPTIONS.map((option, i) => (
                  <Animated.View
                    key={option.value}
                    entering={FadeInDown.delay(40 + i * 50).duration(280).springify().damping(18)}
                  >
                    <OptionCard
                      selected={focusArea === option.value}
                      label={option.label}
                      onPress={() => { Haptics.selectionAsync(); setFocusArea(option.value); }}
                    />
                  </Animated.View>
                ))}
              </View>
            </Animated.View>
          ) : null}

          {/* Screen 3 — Intensity calibration */}
          {step === 2 ? (
            <Animated.View entering={FadeInDown.duration(350).springify().damping(16)} style={styles.stepWrap}>
              <Text style={styles.eyebrow}>Calibrate</Text>
              <Text style={styles.title}>How intense are your{"\n"}typical conversations?</Text>
              <Text style={styles.body}>
                Set the baseline so the agent matches the emotional temperature you want to train for.
              </Text>

              <View style={styles.intensityCard}>
                <View style={styles.intensityHeader}>
                  <Text style={styles.intensityValue}>{intensity}</Text>
                  <Text style={styles.intensityLabel}>{getIntensityLabel(intensity)}</Text>
                </View>
                <IntensitySlider value={intensity} onChange={setIntensity} />
              </View>

              <View style={styles.noteCard}>
                <Text style={styles.noteLabel}>
                  Anything else? <Text style={styles.noteOptional}>Optional</Text>
                </Text>
                <TextInput
                  value={note}
                  onChangeText={setNote}
                  placeholder="Context for your first scenario\u2026"
                  placeholderTextColor={Colors.palette.textMuted}
                  style={styles.noteInput}
                  multiline
                  maxLength={220}
                  textAlignVertical="top"
                />
              </View>
            </Animated.View>
          ) : null}
        </ScrollView>

        {/* Error toast */}
        {error ? (
          <Animated.View entering={FadeInDown.duration(200)} style={styles.errorToast}>
            <Text style={styles.errorText}>{error}</Text>
          </Animated.View>
        ) : null}

        {/* Sticky bottom CTA + ghost skip */}
        <View style={styles.actions}>
          <AnimatedPressable
            onPress={handleNext}
            disabled={saving}
            scaleDown={0.96}
            haptic
            style={[styles.primaryBtn, saving && styles.primaryBtnDisabled]}
          >
            <LinearGradient
              colors={
                saving
                  ? [Colors.palette.glassSurfaceStrong, Colors.palette.glassSurface]
                  : [Colors.palette.indigo, Colors.palette.indigoDark]
              }
              style={StyleSheet.absoluteFill}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            />
            <Text style={styles.primaryBtnText}>
              {isLastStep ? (saving ? "Saving\u2026" : "Start training") : "Continue"}
            </Text>
            {!saving ? <Feather name="arrow-right" size={18} color={Colors.palette.textPrimary} /> : null}
          </AnimatedPressable>

          <AnimatedPressable onPress={handleSkip} scaleDown={0.95} haptic style={styles.skipLink}>
            <Text style={styles.skipLinkText}>Skip for now</Text>
          </AnimatedPressable>
        </View>
      </View>
    </LinearGradient>
  );
}

/* ───── Styles ───── */

const styles = StyleSheet.create({
  gradientBg: { flex: 1 },
  container: { flex: 1, paddingHorizontal: 24 },

  /* Header / progress */
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 28,
    paddingHorizontal: 2,
  },
  dotsRow: { flexDirection: "row", gap: 6 },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.palette.glassBorderStrong,
  },
  dotActive: {
    width: 22,
    borderRadius: 4,
    backgroundColor: Colors.palette.indigo,
  },
  dotDone: {
    backgroundColor: Colors.palette.indigo + "66",
  },
  stepLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textMuted,
    letterSpacing: 0.3,
  },

  /* Content area */
  content: { flex: 1 },
  contentInner: { flexGrow: 1, paddingBottom: 12 },
  stepWrap: { flexGrow: 1, gap: 16 },

  /* Typography */
  eyebrow: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    color: Colors.palette.indigoLight,
    marginBottom: 2,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    lineHeight: 34,
    color: Colors.palette.textPrimary,
    letterSpacing: -0.6,
    marginBottom: 4,
  },
  body: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    lineHeight: 23,
    color: Colors.palette.textSecondary,
    marginBottom: 12,
  },
  sectionHint: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textSecondary,
    marginBottom: 8,
  },

  /* Option cards */
  optionList: { gap: 10 },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: Colors.palette.glassBorder,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  optionCardSelected: {
    borderColor: Colors.palette.indigo,
    backgroundColor: Colors.palette.indigo + "14",
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 16,
    elevation: 4,
  },
  optionDot: {
    width: 20,
    height: 20,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: Colors.palette.textMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  optionDotSelected: { borderColor: Colors.palette.indigoLight },
  optionDotInner: { width: 10, height: 10, borderRadius: 999, backgroundColor: Colors.palette.indigoLight },
  optionLabel: {
    flex: 1,
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    lineHeight: 22,
    color: Colors.palette.textPrimary,
  },
  optionLabelSelected: { color: Colors.palette.textPrimary },

  /* Intensity card */
  intensityCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    padding: 28,
    marginBottom: 18,
  },
  intensityHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  intensityValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 56,
    color: Colors.palette.textPrimary,
    letterSpacing: -1.5,
  },
  intensityLabel: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.palette.warning },

  /* Slider — larger & more touch-friendly */
  sliderWrap: { gap: 14, paddingTop: 4, paddingBottom: 4 },
  sliderTrack: {
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.palette.glassSurfaceStrong,
    overflow: "visible",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 14,
    elevation: 4,
  },
  sliderFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 14,
    backgroundColor: Colors.palette.indigo,
    shadowColor: Colors.palette.indigoLight,
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 10,
  },
  sliderThumb: {
    position: "absolute",
    marginLeft: -28,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.palette.textPrimary,
    borderWidth: 4,
    borderColor: Colors.palette.indigo,
    top: -14,
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.6,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
    elevation: 8,
  },
  sliderScale: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  sliderScaleText: { fontFamily: "Inter_500Medium", fontSize: 12, color: Colors.palette.textMuted },

  /* Note input */
  noteCard: { gap: 10 },
  noteLabel: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.palette.textSecondary },
  noteOptional: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.palette.textMuted },
  noteInput: {
    minHeight: 72,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
    color: Colors.palette.textPrimary,
    textAlignVertical: "top",
    textAlign: "left",
  },

  /* Error toast */
  errorToast: {
    backgroundColor: Colors.palette.danger + "22",
    borderColor: Colors.palette.danger + "44",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 8,
  },
  errorText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.danger,
    textAlign: "center",
  },

  /* Bottom actions */
  actions: { marginTop: 8, gap: 12 },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 20,
    paddingVertical: 18,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorderStrong,
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.5,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 24,
    elevation: 10,
    overflow: "hidden",
  },
  primaryBtnDisabled: { opacity: 0.65 },
  primaryBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 17,
    letterSpacing: 0.3,
    color: Colors.palette.textPrimary,
  },
  skipLink: {
    alignSelf: "center",
    paddingVertical: 6,
    paddingHorizontal: 16,
  },
  skipLinkText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.textMuted,
  },
});
