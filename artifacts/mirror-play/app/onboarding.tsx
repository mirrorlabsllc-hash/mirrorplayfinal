import React, { useMemo, useRef, useState } from "react";
import {
  PanResponder,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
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

export const ONBOARDING_COMPLETE_KEY = "mirror_play_onboarding_completed_at";

let skippedOnboardingAllowance = false;

export function consumeSkippedOnboardingAllowance(): boolean {
  if (!skippedOnboardingAllowance) return false;
  skippedOnboardingAllowance = false;
  return true;
}

const TOTAL_STEPS = 4;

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
      <AnimatedPressable
        onPress={onPressTrack}
        scaleDown={0.99}
        accessibilityHint="Tap or drag to set your conversation intensity"
      >
        <View onLayout={onLayout} style={styles.sliderTrack} {...responder.panHandlers}>
          <View style={[styles.sliderFill, { width: `${value}%` }]} />
          <View style={[styles.sliderThumb, { left: `${value}%` }]} />
        </View>
      </AnimatedPressable>
      <View style={styles.sliderScale}>
        <Text style={styles.sliderScaleText}>Calm</Text>
        <Text style={styles.sliderScaleText}>Intense</Text>
      </View>
    </View>
  );
}

function Benefit({ icon, text }: { icon: keyof typeof Feather.glyphMap; text: string }) {
  return (
    <View style={styles.benefitRow}>
      <View style={styles.benefitIcon}>
        <Feather name={icon} size={18} color={Colors.palette.indigoLight} />
      </View>
      <Text style={styles.benefitText}>{text}</Text>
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

  const glowPulse = useSharedValue(0);
  React.useEffect(() => {
    glowPulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 2400, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, []);
  const heroGlowStyle = useAnimatedStyle(() => ({
    opacity: 0.2 + glowPulse.value * 0.5,
    transform: [{ scale: 1 + glowPulse.value * 0.08 }],
  }));

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  async function handleSkip() {
    skippedOnboardingAllowance = true;
    await Haptics.selectionAsync();
    router.replace("/");
  }

  async function handleNext() {
    setError(null);

    if (step === 1 && !breakdownArea) {
      setError("Pick the one that shows up most.");
      return;
    }

    if (step === 2 && !focusArea) {
      setError("Choose what you want to work on first.");
      return;
    }

    if (step < TOTAL_STEPS - 1) {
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

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradientBg}
    >
      <View style={[styles.container, { paddingTop: topPad + 12, paddingBottom: bottomPad + 12 }]}>

        {/* Lightweight progress + skip */}
        <View style={styles.headerRow}>
          <Text style={styles.stepCounter}>Step {step + 1} of {TOTAL_STEPS}</Text>
          <AnimatedPressable onPress={handleSkip} style={styles.skipBtn} scaleDown={0.93} haptic>
            <Text style={styles.skipText}>Skip</Text>
          </AnimatedPressable>
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentInner}
          showsVerticalScrollIndicator={false}
          bounces
          keyboardShouldPersistTaps="handled"
        >
          {/* Step 0 \u2013 Welcome */}
          {step === 0 ? (
            <Animated.View entering={FadeIn.duration(400)} style={styles.stepWrap}>
              <Animated.View
                entering={ZoomIn.delay(100).duration(600).springify().damping(12).stiffness(110)}
                style={styles.heroIconOuter}
              >
                <Animated.View style={[styles.heroGlowRing, heroGlowStyle]} />
                <View style={styles.heroIconGlow}>
                  <LinearGradient
                    colors={[Colors.palette.indigo + "44", Colors.palette.lavender + "22", "transparent"]}
                    style={StyleSheet.absoluteFill}
                    start={{ x: 0.5, y: 0 }}
                    end={{ x: 0.5, y: 1 }}
                  />
                  <View style={styles.heroIconInner}>
                    <Feather name="shield" size={44} color={Colors.palette.indigoLight} />
                  </View>
                </View>
              </Animated.View>
              <Animated.Text entering={FadeInDown.delay(200).duration(350)} style={styles.eyebrow}>
                Meet your training partner
              </Animated.Text>
              <Animated.Text entering={FadeInDown.delay(300).duration(400)} style={styles.title}>
                Practice the conversations{"\n"}that usually throw you off.
              </Animated.Text>
              <Animated.Text entering={FadeInDown.delay(400).duration(400)} style={styles.body}>
                Mirror Play tunes the agent to your pressure points so feedback feels like rehearsal, not generic chat.
              </Animated.Text>
              <Animated.View
                entering={FadeInUp.delay(550).duration(500).springify().damping(14).stiffness(100)}
                style={styles.benefitsCard}
              >
                {[
                  { icon: "message-circle" as const, text: "Realistic back-and-forth under pressure" },
                  { icon: "activity" as const, text: "Live meta on tone, state, and drift" },
                  { icon: "target" as const, text: "Feedback on emotional control & clarity" },
                ].map((b, i) => (
                  <Animated.View
                    key={b.icon}
                    entering={FadeInDown.delay(700 + i * 120).duration(320).springify().damping(18)}
                  >
                    <Benefit icon={b.icon} text={b.text} />
                  </Animated.View>
                ))}
              </Animated.View>
            </Animated.View>
          ) : null}

          {/* Step 1 \u2013 Breakdown area */}
          {step === 1 ? (
            <Animated.View entering={FadeInDown.duration(350).springify().damping(16)} style={styles.stepWrap}>
              <Text style={styles.eyebrow}>Quick setup \u00b7 1 of 2</Text>
              <Text style={styles.title}>Where do your conversations{"\n"}usually break down?</Text>
              <Text style={styles.sectionHint}>Pick the pressure point that shows up most.</Text>
              <View style={styles.optionList}>
                {BREAKDOWN_OPTIONS.map((option, i) => (
                  <Animated.View
                    key={option.value}
                    entering={FadeInDown.delay(60 + i * 50).duration(280).springify().damping(18)}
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

          {/* Step 2 \u2013 Focus area */}
          {step === 2 ? (
            <Animated.View entering={FadeInDown.duration(350).springify().damping(16)} style={styles.stepWrap}>
              <Text style={styles.eyebrow}>Quick setup \u00b7 2 of 2</Text>
              <Text style={styles.title}>What do you want to{"\n"}improve first?</Text>
              <Text style={styles.sectionHint}>This shapes how the agent challenges you.</Text>
              <View style={styles.optionList}>
                {FOCUS_OPTIONS.map((option, i) => (
                  <Animated.View
                    key={option.value}
                    entering={FadeInDown.delay(60 + i * 50).duration(280).springify().damping(18)}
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

          {/* Step 3 \u2013 Intensity calibration */}
          {step === 3 ? (
            <Animated.View entering={FadeInDown.duration(350).springify().damping(16)} style={styles.stepWrap}>
              <Text style={styles.eyebrow}>Calibration</Text>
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

        {error ? (
          <Animated.View entering={FadeInDown.duration(200)} style={styles.errorToast}>
            <Text style={styles.errorText}>{error}</Text>
          </Animated.View>
        ) : null}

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
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientBg: { flex: 1 },
  container: { flex: 1, paddingHorizontal: 20 },

  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
    paddingHorizontal: 4,
  },
  stepCounter: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.palette.textMuted,
    letterSpacing: 0.3,
  },
  skipBtn: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8 },
  skipText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.palette.textMuted },

  content: { flex: 1 },
  contentInner: { flexGrow: 1, paddingBottom: 8 },
  stepWrap: { flexGrow: 1, gap: 12 },

  heroIconOuter: { alignItems: "center", justifyContent: "center", marginBottom: 16, marginTop: 8 },
  heroGlowRing: {
    position: "absolute",
    width: 140,
    height: 140,
    borderRadius: 48,
    backgroundColor: Colors.palette.indigo + "10",
    borderWidth: 1,
    borderColor: Colors.palette.indigo + "18",
  },
  heroIconGlow: {
    width: 108,
    height: 108,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
    backgroundColor: Colors.palette.glassSurfaceStrong,
    borderWidth: 1.5,
    borderColor: Colors.palette.indigo + "44",
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.6,
    shadowOffset: { width: 0, height: 12 },
    shadowRadius: 28,
    elevation: 12,
  },
  heroIconInner: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    zIndex: 1,
  },

  eyebrow: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    color: Colors.palette.indigoLight,
    marginBottom: 6,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    lineHeight: 34,
    color: Colors.palette.textPrimary,
    marginBottom: 8,
    letterSpacing: -0.6,
  },
  body: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    lineHeight: 23,
    color: Colors.palette.textSecondary,
    marginBottom: 16,
  },
  sectionHint: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textSecondary,
    marginBottom: 14,
  },

  benefitsCard: {
    backgroundColor: Colors.palette.glassSurface + "CC",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    padding: 18,
    gap: 14,
    overflow: "hidden",
    marginTop: 4,
  },
  benefitRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  benefitIcon: {
    width: 38,
    height: 38,
    borderRadius: 14,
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
    backgroundColor: Colors.palette.indigo + "18",
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 20,
    elevation: 5,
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

  intensityCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    padding: 24,
    marginBottom: 14,
  },
  intensityHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  intensityValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 56,
    color: Colors.palette.textPrimary,
    letterSpacing: -1.5,
  },
  intensityLabel: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.palette.warning },

  sliderWrap: { gap: 12, paddingTop: 8, paddingBottom: 4 },
  sliderTrack: {
    height: 20,
    borderRadius: 999,
    backgroundColor: Colors.palette.glassSurfaceStrong,
    overflow: "hidden",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 14,
    elevation: 4,
  },
  sliderFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    shadowColor: Colors.palette.indigoLight,
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 8,
    borderRadius: 999,
    backgroundColor: Colors.palette.indigo,
  },
  sliderThumb: {
    position: "absolute",
    marginLeft: -24,
    width: 48,
    height: 48,
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.6,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 8,
    borderRadius: 999,
    backgroundColor: Colors.palette.textPrimary,
    borderWidth: 4,
    borderColor: Colors.palette.indigo,
    top: -14,
  },
  sliderScale: { flexDirection: "row", justifyContent: "space-between", marginTop: 10 },
  sliderScaleText: { fontFamily: "Inter_500Medium", fontSize: 12, color: Colors.palette.textMuted },

  noteCard: { gap: 10 },
  noteLabel: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.palette.textSecondary },
  noteOptional: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.palette.textMuted },
  noteInput: {
    minHeight: 80,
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

  actions: { marginTop: 8 },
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
    shadowOpacity: 0.55,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 28,
    elevation: 10,
    overflow: "hidden",
  },
  primaryBtnDisabled: { opacity: 0.7 },
  primaryBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 17,
    letterSpacing: 0.3,
    color: Colors.palette.textPrimary,
  },
});
