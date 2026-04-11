import React, { useEffect, useRef, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { fetch } from "expo/fetch";
import AnimatedPressable from "@/components/AnimatedPressable";
import MessageBubble from "@/components/MessageBubble";
import TypingIndicator from "@/components/TypingIndicator";
import Colors from "@/constants/colors";
import { getApiUrl } from "@/lib/query-client";
import { authHeaders } from "@/lib/supabase";
import { loadScenarioById } from "@/lib/scenarios";
import type {
  ChatMessage,
  LiveMetaPreview,
  ConversationStateSnapshot,
  MetaDisabledReason,
  Scenario,
  TurnMeta,
} from "@/lib/types";

let msgCounter = 0;
function uid(): string {
  msgCounter++;
  return `msg-${Date.now()}-${msgCounter}-${Math.random().toString(36).substr(2, 9)}`;
}

export default function SessionScreen() {
  const { scenarioId, previousBreakdownJson } = useLocalSearchParams<{
    scenarioId: string;
    previousBreakdownJson?: string;
  }>();
  const insets = useSafeAreaInsets();
  const inputRef = useRef<TextInput>(null);

  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [showTyping, setShowTyping] = useState(false);
  const [ending, setEnding] = useState(false);
  const [loadingFeedback, setLoadingFeedback] = useState(false);
  const [showMetaSheet, setShowMetaSheet] = useState(false);
  const [liveState, setLiveState] =
    useState<Partial<ConversationStateSnapshot> | null>(null);
  const [liveTopics, setLiveTopics] = useState<unknown[]>([]);
  const [liveResponseType, setLiveResponseType] = useState<string | null>(null);
  const [liveMetaEnabled, setLiveMetaEnabled] = useState<boolean | null>(null);
  const [liveMetaDisabledReason, setLiveMetaDisabledReason] =
    useState<MetaDisabledReason>(null);
  const [liveMetaPreview, setLiveMetaPreview] = useState<LiveMetaPreview | null>(null);
  const [liveMetaLatencyMs, setLiveMetaLatencyMs] = useState<number | null>(null);
  const [metaTimeline, setMetaTimeline] = useState<TurnMeta[]>([]);
  const chatSessionIdRef = useRef<string | null>(null);

  useEffect(() => {
    fetchScenario();
  }, [scenarioId]);

  async function fetchScenario() {
    try {
      const found = await loadScenarioById(scenarioId);
      if (found) {
        setScenario(found);
        const openingMsg: ChatMessage = {
          id: uid(),
          role: "assistant",
          content: found.openingMessage,
        };
        setMessages([openingMsg]);
      }
    } catch (err) {
      console.error("Failed to load scenario", err);
    }
  }

  async function handleSend() {
    const text = inputText.trim();
    if (!text || isStreaming || !scenario) return;

    setInputText("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const currentMessages = [...messages];
    const userMsg: ChatMessage = { id: uid(), role: "user", content: text };
    const assistantId = uid();
    setMessages((prev) => [...prev, userMsg]);
    setIsStreaming(true);
    setShowTyping(true);
    setLiveResponseType(null);
    setLiveMetaLatencyMs(null);
    setLiveMetaEnabled(null);
    setLiveMetaDisabledReason(null);
    setLiveMetaPreview(null);

    try {
      const baseUrl = getApiUrl();
      const chatHistory = [
        ...currentMessages.map((m) => ({ role: m.role, content: m.content })),
        { role: "user", content: text },
      ];

      const response = await fetch(`${baseUrl}api/mirror-play/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
          ...(await authHeaders()),
        },
        body: JSON.stringify({
          scenarioId,
          messages: chatHistory,
          sessionId: chatSessionIdRef.current,
        }),
      });

      if (!response.ok) {
        let message = "Response failed";
        try {
          const body = await response.json();
          if (typeof body?.error === "string") {
            message = body.error;
          }
        } catch {}
        throw new Error(message);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader");

      const decoder = new TextDecoder();
      let fullContent = "";
      let buffer = "";
      let assistantAdded = false;
      let currentTurnMeta: TurnMeta | null = null;
      let currentTurnMetaEnabled: boolean | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const data = line.slice(6);
          if (data === "[DONE]") continue;
          try {
            const parsed = JSON.parse(data);
            if (parsed.sessionId && !parsed.content && !parsed.response) {
              chatSessionIdRef.current = parsed.sessionId;
            }

            if (typeof parsed.metaEnabled === "boolean") {
              const nextMetaEnabled = parsed.metaEnabled as boolean;
              setLiveMetaEnabled(nextMetaEnabled);
              const nextMetaReason: MetaDisabledReason = nextMetaEnabled
                ? null
                : (parsed.metaDisabledReason ?? "premium_required");
              setLiveMetaDisabledReason(nextMetaReason);
              currentTurnMetaEnabled = nextMetaEnabled;
              const currentTurnMetaTime: number = (currentTurnMeta as TurnMeta | null)?.time ?? Date.now();
              if (nextMetaEnabled) {
                currentTurnMeta = {
                  time: currentTurnMetaTime,
                  metaEnabled: true,
                  metaDisabledReason: null,
                };
              } else {
                currentTurnMeta = {
                  time: currentTurnMetaTime,
                  metaEnabled: false,
                  metaDisabledReason: nextMetaReason,
                };
              }
              if (!nextMetaEnabled && parsed.metaPreview) {
                setLiveMetaPreview(parsed.metaPreview as LiveMetaPreview);
                currentTurnMeta = {
                  time: currentTurnMetaTime,
                  metaPreview: parsed.metaPreview as LiveMetaPreview,
                  metaEnabled: false,
                  metaDisabledReason: nextMetaReason,
                };
              }
            }

            if (typeof parsed.meta === "object" && parsed.meta !== null) {
              const metaBlock = parsed.meta;
              if (typeof metaBlock.responseType === "string") {
                setLiveResponseType(metaBlock.responseType);
                currentTurnMeta = {
                  ...(currentTurnMeta ?? { time: Date.now() }),
                  responseType: metaBlock.responseType,
                };
              }
              if (typeof metaBlock.latencyMs === "number") {
                setLiveMetaLatencyMs(metaBlock.latencyMs);
              }
              if (typeof metaBlock.toneBand === "string") {
                setLiveMetaPreview((current) => {
                  if (current) return { ...current, toneBand: metaBlock.toneBand as string };
                  return {
                    toneBand: metaBlock.toneBand as string,
                    topicCount: 0,
                    sampleInsight: "",
                    scoreBucket: "steady",
                  };
                });
              }
            }

            if (parsed.metaPreview) {
              setLiveMetaPreview(parsed.metaPreview as LiveMetaPreview);
            }

            if (currentTurnMetaEnabled !== false && parsed.updatedState) {
              setLiveState(parsed.updatedState);
              currentTurnMeta = {
                ...(currentTurnMeta ?? { time: Date.now() }),
                state: parsed.updatedState,
              };
            }

            if (currentTurnMetaEnabled !== false && Array.isArray(parsed.updatedTopics)) {
              setLiveTopics(parsed.updatedTopics);
              currentTurnMeta = {
                ...(currentTurnMeta ?? { time: Date.now() }),
                topics: parsed.updatedTopics,
              };
            }

            if (currentTurnMetaEnabled === false && parsed.updatedState) {
              setLiveState(null);
            }

            if (currentTurnMetaEnabled === false && Array.isArray(parsed.updatedTopics)) {
              setLiveTopics([]);
            }

            if (parsed.content || parsed.response) {
              const chunk = parsed.content ?? parsed.response;
              fullContent += chunk;
              if (!assistantAdded) {
                setShowTyping(false);
                setMessages((prev) => [
                  ...prev,
                  { id: assistantId, role: "assistant", content: fullContent },
                ]);
                assistantAdded = true;
              } else {
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === assistantId
                      ? { ...msg, content: fullContent }
                      : msg,
                  ),
                );
              }
            }
          } catch {}
        }
      }

      // Stream ended — hide typing indicator in case no content chunks arrived
      setShowTyping(false);

      // If stream finished but never sent any content, show a fallback message
      if (!assistantAdded) {
        setMessages((prev) => [
          ...prev,
          {
            id: assistantId,
            role: "assistant" as const,
            content: "Sorry, I didn't get a response. Please try again.",
          },
        ]);
        assistantAdded = true;
      }

      if (assistantAdded) {
        const defaultMetaEnabled =
          currentTurnMetaEnabled ?? liveMetaEnabled ?? true;
        let completedMeta = currentTurnMeta;

        if (!completedMeta) {
          completedMeta = {
            time: Date.now(),
            responseType: liveResponseType ?? "turn-complete",
            ...(defaultMetaEnabled === false
              ? {
                metaEnabled: false,
                metaDisabledReason: liveMetaDisabledReason,
                ...(liveMetaPreview ? { metaPreview: liveMetaPreview } : {}),
                responseType: liveResponseType ?? "turn-complete",
              }
              : {}),
          } as TurnMeta;
        }

        if (completedMeta.metaEnabled === false && !completedMeta.metaPreview && liveMetaPreview) {
          completedMeta = {
            ...completedMeta,
            metaPreview: liveMetaPreview,
          };
        }

        if (!completedMeta.responseType) {
          completedMeta = {
            ...completedMeta,
            responseType: "turn-complete",
          };
        }

        setMetaTimeline((prev) => [...prev, completedMeta as TurnMeta]);
      }
    } catch (error) {
      setShowTyping(false);
      const errContent =
        error instanceof Error && error.message
          ? error.message
          : "Sorry, something went wrong.";
      setMessages((prev) => {
        // If we already inserted the assistant bubble, replace its content
        const hasPlaceholder = prev.some((m) => m.id === assistantId);
        if (hasPlaceholder) {
          return prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: m.content || errContent }
              : m,
          );
        }
        // Otherwise append a new error message
        return [
          ...prev,
          { id: assistantId, role: "assistant" as const, content: errContent },
        ];
      });
    } finally {
      setIsStreaming(false);
      setShowTyping(false);
      inputRef.current?.focus();
    }
  }

  async function handleEndConversation() {
    if (messages.length < 3) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    setEnding(true);
  }

  async function confirmEnd() {
    if (!scenario) return;
    setLoadingFeedback(true);
    setEnding(false);

    try {
      const baseUrl = getApiUrl();
      const chatMessages = messages.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch(`${baseUrl}api/mirror-play/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ scenarioId, messages: chatMessages }),
      });

      if (!res.ok) throw new Error("Feedback failed");
      const feedback = await res.json();

      const saveRes = await fetch(`${baseUrl}api/mirror-play/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ scenarioId, messages: chatMessages, feedback, sessionId: chatSessionIdRef.current }),
      });

      const saved = await saveRes.json();

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace({
        pathname: "/feedback",
        params: {
          sessionId: saved.id,
          scenarioId: scenarioId!,
          scenarioName: scenario.title,
          feedbackJson: JSON.stringify(feedback),
          timelineJson: JSON.stringify(
            (() => {
              let assistantTurnIndex = -1;
              return messages.map((message) => {
              if (message.role !== "assistant") {
                return { role: message.role, content: message.content };
              }

                assistantTurnIndex += 1;
                const meta = assistantTurnIndex === 0 ? null : metaTimeline[assistantTurnIndex - 1] ?? null;

                return {
                  role: message.role,
                  content: message.content,
                  meta,
                };
              });
            })(),
          ),
          messageCount: String(messages.filter((m) => m.role === "user").length),
          ...(previousBreakdownJson ? { previousBreakdownJson } : {}),
          ...(saved.rewards ? { rewardsJson: JSON.stringify(saved.rewards) } : {}),
        },
      });
    } catch (err) {
      console.error("Feedback/save error:", err);
      setLoadingFeedback(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  }

  const reversedMessages = [...messages].reverse();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const canEnd = messages.filter((m) => m.role === "user").length >= 2;
  const isMetaUnlocked = liveMetaEnabled ?? true;
  const previewSource = formatMetaReason(liveMetaDisabledReason);
  const toneBucket = getToneBucket(liveMetaPreview, liveState);
  const clarityMetric = getClarityMetric(liveMetaPreview, liveState);
  const latencyMetric = liveMetaLatencyMs == null ? "\u2014" : `${Math.round(liveMetaLatencyMs)}ms`;
  const hasPreview = Boolean(liveMetaPreview);

  if (loadingFeedback) {
    return (
      <View style={[styles.container, styles.centered]}>
        <View style={styles.loadingCard}>
          <View style={styles.thinkingDots}>
            <View style={styles.thinkingDot} />
            <View style={styles.thinkingDot} />
            <View style={styles.thinkingDot} />
          </View>
          <Text style={styles.loadingTitle}>Analyzing your conversation</Text>
          <Text style={styles.loadingSubtitle}>
            Generating personalized feedback\u2026
          </Text>
        </View>
      </View>
    );
  }

  return (
    <LinearGradient
      colors={Colors.palette.gradientCosmic}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradientBg}
    >
      <View style={[styles.container, { paddingTop: topPad }]}>
        <View style={styles.header}>
          <AnimatedPressable
            onPress={() => router.back()}
            style={styles.backBtn}
            scaleDown={0.9}
          >
            <Feather name="chevron-left" size={22} color={Colors.palette.textPrimary} />
          </AnimatedPressable>
          <View style={styles.headerCenter}>
            <Text style={styles.personaName} numberOfLines={1}>
              {scenario?.persona ?? ""}
            </Text>
            <Text style={styles.scenarioTitle} numberOfLines={1}>
              {scenario?.title ?? ""}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <AnimatedPressable
              onPress={() => setShowMetaSheet(true)}
              style={styles.metaBtn}
              scaleDown={0.93}
            >
              <Feather
                name="activity"
                size={15}
                color={isMetaUnlocked ? Colors.palette.indigoLight : Colors.palette.warning}
              />
            </AnimatedPressable>
            {canEnd && !isStreaming ? (
              <AnimatedPressable
                onPress={handleEndConversation}
                style={styles.endBtn}
                scaleDown={0.93}
              >
                <Text style={styles.endBtnText}>End</Text>
              </AnimatedPressable>
            ) : (
              <View style={{ width: 48 }} />
            )}
          </View>
        </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
        <FlatList
          data={reversedMessages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <MessageBubble message={item} />}
          inverted={messages.length > 0}
          ListHeaderComponent={showTyping ? <TypingIndicator /> : null}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />

        <View style={[styles.inputBar, { paddingBottom: bottomPad + 8 }]}>
          <TextInput
            ref={inputRef}
            style={styles.textInput}
            value={inputText}
            onChangeText={setInputText}
            placeholder={`Say something\u2026`}
            placeholderTextColor={Colors.palette.textMuted}
            multiline
            maxLength={1000}
            blurOnSubmit={false}
            onSubmitEditing={handleSend}
            editable={!isStreaming}
          />
          <AnimatedPressable
            onPress={() => {
              handleSend();
              inputRef.current?.focus();
            }}
            disabled={!inputText.trim() || isStreaming}
            style={[
              styles.sendBtn,
              (!inputText.trim() || isStreaming) && styles.sendBtnDisabled,
            ]}
            scaleDown={0.9}
            haptic
          >
            <Feather
              name="send"
              size={18}
              color={!inputText.trim() || isStreaming ? Colors.palette.textMuted : "#FFF"}
            />
          </AnimatedPressable>
        </View>
      </KeyboardAvoidingView>

      {ending && (
        <View style={StyleSheet.absoluteFillObject}>
        <AnimatedPressable
          scaleDown={0.98}
          accessibilityLabel="Close end conversation modal"
          style={styles.modalOverlay}
          onPress={() => setEnding(false)}
        />
          <View style={styles.endModal}>
            <LinearGradient
              colors={[Colors.palette.glassSurface, Colors.palette.glassSurfaceStrong]}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.endModalHandle} />
            <Text style={styles.endModalTitle}>End Conversation?</Text>
            <Text style={styles.endModalBody}>
              You'll get AI-powered feedback on your empathy, clarity, and effectiveness.
            </Text>
            <AnimatedPressable onPress={confirmEnd} style={styles.endConfirmBtn} scaleDown={0.96} haptic>
              <Text style={styles.endConfirmText}>Get Feedback</Text>
              <Feather name="arrow-right" size={16} color="#FFF" />
            </AnimatedPressable>
            <AnimatedPressable onPress={() => setEnding(false)} style={styles.cancelBtn} scaleDown={0.96}>
              <Text style={styles.cancelText}>Keep Going</Text>
            </AnimatedPressable>
          </View>
        </View>
      )}

      <Modal
        transparent
        animationType="slide"
        visible={showMetaSheet}
        onRequestClose={() => setShowMetaSheet(false)}
      >
        <View style={StyleSheet.absoluteFillObject}>
        <AnimatedPressable
          scaleDown={0.98}
          accessibilityLabel="Close live meta sheet"
          style={styles.modalOverlay}
          onPress={() => setShowMetaSheet(false)}
        />
          <Animated.View entering={FadeInUp.duration(260)} style={styles.metaSheet}>
            <LinearGradient
              colors={[Colors.palette.glassSurface, Colors.palette.glassSurfaceStrong]}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.endModalHandle} />
            <View style={styles.metaSheetHeader}>
              <Text style={styles.metaSheetTitle}>Live meta</Text>
              <Text style={styles.metaSheetSubtitle}>
                {liveResponseType ?? metaTimeline.at(-1)?.responseType ?? "Waiting for first turn"}
              </Text>
            </View>
            <ScrollView
              style={styles.metaSheetScroll}
              showsVerticalScrollIndicator={false}
            >
              <Animated.View
                entering={FadeInDown.duration(240).delay(20)}
                style={styles.glassCard}
              >
                <View style={styles.pillRow}>
                  <View style={styles.miniPill}>
                    <Text style={styles.miniPillLabel}>Tone</Text>
                    <Text style={styles.miniPillValue}>{toneBucket}</Text>
                  </View>
                  <View style={styles.miniPill}>
                    <Text style={styles.miniPillLabel}>Clarity</Text>
                    <Text style={styles.miniPillValue}>{clarityMetric}</Text>
                  </View>
                  <View style={styles.miniPill}>
                    <Text style={styles.miniPillLabel}>Latency</Text>
                    <Text style={styles.miniPillValue}>{latencyMetric}</Text>
                  </View>
                </View>
              </Animated.View>

              {!isMetaUnlocked ? (
                <Animated.View entering={FadeInDown.duration(240).delay(40)} style={styles.glassCard}>
                  <LinearGradient
                    colors={[Colors.palette.indigoDark + "55", Colors.palette.cosmicDepth]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.lockedPreviewBackdrop}
                  />
                  <View style={styles.lockedPreviewHeader}>
                    <Feather name="lock" size={18} color={Colors.palette.gold} />
                    <Text style={styles.lockedPreviewTitle}>Live meta locked</Text>
                  </View>
                  <Text style={styles.lockedPreviewReason}>
                    {previewSource}
                  </Text>
                  <View style={styles.lockedPreviewBlurBadge}>
                    <Text style={styles.lockedPreviewSampleLabel}>Sample insight:</Text>
                    <Text style={styles.lockedPreviewInsight}>
                      {hasPreview
                        ? (liveMetaPreview?.sampleInsight ?? "A calmer tone keeps the conversation constructive.")
                        : "A calm tone and cleaner topic framing will build stronger outcomes."}
                    </Text>
                  </View>
                  <AnimatedPressable
                    onPress={() => {
                      Haptics.selectionAsync();
                      setShowMetaSheet(false);
                      router.push({ pathname: "/paywall", params: { source: "live-meta" } });
                    }}
                    style={styles.unlockBtn}
                    scaleDown={0.96}
                  >
                    <Feather name="unlock" size={15} color={Colors.palette.cosmicDepth} />
                    <Text style={styles.unlockBtnText}>Unlock live meta</Text>
                  </AnimatedPressable>
                </Animated.View>
              ) : (
                <>
                  {liveState ? (
                    <View style={styles.glassCard}>
                      <Text style={styles.metaCardTitle}>Agent state snapshot</Text>
                      {Object.entries(liveState).map(([key, value]) => (
                        <View key={key} style={styles.metaRow}>
                          <View style={styles.metaRowHeader}>
                            <Text style={styles.metaKey}>{key}</Text>
                            <Text style={styles.metaValue}>{Math.round(Number(value))}</Text>
                          </View>
                          <View style={styles.metaBarTrack}>
                            <View
                              style={[
                                styles.metaBarFill,
                                { width: `${Math.max(0, Math.min(100, Number(value)))}%` },
                              ]}
                            />
                          </View>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <View style={styles.metaEmptyCard}>
                      <Text style={styles.metaEmptyText}>Meta appears after the first response.</Text>
                    </View>
                  )}

                  {liveTopics.length > 0 ? (
                    <View style={styles.glassCard}>
                      <Text style={styles.metaCardTitle}>Topics in play</Text>
                      <View style={styles.topicWrap}>
                        {liveTopics.map((topic, index) => (
                          <View key={`${index}-${String(topic)}`} style={styles.topicChip}>
                            <Text style={styles.topicChipText}>{formatTopic(topic)}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}
                </>
              )}

              {metaTimeline.length > 0 ? (
                <View style={styles.glassCard}>
                  <Text style={styles.metaCardTitle}>Recent turns</Text>
                  {metaTimeline
                    .slice(-4)
                    .reverse()
                    .map((item, index) => {
                      const turnMetaEnabled = item.metaEnabled ?? false;
                      if (!turnMetaEnabled) {
                        return (
                          <View key={`${item.time}-${index}`} style={styles.timelineLockedCard}>
                            <Text style={styles.timelineType}>Live meta locked</Text>
                            <Text style={styles.timelinePreviewHint}>
                              {formatMetaReason(item.metaDisabledReason ?? null)}
                            </Text>
                            {item.metaPreview ? (
                              <Text style={styles.timelinePreviewMessage}>
                                {item.metaPreview.sampleInsight}
                              </Text>
                            ) : (
                              <Text style={styles.timelinePreviewMessage}>
                                Full metrics are available with live meta enabled.
                              </Text>
                            )}
                            <Text style={styles.timelineTime}>
                              {new Date(item.time).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </Text>
                          </View>
                        );
                      }

                      return (
                        <View key={`${item.time}-${index}`} style={styles.timelineRow}>
                          <Text style={styles.timelineType}>{item.responseType ?? "turn-complete"}</Text>
                          <Text style={styles.timelineTime}>
                            {new Date(item.time).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </Text>
                        </View>
                      );
                    })}
                </View>
              ) : null}
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
      </View>
    </LinearGradient>
  );
}

function formatTopic(topic: unknown): string {
  if (typeof topic === "string") return topic;
  if (
    typeof topic === "object" &&
    topic !== null &&
    "label" in topic &&
    typeof (topic as { label?: unknown }).label === "string"
  ) {
    return (topic as { label: string }).label;
  }

  return JSON.stringify(topic);
}

function formatMetaReason(reason: MetaDisabledReason): string {
  if (reason === "premium_required") {
    return "Unlock live meta for full, in-depth insights and full timeline details.";
  }
  if (reason === "free_meta_limit_reached") {
    return "You used your free live-meta insight for today.";
  }
  return "Unlock live meta for richer conversation feedback.";
}

function getToneBucket(preview: LiveMetaPreview | null, state: Partial<ConversationStateSnapshot> | null): string {
  if (preview?.scoreBucket) {
    return preview.scoreBucket;
  }
  if (state?.trust != null && state?.frustration != null) {
    if (state.frustration >= 80) return "volatile";
    if (state.frustration >= 55) return "tense";
    if (state.trust >= 65) return "steady";
    return "calm";
  }
  return "steady";
}

function getClarityMetric(
  preview: LiveMetaPreview | null,
  state: Partial<ConversationStateSnapshot> | null,
): string {
  if (preview?.scoreBucket) {
    if (preview.scoreBucket === "calm") return "A+";
    if (preview.scoreBucket === "steady") return "A";
    if (preview.scoreBucket === "tense") return "B";
    return "C";
  }
  if (state?.trust != null && state?.respect != null) {
    const score = Math.round((state.trust + state.respect) / 2);
    return `${Math.max(60, Math.min(100, score))}%`;
  }
  return "\u2014";
}

const styles = StyleSheet.create({
  gradientBg: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  centered: {
    alignItems: "center",
    justifyContent: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginHorizontal: 12,
    marginTop: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorderStrong,
    backgroundColor: Colors.palette.glassSurface,
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.22,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 28,
    elevation: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: Colors.palette.glassSurface,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 8,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  personaName: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.palette.textPrimary,
  },
  scenarioTitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.textSecondary,
    marginTop: 1,
  },
  endBtn: {
    width: 48,
    height: 32,
    borderRadius: 10,
    backgroundColor: Colors.palette.danger + "22",
    borderWidth: 1,
    borderColor: Colors.palette.danger + "44",
    alignItems: "center",
    justifyContent: "center",
  },
  endBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.danger,
  },
  metaBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.palette.indigo + "18",
    borderWidth: 1,
    borderColor: Colors.palette.indigo + "33",
  },
  listContent: {
    paddingTop: 12,
    paddingBottom: 8,
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 4,
    borderTopWidth: 1,
    borderTopColor: Colors.palette.glassBorderStrong,
    backgroundColor: Colors.palette.glassSurface + "E8",
    gap: 12,
  },
  textInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    backgroundColor: Colors.palette.glassSurfaceStrong,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: Colors.palette.textPrimary,
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.palette.indigo,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.6,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 18,
    elevation: 8,
  },
  sendBtnDisabled: {
    backgroundColor: Colors.palette.glassSurfaceStrong,
  },
  loadingCard: {
    alignItems: "center",
    gap: 16,
    padding: 32,
  },
  thinkingDots: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 8,
  },
  thinkingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.palette.indigo,
  },
  loadingTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 24,
    color: Colors.palette.textPrimary,
    textAlign: "center",
  },
  loadingSubtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textSecondary,
    textAlign: "center",
  },
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.7)",
  },
  endModal: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.palette.glassSurface,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 32,
    paddingBottom: 48,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: -12 },
    shadowRadius: 36,
    elevation: 16,
    gap: 16,
  },
  metaSheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    maxHeight: "78%",
    backgroundColor: Colors.palette.glassSurface,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 36,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    overflow: "hidden",
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: -8 },
    shadowRadius: 32,
    elevation: 12,
  },
  metaSheetHeader: {
    marginBottom: 12,
    gap: 4,
  },
  metaSheetTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 24,
    color: Colors.palette.textPrimary,
    textAlign: "center",
  },
  metaSheetSubtitle: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.indigoLight,
    textAlign: "center",
  },
  metaSheetScroll: {
    flexGrow: 0,
  },
  glassCard: {
    backgroundColor: `${Colors.palette.glassSurface}D8`,
    borderColor: Colors.palette.glassBorder,
    borderWidth: 1,
    borderRadius: 22,
    padding: 18,
    marginBottom: 14,
    gap: 12,
    overflow: "hidden",
  },
  pillRow: {
    flexDirection: "row",
    gap: 8,
  },
  miniPill: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    backgroundColor: Colors.palette.glassSurfaceStrong,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  miniPillLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: Colors.palette.textSecondary,
  },
  miniPillValue: {
    marginTop: 2,
    fontFamily: "Inter_700Bold",
    fontSize: 13,
    color: Colors.palette.textPrimary,
  },
  lockedPreviewBackdrop: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.25,
    borderRadius: 18,
  },
  lockedPreviewHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  lockedPreviewTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 15,
    color: Colors.palette.gold,
  },
  lockedPreviewReason: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textPrimary,
    marginBottom: 10,
  },
  lockedPreviewBlurBadge: {
    borderRadius: 12,
    backgroundColor: Colors.palette.glassSurface + "28",
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder + "38",
    padding: 10,
    gap: 6,
    marginBottom: 12,
  },
  lockedPreviewSampleLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    color: Colors.palette.textPrimary,
  },
  lockedPreviewInsight: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textPrimary,
    lineHeight: 18,
  },
  unlockBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.palette.gold,
    borderRadius: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: Colors.palette.gold + "72",
  },
  unlockBtnText: {
    fontFamily: "Inter_700Bold",
    fontSize: 13,
    color: Colors.palette.cosmicDepth,
  },
  metaCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    padding: 18,
    marginBottom: 14,
    gap: 12,
  },
  metaCardTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: Colors.palette.textPrimary,
  },
  metaRow: {
    gap: 6,
  },
  metaRowHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  metaKey: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textSecondary,
  },
  metaValue: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.palette.textPrimary,
  },
  metaBarTrack: {
    height: 8,
    borderRadius: 999,
    overflow: "hidden",
    backgroundColor: Colors.palette.glassSurfaceStrong,
  },
  metaBarFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: Colors.palette.indigo,
  },
  metaEmptyCard: {
    backgroundColor: Colors.palette.glassSurface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.palette.glassBorder,
    padding: 16,
    marginBottom: 12,
  },
  metaEmptyText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 20,
    color: Colors.palette.textSecondary,
    textAlign: "center",
  },
  topicWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  topicChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Colors.palette.indigo + "18",
    borderWidth: 1,
    borderColor: Colors.palette.indigo + "28",
  },
  topicChipText: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textPrimary,
  },
  timelineRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  timelineType: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textPrimary,
  },
  timelineTime: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.palette.textMuted,
  },
  timelineLockedCard: {
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: `${Colors.palette.glassBorder}66`,
    marginBottom: 10,
    gap: 6,
  },
  timelinePreviewHint: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: Colors.palette.warning,
  },
  timelinePreviewMessage: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textSecondary,
    lineHeight: 18,
  },
  endModalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.palette.glassBorder,
    alignSelf: "center",
    marginBottom: 8,
  },
  endModalTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 22,
    color: Colors.palette.textPrimary,
    textAlign: "center",
  },
  endModalBody: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.palette.textSecondary,
    textAlign: "center",
    lineHeight: 21,
  },
  endConfirmBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.palette.indigo,
    borderRadius: 18,
    paddingVertical: 18,
    marginTop: 6,
    shadowColor: Colors.palette.indigo,
    shadowOpacity: 0.45,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 20,
    elevation: 8,
  },
  endConfirmText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.palette.textPrimary,
  },
  cancelBtn: {
    alignItems: "center",
    paddingVertical: 12,
  },
  cancelText: {
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    color: Colors.palette.textSecondary,
  },
});
