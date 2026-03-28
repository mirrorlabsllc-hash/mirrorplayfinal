import { useState } from "react";
import { Mic, MessageCircle, TrendingUp, ArrowRight } from "lucide-react";

const SLIDES = [
  {
    id: "1",
    Icon: Mic,
    label: "Welcome",
    title: "Practice the conversations you've been avoiding.",
    body: "Mirror Play puts you in realistic AI-driven scenarios — your boss, family, or friends — so you can find your words before it counts.",
  },
  {
    id: "2",
    Icon: MessageCircle,
    label: "How it works",
    title: "Step into a real back-and-forth.",
    body: "Pick a scenario. The AI plays the other person realistically — pushes back, stays evasive, or gets emotional. You respond naturally.",
  },
  {
    id: "3",
    Icon: TrendingUp,
    label: "Your growth",
    title: "Concrete feedback after every session.",
    body: "Get scored on empathy, clarity, composure and effectiveness with specific, actionable coaching — not vague praise.",
  },
];

export function HeadlineFirst() {
  const [active, setActive] = useState(0);
  const { Icon, label, title, body } = SLIDES[active];
  const isLast = active === SLIDES.length - 1;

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
      {/* Content block — top-aligned, title leads */}
      <div
        className="flex flex-col"
        style={{ padding: "64px 32px 0", flex: 1, gap: 0 }}
      >
        {/* Label badge */}
        <div
          style={{
            display: "inline-flex",
            alignSelf: "flex-start",
            padding: "4px 10px",
            borderRadius: 999,
            border: "1.5px solid #D0D0CC",
            marginBottom: 20,
          }}
        >
          <span style={{ fontSize: 11, fontWeight: 600, color: "#888888", letterSpacing: "1px", textTransform: "uppercase" }}>
            {label}
          </span>
        </div>

        {/* Title — the dominant element */}
        <h1
          style={{
            fontSize: 32,
            fontWeight: 800,
            color: "#111111",
            letterSpacing: "-0.9px",
            lineHeight: "38px",
            margin: 0,
            marginBottom: 20,
            textAlign: "left",
          }}
        >
          {title}
        </h1>

        {/* Body */}
        <p
          style={{
            fontSize: 15,
            lineHeight: "25px",
            color: "#777777",
            fontWeight: 400,
            margin: 0,
            marginBottom: 40,
            textAlign: "left",
          }}
        >
          {body}
        </p>

        {/* Icon — appears after text, lower visual weight */}
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: "50%",
              border: "1.5px solid #CCCCCC",
              backgroundColor: "#EBEBEB",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon size={28} color="#555555" strokeWidth={1.5} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span style={{ fontSize: 11, color: "#AAAAAA", fontWeight: 500, letterSpacing: "0.5px" }}>
              Slide {active + 1} of {SLIDES.length}
            </span>
            <div style={{ display: "flex", flexDirection: "row", gap: 6 }}>
              {SLIDES.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setActive(i)}
                  style={{
                    height: 5,
                    width: i === active ? 22 : 5,
                    borderRadius: 3,
                    backgroundColor: i === active ? "#111111" : "#D0D0CC",
                    border: "none",
                    cursor: "pointer",
                    padding: 0,
                    transition: "width 0.25s ease",
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Footer actions */}
      <div
        className="flex flex-col"
        style={{ padding: "0 32px 54px", gap: 14 }}
      >
        {/* Horizontal rule */}
        <div style={{ height: 1, backgroundColor: "#E8E8E4", marginBottom: 2 }} />

        <button
          onClick={() => setActive(isLast ? 0 : active + 1)}
          className="flex flex-row items-center justify-center gap-2 w-full"
          style={{
            paddingTop: 16,
            paddingBottom: 16,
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

        {!isLast && (
          <button
            onClick={() => setActive(SLIDES.length - 1)}
            style={{ background: "none", border: "none", cursor: "pointer", padding: "2px 0", textAlign: "center" }}
          >
            <span style={{ fontSize: 14, color: "#AAAAAA", fontWeight: 400 }}>Skip</span>
          </button>
        )}
      </div>
    </div>
  );
}
