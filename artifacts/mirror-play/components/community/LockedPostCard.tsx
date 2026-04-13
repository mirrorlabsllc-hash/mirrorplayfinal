import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";
import type { CommunityPost } from "@/lib/community-data";

interface LockedPostCardProps {
  post: CommunityPost;
  lockedRepliesCount: number;
  ctaLabel: string;
  onPress: () => void;
  onCtaPress: () => void;
}

export default function LockedPostCard({
  post,
  lockedRepliesCount,
  ctaLabel,
  onPress,
  onCtaPress,
}: LockedPostCardProps) {
  return (
    <AnimatedPressable onPress={onPress} scaleDown={0.99}>
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={styles.author}>{post.authorAlias}</Text>
          <Feather name="lock" size={15} color={Colors.palette.warning} />
        </View>
        <Text style={styles.title} numberOfLines={2}>
          {post.title}
        </Text>
        <Text style={styles.excerpt} numberOfLines={3}>
          {post.excerpt}
        </Text>

        <View style={styles.lockMask} pointerEvents="none">
          <View style={styles.blurLines}>
            <View style={styles.blurLine} />
            <View style={[styles.blurLine, { width: "68%" }]} />
            <View style={styles.blurLine} />
          </View>
          <Feather name="lock" size={14} color={Colors.palette.warning} />
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>{lockedRepliesCount} replies locked</Text>
          <AnimatedPressable onPress={onCtaPress} scaleDown={0.92} style={styles.cta}>
            <Text style={styles.ctaText}>{ctaLabel}</Text>
          </AnimatedPressable>
        </View>
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
    padding: 16,
    gap: 8,
    overflow: "hidden",
    position: "relative",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  author: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.textPrimary,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.palette.textPrimary,
    lineHeight: 21,
  },
  excerpt: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.palette.textSecondary,
    lineHeight: 18,
  },
  lockMask: {
    marginTop: 4,
    borderRadius: 14,
    backgroundColor: Colors.palette.slateCard + "B6",
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    padding: 12,
    gap: 8,
    alignItems: "center",
  },
  blurLines: {
    width: "100%",
    gap: 8,
  },
  blurLine: {
    height: 7,
    borderRadius: 999,
    width: "88%",
    backgroundColor: Colors.palette.slateBorder + "CC",
  },
  footer: {
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: Colors.palette.glassBorder,
    paddingTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  footerText: {
    flex: 1,
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
  cta: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.palette.sandstone + "66",
    backgroundColor: Colors.palette.sandstone + "20",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  ctaText: {
    fontFamily: "Inter_700SemiBold",
    fontSize: 12,
    letterSpacing: 0.2,
    color: Colors.palette.sandstone,
  },
});
