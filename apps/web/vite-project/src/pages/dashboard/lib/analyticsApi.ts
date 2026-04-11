// ---------------------------------------------------------------------------
// Live-first experiment data. Uses backend analytics summary when available,
// then falls back to demo data so the dashboard always stays useful.
// ---------------------------------------------------------------------------

export interface VariantStats {
  views: number;
  clicks: number;
  purchases: number;
}

export type ExperimentData = Record<string, Record<string, VariantStats>>;

interface SummaryVariant {
  name: string;
  views: number;
  clicks: number;
  purchases: number;
  ctr: string;
  conversion: string;
}

interface SummaryExperiment {
  name: string;
  variants: SummaryVariant[];
}

export interface AnalyticsSummary {
  source: "memory" | "posthog";
  funnel: {
    views: number;
    clicks: number;
    purchases: number;
    conversion: string;
  };
  experiments: SummaryExperiment[];
  events: Array<{
    event: string;
    timestamp: string;
    props: Record<string, unknown>;
    userId?: string;
  }>;
}

export interface RolloutDecision {
  experiment: string;
  winnerVariant: string;
  loserVariant: string | null;
  status: "deployed";
  changedAt: string;
  changedBy: "dashboard";
}

export interface RolloutResult {
  ok: boolean;
  rollout: RolloutDecision;
}

export interface RolloutStateResponse {
  rollouts: RolloutDecision[];
}

function isRolloutDecision(value: unknown): value is RolloutDecision {
  if (!value || typeof value !== "object") return false;

  const candidate = value as {
    experiment?: unknown;
    winnerVariant?: unknown;
    status?: unknown;
  };

  return (
    typeof candidate.experiment === "string" &&
    typeof candidate.winnerVariant === "string" &&
    candidate.status === "deployed"
  );
}

export async function fetchRolloutDecisions(): Promise<RolloutDecision[]> {
  try {
    const response = await fetch("/api/analytics/rollout");
    if (!response.ok) {
      return [];
    }
    const json = (await response.json()) as RolloutStateResponse;
    return Array.isArray(json?.rollouts) ? json.rollouts : [];
  } catch {
    return [];
  }
}

export async function fetchRolloutDecision(experiment: string): Promise<RolloutDecision | null> {
  try {
    const response = await fetch(
      `/api/analytics/rollout?experiment=${encodeURIComponent(experiment)}`,
    );
    if (!response.ok) {
      return null;
    }
    const payload = (await response.json()) as unknown;
    return isRolloutDecision(payload) ? payload : null;
  } catch {
    return null;
  }
}

const demoData: ExperimentData = {
  paywall_headline: {
    A: { views: 120, clicks: 30, purchases: 10 },
    B: { views: 110, clicks: 50, purchases: 20 },
  },
  cta_text: {
    A: { views: 100, clicks: 25, purchases: 8 },
    B: { views: 100, clicks: 40, purchases: 18 },
  },
};

function summaryToExperimentData(summary: AnalyticsSummary): ExperimentData | null {
  if (!summary.experiments.length) return null;

  return Object.fromEntries(
    summary.experiments.map((experiment) => [
      experiment.name,
      Object.fromEntries(
        experiment.variants.map((variant) => [
          variant.name,
          {
            views: variant.views,
            clicks: variant.clicks,
            purchases: variant.purchases,
          },
        ]),
      ),
    ]),
  );
}

export async function fetchAnalyticsSummary(): Promise<AnalyticsSummary | null> {
  try {
    const response = await fetch("/api/analytics/summary");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as AnalyticsSummary;
  } catch {
    return null;
  }
}

export async function fetchExperimentData(): Promise<ExperimentData> {
  const summary = await fetchAnalyticsSummary();
  const liveData = summary ? summaryToExperimentData(summary) : null;
  return liveData ?? demoData;
}

export async function postExperimentRollout(
  experiment: string,
  winnerVariant: string,
  loserVariant?: string,
): Promise<RolloutResult | null> {
  try {
    const response = await fetch("/api/analytics/rollout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        experiment,
        winnerVariant,
        loserVariant,
      }),
    });

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as RolloutResult;
  } catch {
    return null;
  }
}
