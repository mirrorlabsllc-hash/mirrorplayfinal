import { useEffect, useMemo, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { AlertCircle, ArrowRight, CheckCircle2, Lock, RotateCcw, Sparkles, TrendingUp } from "lucide-react";
import { ScoreRing } from "@/components/ScoreRing";
import { Button } from "@/components/ui/button";
import { useProfile } from "@/hooks/useProfile";
import { cn } from "@/lib/utils";
import { track, AnalyticsEvent } from "@/lib/analytics";

type BreakdownKey =
  | "clarity"
  | "emotionalControl"
  | "assertiveness"
  | "empathy"
  | "effectiveness";

type ApiFeedback = {
  overall?: number;
  breakdown?: Partial<Record<BreakdownKey, number>>;
  feedback?: { type: "positive" | "improvement"; message: string }[];
  suggestions?: { original?: string; improved?: string }[];
  summary?: string;
  focusTip?: string;
};

type TimelineMeta = {
  responseType?: string;
  time: number;
  state?: Record<string, number>;
  topics?: unknown[];
  toneBand?: string;
  latencyMs?: number;
};

type ViewFeedback = {
  overall: number;
  breakdown: Record<BreakdownKey, number>;
  strengths: string[];
  improvements: string[];
  suggestions: string[];
  summary: string;
  focusTip?: string;
};

const SCORE_COLORS: Record<BreakdownKey, string> = {
  clarity: "#10B981",
  emotionalControl: "#F59E0B",
  assertiveness: "#EC4899",
  empathy: "#6366F1",
  effectiveness: "#06B6D4",
};

function formatKey(value: string) {
  return value.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase());
}

function formatTopic(topic: unknown) {
  if (!topic) return "unknown";
  if (typeof topic === "string") return topic;
  if (typeof topic === "object" && topic !== null && "topic" in topic) {
    return String((topic as { topic?: unknown }).topic ?? "unknown");
  }
  return JSON.stringify(topic);
}

