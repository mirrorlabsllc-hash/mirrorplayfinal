import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import AnimatedPressable from "@/components/AnimatedPressable";
import SocialFeedCard from "@/components/SocialFeedCard";
import Colors from "@/constants/colors";

const SOCIAL_POSTS = [
  {
    id: "social-1",
    kind: "highlight" as const,
    author: "Maya - Just now",
    title: "Great pause timing before escalation",
    body: "A calm pause gave the conversation room and kept it from spiraling.",
    score: 88,
    category: "Personal",
    reaction: "I asked one clarifying question before responding.",
    scenarioId: "difficult-parent",
  },
  {
    id: "social-2",
    kind: "praise" as const,
    author: "Iris - 15m ago",
    title: "Clear boundary call at work",
    body: "Named expectations directly and invited options for both of you.",
    score: 91,
    category: "Career",
    reaction: "I stayed specific and respectful under pressure.",
    scenarioId: "salary-negotiation",
  },
  {
    id: "social-3",
    kind: "reaction" as const,
    author: "Theo - 33m ago",
    title: "From defensive to collaborative in 30 sec",
    body: "Short reflection plus a direct ask transformed the tone.",
    score: 84,
    category: "Relationships",
    reaction: "I acknowledged the feeling before problem-solving.",
    scenarioId: "expressing-hurt",
  },
];

export default function CommunityPulseScreen() {
  const insets = useSafeAreaInsets();

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.cosmicSurface]}
      style={styles.gradientBg}
    >
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <AnimatedPressable
          onPress={() => {
            Haptics.selectionAsync();
            router.back();
          }}
          scaleDown={0.9}
        >
          <Feather name="arrow-left" size={22} color={Colors.palette.textSecondary} />
        </AnimatedPressable>
        <Text style={styles.headerTitle}>Community Pulse</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>Quick wins from recent scenario practice.</Text>

        {SOCIAL_POSTS.map((card, i) => (
          <Animated.View
            key={card.id}
            entering={FadeInDown.delay(i * 80).duration(300).springify().damping(18)}
          >
            <SocialFeedCard
              kind={card.kind}
              author={card.author}
              title={card.title}
              body={card.body}
              score={card.score}
              category={card.category}
              reaction={card.reaction}
              onPress={
                card.scenarioId
                  ? () => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      router.push({
                        pathname: "/session/[scenarioId]",
                        params: { scenarioId: card.scenarioId },
                      });
                    }
                  : undefined
              }
            />
          </Animated.View>
        ))}
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientBg: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface + "80",
  },
  headerTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: Colors.palette.textPrimary,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 12,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textSecondary,
    marginBottom: 4,
  },
});
