import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Colors from "@/constants/colors";

interface Props {
  id: string;
  title: string;
  description: string;
  icon: string;
  xpReward: number;
  earned: boolean;
}

type FeatherName = React.ComponentProps<typeof Feather>["name"];

const ICON_MAP: Record<string, FeatherName> = {
  "\u{1F3AF}": "target",
  "\u26A1": "zap",
  "\u2728": "star",
  "\u{1F3C6}": "award",
  "\u{1F4C8}": "trending-up",
  "\u{1F4CA}": "bar-chart-2",
  "\u{1F4D6}": "book-open",
  "\u{1F48E}": "hexagon",
  "\u2764\uFE0F": "heart",
  "\u{1F389}": "gift",
  "\u{1F680}": "send",
};

function resolveIcon(icon: string): FeatherName | null {
  if (Object.prototype.hasOwnProperty.call(Feather.glyphMap, icon)) {
    return icon as FeatherName;
  }
  return ICON_MAP[icon] ?? null;
}

export default function AchievementCard({
  title,
  description,
  icon,
  xpReward,
  earned,
}: Props) {
  const resolvedIcon = resolveIcon(icon ?? "");
  const iconColor = earned ? Colors.palette.indigoLight : Colors.palette.textMuted;

  return (
    <View style={[styles.card, !earned && styles.cardLocked]}>
      <LinearGradient
        colors={
          earned
            ? [Colors.palette.indigo + "22", Colors.palette.glassSurface]
            : [Colors.palette.glassSurface, Colors.palette.glassSurfaceStrong]
        }
        style={[styles.iconWrap, earned ? styles.iconEarned : styles.iconLocked]}
      >
        {resolvedIcon ? (
          <Feather name={resolvedIcon} size={20} color={iconColor} />
        ) : (
          <Text style={[styles.emoji, !earned && styles.emojiLocked]}>{icon}</Text>
        )}
      </LinearGradient>
      <View style={styles.info}>
        <Text style={[styles.title, !earned && styles.titleLocked]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.desc, !earned && styles.descLocked]} numberOfLines={2}>
          {description}
        </Text>
      </View>
      <View style={styles.xpCol}>
        {earned ? (
          <Feather name="check-circle" size={16} color={Colors.palette.success} />
        ) : (
          <Text style={styles.xpAmount}>+{xpReward}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 14,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 16,
    elevation: 4,
  },
  cardLocked: {
    opacity: 0.55,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    overflow: "hidden",
  },
  iconEarned: {
    backgroundColor: Colors.palette.indigo + "22",
    borderWidth: 1,
    borderColor: Colors.palette.indigo + "44",
  },
  iconLocked: {
    backgroundColor: Colors.palette.glassSurfaceStrong,
  },
  emoji: {
    fontSize: 22,
    color: Colors.palette.textPrimary,
  },
  emojiLocked: {
    opacity: 0.4,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textPrimary,
  },
  titleLocked: {
    color: Colors.palette.textMuted,
  },
  desc: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textSecondary,
    lineHeight: 16,
  },
  descLocked: {
    color: Colors.palette.textMuted,
  },
  xpCol: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 40,
  },
  xpAmount: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.indigo,
  },
});

