import React, { useEffect, useState } from "react";
import { Dimensions, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  runOnJS,
} from "react-native-reanimated";

interface Props {
  trigger: boolean;
}

const COLORS = ["#5B5FEF", "#7B7FF5", "#34C77B", "#F6A623", "#FF5C6C", "#E06CFF", "#FFD700"];
const PARTICLE_COUNT = 40;
const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get("window");

function Particle({ color, startX, delay, duration }: {
  color: string;
  startX: number;
  delay: number;
  duration: number;
}) {
  const progress = useSharedValue(0);
  const drift = (Math.random() - 0.5) * 120;
  const rotation = Math.random() * 720 - 360;
  const size = 6 + Math.random() * 6;

  useEffect(() => {
    progress.value = 0;
    progress.value = withDelay(delay, withTiming(1, { duration, easing: Easing.out(Easing.quad) }));
  }, []);

  const style = useAnimatedStyle(() => {
    const t = progress.value;
    return {
      opacity: t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3,
      transform: [
        { translateX: startX + drift * t },
        { translateY: -30 + SCREEN_H * 0.85 * t },
        { rotate: `${rotation * t}deg` },
        { scale: 1 - t * 0.3 },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          width: size,
          height: size * 1.4,
          borderRadius: 2,
          backgroundColor: color,
          top: 0,
          left: 0,
        },
        style,
      ]}
    />
  );
}

export default function ConfettiOverlay({ trigger }: Props) {
  const [particles, setParticles] = useState<Array<{
    id: number;
    color: string;
    startX: number;
    delay: number;
    duration: number;
  }>>([]);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!trigger) return;
    const newParticles = Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
      id: i,
      color: COLORS[i % COLORS.length],
      startX: Math.random() * SCREEN_W,
      delay: Math.random() * 400,
      duration: 1400 + Math.random() * 600,
    }));
    setParticles(newParticles);
    setVisible(true);

    const timer = setTimeout(() => {
      setVisible(false);
      setParticles([]);
    }, 2600);
    return () => clearTimeout(timer);
  }, [trigger]);

  if (!visible || particles.length === 0) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {particles.map((p) => (
        <Particle key={p.id} color={p.color} startX={p.startX} delay={p.delay} duration={p.duration} />
      ))}
    </View>
  );
}
