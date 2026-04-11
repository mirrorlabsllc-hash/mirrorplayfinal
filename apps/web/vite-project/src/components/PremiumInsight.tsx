import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface PremiumInsightProps {
  preview?: string;
  details?: string[];
  suggestion?: string;
  className?: string;
}

/**
 * Screen 4 — Premium Active State (in chat).
 * Shows the full unlocked insight with the ✨ Premium Insight badge.
 */
export function PremiumInsight({
  preview,
  details,
  suggestion,
  className,
}: PremiumInsightProps) {
  return (
    <div
      className={cn(
        "relative mx-auto max-w-3xl overflow-hidden rounded-[22px] border border-primary/16 shadow-[0_0_40px_rgba(90,95,255,0.06)]",
        className,
      )}
      style={{
        background:
          "linear-gradient(180deg, rgba(90,95,255,0.06) 0%, rgba(14,17,31,0.96) 100%)",
        backdropFilter: "blur(20px)",
      }}
    >
      {/* Decorative top glow */}
      <div className="pointer-events-none absolute -top-px left-1/2 h-px w-3/4 -translate-x-1/2 bg-gradient-to-r from-transparent via-primary/30 to-transparent" />

      <div className="px-5 py-5 sm:px-6">
        {/* Badge */}
        <div className="mb-3 flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/24 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
            <Sparkles className="h-3 w-3" />
            Premium Insight
          </div>
        </div>

        {/* Preview */}
        {preview && (
          <p className="mb-3 text-sm leading-relaxed text-slate-200/90 italic">
            &ldquo;{preview}&rdquo;
          </p>
        )}

        {/* Detail bullets */}
        {details && details.length > 0 && (
          <div className="mb-4 space-y-2">
            {details.map((detail, i) => (
              <div key={i} className="flex items-start gap-2.5 text-sm text-slate-300 leading-relaxed">
                <span className="mt-0.5 shrink-0 text-primary/70">→</span>
                <span>{detail}</span>
              </div>
            ))}
          </div>
        )}

        {/* Suggested response */}
        {suggestion && (
          <div className="rounded-xl border border-primary/12 bg-primary/[0.04] px-4 py-3">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary/60">
              Suggested response
            </p>
            <p className="text-sm leading-relaxed text-slate-200 italic">
              &ldquo;{suggestion}&rdquo;
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
