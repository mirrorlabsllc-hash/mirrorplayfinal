import React, { useEffect, useRef, useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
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
import type { ChatMessage, Scenario } from "@/lib/types";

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
            } else if (parsed.content || parsed.response) {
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
    </View>
  );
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
