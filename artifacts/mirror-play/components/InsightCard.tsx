import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";

export interface Insight {
  id: string;
  emoji: string;
  title: string;
  body: string;
  category: string;
}

/** Daily rotating insights – expand via API later */
export const DAILY_INSIGHTS: Insight[] = [
  {
    id: "ins-1",
    emoji: "🪞",
    title: "Mirror before you respond",
    body: "Repeating back what someone said before making your point reduces defensiveness by up to 40%.",
    category: "Empathy",
  },
  {
    id: "ins-2",
    emoji: "⏸️",
    title: "The 3-second rule",
    body: "Taking a deliberate 3-second pause before replying in heated moments resets your nervous system and keeps conversations productive.",
    category: "Emotional Control",
  },
  {
    id: "ins-3",
    emoji: "🎯",
    title: "Lead with intent, not events",
    body: "Starting your point with 'What I want is…' instead of 'What happened was…' shifts the conversation from blame to progress.",
    category: "Clarity",
  },
  {
    id: "ins-4",
    emoji: "🔄",
    title: "Name it to tame it",
    body: "Saying 'I notice I'm getting frustrated' out loud reduces emotional hijacking and signals self-awareness to the other person.",
    category: "Self-awareness",
  },
  {
    id: "ins-5",
    emoji: "🛡️",
    title: "Boundaries aren't walls",
    body: "Stating your limit with warmth ('I care about this, and I need…') keeps the relationship intact while protecting your space.",
    category: "Assertiveness",
  },
  {
    id: "ins-6",
    emoji: "🗣️",
    title: "Match tone, not volume",
    body: "Lowering your voice when someone raises theirs creates a natural pull toward calm — the quieter speaker often sets the pace.",
    category: "De-escalation",
  },
  {
    id: "ins-7",
    emoji: "👂",
    title: "Listen past the words",
    body: "When someone says 'it's fine,' check the body language. Asking 'What would make it actually fine?' shows you heard the real message.",
    category: "Active Listening",
  },
  {
    id: "ins-8",
    emoji: "💬",
    title: "Replace 'but' with 'and'",
    body: "'I hear you, but…' erases everything before it. 'I hear you, and here's my take' validates both sides at once.",
    category: "Phrasing",
  },
  {
    id: "ins-9",
    emoji: "🧭",
    title: "Ask before advising",
    body: "Saying 'Do you want my take, or do you just need to vent?' respects autonomy and prevents unsolicited advice from landing like criticism.",
    category: "Empathy",
  },
  {
    id: "ins-10",
    emoji: "⚡",
    title: "One sentence, one ask",
    body: "Stacking multiple requests into a single message overwhelms the listener. Lead with the most important ask — the rest can follow.",
    category: "Clarity",
  },
];

export function getTodaysInsight(): Insight {
  const dayIndex = Math.floor(Date.now() / 86_400_000) % DAILY_INSIGHTS.length;
  return DAILY_INSIGHTS[dayIndex]!;
}

/** Compact card for the home screen */
export function InsightCardCompact({
  insight,
  onPress,
  delay = 0,
}: {
  insight: Insight;
  onPress?: () => void;
  delay?: number;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(delay).duration(350).springify().damping(16)}>
      <AnimatedPressable onPress={onPress!} scaleDown={0.97} haptic>
        <LinearGradient
          colors={[Colors.palette.indigo + "18", Colors.palette.glassSurface]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.compactCard}
        >
          <View style={styles.compactHeader}>
            <View style={styles.compactEmojiWrap}>
              <Text style={styles.compactEmoji}>{insight.emoji}</Text>
            </View>
            <View style={styles.compactMeta}>
              <Text style={styles.compactEyebrow}>Daily insight</Text>
              <Text style={styles.compactCategory}>{insight.category}</Text>
            </View>
            <Feather name="chevron-right" size={16} color={Colors.palette.textMuted} />
          </View>
          <Text style={styles.compactTitle}>{insight.title}</Text>
          <Text style={styles.compactBody} numberOfLines={2}>
            {insight.body}
          </Text>
        </LinearGradient>
      </AnimatedPressable>
    </Animated.View>
  );
}

/** Full-size card for the insights screen */
export function InsightCardFull({
  insight,
  featured = false,
  delay = 0,
}: {
  insight: Insight;
  featured?: boolean;
  delay?: number;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(delay).duration(380).springify().damping(16)}>
      <View style={[styles.fullCard, featured && styles.fullCardFeatured]}>
        {featured && (
          <LinearGradient
            colors={[Colors.palette.indigo + "22", "transparent"]}
            style={StyleSheet.absoluteFill}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          />
        )}
        <View style={styles.fullHeader}>
          <Text style={styles.fullEmoji}>{insight.emoji}</Text>
          <View style={styles.fullBadge}>
            <Text style={styles.fullBadgeText}>{insight.category}</Text>
          </View>
        </View>
        <Text style={[styles.fullTitle, featured && styles.fullTitleFeatured]}>
          {insight.title}
        </Text>
        <Text style={styles.fullBody}>{insight.body}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  /* ── Compact (home screen) ── */
  compactCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorderStrong,
    backgroundColor: Colors.palette.glassSurface,
    padding: 18,
    gap: 10,
    marginBottom: 14,
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 18,
    elevation: 4,
  },
  compactHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  compactEmojiWrap: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: Colors.palette.indigo + "20",
    alignItems: "center",
    justifyContent: "center",
  },
  compactEmoji: { fontSize: 20 },
  compactMeta: { flex: 1, gap: 1 },
  compactEyebrow: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: Colors.palette.indigo,
  },
  compactCategory: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textMuted,
  },
  compactTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.palette.textPrimary,
    letterSpacing: -0.3,
  },
  compactBody: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 19,
    color: Colors.palette.textSecondary,
  },

  /* ── Full (insights screen) ── */
  fullCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    padding: 22,
    gap: 12,
    marginBottom: 12,
    overflow: "hidden",
  },
  fullCardFeatured: {
    borderColor: Colors.palette.indigo + "55",
    borderWidth: 2,
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 24,
    elevation: 6,
  },
  fullHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  fullEmoji: { fontSize: 28 },
  fullBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: Colors.palette.indigo + "18",
  },
  fullBadgeText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    color: Colors.palette.indigoLight,
    letterSpacing: 0.3,
  },
  fullTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: Colors.palette.textPrimary,
    letterSpacing: -0.3,
  },
  fullTitleFeatured: {
    fontSize: 22,
    letterSpacing: -0.5,
  },
  fullBody: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 22,
    color: Colors.palette.textSecondary,
  },
});
