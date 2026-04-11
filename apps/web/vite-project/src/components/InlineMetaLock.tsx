import { useEffect, useState } from "react";
import { Lock, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface InlineMetaLockProps {
  preview?: string;
  onUnlock: () => void;
  className?: string;
}

/**
 * Screen 1 — Inline Meta Lock (in chat).
 * Shows a teaser insight with blurred text to trigger curiosity,
 * then CTA to paywall.
 */
export function InlineMetaLock({ preview, onUnlock, className }: InlineMetaLockProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 400);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      className={cn(
        "relative mx-auto max-w-3xl overflow-hidden rounded-[22px] border transition-all",
        visible
          ? "opacity-100 translate-y-0 scale-100 border-amber-400/20"
          : "opacity-0 translate-y-4 scale-[0.97] border-transparent",
        className,
      )}
      style={{
        background:
          "linear-gradient(180deg, rgba(176,168,160,0.08) 0%, rgba(216,203,176,0.05) 100%)",
        backdropFilter: "blur(20px)",
        boxShadow: visible
          ? "0 0 60px rgba(208,196,160,0.10), 0 0 20px rgba(208,196,160,0.06), 0 24px 80px rgba(0,0,0,0.20)"
          : "none",
        transitionProperty: "opacity, transform, box-shadow, border-color",
        transitionDuration: "700ms",
        transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
      }}
    >
      {/* Ambient glow — brighter than chat bubbles to draw eye */}
      <div className="pointer-events-none absolute -inset-px rounded-[23px]" style={{ background: "linear-gradient(180deg, rgba(212,201,168,0.08), transparent 50%)" }} />
      <div className="pointer-events-none absolute -top-px left-1/2 h-px w-3/4 -translate-x-1/2 bg-gradient-to-r from-transparent via-amber-300/40 to-transparent" />

      <div className="relative px-5 py-5 sm:px-6">
        {/* Header */}
        <div className="mb-3 flex items-center gap-2">
          <div
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em]"
            style={{
              background: "linear-gradient(135deg, rgba(208,196,160,0.16), rgba(176,168,160,0.08))",
              color: "#d4c9a8",
              border: "1px solid rgba(208,196,160,0.22)",
            }}
          >
            <Sparkles className="h-3 w-3" />
            Insight detected
          </div>
        </div>

        {/* Preview teaser */}
        {preview && (
          <p className="mb-3 text-sm leading-relaxed text-slate-200/90 italic">
            &ldquo;{preview}&rdquo;
          </p>
        )}

        {/* Gradient blur block — partial text visible, fading into blur */}
        <div className="relative mb-4 overflow-hidden rounded-xl" style={{ minHeight: 64 }}>
          <div className="px-4 py-3 text-sm leading-relaxed text-slate-300" aria-hidden>
            {/* First line: lightly blurred — readable enough to create curiosity */}
            <p style={{ filter: "blur(2.5px)", userSelect: "none" }}>
              Your tone shifted from cooperative to dismissive after the third exchange.
            </p>
            {/* Second line: heavily blurred */}
            <p className="mt-2" style={{ filter: "blur(7px)", userSelect: "none" }}>
              Frustration spiked 22 points while patience dropped by 18.
            </p>
          </div>
          {/* Gradient fade bottom — not a hard cutoff, creates curiosity */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-14"
            style={{
              background:
                "linear-gradient(to top, rgba(14,17,31,0.98) 0%, rgba(14,17,31,0.6) 40%, transparent 100%)",
            }}
          />
          {/* Lock icon floating at bottom-right of blur */}
          <div className="pointer-events-none absolute bottom-2 right-3">
            <Lock className="h-4 w-4 text-[#d4c9a8]/40" />
          </div>
        </div>

        {/* CTA */}
        <button
          type="button"
          onClick={onUnlock}
          className="group flex w-full items-center justify-center gap-2.5 rounded-2xl px-5 py-3 text-sm font-semibold transition-all duration-300"
          style={{
            background: "linear-gradient(135deg, #d4c9a8, #b0a8a0)",
            color: "#2B2B2B",
            boxShadow: "0 8px 30px rgba(208,196,160,0.16)",
          }}
          onMouseEnter={(e) => { e.currentTarget.style.boxShadow = "0 12px 40px rgba(208,196,160,0.28)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.boxShadow = "0 8px 30px rgba(208,196,160,0.16)"; }}
        >
          <Lock className="h-3.5 w-3.5 transition-transform group-hover:scale-110" />
          Unlock full breakdown
          <span className="text-xs opacity-60">→</span>
        </button>
      </div>

      {/* Subtle persistent glow pulse */}
      <style>{`
        @keyframes metaLockGlow {
          0%, 100% { box-shadow: 0 0 30px 0 rgba(208,196,160,0.06); }
          50% { box-shadow: 0 0 50px 8px rgba(208,196,160,0.10); }
        }
      `}</style>
      {visible && (
        <div
          className="pointer-events-none absolute inset-0 rounded-[22px]"
          style={{ animation: "metaLockGlow 3s ease-in-out infinite" }}
        />
      )}
    </div>
  );
}
