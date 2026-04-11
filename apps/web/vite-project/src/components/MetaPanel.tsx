import * as Dialog from "@radix-ui/react-dialog";
import { Activity, ChevronUp, Lock, Sparkles, Target, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { track, AnalyticsEvent } from "@/lib/analytics";

type TopicSnapshot = Array<unknown>;

export type ConversationState = {
  trust: number;
  defensiveness: number;
  openness: number;
  frustration: number;
  respect: number;
  patience: number;
  relationshipTrend: number;
};

export type MetaTimelineEntry = {
  responseType?: string;
  timestamp?: string;
  time: number;
  state?: ConversationState;
  topics?: TopicSnapshot;
  toneBand?: string;
  latencyMs?: number;
};

const barTone: Partial<Record<keyof ConversationState, string>> = {
  trust: "bg-[linear-gradient(90deg,#22c55e,#4ade80)]",
  defensiveness: "bg-[linear-gradient(90deg,#f59e0b,#fb923c)]",
  openness: "bg-[linear-gradient(90deg,#35d6ff,#60a5fa)]",
  frustration: "bg-[linear-gradient(90deg,#fb7185,#ef4444)]",
  respect: "bg-[linear-gradient(90deg,#8b5cf6,#7c3aed)]",
  patience: "bg-[linear-gradient(90deg,#38bdf8,#14b8a6)]",
  relationshipTrend: "bg-[linear-gradient(90deg,#5f7cff,#35d6ff)]",
};

function formatKey(key: string) {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (value) => value.toUpperCase());
}

function formatTopic(topic: unknown) {
  if (!topic) {
    return "Unknown topic";
  }

  if (typeof topic === "string") {
    return topic;
  }

  if (typeof topic === "object" && topic !== null && "topic" in topic) {
    return String((topic as { topic?: unknown }).topic ?? "Unknown topic");
  }

  return JSON.stringify(topic);
}

