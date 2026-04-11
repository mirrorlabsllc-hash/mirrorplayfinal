import React, { useEffect } from "react";
import { Text, type StyleProp, type TextStyle } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedProps,
  withTiming,
  withDelay,
  Easing,
  useDerivedValue,
  useAnimatedStyle,
  runOnJS,
} from "react-native-reanimated";

interface Props {
  value?: number | null;
  from?: number;
  duration?: number;
  decimals?: number;
  style?: StyleProp<TextStyle>;
  delay?: number;
  animated?: boolean;
}

const AnimatedText = Animated.createAnimatedComponent(Text);

export default function AnimatedCounter({
  value: rawValue,
  from = 0,
  duration = 900,
  decimals = 0,
  style,
  delay: delayMs = 0,
}: Props) {
  const value = typeof rawValue === "number" && Number.isFinite(rawValue) ? rawValue : 0;
  const safeFrom = typeof from === "number" && Number.isFinite(from) ? from : 0;
  const progress = useSharedValue(safeFrom);
  const [display, setDisplay] = React.useState(safeFrom.toFixed(decimals));

  useEffect(() => {
    progress.value = safeFrom;
    progress.value = withDelay(
      delayMs,
      withTiming(value, { duration, easing: Easing.out(Easing.cubic) }),
    );
  }, [value, safeFrom, duration, delayMs]);

  useDerivedValue(() => {
    const v = typeof progress.value === "number" ? progress.value : 0;
    runOnJS(setDisplay)(v.toFixed(decimals));
  });

  return <Text style={style}>{display}</Text>;
}
