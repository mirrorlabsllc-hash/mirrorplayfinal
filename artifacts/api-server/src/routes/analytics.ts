import { Router, type IRouter, type Request, type Response } from "express";
import {
  loadRolloutDecisions,
  loadRolloutDecision,
  saveRolloutDecision,
} from "../lib/rolloutStore";

// ---------------------------------------------------------------------------
// In-memory event store (FIFO, max 1000)
// ---------------------------------------------------------------------------

interface AnalyticsEvent {
  event: string;
  props: Record<string, unknown>;
  timestamp: string;
  userId?: string;
}

interface FunnelSummary {
  views: number;
  clicks: number;
  purchases: number;
  conversion: string;
}

interface ExperimentVariantSummary {
  name: string;
  views: number;
  clicks: number;
  purchases: number;
  ctr: string;
  conversion: string;
}

interface ExperimentSummary {
  name: string;
  variants: ExperimentVariantSummary[];
}

interface SummaryEvent {
  event: string;
  timestamp: string;
  props: Record<string, unknown>;
  userId?: string;
}

interface AnalyticsSummaryResponse {
  source: "memory" | "posthog";
  funnel: FunnelSummary;
  experiments: ExperimentSummary[];
  events: SummaryEvent[];
}

const MAX_EVENTS = 1000;
const events: AnalyticsEvent[] = [];

const DEFAULT_WINDOW_DAYS = 30;
const DEFAULT_POSTHOG_HOST = "https://us.posthog.com";