function MetaPanelContent({
  stateSnapshot,
  topicsSnapshot,
  metaTimeline,
  metaGated,
}: {
  stateSnapshot: ConversationState | null;
  topicsSnapshot: TopicSnapshot | null;
  metaTimeline: MetaTimelineEntry[];
  metaGated?: boolean;
}) {
  const latest = metaTimeline.at(-1) ?? null;

  if (metaGated) {
    return (
      <div className="flex h-full flex-col gap-4 rounded-[28px] border border-white/8 bg-[linear-gradient(180deg,rgba(14,18,33,0.98),rgba(7,10,18,0.94))] p-4 shadow-[0_24px_90px_rgba(0,0,0,0.42)] backdrop-blur-xl">
        <div className="flex items-start gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/24 bg-amber-400/10 px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-amber-300">
            <Lock className="h-3.5 w-3.5" />
            Premium
          </div>
        </div>
        <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] p-6 text-center">
          <Lock className="mx-auto h-8 w-8 text-slate-500 mb-3" />
          <h3 className="text-base font-semibold text-white mb-2">Unlock Live Meta</h3>
          <p className="text-sm text-slate-400 leading-relaxed mb-4">
            Real-time emotional state tracking, topic analysis, and tone-band insights are available on the Pro plan.
          </p>
          <a
            href="/pricing"
            onClick={() => track(AnalyticsEvent.PAYWALL_VIEWED, { source: "meta_panel" })}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium shadow-[0_8px_30px_rgba(208,196,160,0.16)] transition-all hover:shadow-[0_8px_40px_rgba(208,196,160,0.24)] hover:brightness-110"
            style={{
              background: "linear-gradient(135deg, #d4c9a8, #b0a8a0)",
              color: "#2B2B2B",
            }}
          >
            Upgrade to Pro
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-4 rounded-[28px] border border-white/8 bg-[linear-gradient(180deg,rgba(14,18,33,0.98),rgba(7,10,18,0.94))] p-4 shadow-[0_24px_90px_rgba(0,0,0,0.42)] backdrop-blur-xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/24 bg-primary/10 px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-primary">
            <Activity className="h-3.5 w-3.5" />
            Live meta
          </div>
          <h3 className="mt-3 text-lg font-semibold text-white">Agent readout</h3>
          <p className="mt-1 text-xs leading-6 text-slate-400">
            Response type, emotional state, and topic drift update every turn.
          </p>
        </div>
        {latest?.responseType && (
          <div className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-[11px] font-medium text-cyan-200">
            {latest.responseType}
          </div>
        )}
      </div>

      {latest && (
        <div className="grid gap-3 rounded-[24px] border border-white/8 bg-white/[0.04] p-4 sm:grid-cols-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-slate-500">Tone band</p>
            <p className="mt-2 text-sm font-semibold text-white">{latest.toneBand ?? "Adaptive"}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-slate-500">Latency</p>
            <p className="mt-2 text-sm font-semibold text-white">
              {typeof latest.latencyMs === "number" ? `${latest.latencyMs} ms` : "Streaming"}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-slate-500">Updated</p>
            <p className="mt-2 text-sm font-semibold text-white">
              {new Date(latest.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>
        </div>
      )}

      {stateSnapshot ? (
        <div className="rounded-[24px] border border-white/8 bg-white/[0.04] p-4">
          <div className="mb-4 flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-slate-500">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Emotional state
          </div>
          <div className="space-y-3">
            {Object.entries(stateSnapshot).map(([key, value]) => (
              <div key={key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>{formatKey(key)}</span>
                  <span className="font-semibold text-white">{Math.round(value)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/8">
                  <div
                    className={cn("h-full rounded-full transition-[width] duration-500", barTone[key as keyof ConversationState] ?? "bg-primary")}
                    style={{ width: `${Math.max(0, Math.min(100, Math.round(value)))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {topicsSnapshot && topicsSnapshot.length > 0 ? (
        <div className="rounded-[24px] border border-white/8 bg-white/[0.04] p-4">
          <div className="mb-4 flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-slate-500">
            <Target className="h-3.5 w-3.5 text-cyan-300" />
            Active topics
          </div>
          <div className="flex flex-wrap gap-2">
            {topicsSnapshot.map((topic: unknown, index: number) => (
              <span key={`${formatTopic(topic)}-${index}`} className="rounded-full border border-white/10 bg-white/6 px-3 py-1.5 text-xs text-slate-200">
                {formatTopic(topic)}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {metaTimeline.length > 0 ? (
        <div className="rounded-[24px] border border-white/8 bg-white/[0.04] p-4">
          <p className="mb-4 text-xs uppercase tracking-[0.2em] text-slate-500">Recent turns</p>
          <div className="space-y-2">
            {metaTimeline.slice(-5).reverse().map((entry, index) => (
              <div key={`${entry.time}-${index}`} className="flex items-center justify-between gap-3 rounded-2xl border border-white/8 bg-slate-950/35 px-3 py-2 text-xs text-slate-300">
                <div className="min-w-0">
                  <p className="font-medium text-white">{entry.responseType ?? "turn-complete"}</p>
                  <p className="truncate text-[11px] text-slate-500">
                    {entry.toneBand ? `Tone: ${entry.toneBand}` : "Agent updated state and topic memory."}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-slate-500">
                  {new Date(entry.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {!stateSnapshot && !(topicsSnapshot && topicsSnapshot.length > 0) && !latest && (
        <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] p-5 text-sm text-slate-400">
          Meta appears after the first live turn. Start the conversation and the agent readout will populate here.
        </div>
      )}
    </div>
  );
}

export function MetaPanel(props: {
  stateSnapshot: ConversationState | null;
  topicsSnapshot: TopicSnapshot | null;
  metaTimeline: MetaTimelineEntry[];
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  metaGated?: boolean;
}) {
  return (
    <>
      <aside className="hidden lg:block lg:w-[360px] lg:shrink-0">
        <MetaPanelContent {...props} />
      </aside>

      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => props.onMobileOpenChange(true)}
          className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-[linear-gradient(180deg,rgba(95,124,255,0.94),rgba(65,80,255,0.9))] px-4 py-3 text-sm font-medium text-white shadow-[0_16px_40px_rgba(30,40,120,0.42)]"
        >
          <ChevronUp className="h-4 w-4" />
          Meta
        </button>

        <Dialog.Root open={props.mobileOpen} onOpenChange={props.onMobileOpenChange}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
            <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[82vh] rounded-t-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(10,13,24,0.98),rgba(6,8,15,0.98))] p-4 outline-none">
              <div className="mx-auto mb-4 h-1.5 w-16 rounded-full bg-white/12" />
              <div className="mb-4 flex items-center justify-between">
                <Dialog.Title className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Live meta
                </Dialog.Title>
                <Dialog.Close className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300">
                  <X className="h-4 w-4" />
                </Dialog.Close>
              </div>
              <div className="max-h-[70vh] overflow-y-auto pb-6">
                <MetaPanelContent {...props} />
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </>
  );
}
