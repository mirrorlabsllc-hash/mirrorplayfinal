import { useState } from "react";
import { Mic, MessageCircle, TrendingUp, ArrowRight } from "lucide-react";

const SLIDES = [
  {
    id: "1",
    Icon: Mic,
    title: "Welcome to Mirror Play",
    body: "Practice the conversations that matter most — difficult talks with your boss, family, or friends — in a safe, judgment-free space powered by AI.",
  },
  {
    id: "2",
    Icon: MessageCircle,
    title: "How a session works",
    body: "Pick a scenario and step into a realistic back-and-forth. The AI plays the other person. Take your time — no rush, no wrong answers.",
  },
  {
    id: "3",
    Icon: TrendingUp,
    title: "Learn from every session",
    body: "After each conversation you'll get scored on empathy, clarity, composure and effectiveness — with specific tips to improve next time.",
  },
];

export function BottomDrawer() {
  const [active, setActive] = useState(0);
  const { Icon, title, body } = SLIDES[active];
  const isLast = active === SLIDES.length - 1;

  return (
    <div
      className="relative flex flex-col overflow-hidden"
      style={{
        width: 390,
        height: 844,
        backgroundColor: "#F6F6F2",
        fontFamily: "'Inter', sans-serif",
      }}
    >
      {/* Top zone: icon as large visual fill */}
      <div
        className="flex items-center justify-center"
        style={{ flex: "0 0 52%", backgroundColor: "#EBEBEB" }}
      >
        <div
          className="flex items-center justify-center"
          style={{
            width: 160,
            height: 160,
            borderRadius: "50%",
            backgroundColor: "#F6F6F2",
            border: "1.5px solid #111111",
          }}
        >
          <Icon size={60} color="#111111" strokeWidth={1.2} />
        </div>
      </div>

      {/* Slide indicator dots — overlap seam */}
      <div
        className="absolute flex flex-row gap-2"
        style={{ top: "calc(52% - 10px)", left: "50%", transform: "translateX(-50%)", zIndex: 10 }}
      >
        {SLIDES.map((_, i) => (
          <button
            key={i}
            onClick={() => setActive(i)}
            style={{
              height: 5,
              width: i === active ? 24 : 5,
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

      {/* Bottom card */}
      <div
        className="flex flex-col"
        style={{
          flex: "0 0 48%",
          backgroundColor: "#F6F6F2",
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          marginTop: -28,
          padding: "36px 28px 48px",
          gap: 16,
          zIndex: 5,
        }}
      >
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 12 }}>
          <h1
            style={{
              fontSize: 26,
              fontWeight: 800,
              color: "#111111",
              letterSpacing: "-0.7px",
              lineHeight: "32px",
              margin: 0,
            }}
          >
            {title}
          </h1>
          <p
            style={{
              fontSize: 15,
              lineHeight: "24px",
              color: "#666666",
              fontWeight: 400,
              margin: 0,
            }}
          >
            {body}
          </p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: "auto" }}>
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
              style={{ background: "none", border: "none", cursor: "pointer", padding: "4px 0", textAlign: "center" }}
            >
              <span style={{ fontSize: 14, color: "#AAAAAA", fontWeight: 400 }}>Skip</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
