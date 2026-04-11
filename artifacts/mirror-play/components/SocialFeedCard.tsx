import React from "react";
import { StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Feather } from "@expo/vector-icons";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";

export type SocialFeedKind = "highlight" | "reaction" | "praise";

interface SocialFeedCardProps {
  kind: SocialFeedKind;
  author: string;
  title: string;
  body: string;
  score?: number;
  category?: string;
  reaction?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

const kindConfig: Record<
  SocialFeedKind,
  { icon: keyof typeof Feather.glyphMap; label: string; accent: string }
> = {
  highlight: { icon: "zap", label: "Highlight", accent: Colors.palette.electric },
  reaction: { icon: "repeat", label: "Reaction", accent: Colors.palette.warning },
  praise: { icon: "heart", label: "Praise", accent: Colors.palette.success },
};

export default function SocialFeedCard({
  kind,
  author,
  title,
  body,
  score,
  category,
  reaction,
  onPress,
  style,
}: SocialFeedCardProps) {
  const cfg = kindConfig[kind];

  const content = (
    <View style={[styles.card, { borderColor: `${cfg.accent}44` }, style]}>
      <View style={styles.topRow}>
        <View style={[styles.kindBadge, { backgroundColor: `${cfg.accent}18` }]}>
          <Feather name={cfg.icon} size={11} color={cfg.accent} />
          <Text style={[styles.kindText, { color: cfg.accent }]}>{cfg.label}</Text>
        </View>
        {onPress && (
          <Feather name="arrow-right" size={14} color={Colors.palette.textMuted} />
        )}
      </View>
      <Text style={styles.author} numberOfLines={1}>
        {author}
      </Text>
      <Text style={styles.title} numberOfLines={2}>
        {title}
      </Text>
      <Text style={styles.body} numberOfLines={3}>
        {body}
      </Text>
      <View style={styles.footer}>
        {typeof score === "number" ? (
          <View style={[styles.metricPill, { borderColor: `${cfg.accent}55`, backgroundColor: `${cfg.accent}18` }]}>
            <Text style={[styles.metricText, { color: cfg.accent }]}>Score {Math.round(score)}</Text>
          </View>
        ) : null}
        {category ? (
          <View style={styles.metaPill}>
            <Text style={styles.metaText}>{category}</Text>
          </View>
        ) : null}
      </View>
      {reaction ? <Text style={styles.reactionText}>"{reaction}"</Text> : null}
    </View>
  );

  if (!onPress) return content;

  return (
    <AnimatedPressable
      onPress={() => onPress()}
      haptic
      scaleDown={0.97}
      style={styles.pressable}
    >
      {content}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    borderRadius: 16,
  },
  card: {
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 1,
    borderRadius: 16,
    borderColor: Colors.palette.glassBorder,
    padding: 14,
    gap: 8,
    minWidth: 240,
    maxWidth: 250,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  kindBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  kindText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 10,
  },
  author: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: Colors.palette.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  title: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textPrimary,
    lineHeight: 20,
  },
  body: {
    fontFamily: "Inter_400Regular",
    fontSize: 12.5,
    color: Colors.palette.textSecondary,
    lineHeight: 18,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  metricPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  metricText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 10.5,
  },
  metaPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  metaText: {
    fontFamily: "Inter_500Medium",
    fontSize: 10.5,
    color: Colors.palette.textMuted,
  },
  reactionText: {
    fontFamily: "Inter_500Medium",
    fontSize: 11.5,
    color: Colors.palette.textSecondary,
    fontStyle: "italic",
    lineHeight: 17,
  },
});
