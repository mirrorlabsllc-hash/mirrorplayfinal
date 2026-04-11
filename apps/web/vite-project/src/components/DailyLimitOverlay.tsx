import { Lock, Sparkles } from "lucide-react";
import { track, AnalyticsEvent } from "@/lib/analytics";

interface DailyLimitOverlayProps {
  onUpgrade: () => void;
  onDismiss: () => void;
}

/**
 * Screen 3 — Daily Limit Reached.
 * Shown when free user exhausts daily insight credits.
 */
export function DailyLimitOverlay({ onUpgrade, onDismiss }: DailyLimitOverlayProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div
        className="relative mx-4 w-full max-w-md overflow-hidden rounded-[20px] p-[1px]"
        style={{
          background:
            "linear-gradient(180deg, rgba(255,255,255,0.14), rgba(255,255,255,0.04))",
        }}
      >
        <div
          className="rounded-[19px] px-6 py-8 text-center"
          style={{
            background: "rgba(255,255,255,0.06)",
            backdropFilter: "blur(20px)",
          }}
        >
          {/* Icon */}
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-amber-400/10 border border-amber-400/20">
            <Sparkles className="h-6 w-6 text-[#d4c9a8]" />
          </div>

          {/* Copy */}
          <h2 className="mb-2 text-xl font-bold text-white">
            You&rsquo;ve used your free insights for today.
          </h2>
          <p className="mb-6 text-sm leading-relaxed text-white/55">
            You&rsquo;re getting closer.
            <br />
            Don&rsquo;t stop here.
          </p>

          {/* Blurred preview */}
          <div className="relative mb-6 overflow-hidden rounded-xl border border-white/8 bg-white/[0.03]">
            <div
              className="px-4 py-3 text-sm leading-relaxed text-white/70"
              style={{ filter: "blur(5px)", userSelect: "none" }}
              aria-hidden
            >
              <p>Your frustration spiked after the second exchange and trust dropped 15 points.</p>
            </div>
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-6"
              style={{ background: "linear-gradient(to top, rgba(14,17,31,0.9), transparent)" }}
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <Lock className="h-4 w-4 text-white/25" />
            </div>
          </div>

          {/* Primary CTA */}
          <button
            type="button"
            onClick={() => {
              track(AnalyticsEvent.PAYWALL_VIEWED, { source: "daily_limit" });
              onUpgrade();
            }}
            className="w-full rounded-2xl py-3.5 text-sm font-bold transition-all duration-300 hover:shadow-[0_10px_40px_rgba(208,196,160,0.18)]"
            style={{
              background: "linear-gradient(135deg, #d4c9a8, #b0a8a0)",
              color: "#2B2B2B",
            }}
          >
            Go Premium
          </button>

          {/* Dismiss */}
          <button
            type="button"
            onClick={onDismiss}
            className="mt-3 w-full py-2 text-sm text-white/40 transition-colors hover:text-white/60"
          >
            Continue without insights
          </button>
        </div>
      </div>
    </div>
  );
}
