import React, { useCallback } from "react";
import { BackHandler, Pressable, ScrollView, Text, View, StyleSheet } from "react-native";
import { router, usePathname, type Href } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { funnelStyles as styles } from "@/components/onboarding/styles";

const paths: Href[] = [
  "/onboarding/welcome",
  "/onboarding/pressure-point",
  "/onboarding/goal",
  "/onboarding/intensity",
  "/onboarding/note",
];

function ProgressDots({ current, total }: { current: number; total: number }) {
  return (
    <View style={dotStyles.container}>
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={[dotStyles.dot, i === current ? dotStyles.activeDot : {}]}
        />
      ))}
    </View>
  );
}

const dotStyles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 24,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.15)",
  },
  activeDot: {
    backgroundColor: "rgba(255,255,255,0.8)",
  },
});

export function ScreenShell({
  children,
  showProgress = false,
  allowBack = true,
}: {
  children: React.ReactNode;
  showProgress?: boolean;
  allowBack?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const normalizedPath = pathname as Href;
  const isAuthScreen = normalizedPath === "/onboarding/auth";
  
  // paths map starts at index 0 (welcome). Only show progress for the forms
  const formsOnly = paths.slice(1);
  const formIndex = formsOnly.indexOf(normalizedPath);
  
  const pathIndex = paths.indexOf(normalizedPath);
  const canGoBack = allowBack && (isAuthScreen || pathIndex > 0);
  
  const previousPath = isAuthScreen
    ? "/onboarding/welcome"
    : pathIndex > 0
      ? paths[pathIndex - 1]
      : null;

  const handleBack = useCallback(() => {
    if (previousPath) {
      router.replace(previousPath);
      return;
    }

    if (router.canGoBack()) {
      router.back();
      return;
    }
  }, [previousPath]);

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        if (!canGoBack) {
          return false;
        }
        handleBack();
        return true;
      };

      const subscription = BackHandler.addEventListener("hardwareBackPress", onBackPress);
      return () => subscription.remove();
    }, [canGoBack, handleBack]),
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View
        style={[
          styles.container,
          {
            paddingTop: 8,
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}
      >
        <View style={styles.topBar}>
          {canGoBack ? (
            <Pressable onPress={handleBack} style={styles.topAction}>
              <Text style={styles.topActionText}>Back</Text>
            </Pressable>
          ) : (
            <View style={styles.topSpacer} />
          )}
        </View>
        
        {showProgress && formIndex >= 0 ? (
          <ProgressDots current={formIndex} total={formsOnly.length} />
        ) : null}

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
