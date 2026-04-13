import React from "react";
import { Stack } from "expo-router";

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        gestureEnabled: true,
        fullScreenGestureEnabled: true,
      }}
    >
      <Stack.Screen name="welcome" />
      <Stack.Screen name="auth" />
      <Stack.Screen name="pressure-point" />
      <Stack.Screen name="goal" />
      <Stack.Screen name="intensity" />
      <Stack.Screen name="note" />
    </Stack>
  );
}
