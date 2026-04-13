import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import type { CommunityReply } from "@/lib/community-data";
import { formatRelativeTime } from "@/lib/community-data";

interface CommunityReplyCardProps {
  reply: CommunityReply;
}

export default function CommunityReplyCard({ reply }: CommunityReplyCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{reply.authorAlias.slice(0, 1)}</Text>
        </View>
        <View style={styles.copy}>
          <View style={styles.nameLine}>
            <Text style={styles.author}>{reply.authorAlias}</Text>
            {reply.authorBadge ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{reply.authorBadge}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.time}>{formatRelativeTime(reply.createdAt)}</Text>
        </View>
      </View>
      <Text style={styles.body}>{reply.body}</Text>
      <View style={styles.metricRow}>
        <Feather name="heart" size={13} color={Colors.palette.textMuted} />
        <Text style={styles.metricText}>{reply.reactionCount}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
    padding: 14,
    gap: 8,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.palette.indigo + "16",
  },
  avatarText: {
    fontFamily: "Inter_600SemiBold",
    color: Colors.palette.indigoLight,
    fontSize: 12,
  },
  copy: {
    flex: 1,
    gap: 1,
  },
  nameLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  author: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.textPrimary,
  },
  badge: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurfaceStrong,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  badgeText: {
    fontFamily: "Inter_500Medium",
    fontSize: 9,
    color: Colors.palette.textMuted,
  },
  time: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.palette.textMuted,
  },
  body: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 19,
    color: Colors.palette.textSecondary,
  },
  metricRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  metricText: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: Colors.palette.textMuted,
  },
});
