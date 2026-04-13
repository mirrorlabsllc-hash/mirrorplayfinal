import React, { useCallback, useMemo, useState } from "react";
import { Alert, FlatList, Platform, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";
import {
  COMMUNITY_POSTS,
  FILTER_OPTIONS,
  filterPostsByMode,
  type CommunityPost,
} from "@/lib/community-data";
import {
  FREE_FEED_VISIBLE_POSTS,
  FREE_TEASER_POSTS,
  buildCommunityCapabilities,
  postVisibilityState,
  resolveCommunityCapabilitiesFromProfile,
  type CommunityCapabilities,
} from "@/lib/community-access";
import { trackCommunityEvent } from "@/lib/community-analytics";
import CommunityFilterChips from "@/components/community/CommunityFilterChips";
import CommunityHeader from "@/components/community/CommunityHeader";
import CommunityInlinePaywallCard from "@/components/community/CommunityInlinePaywallCard";
import CommunityPostCard from "@/components/community/CommunityPostCard";
import LockedPostCard from "@/components/community/LockedPostCard";
import PremiumActionModal from "@/components/community/PremiumActionModal";

type ModalVariant = "reply" | "post" | "save" | "thread";
interface FeedModalState {
  visible: boolean;
  variant: ModalVariant;
  title?: string;
  body?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  source?: string;
  postId?: string;
}

interface FeedItem {
  post: CommunityPost;
  index: number;
  state: "full" | "teaser" | "hidden";
}

const FREE_PREVIEW_WINDOW = FREE_FEED_VISIBLE_POSTS + FREE_TEASER_POSTS;

function goPremium(source: string) {
  trackCommunityEvent("community_upgrade_cta_clicked", { source });
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  router.push({
    pathname: "/paywall",
    params: {
      source: "community",
      context: source,
    },
  });
}

export default function CommunityHubScreen() {
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [capabilities, setCapabilities] = useState<CommunityCapabilities>(
    () => buildCommunityCapabilities(false),
  );
  const [filter, setFilter] = useState<(typeof FILTER_OPTIONS)[number]>("All");
  const [modalState, setModalState] = useState<FeedModalState>({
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
        trackCommunityEvent("community_feed_viewed", {
          source: "hub",
          isPremium: resolved.canReply,
          filter,
        });
      }

      void loadProfile();

      return () => {
        isActive = false;
      };
    }, [filter]),
  );

  const filteredPosts = useMemo(
    () => filterPostsByMode(COMMUNITY_POSTS, filter),
    [filter],
  );

  const feedRows = useMemo<FeedItem[]>(() => {
    return filteredPosts.map((post, index) => ({
      post,
      index,
      state: postVisibilityState(index, capabilities),
    }));
  }, [capabilities, filteredPosts]);

  const visibleRows = capabilities.canReply
    ? feedRows
    : feedRows.filter((item) => item.state !== "hidden");
  const shouldShowInlinePaywall = !capabilities.canReply && filteredPosts.length > FREE_PREVIEW_WINDOW;

  function openPremiumActionGate(args: {
    variant: ModalVariant;
    source: string;
    title?: string;
    body?: string;
    primaryLabel?: string;
    secondaryLabel?: string;
    postId?: string;
    analyticsEvent: string;
    analyticsPayload?: Record<string, unknown>;
  }) {
    const { analyticsEvent, analyticsPayload, ...state } = args;
    trackCommunityEvent(analyticsEvent as any, {
      ...analyticsPayload,
      source: args.source,
    });

    setModalState({ visible: true, ...state, postId: args.postId });
  }

  function openThread(post: CommunityPost) {
    Haptics.selectionAsync();
    router.push({
      pathname: "/community/thread/[id]",
      params: { id: post.id },
    });
  }

  function openCommunityCreate() {
    if (!capabilities.canPost) {
      openPremiumActionGate({
        variant: "post",
        source: "community-create",
        analyticsEvent: "community_post_gate_opened",
        analyticsPayload: { screen: "community-hub" },
      });
      return;
    }

    router.push("/community/create");
  }

  return (
    <LinearGradient
      colors={[Colors.palette.cosmicDepth, Colors.palette.surface, Colors.palette.cosmicSurface]}
      style={styles.gradient}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
    >
      <View style={[styles.container, { paddingTop: topPad }]}>
        <CommunityHeader
          title="Conversations"
          subtitle="See how real people handle real moments"
          onSearchPress={() => {
            Haptics.selectionAsync();
            Alert.alert("Search coming soon", "Search is coming soon. Use the filter chips now.");
          }}
          onFilterPress={() => {
            Haptics.selectionAsync();
            Alert.alert("Filter quick view", "Use the chip row for fast filter changes.");
          }}
        />

        <FlatList
          data={visibleRows}
          keyExtractor={(item) => `${item.post.id}-${item.state}`}
          contentContainerStyle={[styles.listContent, { paddingBottom: bottomPad + 24 }]}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <>
              <CommunityFilterChips
                filters={FILTER_OPTIONS}
                selected={filter}
                onSelect={setFilter as (value: string) => void}
              />

              <View style={styles.actionsRow}>
                <AnimatedPressable
                  onPress={openCommunityCreate}
                  style={styles.quickAction}
                  scaleDown={0.96}
                >
                  <Feather name="edit-3" size={16} color={Colors.palette.textPrimary} />
                  <Text style={styles.quickActionText}>Create Post</Text>
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={() => {
                    Haptics.selectionAsync();
                    router.push("/community/rooms");
                  }}
                  style={styles.quickAction}
                  scaleDown={0.96}
                >
                  <Feather name="layers" size={16} color={Colors.palette.textPrimary} />
                  <Text style={styles.quickActionText}>Topic Rooms</Text>
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={() => {
                    Haptics.selectionAsync();
                    router.push("/premium/community");
                  }}
                  style={styles.quickAction}
                  scaleDown={0.96}
                >
                  <Feather name="award" size={16} color={Colors.palette.textPrimary} />
                  <Text style={styles.quickActionText}>Unlock More</Text>
                </AnimatedPressable>
              </View>
            </>
          }
          renderItem={({ item, index }) => {
            if (item.state === "teaser" && !capabilities.canReply) {
              return (
                <LockedPostCard
                  post={item.post}
                  lockedRepliesCount={item.post.commentCount}
                  ctaLabel="Unlock Premium to view full thread"
                  onPress={() => {
                    openPremiumActionGate({
                      variant: "thread",
                      source: "community-teaser-tap",
                      postId: item.post.id,
                      analyticsEvent: "community_locked_post_tapped",
                      analyticsPayload: {
                        index: item.index + 1,
                        postId: item.post.id,
                      },
                    });
                  }}
                  onCtaPress={() => {
                    openPremiumActionGate({
                      variant: "thread",
                      source: "community-teaser-cta",
                      postId: item.post.id,
                      analyticsEvent: "community_locked_post_tapped",
                      analyticsPayload: {
                        index: item.index + 1,
                        postId: item.post.id,
                      },
                    });
                  }}
                />
              );
            }

            return (
              <View style={index > 0 ? styles.itemGap : null}>
                <CommunityPostCard
                  post={item.post}
                  onPress={() => {
                    openThread(item.post);
                  }}
                  onSave={() => {
                    if (!capabilities.canSave) {
                      openPremiumActionGate({
                        variant: "save",
                        source: `community-post-save-${item.post.id}`,
                        analyticsEvent: "community_reply_gate_opened",
                        analyticsPayload: {
                          postId: item.post.id,
                          source: "feed-card",
                        },
                      });
                      return;
                    }

                    Haptics.selectionAsync();
                    trackCommunityEvent("community_thread_viewed", {
                      postId: item.post.id,
                      action: "save",
                    });
                  }}
                  onAiPress={() => {
                    if (!item.post.hasAiInsight) {
                      return;
                    }

                    if (!capabilities.canViewAiInsights) {
                      openPremiumActionGate({
                        variant: "thread",
                        source: `community-post-ai-${item.post.id}`,
                        analyticsEvent: "community_ai_insight_gate_opened",
                        analyticsPayload: {
                          postId: item.post.id,
                          source: "feed-card",
                        },
                        title: "Unlock AI community insights",
                        body: "AI breakdowns are available with Premium.",
                        primaryLabel: "Unlock Premium",
                        secondaryLabel: "Maybe Later",
                      });
                      return;
                    }

                    Haptics.selectionAsync();
                    router.push({
                      pathname: "/community/thread/[id]",
                      params: { id: item.post.id },
                    });
                  }}
                />
              </View>
            );
          }}
          ListFooterComponent={
            shouldShowInlinePaywall ? (
              <CommunityInlinePaywallCard
                onPrimary={() => {
                  setModalState({
                    visible: false,
                    variant: "thread",
                  });
                  goPremium("community-feed-inline");
                }}
                onSecondary={() => {
                  Haptics.selectionAsync();
                }}
              />
            ) : null
          }
        />
      </View>

      <PremiumActionModal
        visible={modalState.visible}
        variant={modalState.variant}
        title={modalState.title}
        body={modalState.body}
        primaryLabel={modalState.primaryLabel}
        secondaryLabel={modalState.secondaryLabel}
        onPrimary={() => {
          goPremium(modalState.source ?? "community-feed");
          setModalState({ ...modalState, visible: false });
        }}
        onSecondary={() => {
          Haptics.selectionAsync();
          setModalState({ ...modalState, visible: false });
        }}
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 2,
    gap: 12,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  quickAction: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  quickActionText: {
    fontFamily: "Inter_600SemiBold",
    color: Colors.palette.textPrimary,
    fontSize: 12,
    letterSpacing: 0.2,
  },
  itemGap: {
    marginTop: 6,
  },
});
