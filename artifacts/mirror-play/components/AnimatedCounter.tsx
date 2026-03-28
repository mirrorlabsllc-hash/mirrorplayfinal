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
  value: number;
  from?: number;
  duration?: number;
  decimals?: number;
  style?: StyleProp<TextStyle>;
  delay?: number;
  animated?: boolean;
}

const AnimatedText = Animated.createAnimatedComponent(Text);

export default function AnimatedCounter({
  value,
  from = 0,
  duration = 900,
  decimals = 0,
  style,
  delay: delayMs = 0,
}: Props) {
  const progress = useSharedValue(from);
  const [display, setDisplay] = React.useState(from.toFixed(decimals));

  useEffect(() => {
    progress.value = from;
    progress.value = withDelay(
      delayMs,
      withTiming(value, { duration, easing: Easing.out(Easing.cubic) }),
    );
  }, [value, from, duration, delayMs]);

  useDerivedValue(() => {
    const v = progress.value;
    runOnJS(setDisplay)(v.toFixed(decimals));
  });

  return <Text style={style}>{display}</Text>;
}
