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
import { loadScenarioForSession } from "@/lib/first-practice-flow";
import EmotionMeter from "@/components/EmotionMeter";
import ConversationPulseCard from "@/components/ConversationPulseCard";
import { getSafetyScore, getTensionScore, getReceptivityScore, getToneBucket, getTrend } from "@/lib/emotion-ui";
import { getPulseSummary, getCoachingHint } from "@/lib/emotion-copy";
import type {
  ChatMessage,
  LiveMetaPreview,
  ConversationStateSnapshot,
  MetaDisabledReason,
  Scenario,
  TurnMeta,
  BehaviorAnalysis,
} from "@/lib/types";

let msgCounter = 0;
function uid(): string {
  msgCounter++;
  return `msg-${Date.now()}-${msgCounter}-${Math.random().toString(36).substr(2, 9)}`;
}

const CHAT_STREAM_TIMEOUT_MS = 5000;
const CHAT_TIMEOUT_FALLBACK_MESSAGE = "Response timed out. Please try again.";

const isString = (value: unknown): value is string => typeof value === "string";
const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function isBehaviorSignal(value: unknown): value is { category: string; score: number } {
  return (
    isRecord(value) &&
    typeof value.category === "string" &&
    typeof value.score === "number"
  );
}

function isBehaviorMatch(
  value: unknown,
): value is { category: string; phrase: string; score: number; weight?: number; ruleLabel?: string; label?: string } {
  return (
    isRecord(value) &&
    typeof value.category === "string" &&
    typeof value.phrase === "string" &&
    typeof value.score === "number"
  );
}

function isBehaviorMatchLike(
  value: unknown,
): value is {
  category: string;
  phrase: string;
  weight: number;
  label?: string;
} {
  return (
    isRecord(value) &&
    typeof value.category === "string" &&
    typeof value.phrase === "string" &&
    typeof value.weight === "number"
  );
}

function isRewriteSuggestion(value: unknown): value is {
  behaviorCategory: string;
  improved: string;
  purpose: string;
  originalSnippet?: string;
} {
  return (
    isRecord(value) &&
    typeof value.behaviorCategory === "string" &&
    typeof value.improved === "string" &&
    typeof value.purpose === "string"
  );
}

function isAdaptiveReadiness(value: unknown): value is {
  tendencyTowardBlame: number;
  tendencyTowardShutdown: number;
  tendencyTowardRespectfulRepair: number;
  tendencyTowardOverExplaining: number;
  tendencyTowardEscalationUnderPressure: number;
} {
  return (
    isRecord(value) &&
    typeof value.tendencyTowardBlame === "number" &&
    typeof value.tendencyTowardShutdown === "number" &&
    typeof value.tendencyTowardRespectfulRepair === "number" &&
    typeof value.tendencyTowardOverExplaining === "number" &&
    typeof value.tendencyTowardEscalationUnderPressure === "number"
  );
}

