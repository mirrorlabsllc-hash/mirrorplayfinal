import { useState } from "react";
import { Mic, MessageCircle, TrendingUp, ArrowRight } from "lucide-react";

const SLIDES = [
  {
    id: "1",
    Icon: Mic,
    step: "01 / 03",
    title: "Welcome to Mirror Play",
    body: "Practice the conversations that matter most — difficult talks with your boss, family, or friends — in a safe, judgment-free space powered by AI.",
  },
  {
    id: "2",
    Icon: MessageCircle,
    step: "02 / 03",
    title: "How a session works",
    body: "Pick a scenario and step into a realistic back-and-forth. The AI plays the other person. Take your time — no rush, no wrong answers.",
  },
  {
    id: "3",
    Icon: TrendingUp,
    step: "03 / 03",
    title: "Learn from every session",
    body: "After each conversation you'll get scored on empathy, clarity, composure and effectiveness — with specific tips to improve next time.",
  },
];

export function Editorial() {
  const [active, setActive] = useState(0);
  const { Icon, step, title, body } = SLIDES[active];
  const isLast = active === SLIDES.length - 1;
  const progressPct = ((active + 1) / SLIDES.length) * 100;

  return (
    <div
      className="relative flex flex-col"
      style={{
        width: 390,
        height: 844,
        backgroundColor: "#F6F6F2",
        fontFamily: "'Inter', sans-serif",
      }}
    >
      {/* Top bar: logo mark + step counter */}
      <div
        className="flex items-center justify-between"
        style={{ padding: "58px 32px 0" }}
      >
        <div
          className="flex items-center justify-center"
          style={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            border: "1.5px solid #111111",
            backgroundColor: "#EBEBEB",
          }}
        >
          <Icon size={18} color="#111111" strokeWidth={1.5} />
        </div>
        <span
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: "#AAAAAA",
            letterSpacing: "1.5px",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {step}
        </span>
      </div>

      {/* Main content: left-aligned editorial block */}
      <div
        className="flex flex-col"
        style={{ padding: "48px 32px 0", flex: 1, gap: 20 }}
      >
        {/* Oversized left-aligned title */}
        <h1
          style={{
            fontSize: 38,
            fontWeight: 900,
            color: "#111111",
            letterSpacing: "-1.5px",
            lineHeight: "42px",
            margin: 0,
            textAlign: "left",
          }}
        >
          {title}
        </h1>

        {/* Hairline separator */}
        <div style={{ width: 40, height: 1.5, backgroundColor: "#111111" }} />

        {/* Body text, left-aligned */}
        <p
          style={{
            fontSize: 15,
            lineHeight: "26px",
            color: "#666666",
            fontWeight: 400,
            margin: 0,
            textAlign: "left",
            maxWidth: 300,
          }}
        >
          {body}
        </p>
      </div>

      {/* Bottom: progress bar + button */}
      <div
        className="flex flex-col"
        style={{ padding: "0 32px 54px", gap: 20 }}
      >
        {/* Full-width progress bar */}
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div
            style={{
              width: "100%",
              height: 2,
              backgroundColor: "#D0D0CC",
              borderRadius: 1,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${progressPct}%`,
                height: "100%",
                backgroundColor: "#111111",
                borderRadius: 1,
                transition: "width 0.35s ease",
              }}
            />
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "row", gap: 12 }}>
          {!isLast && (
            <button
              onClick={() => setActive(SLIDES.length - 1)}
              style={{
                background: "none",
                border: "1.5px solid #D0D0CC",
                cursor: "pointer",
                borderRadius: 999,
                padding: "0 20px",
                height: 52,
                fontSize: 14,
                color: "#AAAAAA",
                fontWeight: 500,
                whiteSpace: "nowrap",
                fontFamily: "inherit",
              }}
            >
              Skip
            </button>
          )}
          <button
            onClick={() => setActive(isLast ? 0 : active + 1)}
            className="flex flex-row items-center justify-center gap-2"
            style={{
              flex: 1,
              height: 52,
              borderRadius: 999,
              backgroundColor: "#111111",
              border: "none",
              cursor: "pointer",
            }}
          >
            <span style={{ fontSize: 16, fontWeight: 600, color: "#F6F6F2", letterSpacing: "0.2px" }}>
              {isLast ? "Get Started" : "Next"}
            </span>
            {!isLast && <ArrowRight size={17} color="#F6F6F2" strokeWidth={2} />}
          </button>
        </div>
      </div>
    </div>
  );
}
