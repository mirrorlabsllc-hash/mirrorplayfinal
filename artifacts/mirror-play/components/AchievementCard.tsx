import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import Colors from "@/constants/colors";

interface Props {
  id: string;
  title: string;
  description: string;
  icon: string;
  xpReward: number;
  earned: boolean;
}

const ICON_MAP: Record<string, keyof typeof Feather.glyphMap> = {
  "🎯": "target",
  "🔥": "zap",
  "⚡": "zap",
  "🏆": "award",
  "⭐": "star",
  "💪": "trending-up",
  "🧠": "cpu",
  "❤️": "heart",
  "📈": "bar-chart-2",
  "🎓": "book",
  "🥇": "award",
  "💎": "diamond" as any,
};

export default function AchievementCard({
  title,
  description,
  icon,
  xpReward,
  earned,
}: Props) {
  return (
    <View style={[styles.card, !earned && styles.cardLocked]}>
      <View style={[styles.iconWrap, earned ? styles.iconEarned : styles.iconLocked]}>
        <Text style={[styles.emoji, !earned && styles.emojiLocked]}>{icon}</Text>
      </View>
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
    backgroundColor: Colors.palette.slateCard,
    borderRadius: 14,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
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
  },
  iconEarned: {
    backgroundColor: Colors.palette.indigo + "22",
    borderWidth: 1,
    borderColor: Colors.palette.indigo + "44",
  },
  iconLocked: {
    backgroundColor: Colors.palette.slateBorder,
  },
  emoji: {
    fontSize: 22,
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
