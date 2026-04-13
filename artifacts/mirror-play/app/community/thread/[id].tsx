import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";
import {
  getPostById,
  getRepliesForPost,
  type CommunityPost,
} from "@/lib/community-data";
import {
  buildCommunityCapabilities,
  resolveCommunityCapabilitiesFromProfile,
  visibleReplyCount,
  type CommunityCapabilities,
} from "@/lib/community-access";
import { trackCommunityEvent } from "@/lib/community-analytics";
import CommunityReplyCard from "@/components/community/CommunityReplyCard";
import LockedRepliesGate from "@/components/community/LockedRepliesGate";
import PremiumActionModal from "@/components/community/PremiumActionModal";
import ThreadOriginalPost from "@/components/community/ThreadOriginalPost";

type ModalVariant = "reply" | "post" | "save" | "thread";
interface ThreadModalState {
  visible: boolean;
  variant: ModalVariant;
  title?: string;
  body?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  source?: string;
}

export default function CommunityThreadScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const postId = Array.isArray(params.id) ? params.id[0] : params.id;
  const post = useMemo(() => (postId ? getPostById(postId) : undefined), [postId]);
  const replies = useMemo(() => (post ? getRepliesForPost(post.id) : []), [post]);

  const [capabilities, setCapabilities] = useState<CommunityCapabilities>(
    () => buildCommunityCapabilities(false),
  );
  const [replyDraft, setReplyDraft] = useState("");
  const [modalState, setModalState] = useState<ThreadModalState>({
    visible: false,
    variant: "thread",
  });

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      async function loadProfile() {
        const resolved = await resolveCommunityCapabilitiesFromProfile();
        if (!isActive) return;
        setCapabilities(resolved);
        if (post) {
          trackCommunityEvent("community_thread_viewed", {
            postId: post.id,
            isPremium: resolved.canReply,
          });
        }
      }

      void loadProfile();

      return () => {
        isActive = false;
      };
    }, [post]),
  );

  const visibleReplies = useMemo(() => {
    if (capabilities.canReply) return replies;
    return replies.slice(0, visibleReplyCount(replies.length, capabilities));
  }, [capabilities.canReply, replies]);
  const hiddenRepliesCount = replies.length - visibleReplies.length;

  function openPremiumPaywall(source: string) {
    trackCommunityEvent("community_upgrade_cta_clicked", { source, postId });
    Haptics.selectionAsync();
    router.push({
      pathname: "/paywall",
      params: {
        source: "community-thread",
        context: source,
      },
    });
  }

  function openReplyGate() {
    trackCommunityEvent("community_reply_gate_opened", {
      postId,
      source: "thread-reply",
    });
    setModalState({
      visible: true,
      variant: "reply",
      source: "thread-reply",
      primaryLabel: "Unlock to Reply",
    });
  }

  function openSaveGate() {
    trackCommunityEvent("community_reply_gate_opened", {
      postId,
      source: "thread-save",
    });
    setModalState({
      visible: true,
      variant: "save",
      source: "thread-save",
    });
  }

  function openAiGate() {
    trackCommunityEvent("community_ai_insight_gate_opened", { postId });
    setModalState({
      visible: true,
      variant: "thread",
      source: "thread-ai",
      title: "Unlock AI community insights",
      body: "AI breakdowns in conversations are available to Premium members.",
      primaryLabel: "Unlock Premium",
      secondaryLabel: "Maybe Later",
    });
  }

  function openMoreRepliesGate() {
    trackCommunityEvent("community_reply_gate_opened", {
      postId,
      source: "thread-more-replies",
    });
    setModalState({
      visible: true,
      variant: "thread",
      source: "thread-more-replies",
      title: "This conversation keeps going",
      body: "You’ve reached the free preview. Unlock Premium to read the full thread, see every reply, and access deeper community discussions.",
      primaryLabel: "See Full Thread",
      secondaryLabel: "Maybe Later",
    });
  }

  function closeModal() {
    setModalState((current) => ({
      ...current,
      visible: false,
    }));
  }

  function submitReply() {
    if (!replyDraft.trim()) {
      Alert.alert("Add your reply", "Write a short reply before sending.");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setReplyDraft("");
    Alert.alert("Reply queued", "Your response is included in the thread.");
    trackCommunityEvent("community_thread_viewed", {
      postId,
      action: "reply-submitted",
    });
  }

  if (!post) {
    return (
      <LinearGradient
        colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
        style={styles.gradientBg}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={[styles.container, { paddingTop: topPad, paddingBottom: bottomPad + 20 }]}>
          <View style={styles.header}>
            <AnimatedPressable
              onPress={() => router.back()}
              style={styles.backBtn}
              scaleDown={0.9}
              haptic
            >
              <Feather name="arrow-left" size={20} color={Colors.palette.textSecondary} />
            </AnimatedPressable>
            <Text style={styles.headerTitle}>Conversation</Text>
            <View style={{ width: 40 }} />
          </View>
          <View style={styles.centered}>
            <Feather name="alert-circle" size={26} color={Colors.palette.textMuted} />
            <Text style={styles.emptyTitle}>Conversation not found</Text>
            <Text style={styles.emptySubtitle}>This thread may have been moved or deleted.</Text>
          </View>
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
      style={styles.gradientBg}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <View style={[styles.container, { paddingTop: topPad }]}>
        <View style={styles.header}>
          <AnimatedPressable
            onPress={() => {
              Haptics.selectionAsync();
              router.back();
            }}
            style={styles.backBtn}
            scaleDown={0.9}
            haptic
          >
            <Feather name="arrow-left" size={20} color={Colors.palette.textSecondary} />
          </AnimatedPressable>
          <Text style={styles.headerTitle}>Conversation</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad + 24 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topicPillWrap}>
            <View style={styles.topicPill}>
              <Text style={styles.topicText}>{post.topic}</Text>
            </View>
          </View>

          <ThreadOriginalPost
            post={post}
            onReact={() => {
              if (!capabilities.canReact) {
                openReplyGate();
                return;
              }
              Haptics.selectionAsync();
            }}
            onSave={() => {
              if (!capabilities.canSave) {
                openSaveGate();
                return;
              }
              Haptics.selectionAsync();
            }}
            onAiInsight={() => {
              if (!capabilities.canViewAiInsights) {
                openAiGate();
                return;
              }
              Haptics.selectionAsync();
            }}
          />

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Replies</Text>
            <Text style={styles.sectionCount}>{replies.length} total</Text>
          </View>

          {visibleReplies.map((reply) => (
            <CommunityReplyCard key={reply.id} reply={reply} />
          ))}

          {!capabilities.canReply && hiddenRepliesCount > 0 ? (
            <LockedRepliesGate count={hiddenRepliesCount} onOpen={openMoreRepliesGate} />
          ) : null}

          <View style={styles.replyComposer}>
            <Text style={styles.replyTitle}>
              {capabilities.canReply ? "Your reply" : "Reply in Premium"}
            </Text>
            <TextInput
              value={replyDraft}
              onChangeText={setReplyDraft}
              editable={capabilities.canReply}
              placeholder="Write a thoughtful reply..."
              placeholderTextColor={Colors.palette.textMuted}
              style={[styles.replyInput, !capabilities.canReply && styles.inputLocked]}
              multiline
            />
            <AnimatedPressable
              onPress={() => {
                if (!capabilities.canReply) {
                  openReplyGate();
                  return;
                }
                submitReply();
              }}
              style={styles.replyBtn}
              scaleDown={0.96}
            >
              <Text style={styles.replyBtnText}>
                {capabilities.canReply ? "Post Reply" : "Unlock to Reply"}
              </Text>
            </AnimatedPressable>
          </View>
        </ScrollView>
      </View>

      <PremiumActionModal
        visible={modalState.visible}
        variant={modalState.variant}
        title={modalState.title}
        body={modalState.body}
        primaryLabel={modalState.primaryLabel}
        secondaryLabel={modalState.secondaryLabel}
        onPrimary={() => {
          openPremiumPaywall(modalState.source || "thread-action");
          closeModal();
        }}
        onSecondary={() => {
          Haptics.selectionAsync();
          closeModal();
        }}
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientBg: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingBottom: 14,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: Colors.palette.textPrimary,
  },
  scrollContent: {
    paddingHorizontal: 20,
    gap: 12,
  },
  topicPillWrap: {
    paddingBottom: 2,
  },
  topicPill: {
    alignSelf: "flex-start",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  topicText: {
    color: Colors.palette.sandstone,
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  sectionHeader: {
    marginTop: 8,
    marginBottom: 4,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.palette.textPrimary,
  },
  sectionCount: {
    color: Colors.palette.textMuted,
    fontFamily: "Inter_500Medium",
    fontSize: 12,
  },
  replyComposer: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
    padding: 14,
    gap: 10,
  },
  replyTitle: {
    fontFamily: "Inter_600SemiBold",
    color: Colors.palette.textPrimary,
  },
  replyInput: {
    minHeight: 98,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurfaceStrong,
    padding: 12,
    color: Colors.palette.textPrimary,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
  },
  inputLocked: {
    opacity: 0.45,
    backgroundColor: Colors.palette.slateBorder,
  },
  replyBtn: {
    borderRadius: 12,
    backgroundColor: Colors.palette.sandstone,
    borderWidth: 1,
    borderColor: Colors.palette.sandstone + "77",
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  replyBtnText: {
    fontFamily: "Inter_700Bold",
    color: Colors.palette.cosmicDepth,
    fontSize: 14,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontFamily: "Inter_600SemiBold",
    color: Colors.palette.textPrimary,
    fontSize: 16,
  },
  emptySubtitle: {
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    color: Colors.palette.textSecondary,
    fontSize: 13,
  },
});
