import { useEffect, useMemo, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { ScoreRing } from "@/components/ScoreRing";
import { Button } from "@/components/ui/button";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/utils";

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

export default function FeedbackPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const [feedback, setFeedback] = useState<ViewFeedback | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [persisting, setPersisting] = useState(false);
  const [timeline, setTimeline] = useState<
    { role: string; content: string; meta?: any }[]
  >([]);

  const state = location.state as {
    scenarioId?: string;
    messages?: { role: string; content: string }[];
    sessionId?: string;
    metaTimeline?: Array<{
      responseType?: string;
      time: number;
      state?: Record<string, number>;
      topics?: unknown[];
    }>;
  } | null;

  const hasRequiredState = !!(state?.scenarioId && state?.messages);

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
        const res = await fetch("/api/mirror-play/feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scenarioId: state!.scenarioId,
            messages: state!.messages,
            sessionId: state!.sessionId,
          }),
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data: ApiFeedback = await res.json();
        const breakdown: Record<BreakdownKey, number> = {
          ...defaultBreakdown,
          ...Object.fromEntries(
            Object.entries(data.breakdown ?? {}).map(([k, v]) => [
              k,
              typeof v === "number"
                ? Math.max(0, Math.min(100, Math.round(v)))
                : 50,
            ])
          ),
        } as Record<BreakdownKey, number>;

        const viewFeedback: ViewFeedback = {
          overall:
            typeof data.overall === "number"
              ? Math.max(0, Math.min(100, Math.round(data.overall)))
              : Math.round(
                  Object.values(breakdown).reduce((a, b) => a + b, 0) /
                    Object.values(breakdown).length
                ),
          breakdown,
          strengths: (data.feedback ?? [])
            .filter((f) => f.type === "positive" && f.message)
            .map((f) => f.message),
          improvements: (data.feedback ?? [])
            .filter((f) => f.type === "improvement" && f.message)
            .map((f) => f.message),
          suggestions: (data.suggestions ?? [])
            .map((s) => s.improved || s.original || "")
            .filter(Boolean),
          summary: data.summary ?? "Session analyzed.",
          focusTip: data.focusTip,
        };

        setFeedback(viewFeedback);

        if (state?.messages) {
          const meta = state.metaTimeline ?? [];
          let aiIndex = 0;
          const merged = state.messages.map((m) => {
            if (m.role === "assistant") {
              const metaEntry = meta[aiIndex] ?? null;
              aiIndex += 1;
              return { ...m, meta: metaEntry };
            }
            return m;
          });
          setTimeline(merged);
        }

        // Persist the completed session so gamification/state is updated.
        setPersisting(true);
        await fetch("/api/mirror-play/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scenarioId: state!.scenarioId,
            messages: state!.messages,
            feedback: data,
            sessionId: state!.sessionId,
          }),
        }).catch((persistErr) => {
          console.warn("Failed to persist session (non-blocking):", persistErr);
        });
        setPersisting(false);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to generate feedback"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchFeedback();
  }, [defaultBreakdown, hasRequiredState, state]);

  if (!hasRequiredState) {
    return <Navigate to="/" replace />;
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="flex flex-col items-center justify-center gap-6 py-20">
          <div className="relative">
            <div className="w-16 h-16 border-2 border-primary/20 rounded-full" />
            <div className="absolute inset-0 w-16 h-16 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-foreground mb-1">
              Analyzing your conversation...
            </p>
            <p className="text-xs text-muted-foreground">
              Our AI is evaluating empathy, clarity, and effectiveness
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-8 text-center">
          <AlertCircle className="w-8 h-8 text-destructive mx-auto mb-3" />
          <p className="text-sm text-destructive mb-4">{error}</p>
          <Button variant="outline" onClick={() => navigate("/")}>
            Back to scenarios
          </Button>
        </div>
      </div>
    );
  }

  if (!feedback) return null;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      {/* Session timeline */}
      {timeline.length > 0 && (
        <div className="rounded-2xl border border-border/60 bg-card/80 p-5 mb-8">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Session replay</h3>
          </div>
          <div className="space-y-3 max-h-64 overflow-y-auto pr-2">
            {timeline.map((t, i) => (
              <div
                key={i}
                className={cn(
                  "rounded-xl border border-border/40 px-3 py-2",
                  t.role === "assistant" ? "bg-secondary/40" : "bg-background/40"
                )}
              >
                <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
                  <span>{t.role === "assistant" ? "Agent" : "You"}</span>
                  {t.meta?.responseType && (
                    <span className="px-2 py-0.5 rounded-full bg-card border border-border/60 text-[10px] text-foreground/80">
                      {t.meta.responseType}
                    </span>
                  )}
                </div>
                <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                  {t.content}
                </p>
                {t.meta?.state && (
                  <div className="grid grid-cols-2 gap-1 mt-2 text-[11px] text-muted-foreground">
                    {Object.entries(t.meta.state)
                      .slice(0, 4)
                      .map(([k, v]) => (
                        <span key={k}>
                          {k}:{" "}
                          <span className="text-foreground/80">
                            {Math.round(v as number)}
                          </span>
                        </span>
                      ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Header */}
      <div
        className="text-center mb-8"
        style={{ animation: "fadeInUp 0.5s ease-out" }}
      >
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 border border-primary/20 px-3 py-1.5 text-xs font-medium text-primary mb-4">
          <Sparkles className="w-3.5 h-3.5" />
          Session Complete
        </div>
        <h1 className="text-2xl font-bold text-foreground tracking-tight mb-2">
          Your Performance
        </h1>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          {feedback.summary}
        </p>
      </div>

      {/* Overall score + dimension rings */}
      <div
        className="rounded-2xl border border-border/60 bg-card/80 p-6 mb-6"
        style={{ animation: "fadeInUp 0.5s ease-out 0.1s both" }}
      >
        <div className="flex flex-col sm:flex-row items-center gap-8">
          {/* Big overall score */}
          <div className="shrink-0">
            <ScoreRing
              label="Overall"
              value={feedback.overall}
              color="#6366F1"
              size={120}
            />
            {feedback.focusTip && (
              <p className="text-xs text-muted-foreground mt-3 text-center max-w-[220px]">
                {feedback.focusTip}
              </p>
            )}
          </div>

          {/* Dimension scores */}
          <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-4 w-full">
            {(Object.entries(feedback.breakdown) as [BreakdownKey, number][]).map(
              ([key, value], i) => (
                <div
                  key={key}
                  style={{
                    animation: `fadeInUp 0.4s ease-out ${0.2 + i * 0.1}s both`,
                  }}
                >
                  <ScoreRing
                    label={
                      key === "emotionalControl"
                        ? "Emotional Control"
                        : key.charAt(0).toUpperCase() + key.slice(1)
                    }
                    value={value}
                    color={SCORE_COLORS[key]}
                    size={80}
                  />
                </div>
              )
            )}
          </div>
        </div>
      </div>

      {/* Strengths & Improvements */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        {/* Strengths */}
        <div
          className="rounded-2xl border border-border/60 bg-card/80 p-5"
          style={{ animation: "fadeInUp 0.5s ease-out 0.3s both" }}
        >
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Strengths</h3>
          </div>
          <ul className="space-y-2.5">
            {feedback.strengths.map((s, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span className="text-sm text-muted-foreground leading-relaxed">
                  {s}
                </span>
              </li>
            ))}
            {feedback.strengths.length === 0 && (
              <li className="text-sm text-muted-foreground">
                No specific strengths captured this time.
              </li>
            )}
          </ul>
        </div>

        {/* Improvements */}
        <div
          className="rounded-2xl border border-border/60 bg-card/80 p-5"
          style={{ animation: "fadeInUp 0.5s ease-out 0.4s both" }}
        >
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <AlertCircle className="w-4 h-4 text-amber-400" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">
              Areas to Improve
            </h3>
          </div>
          <ul className="space-y-2.5">
            {feedback.improvements.map((item, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <ArrowRight className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span className="text-sm text-muted-foreground leading-relaxed">
                  {item}
                </span>
              </li>
            ))}
            {feedback.improvements.length === 0 && (
              <li className="text-sm text-muted-foreground">
                No improvement notes captured this time.
              </li>
            )}
          </ul>
        </div>
      </div>

      {/* Suggested Responses */}
      {feedback.suggestions.length > 0 && (
        <div
          className="rounded-2xl border border-border/60 bg-card/80 p-5 mb-6"
          style={{ animation: "fadeInUp 0.5s ease-out 0.5s both" }}
        >
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-primary" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">
              Try Saying This Next Time
            </h3>
          </div>
          <div className="space-y-2">
            {feedback.suggestions.map((resp, i) => (
              <div
                key={i}
                className={cn(
                  "rounded-xl bg-secondary/50 border border-border/30 px-4 py-3",
                  "text-sm text-foreground/90 italic leading-relaxed"
                )}
              >
                &ldquo;{resp}&rdquo;
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <div
        className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2"
        style={{ animation: "fadeInUp 0.5s ease-out 0.6s both" }}
      >
        <Button
          onClick={() => navigate("/")}
          size="lg"
          className="w-full sm:w-auto"
        >
          <RotateCcw className="w-4 h-4" />
          Try Another Scenario
        </Button>
        <Button
          variant="outline"
          size="lg"
          onClick={() => navigate(`/session/${state.scenarioId}`)}
          className="w-full sm:w-auto"
        >
          Retry This Scenario
        </Button>
      </div>
      {persisting && (
        <p className="text-[11px] text-muted-foreground text-center mt-2">
          Saving session & updating progress...
        </p>
      )}

      {/* Animation keyframes */}
      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
