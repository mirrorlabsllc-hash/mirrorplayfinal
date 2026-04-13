import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";
import type { CommunityPost } from "@/lib/community-data";
import { formatRelativeTime } from "@/lib/community-data";

interface CommunityPostCardProps {
  post: CommunityPost;
  onPress: () => void;
  onSave?: () => void;
  onAiPress?: () => void;
}

export default function CommunityPostCard({ post, onPress, onSave, onAiPress }: CommunityPostCardProps) {
  return (
    <AnimatedPressable onPress={onPress} scaleDown={0.99}>
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.avatarWrap}>
            <Text style={styles.avatarText}>
              {post.authorAlias.slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View style={styles.headerCopy}>
            <View style={styles.authorLine}>
              <Text style={styles.authorName}>{post.authorAlias}</Text>
              {post.authorBadge ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{post.authorBadge}</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.timestamp}>{formatRelativeTime(post.createdAt)}</Text>
          </View>
          <Text style={styles.topicPill}>{post.topic}</Text>
        </View>

        <Text style={styles.title} numberOfLines={2}>
          {post.title}
        </Text>
        <Text style={styles.excerpt} numberOfLines={4}>
          {post.excerpt}
        </Text>

        <View style={styles.footerRow}>
          <View style={styles.metric}>
            <Feather name="heart" size={14} color={Colors.palette.textSecondary} />
            <Text style={styles.metricText}>{post.reactionCount}</Text>
          </View>
          <View style={styles.metric}>
            <Feather name="message-square" size={14} color={Colors.palette.textSecondary} />
            <Text style={styles.metricText}>{post.commentCount}</Text>
          </View>
          <AnimatedPressable
            onPress={() => onSave?.()}
            disabled={!onSave}
            style={[styles.saveBtn, !onSave && styles.disabledAction]}
            scaleDown={0.92}
          >
            <Feather
              name="bookmark"
              size={14}
              color={onSave ? Colors.palette.textSecondary : Colors.palette.textMuted}
            />
          </AnimatedPressable>
          {post.hasAiInsight ? (
            <AnimatedPressable
              onPress={() => onAiPress?.()}
              disabled={!onAiPress}
              style={[styles.aiPill, !onAiPress && styles.disabledAction]}
              scaleDown={0.94}
            >
              <Text style={[styles.aiText, !onAiPress && styles.disabledText]}>AI Insight</Text>
            </AnimatedPressable>
          ) : null}
        </View>
        <LinearGradient
          colors={["transparent", Colors.palette.glassSurfaceStrong + "AA"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.sheen}
        />
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    padding: 16,
    gap: 10,
    overflow: "hidden",
    shadowColor: Colors.palette.sandstone,
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 14 },
    shadowRadius: 26,
    elevation: 4,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  avatarWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: Colors.palette.indigo + "1A",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.indigoLight,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  authorLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  authorName: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.textPrimary,
  },
  badge: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurfaceStrong,
    paddingHorizontal: 8,
    paddingVertical: 2,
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
  topicPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontFamily: "Inter_600SemiBold",
    fontSize: 10,
    color: Colors.palette.sandstone,
    textTransform: "uppercase",
    letterSpacing: 0.3,
    overflow: "hidden",
  },
  title: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.palette.textPrimary,
    lineHeight: 21,
  },
  excerpt: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 19,
    color: Colors.palette.textSecondary,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 2,
  },
  metric: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  metricText: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
  saveBtn: {
    width: 28,
    height: 28,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.palette.glassSurface,
  },
  aiPill: {
    marginLeft: "auto",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.palette.indigo + "44",
    backgroundColor: Colors.palette.indigo + "18",
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  aiText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 10,
    letterSpacing: 0.2,
    color: Colors.palette.indigoLight,
  },
  disabledAction: {
    opacity: 0.45,
  },
  disabledText: {
    color: Colors.palette.textMuted,
  },
  sheen: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.16,
    zIndex: -1,
  },
});
