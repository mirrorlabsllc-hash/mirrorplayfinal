import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate, useParams } from "react-router";
import { useListScenarios } from "@workspace/api-client-react";
import type { ChatMessage, Scenario } from "@workspace/api-client-react";
import { ArrowLeft, MessageSquare, Send, Square, TriangleAlert } from "lucide-react";
import { InlineMetaLock } from "@/components/InlineMetaLock";
import { MessageBubble } from "@/components/MessageBubble";
import { MetaPanel, type ConversationState, type MetaTimelineEntry } from "@/components/MetaPanel";
import { TypingIndicator } from "@/components/TypingIndicator";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { track, AnalyticsEvent } from "@/lib/analytics";

type TopicSnapshot = Array<unknown>;

type MetaPayload = {
  responseType?: string;
  error?: string;
  timestamp?: string;
  toneBand?: string;
  latencyMs?: number;
};

interface SsePayload {
  sessionId?: string;
  response?: string;
  updatedState?: ConversationState;
  updatedTopics?: TopicSnapshot;
  meta?: MetaPayload;
  metaEnabled?: boolean;
  metaDisabledReason?: string;
}

export default function ChatPage() {
  const { scenarioId } = useParams<{ scenarioId: string }>();
  const navigate = useNavigate();
  const { data: scenarios } = useListScenarios();
  const scenarioData = scenarios as Scenario[] | { scenarios?: Scenario[] } | undefined;
  const scenarioList: Scenario[] = Array.isArray(scenarioData)
    ? scenarioData
    : Array.isArray(scenarioData?.scenarios)
      ? scenarioData.scenarios
      : [];
  const scenario = scenarioList.find(
    (item) => item.id === scenarioId || (item as { slug?: string }).slug === scenarioId
  );
  const scenarioSlug = (scenario as { slug?: string } | undefined)?.slug ?? scenario?.id ?? scenarioId;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [streamingContent, setStreamingContent] = useState("");
  const [stateSnapshot, setStateSnapshot] = useState<ConversationState | null>(null);
  const [topicsSnapshot, setTopicsSnapshot] = useState<TopicSnapshot | null>(null);
  const [metaTimeline, setMetaTimeline] = useState<MetaTimelineEntry[]>([]);
  const [mobileMetaOpen, setMobileMetaOpen] = useState(false);
  const [metaGated, setMetaGated] = useState(false);
  const [sessionAlert, setSessionAlert] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const sessionTrackedRef = useRef(false);

  useEffect(() => {
    if (scenario && messages.length === 0) {
      setMessages([{ role: "assistant", content: scenario.openingMessage }]);
    }
  }, [scenario, messages.length]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingContent]);

  const sendMessage = useCallback(
    async (userMessage: string) => {
      if (!scenarioSlug || isStreaming) return;

      const newUserMessage: ChatMessage = { role: "user", content: userMessage };
      const updatedMessages = [...messages, newUserMessage];
      setMessages(updatedMessages);
      setInput("");
      setIsStreaming(true);
      setStreamingContent("");
      setSessionAlert(null);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response = await fetch("/api/mirror-play/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            scenarioId: scenarioSlug,
            messages: updatedMessages,
            ...(sessionId ? { sessionId } : {}),
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          if (response.status === 429) {
            const payload = (await response.json().catch(() => null)) as
              | { sessionsUsed?: number; sessionsLimit?: number }
              | null;
            setSessionAlert(
              payload?.sessionsLimit
                ? `Daily limit reached: ${payload.sessionsUsed ?? payload.sessionsLimit}/${payload.sessionsLimit} sessions used today.`
                : "Daily limit reached. Try again tomorrow or upgrade to Pro."
            );
            track(AnalyticsEvent.FREE_LIMIT_HIT, {
              scenarioId: scenarioSlug,
              sessionsUsed: payload?.sessionsUsed,
              sessionsLimit: payload?.sessionsLimit,
            });
            setMessages((previous) => previous.slice(0, -1));
            return;
          }

          throw new Error(`HTTP ${response.status}`);
        }

        const reader = response.body?.getReader();
        if (!reader) {
          throw new Error("No response body");
        }

        const decoder = new TextDecoder();
        let buffer = "";
        let fullResponse = "";
        let turnMeta: MetaTimelineEntry | null = null;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const data = line.slice(6).trim();

            if (data === "[DONE]") continue;

            try {
              const payload: SsePayload = JSON.parse(data);

              if (payload.sessionId && !sessionId) {
                setSessionId(payload.sessionId);
                if (!sessionTrackedRef.current) {
                  sessionTrackedRef.current = true;
                  track(AnalyticsEvent.SESSION_STARTED, {
                    scenarioId: scenarioSlug,
                    sessionId: payload.sessionId,
                  });
                }
              }

              if (payload.response) {
                fullResponse += payload.response;
                setStreamingContent(fullResponse);
              }

              if (payload.updatedState) {
                setStateSnapshot(payload.updatedState);
                turnMeta = {
                  ...(turnMeta ?? { time: Date.now() }),
                  state: payload.updatedState,
                };
                track(AnalyticsEvent.META_TRIGGERED, {
                  scenarioId: scenarioSlug,
                  sessionId,
                });
              }

              if (payload.updatedTopics) {
                setTopicsSnapshot(payload.updatedTopics);
                turnMeta = {
                  ...(turnMeta ?? { time: Date.now() }),
                  topics: payload.updatedTopics,
                };
              }

              if (payload.meta) {
                if (payload.meta.error) {
                  setSessionAlert(payload.meta.error);
                }
                turnMeta = {
                  ...(turnMeta ?? { time: Date.now() }),
                  responseType: payload.meta.responseType,
                  timestamp: payload.meta.timestamp,
                  toneBand: payload.meta.toneBand,
                  latencyMs: payload.meta.latencyMs,
                };
              }

              if (payload.metaEnabled === false) {
                setMetaGated(true);
                track(AnalyticsEvent.META_LOCKED, {
                  scenarioId: scenarioSlug,
                  sessionId,
                  reason: payload.metaDisabledReason,
                });
              }

            } catch {
              // Ignore malformed SSE chunks.
            }
          }
        }

        if (fullResponse) {
          setMessages((previous) => [...previous, { role: "assistant", content: fullResponse }]);
        }

        if (turnMeta) {
          setMetaTimeline((previous) => [
            ...previous,
            { ...turnMeta, time: turnMeta.time ?? Date.now() },
          ]);
        }
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          setSessionAlert("Something went wrong while talking to the agent.");
          setMessages((previous) => [
            ...previous,
            {
              role: "assistant",
              content: "Something went wrong. Please try again.",
            },
          ]);
        }
      } finally {
        setIsStreaming(false);
        setStreamingContent("");
        abortRef.current = null;
        inputRef.current?.focus();
      }
    },
    [scenarioSlug, messages, sessionId, isStreaming]
  );

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = input.trim();
    if (trimmed) {
      void sendMessage(trimmed);
    }
  };

  const handleEndSession = () => {
    track(AnalyticsEvent.SESSION_COMPLETED, {
      scenarioId: scenarioSlug,
      sessionId,
      messageCount: messages.length,
      metaGated,
    });
    navigate("/feedback", {
      state: {
        scenarioId: scenarioSlug,
        messages,
        sessionId,
        metaTimeline,
      },
    });
  };

  if (!scenario) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const latestMeta = metaTimeline.at(-1);

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(86,96,255,0.12),_transparent_30%),linear-gradient(180deg,_rgba(8,10,18,1),_rgba(4,6,12,1))] flex flex-col">
      <header className="shrink-0 border-b border-white/8 bg-background/70 backdrop-blur-xl z-10">
        <div className="max-w-[1280px] mx-auto flex items-center justify-between h-16 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/")}
              className="w-10 h-10 rounded-2xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-white/8 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-3 rounded-full border border-white/8 bg-white/5 px-3 py-2">
              <div className="w-9 h-9 rounded-full bg-primary/18 flex items-center justify-center shadow-[0_0_20px_rgba(90,95,255,0.24)]">
                <MessageSquare className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground leading-tight">{scenario.persona}</p>
                <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground leading-tight">
                  {scenario.name}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {latestMeta?.responseType && (
              <span className="hidden sm:inline-flex px-3 py-1.5 rounded-full text-[11px] uppercase tracking-[0.16em] bg-white/6 text-slate-300 border border-white/10">
                {latestMeta.responseType}
              </span>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={handleEndSession}
              disabled={messages.length < 3}
              className="text-xs border-white/10 bg-white/5 hover:bg-white/10 hover:text-white"
            >
              <Square className="w-3 h-3" />
              End Session
            </Button>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-hidden">
        <div className="mx-auto flex h-full max-w-[1280px] gap-4 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[28px] border border-white/8 bg-[linear-gradient(180deg,rgba(14,17,31,0.96),rgba(7,9,17,0.92))] shadow-[0_30px_120px_rgba(0,0,0,0.32)]">
            <div className="border-b border-white/8 px-4 py-3 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/6 px-3 py-1.5 text-xs text-slate-300">
                  <MessageSquare className="w-3 h-3 text-primary" />
                  {scenario.name}
                </div>
                {sessionAlert && (
                  <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-amber-300/20 bg-amber-300/10 px-3 py-1.5 text-xs text-amber-100">
                    <TriangleAlert className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{sessionAlert}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              <div className="mx-auto flex max-w-3xl flex-col gap-1 py-6 px-2 sm:px-4">
                {messages.map((message, index) => (
                  <MessageBubble key={`${message.role}-${index}`} role={message.role} content={message.content} />
                ))}

                {isStreaming && streamingContent && (
                  <MessageBubble role="assistant" content={streamingContent} isStreaming />
                )}

                {isStreaming && !streamingContent && <TypingIndicator />}

                {metaGated && !isStreaming && (
                  <InlineMetaLock
                    preview="You escalated tension here..."
                    onUnlock={() => {
                      track(AnalyticsEvent.PAYWALL_VIEWED, { source: "meta_lock" });
                      navigate("/pricing", { state: { source: "meta_lock" } });
                    }}
                    className="my-4"
                  />
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>

            <div className="shrink-0 border-t border-white/8 bg-background/60 backdrop-blur-xl">
              <form onSubmit={handleSubmit} className="mx-auto flex max-w-3xl items-end gap-2 px-4 py-4 sm:px-6">
                <div className="flex-1">
                  <label className="sr-only" htmlFor="chat-input">
                    Your response
                  </label>
                  <input
                    id="chat-input"
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    placeholder={isStreaming ? "Waiting for response..." : "Type your response..."}
                    disabled={isStreaming}
                    autoFocus
                    className={cn(
                      "h-12 w-full rounded-2xl border border-white/10 bg-white/6 px-4 text-sm text-foreground",
                      "placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background",
                      "disabled:opacity-50 disabled:cursor-not-allowed"
                    )}
                  />
                </div>
                <Button
                  type="submit"
                  size="icon"
                  disabled={isStreaming || !input.trim()}
                  className="h-12 w-12 rounded-2xl shrink-0"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </form>
            </div>
          </div>

          <MetaPanel
            stateSnapshot={stateSnapshot}
            topicsSnapshot={topicsSnapshot}
            metaTimeline={metaTimeline}
            mobileOpen={mobileMetaOpen}
            onMobileOpenChange={setMobileMetaOpen}
            metaGated={metaGated}
          />
        </div>
      </div>
    </div>
  );
}
