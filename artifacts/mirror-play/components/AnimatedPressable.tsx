import React from "react";
import { StyleProp, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import * as Haptics from "expo-haptics";

interface Props {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  scaleDown?: number;
  disabled?: boolean;
  haptic?: boolean;
  accessibilityLabel?: string;
}

const SPRING_CONFIG = { damping: 15, stiffness: 150, mass: 0.5 };

export default function AnimatedPressable({
  onPress,
  style,
  children,
  scaleDown = 0.97,
  disabled = false,
  haptic = false,
  accessibilityLabel,
}: Props) {
  const scale = useSharedValue(1);
  const pressed = useSharedValue(false);

  const gesture = Gesture.Tap()
    .enabled(!disabled)
    .onBegin(() => {
      "worklet";
      scale.value = withSpring(scaleDown, SPRING_CONFIG);
      pressed.value = true;
    })
    .onFinalize(() => {
      "worklet";
      scale.value = withSpring(1, SPRING_CONFIG);
      pressed.value = false;
    })
    .onEnd(() => {
      if (haptic) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      onPress();
    })
    .runOnJS(true);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: disabled ? 0.5 : 1,
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={[style, animatedStyle]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        {children}
      </Animated.View>
    </GestureDetector>
  );
}
