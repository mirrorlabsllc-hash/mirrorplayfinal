import React, { useEffect } from "react";
import { Dimensions, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get("window");

export default function MobileAuroraBackdrop() {
  const driftA = useSharedValue(0);
  const driftB = useSharedValue(0);

  useEffect(() => {
    driftA.value = withRepeat(
      withTiming(1, { duration: 30000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
    driftB.value = withRepeat(
      withTiming(1, { duration: 36000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [driftA, driftB]);

  const orbAStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: (driftA.value - 0.5) * 20 },
      { translateY: driftA.value * 10 },
    ],
  }));
  const orbBStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: (driftB.value - 0.5) * -16 },
      { translateY: (1 - driftB.value - 0.5) * 12 },
    ],
  }));

  return (
    <View style={styles.root} pointerEvents="none">
      <LinearGradient
        colors={[Bg.top, Bg.mid, Bg.deep]}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      <Animated.View style={[styles.orb, styles.orbCharcoal, orbAStyle]} />
      <Animated.View style={[styles.orb, styles.orbIndigo, orbBStyle]} />
    </View>
  );
}

const Bg = {
  top: "#0A0A0C",
  mid: "#0C0C10",
  deep: "#141418",
} as const;

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
    backgroundColor: "#0A0A0C",
  },
  orb: {
    position: "absolute",
    borderRadius: 9999,
    opacity: 0.3,
  },
  orbCharcoal: {
    width: SCREEN_W * 1.2,
    height: SCREEN_H * 0.5,
    left: -SCREEN_W * 0.3,
    top: -SCREEN_H * 0.15,
    backgroundColor: "rgba(30,30,48,0.25)",
  },
  orbIndigo: {
    width: SCREEN_W * 0.9,
    height: SCREEN_H * 0.45,
    right: -SCREEN_W * 0.25,
    bottom: -SCREEN_H * 0.1,
    backgroundColor: "rgba(99,102,241,0.06)",
  },
});