function parseBehaviorAnalysis(value: unknown): BehaviorAnalysis | undefined {
  if (!isRecord(value)) return undefined;

  const rawTopPositive = Array.isArray(value.topPositive) ? value.topPositive : [];
  const rawTopNegative = Array.isArray(value.topNegative) ? value.topNegative : [];

  const topPositive = rawTopPositive.filter(isBehaviorSignal).slice(0, 4).map((entry) => ({
    category: entry.category,
    score: entry.score,
  }));
  const topNegative = rawTopNegative.filter(isBehaviorSignal).slice(0, 4).map((entry) => ({
    category: entry.category,
    score: entry.score,
  }));
  const rawMatches = Array.isArray(value.matches) ? value.matches : [];
  const rawTriggers = Array.isArray(value.triggers) ? value.triggers : [];
  const rawMatchedSignals = Array.isArray(value.matchedSignals)
    ? value.matchedSignals
    : [];
  const rawPrimaryMatchedSignal = isRecord(value.primaryMatchedSignal)
    ? value.primaryMatchedSignal
    : undefined;
  const rawSecondaryMatchedSignals = Array.isArray(value.secondaryMatchedSignals)
    ? value.secondaryMatchedSignals
    : [];
  const matches = rawMatches.filter(isBehaviorMatchLike).slice(0, 8);
  const triggers = rawTriggers.filter(isBehaviorMatchLike).slice(0, 8);
  const matchedSignals = rawMatchedSignals.filter(isBehaviorMatch).slice(0, 8);
  const secondaryMatchedSignals = rawSecondaryMatchedSignals
    .filter(isBehaviorMatch)
    .slice(0, 4);
  const primaryMatchedSignal = isBehaviorMatch(rawPrimaryMatchedSignal)
    ? rawPrimaryMatchedSignal
    : undefined;
  const rawRewriteSuggestions = Array.isArray(value.rewriteSuggestions)
    ? value.rewriteSuggestions
    : [];
  const rewriteSuggestions = rawRewriteSuggestions
    .filter(isRewriteSuggestion)
    .slice(0, 4)
    .map((entry) => ({
      behaviorCategory: entry.behaviorCategory,
      improved: entry.improved,
      purpose: entry.purpose,
      ...(entry.originalSnippet ? { originalSnippet: entry.originalSnippet } : {}),
    }));
  const legacyRewriteSuggestions = rawRewriteSuggestions
    .filter((item): item is string => isString(item))
    .slice(0, 4)
    .map((text) => ({
      behaviorCategory: "unknown",
      improved: text,
      purpose: "Rewrite suggestion",
    }));

  const parsedRewriteSuggestions =
    rewriteSuggestions.length > 0 ? rewriteSuggestions : legacyRewriteSuggestions;
  const coaching = Array.isArray(value.coaching)
    ? value.coaching.filter((item): item is string => isString(item))
    : [];
  const adaptiveReadinessSignals = isAdaptiveReadiness(value.adaptiveReadinessSignals)
    ? value.adaptiveReadinessSignals
    : undefined;

  return {
    ...( "explanation" in value && isString((value as { explanation?: unknown }).explanation)
      ? { explanation: (value as { explanation: string }).explanation }
      : {}),
    topPositive,
    topNegative,
    matches,
    triggers,
    matchedSignals,
    primaryMatchedSignal,
    secondaryMatchedSignals,
    primaryIssue: isString(value.primaryIssue) ? value.primaryIssue : undefined,
    secondaryIssues: Array.isArray(value.secondaryIssues)
      ? value.secondaryIssues.filter((item): item is string => isString(item))
      : [],
    primaryBehavior: isString(value.primaryBehavior) ? value.primaryBehavior : undefined,
    secondaryBehaviors: Array.isArray(value.secondaryBehaviors)
      ? value.secondaryBehaviors.filter((item): item is string => isString(item))
      : [],
    secondaryDrivers: Array.isArray(value.secondaryDrivers)
      ? value.secondaryDrivers.filter((item): item is string => isString(item))
      : [],
    coaching,
    coachingHooks: Array.isArray(value.coachingHooks)
      ? value.coachingHooks.filter((item): item is string => isString(item))
      : [],
    adaptiveReadinessSignals,
    rewriteSuggestions: parsedRewriteSuggestions,
  };
}

