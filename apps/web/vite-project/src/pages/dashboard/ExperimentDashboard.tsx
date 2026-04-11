import { useCallback, useEffect, useState } from "react";
import {
  fetchAnalyticsSummary,
  fetchExperimentData,
  fetchRolloutDecisions,
  type AnalyticsSummary,
  type ExperimentData,
  type RolloutDecision,
  postExperimentRollout,
} from "./lib/analyticsApi";
import MetricCard from "./components/MetricCard";
import VariantTable from "./components/VariantTable";
import { FlaskConical, Radio, Trophy, TrendingUp } from "lucide-react";

type RolloutStatus = "idle" | "running" | "success" | "error";

interface WinnerSnapshot {
  experiment: string;
  winner: string;
  winnerRate: number;
  lift: number;
  loser: string | null;
}

interface RolloutState {
  status: RolloutStatus;
  message?: string;
}

const AUTO_ROLLOUT_ENABLED = true;
const AUTO_ROLLOUT_MIN_LIFT = 15;
const AUTO_ROLLOUT_MIN_VARIANT_VIEWS = 25;
const AUTO_ROLLOUT_MIN_TOTAL_VIEWS = 100;

export default function ExperimentDashboard() {
  const [data, setData] = useState<ExperimentData | null>(null);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [rolloutState, setRolloutState] = useState<Record<string, RolloutState>>({});
  const [activeRollouts, setActiveRollouts] = useState<Record<string, RolloutDecision>>({});

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [summaryData, experimentData, rollouts] = await Promise.all([
        fetchAnalyticsSummary(),
        fetchExperimentData(),
        fetchRolloutDecisions(),
      ]);

      if (!cancelled) {
        setSummary(summaryData);
        setData(experimentData);
        setActiveRollouts(
          Object.fromEntries(rollouts.map((rollout) => [rollout.experiment, rollout])),
        );
      }
    }

    void load();

    const interval = setInterval(() => {
      void load();
    }, 30_000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  const handleRollout = useCallback(
    async (experiment: string, winnerVariant: string, loserVariant?: string | null) => {
      const variants = data?.[experiment];
      if (!variants) {
        setRolloutState((prev) => ({
          ...prev,
          [experiment]: {
            status: "error",
            message: "Missing experiment data. Cannot deploy yet.",
          },
        }));
        return;
      }

      const totalViews = Object.values(variants).reduce((sum, variant) => sum + variant.views, 0);
      const hasEnoughVariantViews = Object.values(variants).every(
        (variant) => variant.views >= AUTO_ROLLOUT_MIN_VARIANT_VIEWS,
      );

      if (!hasEnoughVariantViews || totalViews < AUTO_ROLLOUT_MIN_TOTAL_VIEWS) {
        setRolloutState((prev) => ({
          ...prev,
          [experiment]: {
            status: "error",
            message: `Need at least ${AUTO_ROLLOUT_MIN_TOTAL_VIEWS} total views before rollout`,
          },
        }));
        return;
      }
      setRolloutState((prev) => ({
        ...prev,
        [experiment]: {
          status: "running",
          message: "Deploying winner...",
        },
      }));

      const result = await postExperimentRollout(
        experiment,
        winnerVariant,
        loserVariant ?? undefined,
      );

      if (!result) {
        setRolloutState((prev) => ({
          ...prev,
          [experiment]: {
            status: "error",
            message: "Rollout failed. Check backend route and try again.",
          },
        }));
        return;
      }

      setActiveRollouts((prev) => ({
        ...prev,
        [experiment]: result.rollout,
      }));

      setRolloutState((prev) => ({
        ...prev,
        [experiment]: {
          status: "success",
          message: `Shipped ${result.rollout.winnerVariant} (${result.rollout.loserVariant ?? "losers disabled"})`,
        },
      }));
    },
    [data],
  );

  if (!data) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground text-sm">
          Loading experiments...
        </div>
      </div>
    );
  }

  // ---------- Aggregate totals ----------
  let totalViews = 0;
  let totalClicks = 0;
  let totalPurchases = 0;

  Object.values(data).forEach((experiment) => {
    Object.values(experiment).forEach((variant) => {
      totalViews += variant.views;
      totalClicks += variant.clicks;
      totalPurchases += variant.purchases;
    });
  });

  const conversionRate = totalViews
    ? ((totalPurchases / totalViews) * 100).toFixed(1) + "%"
    : "0.0%";

  const clickRate = totalViews
    ? ((totalClicks / totalViews) * 100).toFixed(1) + "%"
    : "0.0%";

  // ---------- Data for recommendations ----------
  const funnel = {
    paywall_viewed: summary?.funnel?.views ?? totalViews,
    cta_clicked: summary?.funnel?.clicks ?? totalClicks,
    purchase_success: summary?.funnel?.purchases ?? totalPurchases,
  };

  const dropOff = {
    view_to_click:
      funnel.paywall_viewed > 0
        ? ((funnel.paywall_viewed - funnel.cta_clicked) / funnel.paywall_viewed) * 100
        : 0,
    click_to_purchase:
      funnel.cta_clicked > 0
        ? ((funnel.cta_clicked - funnel.purchase_success) / funnel.cta_clicked) * 100
        : 0,
  };

  const recommendation =
    dropOff.view_to_click > 50
      ? "Improve headline or CTA clarity"
      : dropOff.click_to_purchase > 50
        ? "Improve pricing or trust signals"
        : "Funnel is healthy — scale traffic";

  // ---------- Winner detection ----------
  const winners = Object.entries(data)
    .map(([expName, variants]) => {
      const entries = Object.entries(variants);
      if (!entries.length) return null;

      const clickRates = entries.map(([variant, stats]) => ({
        variant,
        clickRate: stats.views ? (stats.clicks / stats.views) * 100 : 0,
      }));

      if (
        clickRates.some((v) => v.variant === "A") &&
        clickRates.some((v) => v.variant === "B")
      ) {
        const aRate = clickRates.find((v) => v.variant === "A")?.clickRate ?? 0;
        const bRate = clickRates.find((v) => v.variant === "B")?.clickRate ?? 0;
        const winner = bRate > aRate ? "B" : "A";
        const loser = winner === "A" ? "B" : "A";
        const winnerRate = winner === "A" ? aRate : bRate;
        const loserRate = winner === "A" ? bRate : aRate;

        return {
          experiment: expName,
          winner,
          winnerRate,
          loser,
          lift:
            loserRate > 0 ? ((winnerRate - loserRate) / loserRate) * 100 : 0,
        } satisfies WinnerSnapshot;
      }

      const sorted = [...clickRates].sort((left, right) => right.clickRate - left.clickRate);
      const winner = sorted[0];
      const runnerUp = sorted[1] ?? null;
      if (!winner) return null;

      return {
        experiment: expName,
        winner: winner.variant,
        winnerRate: winner.clickRate,
        loser: runnerUp?.variant ?? null,
        lift:
          runnerUp && runnerUp.clickRate > 0
            ? ((winner.clickRate - runnerUp.clickRate) / runnerUp.clickRate) * 100
            : 0,
      } satisfies WinnerSnapshot;
    })
    .filter((winner): winner is WinnerSnapshot => winner !== null);

  const canAutoRollout = useCallback(
    (winner: WinnerSnapshot) => {
      const variants = data?.[winner.experiment];
      if (!variants) return false;

      const totalViews = Object.values(variants).reduce((sum, variant) => sum + variant.views, 0);
      const hasEnoughTraffic = Object.values(variants).every(
        (variant) => variant.views >= AUTO_ROLLOUT_MIN_VARIANT_VIEWS,
      );
      return hasEnoughTraffic && totalViews >= AUTO_ROLLOUT_MIN_TOTAL_VIEWS && winner.lift >= AUTO_ROLLOUT_MIN_LIFT;
    },
    [data],
  );

  useEffect(() => {
    if (!AUTO_ROLLOUT_ENABLED) return;
    if (!data) return;

    winners.forEach((winner) => {
      const currentRollout = activeRollouts[winner.experiment];
      if (currentRollout?.winnerVariant === winner.winner) return;
      const rolloutActionState = rolloutState[winner.experiment]?.status;
      if (rolloutActionState === "running" || rolloutActionState === "error") return;
      if (!canAutoRollout(winner)) return;
      void handleRollout(winner.experiment, winner.winner, winner.loser);
    });
  }, [data, winners, activeRollouts, canAutoRollout, handleRollout, rolloutState]);

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-8 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-10">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <FlaskConical className="w-6 h-6 text-primary" />
          Experiment Dashboard
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
          <p className="text-muted-foreground">
            Which version makes more money? Where are users dropping off?
          </p>
          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground">
            <Radio className="h-3.5 w-3.5 text-primary" />
            {summary?.source === "posthog" ? "Live PostHog" : "Demo fallback"}
          </span>
        </div>
      </div>

      {/* Winning Variant Banner */}
      {winners.length > 0 && (
        <section className="space-y-3">
          {winners.map((winner) => {
                const actionState = rolloutState[winner.experiment] ?? { status: "idle" };
                const currentRollout = activeRollouts[winner.experiment];
                const alreadyShipped = currentRollout?.winnerVariant === winner.winner;
                const canRollout = canAutoRollout(winner);
                const isManualDisabled =
                  actionState.status === "running" || alreadyShipped || !canRollout;

            return (
              <div key={winner.experiment} style={styles.winnerBanner}>
                <p className="text-sm font-semibold flex items-center gap-2">
                  <Trophy className="w-4 h-4" />
                  🚀 Winning Variant: {winner.winner} (+{winner.lift.toFixed(1)}% lift)
                </p>
                <p className="text-muted-foreground font-mono text-xs">
                  Experiment: {winner.experiment}
                </p>
                <p className="text-sm mt-1.5" style={{ opacity: 0.7 }}>
                  Ship this change and move to the next test.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="rounded-md bg-primary text-primary-foreground px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                    onClick={() =>
                      void handleRollout(winner.experiment, winner.winner, winner.loser)
                    }
                    disabled={isManualDisabled}
                  >
                    {actionState.status === "running"
                      ? "Auto-rollout in progress…"
                      : alreadyShipped
                        ? "Already shipping winner"
                        : "Ship winner + disable losers"}
                  </button>
                  {!canRollout && !alreadyShipped && (
                    <span className="text-xs text-amber-300">
                      Need at least {AUTO_ROLLOUT_MIN_TOTAL_VIEWS} views before rollout
                    </span>
                  )}
                  {currentRollout && (
                    <span className="text-xs text-muted-foreground">
                      Rollout mode: {currentRollout.winnerVariant}
                    </span>
                  )}
                  {actionState.message && (
                    <span
                      className={`text-xs ${
                        actionState.status === "success"
                          ? "text-emerald-400"
                          : "text-muted-foreground"
                      }`}
                    >
                      {actionState.message}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Top Metrics */}
      <div className="flex flex-col sm:flex-row gap-3">
        <MetricCard title="Total Views" value={totalViews} />
        <MetricCard title="Total Clicks" value={totalClicks} />
        <MetricCard title="Purchases" value={totalPurchases} />
        <MetricCard title="Click Rate" value={clickRate} />
        <MetricCard title="Conversion" value={conversionRate} highlight />
      </div>

      {/* Funnel Analysis */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-muted-foreground" />
          Funnel Drop-off
        </h2>
        <div style={styles.card}>
          <h3 className="text-base font-semibold">Drop-off Analysis</h3>
          <p className="text-sm">
            View → Click: {dropOff.view_to_click.toFixed(1)}% drop
          </p>
          <p className="text-sm">
            Click → Purchase: {dropOff.click_to_purchase.toFixed(1)}% drop
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <FunnelStep label="Views" value={funnel.paywall_viewed} color="text-blue-400" />
          <FunnelArrow dropOff={dropOff.view_to_click} />
          <FunnelStep label="Clicks" value={funnel.cta_clicked} color="text-amber-400" />
          <FunnelArrow dropOff={dropOff.click_to_purchase} />
          <FunnelStep
            label="Purchases"
            value={funnel.purchase_success}
            color="text-emerald-400"
          />
        </div>
      </section>

      <section style={styles.card}>
        <h2 className="text-base font-semibold">What to fix next</h2>
        <p className="text-sm">{recommendation}</p>
      </section>

      {/* Experiments */}
      <section className="space-y-6">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <FlaskConical className="w-5 h-5 text-muted-foreground" />
          Experiments
        </h2>
        {Object.entries(data).map(([name, exp]) => (
          <VariantTable key={name} name={name} data={exp} />
        ))}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Funnel helpers
// ---------------------------------------------------------------------------

function FunnelStep({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3 text-center min-w-[90px]">
      <p className="text-xs text-muted-foreground uppercase tracking-wider">{label}</p>
      <p className={`text-lg font-bold tabular-nums ${color}`}>{value}</p>
    </div>
  );
}

function FunnelArrow({ dropOff }: { dropOff: number }) {
  return (
    <div className="flex flex-col items-center gap-0.5 min-w-[56px]">
      <span className="text-muted-foreground/50 text-lg select-none">→</span>
      <span className="text-[10px] font-semibold tabular-nums text-amber-400/80">
        -{dropOff.toFixed(1)}%
      </span>
    </div>
  );
}

const styles = {
  winnerBanner: {
    border: "1px solid rgba(216,203,176,0.4)",
    background: "rgba(216,203,176,0.08)",
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
  },
  card: {
    border: "1px solid rgba(216,203,176,0.4)",
    background: "rgba(216,203,176,0.08)",
    padding: 16,
    borderRadius: 16,
  },
};
