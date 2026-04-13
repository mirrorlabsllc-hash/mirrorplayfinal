import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";
import type { CommunityPost } from "@/lib/community-data";
import { formatRelativeTime } from "@/lib/community-data";

interface ThreadOriginalPostProps {
  post: CommunityPost;
  onReact: () => void;
  onSave: () => void;
  onAiInsight: () => void;
}

export default function ThreadOriginalPost({
  post,
  onReact,
  onSave,
  onAiInsight,
}: ThreadOriginalPostProps) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{post.authorAlias.slice(0, 1).toUpperCase()}</Text>
        </View>
        <View style={styles.headerCopy}>
          <View style={styles.nameLine}>
            <Text style={styles.authorName}>{post.authorAlias}</Text>
            {post.authorBadge ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{post.authorBadge}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.timestamp}>{formatRelativeTime(post.createdAt)}</Text>
        </View>
        <View style={styles.topic}>
          <Text style={styles.topicText}>{post.topic}</Text>
        </View>
      </View>

      <Text style={styles.title}>{post.title}</Text>
      <Text style={styles.body}>{post.body}</Text>

      <View style={styles.actionRow}>
        <View style={styles.metric}>
          <Feather name="heart" size={14} color={Colors.palette.textSecondary} />
          <Text style={styles.metricText}>{post.reactionCount}</Text>
        </View>
        <AnimatedPressable onPress={onReact} style={styles.actionBtn} scaleDown={0.94}>
          <Feather name="plus-circle" size={15} color={Colors.palette.textSecondary} />
          <Text style={styles.actionText}>React</Text>
        </AnimatedPressable>
        <AnimatedPressable onPress={onSave} style={styles.actionBtn} scaleDown={0.94}>
          <Feather name="bookmark" size={15} color={Colors.palette.textSecondary} />
          <Text style={styles.actionText}>Save</Text>
        </AnimatedPressable>
        {post.hasAiInsight ? (
          <AnimatedPressable onPress={onAiInsight} style={[styles.actionBtn, styles.ai]} scaleDown={0.94}>
            <Feather name={"sparkles" as any} size={15} color={Colors.palette.sandstone} />
            <Text style={styles.aiText}>AI Insight</Text>
          </AnimatedPressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
    padding: 16,
    gap: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.palette.indigo + "16",
  },
  avatarText: {
    fontFamily: "Inter_600SemiBold",
    color: Colors.palette.indigoLight,
    fontSize: 16,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  nameLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  authorName: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textPrimary,
  },
  badge: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: Colors.palette.glassSurfaceStrong,
  },
  badgeText: {
    fontFamily: "Inter_500Medium",
    fontSize: 10,
    color: Colors.palette.textSecondary,
  },
  timestamp: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.palette.textMuted,
  },
  topic: {
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: Colors.palette.slateBorder + "44",
  },
  topicText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 10,
    color: Colors.palette.textSecondary,
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 20,
    color: Colors.palette.textPrimary,
    lineHeight: 28,
  },
  body: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 21,
    color: Colors.palette.textSecondary,
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    marginTop: 4,
    flexWrap: "wrap",
  },
  metric: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
  },
  actionBtn: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.palette.glassSurfaceStrong,
  },
  actionText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
  ai: {
    backgroundColor: Colors.palette.sandstone + "1A",
    borderColor: Colors.palette.sandstone + "66",
  },
  metricText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
  aiText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.sandstone,
  },
});