export default function SessionScreen() {
  const { scenarioId, previousBreakdownJson } = useLocalSearchParams<{
    scenarioId: string;
    previousBreakdownJson?: string;
  }>();
  const insets = useSafeAreaInsets();
  const inputRef = useRef<TextInput>(null);
  const resolvedScenarioId = Array.isArray(scenarioId) ? scenarioId[0] : scenarioId;

  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isFirstPracticeScenario, setIsFirstPracticeScenario] = useState(false);
  const [inputText, setInputText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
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
  const chatAbortControllerRef = useRef<AbortController | null>(null);

  // Derive typing indicator from message status instead of separate boolean
  const showTyping = messages.some((m) => m.status === "typing");

  useEffect(() => {
    fetchScenario();
  }, [scenarioId]);

  async function fetchScenario() {
    try {
      const firstPractice = resolvedScenarioId ? await loadScenarioForSession(resolvedScenarioId) : null;
      if (firstPractice?.scenario) {
        setScenario(firstPractice.scenario);
        setIsFirstPracticeScenario(firstPractice.isFirstPractice);
        const openingMsg: ChatMessage = {
          id: uid(),
          role: "assistant",
          content: firstPractice.scenario.openingMessage,
        };
        setMessages([openingMsg]);
        return;
      }

      const found = resolvedScenarioId
        ? await loadScenarioById(resolvedScenarioId)
        : null;
      if (found) {
        setScenario(found);
        setIsFirstPracticeScenario(false);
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
    if (!text || isStreaming || !scenario || !resolvedScenarioId) return;

    setInputText("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const currentMessages = [...messages];
    const userMsg: ChatMessage = { id: uid(), role: "user", content: text, status: "sent" };
    const assistantId = uid();
    setMessages((prev) => [...prev, userMsg, { id: assistantId, role: "assistant", content: "", status: "typing" }]);
    setIsStreaming(true);
    setLiveResponseType(null);
    setLiveMetaLatencyMs(null);
    setLiveMetaEnabled(null);
    setLiveMetaDisabledReason(null);
    setLiveMetaPreview(null);
    let streamTimedOut = false;
    let streamTimeout: ReturnType<typeof setTimeout> | null = null;

    const clearStreamTimeout = () => {
      if (streamTimeout) {
        clearTimeout(streamTimeout);
        streamTimeout = null;
      }
    };

    try {
      if (chatAbortControllerRef.current) {
        chatAbortControllerRef.current.abort();
      }
      const controller = new AbortController();
      chatAbortControllerRef.current = controller;

      const baseUrl = getApiUrl();
      const resetStreamTimeout = () => {
        clearStreamTimeout();
        streamTimeout = setTimeout(() => {
          streamTimedOut = true;
          controller.abort();
        }, CHAT_STREAM_TIMEOUT_MS);
      };
      const chatHistory = [
        ...currentMessages.map((m) => ({ role: m.role, content: m.content })),
        { role: "user", content: text },
      ];

      resetStreamTimeout();
      const response = await fetch(`${baseUrl}api/mirror-play/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
          ...(await authHeaders()),
        },
        signal: controller.signal,
        body: JSON.stringify({
          scenarioId: resolvedScenarioId,
          messages: chatHistory,
          sessionId: chatSessionIdRef.current,
        }),
      });

      resetStreamTimeout();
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
        resetStreamTimeout();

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
              const behaviorAnalysis = parseBehaviorAnalysis(metaBlock.behaviorAnalysis);
              if (behaviorAnalysis) {
                setLiveMetaPreview((current) => ({
                  ...(current ?? {
                    toneBand: "steady",
                    topicCount: 0,
                    scoreBucket: "steady",
                    sampleInsight: "",
                  }),
                  behaviorAnalysis,
                }));
                currentTurnMeta = {
                  ...(currentTurnMeta ?? { time: Date.now() }),
                  behaviorAnalysis,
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
              const parsedPreview = parsed.metaPreview;
              setLiveMetaPreview({
                ...(parsedPreview as LiveMetaPreview),
                behaviorAnalysis: parseBehaviorAnalysis((parsedPreview as LiveMetaPreview).behaviorAnalysis),
              });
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

            const chunkContent =
              parsed.content ??
              parsed.response ??
              parsed.message ??
              parsed.text ??
              "";

            if (chunkContent) {
              fullContent += chunkContent;
              if (!assistantAdded) {
                assistantAdded = true;
              }
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantId
                    ? { ...msg, content: fullContent, status: undefined }
                    : msg,
                ),
              );
            }
          } catch {}
        }
      }

      clearStreamTimeout();

      if (!assistantAdded) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantId
              ? { ...msg, content: "Sorry, I didn't get a response. Please try again.", status: "error" }
              : msg,
          ),
        );
        assistantAdded = true;
      } else {
        // Mark the message as complete
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantId
              ? { ...msg, status: "complete" }
              : msg,
          ),
        );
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
      const isTimeoutError =
        streamTimedOut ||
        (error instanceof Error && error.name === "AbortError");
      const errContent =
        isTimeoutError
          ? CHAT_TIMEOUT_FALLBACK_MESSAGE
          : error instanceof Error && error.message
          ? error.message
          : "Sorry, something went wrong.";
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, content: errContent, status: isTimeoutError ? "timed_out" : "error" }
            : m,
        ),
      );
    } finally {
      clearStreamTimeout();
      setIsStreaming(false);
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
        body: JSON.stringify({ scenarioId: resolvedScenarioId, messages: chatMessages }),
      });

      if (!res.ok) throw new Error("Feedback failed");
      const feedback = await res.json();

      const saveRes = await fetch(`${baseUrl}api/mirror-play/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({
          scenarioId: resolvedScenarioId,
          messages: chatMessages,
          feedback,
          sessionId: chatSessionIdRef.current,
        }),
      });

      const saved = await saveRes.json();

      if (isFirstPracticeScenario) {
        router.replace({
          pathname: "/first-feedback",
          params: {
            scenarioId: resolvedScenarioId,
            scenarioName: scenario.title,
            feedbackJson: JSON.stringify(feedback),
          },
        });
        return;
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace({
        pathname: "/feedback",
        params: {
          sessionId: saved.id,
          scenarioId: resolvedScenarioId,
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
  
  const trust = liveState?.trust ?? 50;
  const warmth = liveState?.warmth ?? 50;
  const openness = liveState?.openness ?? 50;
  const defensiveness = liveState?.defensiveness ?? 50;
  const frustration = liveState?.frustration ?? 50;
  const pressure = liveState?.pressure ?? 50;

  const simulatedState = { trust, warmth, openness, defensiveness, frustration, pressure };
  const safetyScore = getSafetyScore(simulatedState);
  const tensionScore = getTensionScore(simulatedState);
  const resistanceScore = defensiveness;
  
  const toneBucket = getToneBucket(simulatedState);
  const pulseSummary = getPulseSummary(simulatedState);

  // Extract previous state for trending (simplified assuming last item in timeline that has state is previous)
  const previousState = metaTimeline.slice().reverse().find(t => t.state)?.state;
  
  const trustTrend = getTrend(trust, previousState?.trust);
  const warmthTrend = getTrend(warmth, previousState?.warmth);
  const opennessTrend = getTrend(openness, previousState?.openness);
  const defensivenessTrend = getTrend(defensiveness, previousState?.defensiveness);
  const frustrationTrend = getTrend(frustration, previousState?.frustration);
  const pressureTrend = getTrend(pressure, previousState?.pressure);

  const coachingHint = getCoachingHint(simulatedState, { trustTrend, warmthTrend });

  const latencyMetric = liveMetaLatencyMs == null ? "\u2014" : `${Math.round(liveMetaLatencyMs)}ms`;
  const hasPreview = Boolean(liveMetaPreview);

  if (loadingFeedback) {
    const AnalyzingIndicator = require("@/components/AnalyzingIndicator").default;
    return <AnalyzingIndicator />;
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
        <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
          {messages.length > 0 && <ConversationPulseCard toneBucket={toneBucket} summary={pulseSummary} hint={coachingHint} />}
        </View>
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
                    <Text style={styles.miniPillLabel}>Safety</Text>
                    <Text style={styles.miniPillValue}>{safetyScore}%</Text>
                  </View>
                  <View style={styles.miniPill}>
                    <Text style={styles.miniPillLabel}>Tension</Text>
                    <Text style={styles.miniPillValue}>{tensionScore}</Text>
                  </View>
                  <View style={styles.miniPill}>
                    <Text style={styles.miniPillLabel}>Resistance</Text>
                    <Text style={styles.miniPillValue}>{resistanceScore}</Text>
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
                  {liveMetaPreview?.behaviorAnalysis ? (
                    <View style={styles.lockedPreviewBlurBadge}>
                      <Text style={styles.lockedPreviewSampleLabel}>Behavior signals:</Text>
                      <Text style={styles.lockedPreviewInsight}>
                        {formatBehaviorAnalysisBrief(liveMetaPreview.behaviorAnalysis)}
                      </Text>
                    </View>
                  ) : null}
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
                      <EmotionMeter label="Trust" value={trust} trend={trustTrend} />
                      <EmotionMeter label="Warmth" value={warmth} trend={warmthTrend} />
                      <EmotionMeter label="Openness" value={openness} trend={opennessTrend} />
                      <EmotionMeter label="Defensiveness" value={defensiveness} trend={defensivenessTrend} />
                      <EmotionMeter label="Frustration" value={frustration} trend={frustrationTrend} />
                      <EmotionMeter label="Pressure" value={pressure} trend={pressureTrend} />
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

                  {liveMetaPreview?.behaviorAnalysis ? (
                    <View style={styles.glassCard}>
                      <Text style={styles.metaCardTitle}>Behavior signals</Text>
                      <View style={styles.behaviorSignalWrap}>
                        <Text style={styles.behaviorSignalText}>
                          {formatBehaviorAnalysisBrief(liveMetaPreview.behaviorAnalysis)}
                        </Text>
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
                            {item.metaPreview?.behaviorAnalysis ? (
                              <Text style={styles.timelineBehaviorText}>
                                {formatBehaviorAnalysisBrief(item.metaPreview.behaviorAnalysis)}
                              </Text>
                            ) : null}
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
                          {item.behaviorAnalysis ? (
                            <Text style={styles.timelineBehaviorText}>
                              {formatBehaviorAnalysisBrief(item.behaviorAnalysis)}
                            </Text>
                          ) : null}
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

function formatBehaviorCategory(value: string): string {
  return value
    .split("_")
    .map((chunk) => `${chunk[0]?.toUpperCase() ?? ""}${chunk.slice(1)}`)
    .join(" ");
}

function formatBehaviorAnalysisBrief(analysis?: BehaviorAnalysis): string {
  if (!analysis) return "";

  const lines: string[] = [];
  const primaryLabel = analysis.primaryIssue ?? analysis.primaryBehavior;
  const primary = primaryLabel
    ? `Primary issue: ${formatBehaviorCategory(analysis.primaryIssue ?? analysis.primaryBehavior ?? "mixed signals")}`
    : "Primary issue: mixed signals";
  lines.push(primary);

  const secondary = analysis.secondaryIssues?.length
    ? analysis.secondaryIssues
    : analysis.secondaryBehaviors;

  const secondaryLabel = secondary
    .slice(0, 2)
    .map(formatBehaviorCategory);
  if (secondaryLabel.length > 0) {
    lines.push(`Also detected: ${secondaryLabel.join(", ")}`);
  }

  if (analysis.explanation) {
    lines.push(analysis.explanation);
  }

  if (analysis.primaryMatchedSignal?.phrase) {
    lines.push(
      `Primary phrase: "${analysis.primaryMatchedSignal.phrase}" (${formatBehaviorCategory(
        analysis.primaryMatchedSignal.category,
      )})`,
    );
  } else if (analysis.triggers && analysis.triggers.length > 0) {
    const topTrigger = analysis.triggers
      .map((trigger) => trigger.phrase)
      .find((phrase) => phrase.length > 0);
    if (topTrigger) {
      lines.push(`Primary phrase: "${topTrigger}"`);
    }
  }

  if (analysis.triggers && analysis.triggers.length > 0) {
    const triggerPhrases = analysis.triggers
      .filter((trigger) => trigger.phrase.trim().length > 0)
      .map((trigger) => `"${trigger.phrase}"`)
      .slice(0, 3)
      .join(", ");
    if (triggerPhrases.length > 0) {
      lines.push(`Triggered phrases: ${triggerPhrases}`);
    }
  }

  if (analysis.rewriteSuggestions && analysis.rewriteSuggestions.length > 0) {
    const firstSuggestion = analysis.rewriteSuggestions[0];
    const replacement = firstSuggestion.improved
      ? `${firstSuggestion.behaviorCategory}: ${firstSuggestion.improved}`
      : `${firstSuggestion.behaviorCategory}`;
    lines.push(`Try instead: ${replacement}`);
  }

  if ((analysis.coaching?.length ?? 0) > 0) {
    lines.push(`Coaching: ${analysis.coaching!.slice(0, 2).join(" • ")}`);
  } else if (analysis.coachingHooks.length > 0) {
    lines.push(`Coaching: ${analysis.coachingHooks.slice(0, 2).join(" • ")}`);
  }

  return lines.join("\n");
}

function formatBehaviorSignalList(
  signals: Array<{ category: string; score: number }>,
  limit = 3,
): string {
  return signals
    .slice(0, limit)
    .map((signal) => `${formatBehaviorCategory(signal.category)} (${signal.score.toFixed(1)})`)
    .join(", ");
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
  behaviorSignalWrap: {
    gap: 8,
  },
  behaviorSignalText: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textSecondary,
    lineHeight: 18,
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
  timelineBehaviorText: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.palette.textSecondary,
    lineHeight: 18,
    marginTop: 6,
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
