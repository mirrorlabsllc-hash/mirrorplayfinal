import React, { useRef, useState } from "react";
import {
  Dimensions,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewToken,
} from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  ZoomIn,
} from "react-native-reanimated";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";

export const ONBOARDING_COMPLETE_KEY = "mirror_play_onboarding_complete";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const SLIDES = [
  {
    id: "1",
    icon: "mic" as const,
    iconColor: Colors.palette.indigo,
    title: "Welcome to Mirror Play",
    body: "Practice the conversations that matter most — difficult talks with your boss, family, or friends — in a safe, judgment-free space powered by AI.",
  },
  {
    id: "2",
    icon: "message-circle" as const,
    iconColor: Colors.palette.success,
    title: "How a session works",
    body: "Pick a scenario and step into a realistic back-and-forth conversation. The AI plays the other person. Take your time — there's no rush and no wrong answers.",
  },
  {
    id: "3",
    icon: "trending-up" as const,
    iconColor: Colors.palette.warning,
    title: "Learn from every session",
    body: "After each conversation you'll get scored on empathy, clarity, composure and effectiveness — with specific tips to help you improve next time.",
  },
];

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<FlatList>(null);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems.length > 0 && viewableItems[0].index !== null) {
        setActiveIndex(viewableItems[0].index);
      }
    }
  ).current;

  async function handleNext() {
    Haptics.selectionAsync();
    if (activeIndex < SLIDES.length - 1) {
      listRef.current?.scrollToIndex({ index: activeIndex + 1, animated: true });
    } else {
      await finishOnboarding();
    }
  }

  async function finishOnboarding() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await AsyncStorage.setItem(ONBOARDING_COMPLETE_KEY, "true");
    router.replace("/");
  }

  const isLast = activeIndex === SLIDES.length - 1;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
        renderItem={({ item }) => (
          <View style={styles.slide}>
            <Animated.View
              entering={ZoomIn.duration(500).springify().damping(14).stiffness(120)}
              style={[styles.iconCircle, { borderColor: item.iconColor + "44" }]}
            >
              <View style={[styles.iconInner, { backgroundColor: item.iconColor + "22" }]}>
                <Feather name={item.icon} size={40} color={item.iconColor} />
              </View>
            </Animated.View>
            <Animated.Text
              entering={FadeInDown.delay(200).duration(400).springify().damping(18)}
              style={styles.title}
            >
              {item.title}
            </Animated.Text>
            <Animated.Text
              entering={FadeIn.delay(400).duration(500)}
              style={styles.body}
            >
              {item.body}
            </Animated.Text>
          </View>
        )}
      />

      <View style={[styles.footer, { paddingBottom: bottomPad + 24 }]}>
        <View style={styles.dots}>
          {SLIDES.map((_, i) => (
            <Animated.View
              key={i}
              style={[
                styles.dot,
                i === activeIndex ? styles.dotActive : styles.dotInactive,
              ]}
            />
          ))}
        </View>

        <AnimatedPressable
          onPress={handleNext}
          scaleDown={0.96}
        >
          <View style={[styles.nextBtn, isLast && styles.nextBtnFinal]}>
            <Text style={styles.nextBtnText}>{isLast ? "Get Started" : "Next"}</Text>
            {!isLast && <Feather name="arrow-right" size={18} color="#FFFFFF" />}
          </View>
        </AnimatedPressable>

        {!isLast && (
          <Pressable style={styles.skipBtn} onPress={finishOnboarding}>
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.palette.surface,
  },
  slide: {
    width: SCREEN_WIDTH,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 36,
    gap: 24,
  },
  iconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  iconInner: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    color: Colors.palette.textPrimary,
    textAlign: "center",
    letterSpacing: -0.5,
  },
  body: {
    fontFamily: "Inter_400Regular",
    fontSize: 16,
    color: Colors.palette.textSecondary,
    textAlign: "center",
    lineHeight: 24,
  },
  footer: {
    paddingHorizontal: 28,
    alignItems: "center",
    gap: 16,
  },
  dots: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 4,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  dotActive: {
    width: 24,
    backgroundColor: Colors.palette.indigo,
  },
  dotInactive: {
    width: 6,
    backgroundColor: Colors.palette.slateBorder,
  },
  nextBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "100%",
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: Colors.palette.indigo,
  },
  nextBtnFinal: {
    backgroundColor: Colors.palette.indigo,
  },
  nextBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: "#FFFFFF",
  },
  skipBtn: {
    paddingVertical: 8,
  },
  skipText: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textMuted,
  },
});
