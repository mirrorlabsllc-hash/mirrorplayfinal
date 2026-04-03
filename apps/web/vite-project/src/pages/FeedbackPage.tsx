import { useState, useEffect } from "react";
import { useLocation, useNavigate, Navigate } from "react-router";
import { ScoreRing } from "@/components/ScoreRing";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  RotateCcw,
  TrendingUp,
  AlertCircle,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface FeedbackScores {
  empathy: number;
  clarity: number;
  defensiveness: number;
  effectiveness: number;
}

interface FeedbackData {
  scores: FeedbackScores;
  strengths: string[];
  improvements: string[];
  suggestedResponses: string[];
  summary: string;
}

const SCORE_COLORS: Record<keyof FeedbackScores, string> = {
  empathy: "#6366F1",
  clarity: "#10B981",
  defensiveness: "#F59E0B",
  effectiveness: "#EC4899",
};

export default function FeedbackPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [feedback, setFeedback] = useState<FeedbackData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const state = location.state as {
    scenarioId?: string;
    messages?: { role: string; content: string }[];
    sessionId?: string;
  } | null;

  const hasRequiredState = !!(state?.scenarioId && state?.messages);

  useEffect(() => {
    if (!hasRequiredState) return;

    const fetchFeedback = async () => {
      try {
        const res = await fetch("/api/mirror-play/feedback", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            scenarioId: state!.scenarioId,
            messages: state!.messages,
            sessionId: state!.sessionId,
          }),
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();
        setFeedback(data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to generate feedback"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchFeedback();
  }, [hasRequiredState, state]);

  // Redirect back if no state
  if (!hasRequiredState) {
    return <Navigate to="/" replace />;
  }

  const overallScore = feedback
    ? Math.round(
        (feedback.scores.empathy +
          feedback.scores.clarity +
          (100 - feedback.scores.defensiveness) +
          feedback.scores.effectiveness) /
          4
      )
    : 0;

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
              value={overallScore}
              color="#6366F1"
              size={120}
            />
          </div>

          {/* Dimension scores */}
          <div className="flex-1 grid grid-cols-4 gap-4 w-full">
            {(
              Object.entries(feedback.scores) as [
                keyof FeedbackScores,
                number
              ][]
            ).map(([key, value], i) => (
              <div
                key={key}
                style={{ animation: `fadeInUp 0.4s ease-out ${0.2 + i * 0.1}s both` }}
              >
                <ScoreRing
                  label={key.charAt(0).toUpperCase() + key.slice(1)}
                  value={key === "defensiveness" ? 100 - value : value}
                  color={SCORE_COLORS[key]}
                  size={80}
                />
              </div>
            ))}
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
            <h3 className="text-sm font-semibold text-foreground">
              Strengths
            </h3>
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
          </ul>
        </div>
      </div>

      {/* Suggested Responses */}
      {feedback.suggestedResponses.length > 0 && (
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
            {feedback.suggestedResponses.map((resp, i) => (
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

      {/* Animation keyframes */}
      <style>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}