export function trackEvent(entry: AnalyticsEvent) {
  events.push(entry);
  if (events.length > MAX_EVENTS) {
    events.splice(0, events.length - MAX_EVENTS);
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatRate(numerator: number, denominator: number) {
  return denominator > 0 ? `${((numerator / denominator) * 100).toFixed(1)}%` : "0.0%";
}

function buildFunnelFromCounts(views: number, clicks: number, purchases: number): FunnelSummary {
  return {
    views,
    clicks,
    purchases,
    conversion: formatRate(purchases, views),
  };
}

function buildFunnel() {
  const views = events.filter((e) => e.event === "paywall_viewed").length;
  const clicks = events.filter((e) => e.event === "paywall_cta_clicked").length;
  const purchases = events.filter((e) => e.event === "purchase_success").length;

  return buildFunnelFromCounts(views, clicks, purchases);
}

function getStringProp(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  return typeof value === "string" && value.trim() ? value : undefined;
}

function normalizeRolloutRequestBody(body: unknown): {
  experiment?: string;
  winnerVariant?: string;
  loserVariant?: string;
} {
  if (!body || typeof body !== "object") return {};

  const payload = body as {
    experiment?: string;
    winnerVariant?: string;
    loserVariant?: string;
  };

  return {
    experiment: getStringProp(payload, "experiment"),
    winnerVariant:
      getStringProp(payload, "winnerVariant") ||
      getStringProp(payload, "winner"),
    loserVariant:
      getStringProp(payload, "loserVariant") ||
      getStringProp(payload, "loser"),
  };
}

function getStringQuery(query: unknown): string | undefined {
  return typeof query === "string" && query.trim() ? query.trim() : undefined;
}

function buildExperiments(): ExperimentSummary[] {
  const experiments = new Map<
    string,
    Map<string, { views: number; clicks: number; purchases: number }>
  >();

  for (const e of events) {
    const experiment = getStringProp(e.props, "experiment");
    const variant = getStringProp(e.props, "variant");
    if (!experiment || !variant) continue;

    if (!experiments.has(experiment)) {
      experiments.set(experiment, new Map());
    }

    const variantMap = experiments.get(experiment)!;
    if (!variantMap.has(variant)) {
      variantMap.set(variant, { views: 0, clicks: 0, purchases: 0 });
    }

    const entry = variantMap.get(variant)!;
    if (e.event === "paywall_viewed") entry.views++;
    if (e.event === "paywall_cta_clicked") entry.clicks++;
    if (e.event === "purchase_success") entry.purchases++;
  }

  return Array.from(experiments.entries()).map(([name, variants]) => ({
    name,
    variants: Array.from(variants.entries()).map(([variantName, stats]) => ({
      name: variantName,
      views: stats.views,
      clicks: stats.clicks,
      purchases: stats.purchases,
      ctr: formatRate(stats.clicks, stats.views),
      conversion: formatRate(stats.purchases, stats.views),
    })),
  }));
}

function buildMemorySummary(): AnalyticsSummaryResponse {
  return {
    source: "memory",
    funnel: buildFunnel(),
    experiments: buildExperiments(),
    events: events.slice(-20).reverse().map((entry) => ({
      event: entry.event,
      timestamp: entry.timestamp,
      props: entry.props,
      userId: entry.userId,
    })),
  };
}

function getPostHogConfig() {
  const apiKey = process.env["POSTHOG_API_KEY"] || process.env["POSTHOG_PERSONAL_API_KEY"];
  const projectId = process.env["POSTHOG_PROJECT_ID"];
  const host = process.env["POSTHOG_HOST"] || DEFAULT_POSTHOG_HOST;
  const daysRaw = Number(process.env["POSTHOG_EVENT_WINDOW_DAYS"] || DEFAULT_WINDOW_DAYS);
  const days = Number.isFinite(daysRaw) && daysRaw > 0 ? Math.min(daysRaw, 90) : DEFAULT_WINDOW_DAYS;

  if (!apiKey || !projectId) return null;

  return { apiKey, projectId, host: host.replace(/\/$/, ""), days };
}

function normalizePostHogRows<T extends Record<string, unknown>>(
  payload: unknown,
): T[] {
  if (!payload || typeof payload !== "object") return [];

  const response = payload as { results?: unknown; columns?: unknown };
  const results = Array.isArray(response.results) ? response.results : [];

  if (results.length === 0) return [];

  if (typeof results[0] === "object" && results[0] !== null && !Array.isArray(results[0])) {
    return results as T[];
  }

  const columns = Array.isArray(response.columns)
    ? response.columns.filter((column): column is string => typeof column === "string")
    : [];

  if (!columns.length) return [];

  return results
    .filter((row): row is unknown[] => Array.isArray(row))
    .map((row) =>
      Object.fromEntries(columns.map((column, index) => [column, row[index]])) as T,
    );
}

async function queryPostHog<T extends Record<string, unknown>>(query: string): Promise<T[]> {
  const config = getPostHogConfig();
  if (!config) throw new Error("PostHog not configured");

  const response = await fetch(`${config.host}/api/projects/${config.projectId}/query/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      query: {
        kind: "HogQLQuery",
        query,
      },
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`PostHog query failed (${response.status}): ${text || response.statusText}`);
  }

  const json = (await response.json()) as unknown;
  return normalizePostHogRows<T>(json);
}

async function buildPostHogSummary(): Promise<AnalyticsSummaryResponse> {
  const config = getPostHogConfig();
  if (!config) throw new Error("PostHog not configured");

  const funnelQuery = `
    SELECT
      countIf(event = 'paywall_viewed') AS views,
      countIf(event = 'paywall_cta_clicked') AS clicks,
      countIf(event = 'purchase_success') AS purchases
    FROM events
    WHERE event IN ('paywall_viewed', 'paywall_cta_clicked', 'purchase_success')
      AND timestamp >= now() - INTERVAL ${config.days} DAY
  `;

  const experimentQuery = `
    SELECT
      coalesce(nullIf(toString(properties.experiment), ''), 'unassigned') AS experiment,
      coalesce(nullIf(toString(properties.variant), ''), 'unknown') AS variant,
      countIf(event = 'paywall_viewed') AS views,
      countIf(event = 'paywall_cta_clicked') AS clicks,
      countIf(event = 'purchase_success') AS purchases
    FROM events
    WHERE event IN ('paywall_viewed', 'paywall_cta_clicked', 'purchase_success')
      AND timestamp >= now() - INTERVAL ${config.days} DAY
    GROUP BY experiment, variant
    HAVING experiment != 'unassigned' AND variant != 'unknown'
    ORDER BY experiment ASC, variant ASC
  `;

  const recentQuery = `
    SELECT
      event,
      timestamp,
      coalesce(nullIf(toString(properties.experiment), ''), '') AS experiment,
      coalesce(nullIf(toString(properties.variant), ''), '') AS variant,
      coalesce(nullIf(toString(properties.source), ''), '') AS source
    FROM events
    WHERE event IN (
      'paywall_viewed',
      'paywall_cta_clicked',
      'purchase_success',
      'purchase_failed',
      'meta_locked',
      'meta_triggered',
      'free_limit_hit',
      'feedback_viewed',
      'session_started',
      'session_completed'
    )
      AND timestamp >= now() - INTERVAL ${config.days} DAY
    ORDER BY timestamp DESC
    LIMIT 20
  `;

  const [funnelRows, experimentRows, recentRows] = await Promise.all([
    queryPostHog<{ views?: number | string; clicks?: number | string; purchases?: number | string }>(funnelQuery),
    queryPostHog<{
      experiment?: string;
      variant?: string;
      views?: number | string;
      clicks?: number | string;
      purchases?: number | string;
    }>(experimentQuery),
    queryPostHog<{
      event?: string;
      timestamp?: string;
      experiment?: string;
      variant?: string;
      source?: string;
    }>(recentQuery),
  ]);

  const funnelRow = funnelRows[0] ?? {};
  const views = Number(funnelRow.views ?? 0);
  const clicks = Number(funnelRow.clicks ?? 0);
  const purchases = Number(funnelRow.purchases ?? 0);

  const experimentMap = new Map<string, ExperimentVariantSummary[]>();
  for (const row of experimentRows) {
    const experiment = typeof row.experiment === "string" ? row.experiment : "unknown";
    const variant = typeof row.variant === "string" ? row.variant : "unknown";
    const variantSummary: ExperimentVariantSummary = {
      name: variant,
      views: Number(row.views ?? 0),
      clicks: Number(row.clicks ?? 0),
      purchases: Number(row.purchases ?? 0),
      ctr: formatRate(Number(row.clicks ?? 0), Number(row.views ?? 0)),
      conversion: formatRate(Number(row.purchases ?? 0), Number(row.views ?? 0)),
    };

    const variants = experimentMap.get(experiment) ?? [];
    variants.push(variantSummary);
    experimentMap.set(experiment, variants);
  }

  return {
    source: "posthog",
    funnel: buildFunnelFromCounts(views, clicks, purchases),
    experiments: Array.from(experimentMap.entries()).map(([name, variants]) => ({
      name,
      variants,
    })),
    events: recentRows.map((row) => ({
      event: typeof row.event === "string" ? row.event : "unknown",
      timestamp:
        typeof row.timestamp === "string" ? row.timestamp : new Date().toISOString(),
      props: {
        ...(row.experiment ? { experiment: row.experiment } : {}),
        ...(row.variant ? { variant: row.variant } : {}),
        ...(row.source ? { source: row.source } : {}),
      },
    })),
  };
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

const router: IRouter = Router();

// Receive events from the frontend track() function
router.post("/analytics/event", (req: Request, res: Response) => {
  const { event, props, userId } = req.body as {
    event?: string;
    props?: Record<string, unknown>;
    userId?: string;
  };

  if (!event || typeof event !== "string") {
    res.status(400).json({ error: "Missing or invalid 'event' field" });
    return;
  }

  trackEvent({
    event,
    props: props ?? {},
    timestamp: new Date().toISOString(),
    userId,
  });

  res.json({ ok: true });
});

// Dashboard summary endpoint
router.get("/analytics/summary", async (_req: Request, res: Response) => {
  try {
    const config = getPostHogConfig();
    if (config) {
      const summary = await buildPostHogSummary();
      res.json(summary);
      return;
    }
  } catch (error) {
    console.warn("[analytics] Falling back to memory store:", error);
  }

  res.json(buildMemorySummary());
});

// Read current rollout decisions
router.get("/analytics/rollout", async (req: Request, res: Response) => {
  const experiment = getStringQuery(req.query.experiment);

  if (experiment) {
    const rollout = await loadRolloutDecision(experiment);
    res.json(rollout);
    return;
  }

  const rollouts = await loadRolloutDecisions();
  res.json({
    rollouts,
  });
});

// Persist a rollout decision for an experiment
router.post("/analytics/rollout", async (req: Request, res: Response) => {
  const { experiment, winnerVariant, loserVariant } = normalizeRolloutRequestBody(req.body);
  if (!experiment || !winnerVariant) {
    res.status(400).json({
      ok: false,
      error: "Missing or invalid 'experiment'/'winnerVariant' in request body",
    });
    return;
  }

  const decision = await saveRolloutDecision(
    experiment,
    winnerVariant,
    loserVariant ?? null,
  );
  res.json({
    ok: true,
    rollout: decision,
  });
  trackEvent({
    event: "experiment_rollout",
    props: {
      experiment,
      winner_variant: winnerVariant,
      loser_variant: loserVariant,
      action: "ship_winner",
    source: "dashboard",
    },
    timestamp: decision.changedAt,
  });
});

export default router;
