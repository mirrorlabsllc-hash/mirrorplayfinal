import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import MobileAuroraBackdrop from "@/components/MobileAuroraBackdrop";
import Colors from "@/constants/colors";
import { ensureSession } from "@/lib/supabase";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function RootLayoutNav() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.light.background },
        animation: "fade",
        animationDuration: 250,
      }}
    >
      <Stack.Screen name="onboarding" options={{ animation: "fade" }} />
      <Stack.Screen name="index" options={{ animation: "fade" }} />
      <Stack.Screen
        name="session/[scenarioId]"
        options={{ animation: "slide_from_right" }}
      />
      <Stack.Screen
        name="feedback"
        options={{ animation: "fade_from_bottom" }}
      />
      <Stack.Screen
        name="community"
        options={{ animation: "fade_from_bottom" }}
      />
      <Stack.Screen
        name="history"
        options={{ animation: "slide_from_right" }}
      />
      <Stack.Screen
        name="session-detail"
        options={{ animation: "slide_from_right" }}
      />
      <Stack.Screen
        name="profile"
        options={{ animation: "slide_from_right" }}
      />
      <Stack.Screen
        name="insights"
        options={{ animation: "slide_from_right" }}
      />
      <Stack.Screen
        name="paywall"
        options={{ animation: "fade_from_bottom", presentation: "modal" }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    ensureSession();
  }, []);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <KeyboardProvider>
              <View style={styles.root}>
                <MobileAuroraBackdrop />
                <RootLayoutNav />
              </View>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
