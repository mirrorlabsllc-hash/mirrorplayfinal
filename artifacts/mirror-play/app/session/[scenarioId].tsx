import React, { useEffect, useRef, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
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
  ConversationStateSnapshot,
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
    setMessages((prev) => [...prev, userMsg]);
    setIsStreaming(true);
    setShowTyping(true);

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

            if (parsed.updatedState) {
              setLiveState(parsed.updatedState);
              currentTurnMeta = {
                ...(currentTurnMeta ?? { time: Date.now() }),
                state: parsed.updatedState,
              };
            }

            if (Array.isArray(parsed.updatedTopics)) {
              setLiveTopics(parsed.updatedTopics);
              currentTurnMeta = {
                ...(currentTurnMeta ?? { time: Date.now() }),
                topics: parsed.updatedTopics,
              };
            }

            if (parsed.meta?.responseType) {
              setLiveResponseType(parsed.meta.responseType);
              currentTurnMeta = {
                ...(currentTurnMeta ?? { time: Date.now() }),
                responseType: parsed.meta.responseType,
              };
            }

            if (parsed.content || parsed.response) {
              const chunk = parsed.content ?? parsed.response;
              fullContent += chunk;
              if (!assistantAdded) {
                setShowTyping(false);
                setMessages((prev) => [
                  ...prev,
                  { id: uid(), role: "assistant", content: fullContent },
                ]);
                assistantAdded = true;
              } else {
                setMessages((prev) => {
                  const updated = [...prev];
                  updated[updated.length - 1] = {
                    ...updated[updated.length - 1],
                    content: fullContent,
                  };
                  return updated;
                });
              }
            }
          } catch {}
        }
      }

      if (assistantAdded && currentTurnMeta) {
        setMetaTimeline((prev) => [...prev, currentTurnMeta as TurnMeta]);
      }
    } catch (error) {
      setShowTyping(false);
      setMessages((prev) => [
        ...prev,
        {
          id: uid(),
          role: "assistant",
          content:
            error instanceof Error && error.message
              ? error.message
              : "Sorry, something went wrong.",
        },
      ]);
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
            Generating personalized feedback…
          </Text>
        </View>
      </View>
    );
  }

  return (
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
            <Feather name="activity" size={15} color={Colors.palette.indigoLight} />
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
            placeholder="Say something…"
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
          <Pressable
            style={styles.modalOverlay}
            onPress={() => setEnding(false)}
          />
          <View style={styles.endModal}>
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
          <Pressable
            style={styles.modalOverlay}
            onPress={() => setShowMetaSheet(false)}
          />
          <View style={styles.metaSheet}>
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
              {liveState ? (
                <View style={styles.metaCard}>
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
                  <Text style={styles.metaEmptyText}>
                    Meta appears after the first response.
                  </Text>
                </View>
              )}

              {liveTopics.length > 0 ? (
                <View style={styles.metaCard}>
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

              {metaTimeline.length > 0 ? (
                <View style={styles.metaCard}>
                  <Text style={styles.metaCardTitle}>Recent turns</Text>
                  {metaTimeline
                    .slice(-4)
                    .reverse()
                    .map((item, index) => (
                      <View key={`${item.time}-${index}`} style={styles.timelineRow}>
                        <Text style={styles.timelineType}>
                          {item.responseType ?? "turn-complete"}
                        </Text>
                        <Text style={styles.timelineTime}>
                          {new Date(item.time).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </Text>
                      </View>
                    ))}
                </View>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.palette.surface,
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
    borderBottomWidth: 1,
    borderBottomColor: Colors.palette.slateBorder,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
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
    fontSize: 15,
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
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.palette.slateBorder,
    gap: 10,
  },
  textInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    backgroundColor: Colors.palette.slateCard,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: Colors.palette.textPrimary,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.palette.indigo,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: {
    backgroundColor: Colors.palette.slateBorder,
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
    fontSize: 20,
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
    backgroundColor: Colors.palette.slateCard,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    gap: 12,
  },
  metaSheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    maxHeight: "78%",
    backgroundColor: Colors.palette.slateCard,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
  },
  metaSheetHeader: {
    marginBottom: 12,
    gap: 4,
  },
  metaSheetTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 20,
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
  metaCard: {
    backgroundColor: Colors.palette.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
    padding: 14,
    marginBottom: 12,
    gap: 10,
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
    height: 6,
    borderRadius: 999,
    overflow: "hidden",
    backgroundColor: Colors.palette.slateBorder,
  },
  metaBarFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: Colors.palette.indigo,
  },
  metaEmptyCard: {
    backgroundColor: Colors.palette.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.palette.slateBorder,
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
  endModalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.palette.slateBorder,
    alignSelf: "center",
    marginBottom: 8,
  },
  endModalTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 20,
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
    borderRadius: 14,
    paddingVertical: 15,
    marginTop: 4,
  },
  endConfirmText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: "#FFFFFF",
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
