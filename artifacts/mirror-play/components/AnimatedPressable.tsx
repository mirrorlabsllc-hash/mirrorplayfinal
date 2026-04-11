import React from "react";
import { StyleProp, StyleSheet, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import * as Haptics from "expo-haptics";

interface Props {
  onPress: (...args: any[]) => void;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  scaleDown?: number;
  disabled?: boolean;
  haptic?: boolean;
  hitSlop?: number | { top?: number; bottom?: number; left?: number; right?: number };
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

const SPRING_CONFIG = { damping: 15, stiffness: 150, mass: 0.5 };

export default function AnimatedPressable({
  onPress,
  style,
  children,
  scaleDown = 0.97,
  disabled = false,
  haptic = false,
  hitSlop,
  accessibilityLabel,
  accessibilityHint,
}: Props) {
  const scale = useSharedValue(1);
  const pressed = useSharedValue(0);
  const active = !disabled;

  const gesture = Gesture.Tap()
    .enabled(active)
    .onBegin(() => {
      "worklet";
      if (!active) {
        return;
      }
      scale.value = withSpring(scaleDown, SPRING_CONFIG);
      pressed.value = withTiming(1, { duration: 150 });
    })
    .onFinalize(() => {
      "worklet";
      scale.value = withSpring(1, SPRING_CONFIG);
      pressed.value = withTiming(0, { duration: 190 });
    })
    .onEnd(() => {
      if (!active) {
        return;
      }
      if (haptic) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      onPress();
    })
    .runOnJS(true);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: disabled ? 0.58 : 1,
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: pressed.value * (disabled ? 0 : 0.22),
  }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: pressed.value * (disabled ? 0 : 0.28),
  }));
  const borderPulse = useAnimatedStyle(() => ({
    borderRadius: 9999,
    transform: [{ scale: 1 + pressed.value * 0.03 }],
    borderColor: "rgba(255,255,255,0.08)",
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={[styles.pressable, style, animatedStyle]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        hitSlop={hitSlop}
      >
        <Animated.View style={[styles.glowLayer, glowStyle]} pointerEvents="none" />
        <Animated.View style={[styles.ringLayer, ringStyle, borderPulse]} pointerEvents="none" />
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  pressable: {
    position: "relative",
    overflow: "hidden",
  },
  glowLayer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  ringLayer: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.45)",
    borderRadius: 999,
  },
});
