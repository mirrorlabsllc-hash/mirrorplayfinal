import { useState, useRef, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router";
import { useListScenarios } from "@workspace/api-client-react";
import type { ChatMessage } from "@workspace/api-client-react";
import { MessageBubble } from "@/components/MessageBubble";
import { TypingIndicator } from "@/components/TypingIndicator";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Send,
  Square,
  MessageSquare,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SsePayload {
  sessionId?: string;
  response?: string;
  updatedState?: unknown;
  updatedTopics?: unknown;
  meta?: { responseType?: string; error?: string };
}

export default function ChatPage() {
  const { scenarioId } = useParams<{ scenarioId: string }>();
  const navigate = useNavigate();
  const { data: scenarios } = useListScenarios();
  const scenarioList = Array.isArray(scenarios)
    ? scenarios
    : Array.isArray((scenarios as any)?.scenarios)
      ? (scenarios as any).scenarios
      : [];
  const scenario = scenarioList.find(
    (s) => s.id === scenarioId || (s as any).slug === scenarioId
  );
  const scenarioSlug = (scenario as any)?.slug ?? scenario?.id ?? scenarioId;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [streamingContent, setStreamingContent] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Show opening message when scenario loads
  useEffect(() => {
    if (scenario && messages.length === 0) {
      setMessages([
        { role: "assistant" as const, content: scenario.openingMessage },
      ]);
    }
  }, [scenario, messages.length]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingContent]);

  const sendMessage = useCallback(
    async (userMessage: string) => {
      if (!scenarioSlug || isStreaming) return;

      const newUserMsg: ChatMessage = {
        role: "user" as const,
        content: userMessage,
      };
      const updatedMessages = [...messages, newUserMsg];
      setMessages(updatedMessages);
      setInput("");
      setIsStreaming(true);
      setStreamingContent("");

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
          throw new Error(`HTTP ${response.status}`);
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error("No response body");

        const decoder = new TextDecoder();
        let buffer = "";
        let fullResponse = "";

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
              }

              if (payload.response) {
                fullResponse += payload.response;
                setStreamingContent(fullResponse);
              }
            } catch {
              // skip malformed SSE
            }
          }
        }

        // Finalize assistant message
        if (fullResponse) {
          setMessages((prev) => [
            ...prev,
            { role: "assistant" as const, content: fullResponse },
          ]);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant" as const,
              content:
                "Something went wrong. Please try again.",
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
    [scenarioId, messages, sessionId, isStreaming]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (trimmed) sendMessage(trimmed);
  };

  const handleEndSession = () => {
    navigate("/feedback", {
      state: {
        scenarioId: scenarioSlug,
        messages,
        sessionId,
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

  return (
    <div className="h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="shrink-0 border-b border-border/50 bg-background/80 backdrop-blur-md z-10">
        <div className="max-w-3xl mx-auto flex items-center justify-between h-14 px-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/")}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                <MessageSquare className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground leading-tight">
                  {scenario.persona}
                </p>
                <p className="text-[11px] text-muted-foreground leading-tight">
                  {scenario.name}
                </p>
              </div>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleEndSession}
            disabled={messages.length < 3}
            className="text-xs"
          >
            <Square className="w-3 h-3" />
            End Session
          </Button>
        </div>
      </header>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto py-6 space-y-1">
          {/* Scenario context badge */}
          <div className="flex justify-center px-4 mb-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-secondary/60 border border-border/40 px-3 py-1.5 text-xs text-muted-foreground">
              <MessageSquare className="w-3 h-3" />
              {scenario.name}
            </div>
          </div>

          {messages.map((msg, i) => (
            <MessageBubble key={i} role={msg.role} content={msg.content} />
          ))}

          {isStreaming && streamingContent && (
            <MessageBubble
              role="assistant"
              content={streamingContent}
              isStreaming
            />
          )}

          {isStreaming && !streamingContent && <TypingIndicator />}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input bar */}
      <div className="shrink-0 border-t border-border/50 bg-background/80 backdrop-blur-md">
        <form
          onSubmit={handleSubmit}
          className="max-w-3xl mx-auto flex items-center gap-2 px-4 py-3"
        >
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isStreaming ? "Waiting for response..." : "Type your response..."
            }
            disabled={isStreaming}
            autoFocus
            className={cn(
              "flex-1 h-11 rounded-xl border border-border bg-card px-4 text-sm text-foreground",
              "placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background",
              "disabled:opacity-50 disabled:cursor-not-allowed"
            )}
          />
          <Button
            type="submit"
            size="icon"
            disabled={isStreaming || !input.trim()}
            className="h-11 w-11 rounded-xl shrink-0"
          >
            <Send className="w-4 h-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}
