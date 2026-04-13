import React, { useCallback, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import AnimatedPressable from "@/components/AnimatedPressable";
import Colors from "@/constants/colors";
import {
  POST_TOPICS,
  type CommunityPostTopic,
} from "@/lib/community-data";
import {
  buildCommunityCapabilities,
  resolveCommunityCapabilitiesFromProfile,
  type CommunityCapabilities,
} from "@/lib/community-access";
import { trackCommunityEvent } from "@/lib/community-analytics";
import PremiumComposeGate from "@/components/community/PremiumComposeGate";

export default function CreateCommunityPostScreen() {
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [capabilities, setCapabilities] = useState<CommunityCapabilities>(
    () => buildCommunityCapabilities(false),
  );
  const [topic, setTopic] = useState<CommunityPostTopic>(POST_TOPICS[0]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [askForAdvice, setAskForAdvice] = useState(true);
  const [shareAsWin, setShareAsWin] = useState(false);
  const [requestAiBreakdown, setRequestAiBreakdown] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      async function resolveAccess() {
        const resolved = await resolveCommunityCapabilitiesFromProfile();
        if (isActive) {
          setCapabilities(resolved);
        }
      }
      void resolveAccess();

      return () => {
        isActive = false;
      };
    }, []),
  );

  function openPremiumFlow() {
    trackCommunityEvent("community_post_gate_opened", {
      source: "community-create",
      action: "open-premium-compose",
    });
    trackCommunityEvent("community_upgrade_cta_clicked", {
      source: "community-create",
      action: "post-submit",
    });
    Haptics.selectionAsync();
    router.push({
      pathname: "/paywall",
      params: {
        source: "community",
        context: "community-create",
      },
    });
  }

  function submitPost() {
    if (!capabilities.canPost) {
      trackCommunityEvent("community_post_gate_opened", {
        source: "community-create",
      });
      return;
    }

    trackCommunityEvent("community_post_gate_opened", {
      source: "community-create-submit",
      topic,
      hasAiBreakdown: requestAiBreakdown,
    });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.back();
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
          <Text style={styles.headerTitle}>Start a Conversation</Text>
          <View style={{ width: 40 }} />
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.keyboardAvoid}
          keyboardVerticalOffset={Platform.OS === "ios" ? 34 : 0}
        >
          <ScrollView
            contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad + 26 }]}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.label}>Topic</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.topicScroll}>
              {POST_TOPICS.map((item) => {
                const active = item === topic;
                return (
                  <AnimatedPressable
                    key={item}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setTopic(item);
                    }}
                    style={[styles.topicChip, active && styles.topicChipActive]}
                    scaleDown={0.95}
                  >
                    <Text style={[styles.topicText, active && styles.topicTextActive]}>{item}</Text>
                  </AnimatedPressable>
                );
              })}
            </ScrollView>

            <Text style={styles.label}>Conversation title</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Add a short, emotional hook"
              placeholderTextColor={Colors.palette.textMuted}
              editable={capabilities.canPost}
              style={[styles.titleInput, !capabilities.canPost && styles.lockedInput]}
            />

            <Text style={styles.label}>Full conversation details</Text>
            <TextInput
              value={body}
              onChangeText={setBody}
              editable={capabilities.canPost}
              placeholder="What did they say? What response landed? What did you want to improve?"
              placeholderTextColor={Colors.palette.textMuted}
              multiline
              style={[styles.bodyInput, !capabilities.canPost && styles.lockedInput]}
            />

            <View style={styles.toggleCard}>
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Post anonymously</Text>
                <Switch
                  value={isAnonymous}
                  onValueChange={(value) => {
                    if (!capabilities.canPost) return;
                    Haptics.selectionAsync();
                    setIsAnonymous(value);
                  }}
                  disabled={!capabilities.canPost}
                />
              </View>
              <Text style={styles.toggleHint}>Hide your alias so the focus stays on the conversation.</Text>
            </View>

            <View style={styles.toggleCard}>
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Ask for advice</Text>
                <Switch
                  value={askForAdvice}
                  onValueChange={(value) => {
                    if (!capabilities.canPost) return;
                    Haptics.selectionAsync();
                    setAskForAdvice(value);
                  }}
                  disabled={!capabilities.canPost}
                />
              </View>
              <Text style={styles.toggleHint}>Invite the community to share practical responses.</Text>
            </View>

            <View style={styles.toggleCard}>
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Share this as a win</Text>
                <Switch
                  value={shareAsWin}
                  onValueChange={(value) => {
                    if (!capabilities.canPost) return;
                    Haptics.selectionAsync();
                    setShareAsWin(value);
                  }}
                  disabled={!capabilities.canPost}
                />
              </View>
              <Text style={styles.toggleHint}>Mark the post for reflection-oriented follow-through.</Text>
            </View>

            <View style={styles.toggleCard}>
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Request AI breakdown</Text>
                <Switch
                  value={requestAiBreakdown}
                  onValueChange={(value) => {
                    if (!capabilities.canPost) return;
                    Haptics.selectionAsync();
                    setRequestAiBreakdown(value);
                  }}
                  disabled={!capabilities.canPost}
                />
              </View>
              <Text style={styles.toggleHint}>Get tone, clarity, and strategy notes from the AI.</Text>
            </View>

            <AnimatedPressable
              onPress={capabilities.canPost ? submitPost : openPremiumFlow}
              style={[styles.submitBtn, !capabilities.canPost && styles.submitBtnLocked]}
              scaleDown={0.96}
            >
              <Text style={styles.submitText}>
                {capabilities.canPost ? "Publish Conversation" : "Unlock Premium"}
              </Text>
            </AnimatedPressable>
          </ScrollView>
        </KeyboardAvoidingView>

        {!capabilities.canPost ? (
          <PremiumComposeGate
            onPrimary={openPremiumFlow}
            onSecondary={() => {
              Haptics.selectionAsync();
              router.back();
            }}
          />
        ) : null}
      </View>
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
  keyboardAvoid: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    gap: 12,
  },
  topicScroll: {
    marginBottom: 4,
  },
  topicChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurfaceStrong,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 8,
  },
  topicChipActive: {
    borderColor: Colors.palette.sandstone + "88",
    backgroundColor: Colors.palette.sandstone + "18",
  },
  topicText: {
    color: Colors.palette.textSecondary,
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
  },
  topicTextActive: {
    color: Colors.palette.sandstone,
  },
  label: {
    fontFamily: "Inter_600SemiBold",
    color: Colors.palette.textPrimary,
    marginTop: 8,
    marginBottom: 6,
    fontSize: 13,
  },
  titleInput: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
    padding: 12,
    color: Colors.palette.textPrimary,
    fontFamily: "Inter_500Medium",
  },
  bodyInput: {
    minHeight: 140,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
    padding: 12,
    color: Colors.palette.textPrimary,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
    textAlignVertical: "top",
  },
  toggleCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurface,
    padding: 12,
    gap: 6,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  toggleLabel: {
    fontFamily: "Inter_600SemiBold",
    color: Colors.palette.textPrimary,
    fontSize: 13,
  },
  toggleHint: {
    fontFamily: "Inter_400Regular",
    color: Colors.palette.textSecondary,
    lineHeight: 18,
    fontSize: 12,
  },
  submitBtn: {
    backgroundColor: Colors.palette.sandstone,
    borderWidth: 1,
    borderColor: Colors.palette.sandstone + "66",
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15,
    marginTop: 8,
  },
  submitBtnLocked: {
    backgroundColor: Colors.palette.glassSurfaceStrong,
    borderColor: Colors.palette.glassBorder,
  },
  submitText: {
    fontFamily: "Inter_700Bold",
    color: Colors.palette.cosmicDepth,
    fontSize: 15,
  },
  lockedInput: {
    opacity: 0.55,
  },
});
