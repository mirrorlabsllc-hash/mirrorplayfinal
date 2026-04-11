import { useEffect, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Eye,
  MousePointerClick,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Funnel {
  views: number;
  clicks: number;
  purchases: number;
  conversion: string;
}

interface ExperimentVariant {
  name: string;
  views: number;
  clicks: number;
  purchases: number;
  ctr: string;
  conversion: string;
}

interface Experiment {
  name: string;
  variants: ExperimentVariant[];
}

interface AnalyticsEventEntry {
  event: string;
  props: Record<string, unknown>;
  timestamp: string;
  userId?: string;
}

interface SummaryData {
  source: "memory" | "posthog";
  funnel: Funnel;
  experiments: Experiment[];
  events: AnalyticsEventEntry[];
}

// ---------------------------------------------------------------------------
// Dashboard Page
// ---------------------------------------------------------------------------

export default function DashboardPage() {
  const [data, setData] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/analytics/summary");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as SummaryData;
        if (!cancelled) setData(json);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    // Refresh every 30 seconds
    const interval = setInterval(load, 30_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground text-sm">Loading analytics…</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-destructive text-sm">Failed to load analytics: {error}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-8 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-primary" />
          Experiment Dashboard
        </h1>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <p className="text-muted-foreground text-sm">
            Real-time conversion funnel, experiment variants &amp; event feed
          </p>
          <span className="inline-flex items-center rounded-full border border-border bg-card px-2.5 py-1 text-[11px] uppercase tracking-wider text-muted-foreground">
            Source: {data.source === "posthog" ? "PostHog live" : "Local memory"}
          </span>
        </div>
      </div>

      {/* Section 1: Funnel Overview */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Funnel Overview</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard
            label="Views"
            value={data.funnel.views}
            icon={<Eye className="w-4 h-4" />}
            color="text-blue-400"
          />
          <StatCard
            label="Clicks"
            value={data.funnel.clicks}
            icon={<MousePointerClick className="w-4 h-4" />}
            color="text-amber-400"
          />
          <StatCard
            label="Purchases"
            value={data.funnel.purchases}
            icon={<ShoppingCart className="w-4 h-4" />}
            color="text-emerald-400"
          />
          <StatCard
            label="Conversion"
            value={data.funnel.conversion}
            icon={<TrendingUp className="w-4 h-4" />}
            color="text-primary"
            highlight
          />
        </div>
      </section>

      {/* Section 2: Experiment Comparison */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Experiment Comparison</h2>
        {data.experiments.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No variant data yet. Tag events with a <code className="text-xs bg-muted px-1 py-0.5 rounded">variant</code> prop to compare.
          </p>
        ) : (
          <div className="space-y-4">
            {data.experiments.map((experiment) => (
              <div key={experiment.name} className="rounded-lg border border-border overflow-hidden">
                <div className="border-b border-border bg-muted/30 px-4 py-2 text-sm font-semibold">
                  {experiment.name}
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-muted/20 text-muted-foreground">
                      <th className="text-left px-4 py-2 font-medium">Variant</th>
                      <th className="text-right px-4 py-2 font-medium">Views</th>
                      <th className="text-right px-4 py-2 font-medium">Clicks</th>
                      <th className="text-right px-4 py-2 font-medium">Purchases</th>
                      <th className="text-right px-4 py-2 font-medium">CTR</th>
                      <th className="text-right px-4 py-2 font-medium">Conversion</th>
                    </tr>
                  </thead>
                  <tbody>
                    {experiment.variants.map((variant) => (
                      <tr key={`${experiment.name}-${variant.name}`} className="border-t border-border hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-2 font-medium">{variant.name}</td>
                        <td className="px-4 py-2 text-right tabular-nums">{variant.views}</td>
                        <td className="px-4 py-2 text-right tabular-nums">{variant.clicks}</td>
                        <td className="px-4 py-2 text-right tabular-nums">{variant.purchases}</td>
                        <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">{variant.ctr}</td>
                        <td className="px-4 py-2 text-right tabular-nums font-semibold text-primary">{variant.conversion}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Event Feed */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Activity className="w-4 h-4 text-muted-foreground" />
          Recent Events
        </h2>
        {data.events.length === 0 ? (
          <p className="text-muted-foreground text-sm">No events recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {data.events.map((evt, i) => (
              <EventRow key={`${evt.timestamp}-${i}`} event={evt} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Components
// ---------------------------------------------------------------------------

function StatCard({
  label,
  value,
  icon,
  color,
  highlight,
}: {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  color: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-card p-4 space-y-1",
        highlight && "ring-1 ring-primary/30"
      )}
    >
      <div className={cn("flex items-center gap-1.5 text-xs font-medium", color)}>
        {icon}
        {label}
      </div>
      <div className="text-2xl font-bold tabular-nums">{value}</div>
    </div>
  );
}

function EventRow({ event }: { event: AnalyticsEventEntry }) {
  const time = new Date(event.timestamp).toLocaleTimeString();
  const propsStr = Object.keys(event.props).length > 0 ? JSON.stringify(event.props) : null;

  const isPositive = event.event.includes("success") || event.event.includes("completed");
  const isNegative = event.event.includes("failed") || event.event.includes("limit");

  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm">
      <div className="mt-0.5">
        {isPositive ? (
          <ArrowUpRight className="w-4 h-4 text-emerald-400" />
        ) : isNegative ? (
          <ArrowDownRight className="w-4 h-4 text-rose-400" />
        ) : (
          <Activity className="w-4 h-4 text-muted-foreground" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <span className="font-medium">{event.event}</span>
        {propsStr && (
          <span className="ml-2 text-muted-foreground text-xs truncate block">
            {propsStr}
          </span>
        )}
      </div>
      <time className="text-xs text-muted-foreground whitespace-nowrap">{time}</time>
    </div>
  );
}