export default function FeedbackPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { data: profile } = useProfile();
  const isPremium = profile?.isPremium ?? false;

  const [feedback, setFeedback] = useState<ViewFeedback | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [persisting, setPersisting] = useState(false);
  const [timeline, setTimeline] = useState<Array<{ role: string; content: string; meta?: TimelineMeta | null }>>([]);

  const state = location.state as {
    scenarioId?: string;
    messages?: { role: string; content: string }[];
    sessionId?: string;
    metaTimeline?: TimelineMeta[];
  } | null;

  const hasRequiredState = Boolean(state?.scenarioId && state?.messages);

  const defaultBreakdown: Record<BreakdownKey, number> = useMemo(
    () => ({
      clarity: 50,
      emotionalControl: 50,
      assertiveness: 50,
      empathy: 50,
      effectiveness: 50,
    }),
    []
  );

  useEffect(() => {
    if (!hasRequiredState) return;

    const fetchFeedback = async () => {
      try {
        const response = await fetch("/api/mirror-play/feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scenarioId: state!.scenarioId,
            messages: state!.messages,
            sessionId: state!.sessionId,
          }),
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data: ApiFeedback = await response.json();
        const breakdown: Record<BreakdownKey, number> = {
          ...defaultBreakdown,
          ...Object.fromEntries(
            Object.entries(data.breakdown ?? {}).map(([key, value]) => [
              key,
              typeof value === "number" ? Math.max(0, Math.min(100, Math.round(value))) : 50,
            ])
          ),
        } as Record<BreakdownKey, number>;

        setFeedback({
          overall:
            typeof data.overall === "number"
              ? Math.max(0, Math.min(100, Math.round(data.overall)))
              : Math.round(
                  Object.values(breakdown).reduce((sum, value) => sum + value, 0) /
                    Object.values(breakdown).length
                ),
          breakdown,
          strengths: (data.feedback ?? [])
            .filter((item) => item.type === "positive" && item.message)
            .map((item) => item.message),
          improvements: (data.feedback ?? [])
            .filter((item) => item.type === "improvement" && item.message)
            .map((item) => item.message),
          suggestions: (data.suggestions ?? [])
            .map((item) => item.improved || item.original || "")
            .filter(Boolean),
          summary: data.summary ?? "Session analyzed.",
          focusTip: data.focusTip,
        });

        if (state?.messages) {
          const meta = state.metaTimeline ?? [];
          let assistantIndex = 0;
          setTimeline(
            state.messages.map((message) => {
              if (message.role === "assistant") {
                const metaEntry = meta[assistantIndex] ?? null;
                assistantIndex += 1;
                return { ...message, meta: metaEntry };
              }

              return { ...message, meta: null };
            })
          );
        }

        setPersisting(true);
        track(AnalyticsEvent.FEEDBACK_VIEWED, {
          scenarioId: state!.scenarioId,
          sessionId: state!.sessionId,
          overall: typeof data.overall === "number" ? Math.round(data.overall) : undefined,
          isPremium,
        });
        await fetch("/api/mirror-play/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scenarioId: state!.scenarioId,
            messages: state!.messages,
            feedback: data,
            sessionId: state!.sessionId,
          }),
        }).catch((persistError) => {
          console.warn("Failed to persist session (non-blocking):", persistError);
        });
        setPersisting(false);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Failed to generate feedback");
      } finally {
        setLoading(false);
      }
    };

    void fetchFeedback();
  }, [defaultBreakdown, hasRequiredState, state]);

  if (!hasRequiredState) {
    return <Navigate to="/" replace />;
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 sm:px-6">
        <div className="flex flex-col items-center justify-center gap-6 py-20">
          <div className="relative">
            <div className="w-16 h-16 border-2 border-primary/20 rounded-full" />
            <div className="absolute inset-0 w-16 h-16 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-foreground mb-1">Analyzing your conversation...</p>
            <p className="text-xs text-muted-foreground">The agent is scoring clarity, control, empathy, and effectiveness.</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 sm:px-6">
        <div className="rounded-[24px] border border-destructive/20 bg-destructive/5 p-8 text-center">
          <AlertCircle className="w-8 h-8 text-destructive mx-auto mb-3" />
          <p className="text-sm text-destructive mb-4">{error}</p>
          <Button variant="outline" onClick={() => navigate("/")}>Back to scenarios</Button>
        </div>
      </div>
    );
  }

  if (!feedback) return null;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:px-6">
      {timeline.length > 0 && (
        <div className="mb-8 overflow-hidden rounded-[28px] border border-white/8 bg-[linear-gradient(180deg,rgba(16,19,34,0.98),rgba(8,10,18,0.92))] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.26)]">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/24 bg-primary/10 px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-primary">
                <Sparkles className="w-3.5 h-3.5" />
                Session replay
              </div>
              <h3 className="mt-3 text-lg font-semibold text-white">Timeline with meta context</h3>
            </div>
            <div className="text-xs text-slate-400">{timeline.length} moments captured</div>
          </div>
          <div className="space-y-3 max-h-[28rem] overflow-y-auto pr-1">
            {timeline.map((entry, index) => (
              <div
                key={`${entry.role}-${index}`}
                className={cn(
                  "rounded-[22px] border px-4 py-4",
                  entry.role === "assistant"
                    ? "border-primary/14 bg-primary/8"
                    : "border-white/8 bg-white/[0.03]"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] uppercase tracking-[0.18em] text-slate-500">
                  <span>{entry.role === "assistant" ? "Mirror agent" : "You"}</span>
                  {entry.meta?.responseType && (
                    <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2.5 py-1 text-cyan-200">
                      {entry.meta.responseType}
                    </span>
                  )}
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-100">{entry.content}</p>
                {entry.meta && (
                  <div className="mt-4 grid gap-3 rounded-[18px] border border-white/8 bg-slate-950/35 p-3 md:grid-cols-[1.3fr_0.9fr]">
                    <div>
                      <div className="flex flex-wrap gap-2">
                        {entry.meta.toneBand && (
                          <span className="rounded-full border border-white/10 bg-white/6 px-3 py-1 text-xs text-slate-300">
                            Tone: {entry.meta.toneBand}
                          </span>
                        )}
                        {typeof entry.meta.latencyMs === "number" && (
                          <span className="rounded-full border border-white/10 bg-white/6 px-3 py-1 text-xs text-slate-300">
                            {entry.meta.latencyMs} ms
                          </span>
                        )}
                        {(entry.meta.topics ?? []).slice(0, 4).map((topic, topicIndex) => (
                          <span key={`${formatTopic(topic)}-${topicIndex}`} className="rounded-full border border-white/10 bg-white/6 px-3 py-1 text-xs text-slate-300">
                            Topic: {formatTopic(topic)}
                          </span>
                        ))}
                      </div>
                    </div>
                    {entry.meta.state && (
                      <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400">
                        {Object.entries(entry.meta.state)
                          .slice(0, 6)
                          .map(([key, value]) => (
                            <div key={key} className="rounded-xl border border-white/8 bg-white/5 px-2 py-1.5">
                              <span className="block text-slate-500">{formatKey(key)}</span>
                              <span className="font-semibold text-white">{Math.round(value)}</span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="text-center mb-8" style={{ animation: "fadeInUp 0.5s ease-out" }}>
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 border border-primary/20 px-3 py-1.5 text-xs font-medium text-primary mb-4">
          <Sparkles className="w-3.5 h-3.5" />
          Session Complete
        </div>
        <h1 className="text-2xl font-bold text-foreground tracking-tight mb-2">Your Performance</h1>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">{feedback.summary}</p>
      </div>

      <div className="rounded-[28px] border border-white/8 bg-[linear-gradient(180deg,rgba(16,19,34,0.98),rgba(8,10,18,0.92))] p-6 mb-6 shadow-[0_24px_80px_rgba(0,0,0,0.24)]" style={{ animation: "fadeInUp 0.5s ease-out 0.1s both" }}>
        <div className="flex flex-col sm:flex-row items-center gap-8">
          <div className="shrink-0">
            <ScoreRing label="Overall" value={feedback.overall} color="#6366F1" size={120} />
            {feedback.focusTip && (
              <p className="text-xs text-muted-foreground mt-3 text-center max-w-[220px]">{feedback.focusTip}</p>
            )}
          </div>

          {isPremium ? (
            <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-4 w-full">
              {(Object.entries(feedback.breakdown) as [BreakdownKey, number][]).map(([key, value], index) => (
                <div key={key} style={{ animation: `fadeInUp 0.4s ease-out ${0.2 + index * 0.1}s both` }}>
                  <ScoreRing
                    label={key === "emotionalControl" ? "Emotional Control" : key.charAt(0).toUpperCase() + key.slice(1)}
                    value={value}
                    color={SCORE_COLORS[key]}
                    size={80}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex-1 text-center sm:text-left">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-amber-400/8 px-3 py-1.5 text-xs font-semibold text-amber-300 mb-3">
                <Lock className="h-3.5 w-3.5" />
                Full breakdown locked
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                You had {Math.max(1, feedback.improvements.length + feedback.strengths.length)} key moments that changed the outcome.
              </p>
              <button
                type="button"
                onClick={() => {
                  track(AnalyticsEvent.PAYWALL_VIEWED, { source: "feedback" });
                  navigate("/pricing", { state: { source: "feedback" } });
                }}
                className="mt-3 inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-semibold transition-all duration-300 hover:shadow-[0_8px_32px_rgba(208,196,160,0.18)]"
                style={{
                  background: "linear-gradient(135deg, #d4c9a8, #b0a8a0)",
                  color: "#2B2B2B",
                }}
              >
                Unlock to see them
              </button>
            </div>
          )}
        </div>
      </div>

      {isPremium && (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="rounded-[24px] border border-white/8 bg-white/[0.03] p-5" style={{ animation: "fadeInUp 0.5s ease-out 0.3s both" }}>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Strengths</h3>
          </div>
          <ul className="space-y-2.5">
            {feedback.strengths.map((strength, index) => (
              <li key={index} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span className="text-sm text-muted-foreground leading-relaxed">{strength}</span>
              </li>
            ))}
            {feedback.strengths.length === 0 && (
              <li className="text-sm text-muted-foreground">No specific strengths captured this time.</li>
            )}
          </ul>
        </div>

        <div className="rounded-[24px] border border-white/8 bg-white/[0.03] p-5" style={{ animation: "fadeInUp 0.5s ease-out 0.4s both" }}>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <AlertCircle className="w-4 h-4 text-amber-400" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Areas to Improve</h3>
          </div>
          <ul className="space-y-2.5">
            {feedback.improvements.map((item, index) => (
              <li key={index} className="flex items-start gap-2.5">
                <ArrowRight className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span className="text-sm text-muted-foreground leading-relaxed">{item}</span>
              </li>
            ))}
            {feedback.improvements.length === 0 && (
              <li className="text-sm text-muted-foreground">No improvement notes captured this time.</li>
            )}
          </ul>
        </div>
      </div>
      )}

      {isPremium && feedback.suggestions.length > 0 && (
        <div className="rounded-[24px] border border-white/8 bg-white/[0.03] p-5 mb-6" style={{ animation: "fadeInUp 0.5s ease-out 0.5s both" }}>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-primary" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Try Saying This Next Time</h3>
          </div>
          <div className="space-y-2">
            {feedback.suggestions.map((response, index) => (
              <div key={index} className="rounded-xl bg-secondary/50 border border-border/30 px-4 py-3 text-sm text-foreground/90 italic leading-relaxed">
                "{response}"
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2" style={{ animation: "fadeInUp 0.5s ease-out 0.6s both" }}>
        <Button onClick={() => navigate("/")} size="lg" className="w-full sm:w-auto">
          <RotateCcw className="w-4 h-4" />
          Try Another Scenario
        </Button>
        <Button variant="outline" size="lg" onClick={() => navigate(`/session/${state!.scenarioId}`)} className="w-full sm:w-auto">
          Retry This Scenario
        </Button>
      </div>
      {persisting && <p className="text-[11px] text-muted-foreground text-center mt-2">Saving session and updating progress...</p>}

      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
