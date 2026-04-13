import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";
import type { CommunityRoom } from "@/lib/community-data";

interface TopicRoomCardProps {
  room: CommunityRoom;
  onEnter: () => void;
}

export default function TopicRoomCard({ room, onEnter }: TopicRoomCardProps) {
  return (
    <AnimatedPressable onPress={onEnter} style={styles.card} scaleDown={0.99}>
      <View style={styles.premiumBadge}>
        <Text style={styles.badgeText}>Premium</Text>
      </View>
      <Text style={styles.title}>{room.title}</Text>
      <Text style={styles.description}>{room.description}</Text>
      <View style={styles.footer}>
        <View style={styles.discussionRow}>
          <Feather name="message-circle" size={13} color={Colors.palette.textSecondary} />
          <Text style={styles.discussionText}>
            {room.activeDiscussionCount} active discussions
          </Text>
        </View>
        <Text style={styles.cta}>Enter Room →</Text>
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 18,
    padding: 16,
    gap: 8,
  },
  premiumBadge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.palette.sandstone + "66",
    backgroundColor: Colors.palette.sandstone + "1A",
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    fontFamily: "Inter_600SemiBold",
    color: Colors.palette.sandstone,
    fontSize: 10,
    letterSpacing: 0.2,
  },
  title: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.palette.textPrimary,
  },
  description: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textSecondary,
    lineHeight: 19,
  },
  footer: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  discussionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  discussionText: {
    fontFamily: "Inter_500Medium",
    color: Colors.palette.textMuted,
    fontSize: 12,
  },
  cta: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.sandstone,
    letterSpacing: 0.2,
  },
});
