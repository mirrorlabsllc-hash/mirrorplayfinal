import { Mic, ArrowRight } from "lucide-react";

const SLIDES = [
  {
    id: "1",
    icon: Mic,
    title: "Welcome to Mirror Play",
    body: "Practice the conversations that matter most — difficult talks with your boss, family, or friends — in a safe, judgment-free space powered by AI.",
  },
  {
    id: "2",
    icon: Mic,
    title: "How a session works",
    body: "Pick a scenario and step into a realistic back-and-forth. The AI plays the other person. Take your time — no rush, no wrong answers.",
  },
  {
    id: "3",
    icon: Mic,
    title: "Learn from every session",
    body: "After each conversation you'll get scored on empathy, clarity, composure and effectiveness — with specific tips to improve next time.",
  },
];

export function Clarity() {
  const slide = SLIDES[0];
  const Icon = slide.icon;

  return (
    <div
      className="flex items-center justify-center min-h-screen"
      style={{ backgroundColor: "#E8E8E4" }}
    >
      <div
        className="relative flex flex-col overflow-hidden"
        style={{
          width: 390,
          height: 844,
          backgroundColor: "#F6F6F2",
          fontFamily: "'Inter', sans-serif",
        }}
      >
        <div className="flex-1 flex flex-col items-center justify-center px-9 gap-7">
          <div
            className="flex items-center justify-center"
            style={{
              width: 120,
              height: 120,
              borderRadius: "50%",
              border: "1.5px solid #111111",
              marginBottom: 8,
            }}
          >
            <div
              className="flex items-center justify-center"
              style={{
                width: 96,
                height: 96,
                borderRadius: "50%",
                backgroundColor: "#EBEBEB",
              }}
            >
              <Icon size={38} color="#111111" strokeWidth={1.5} />
            </div>
          </div>

          <h1
            className="text-center"
            style={{
              fontSize: 27,
              fontWeight: 800,
              color: "#111111",
              letterSpacing: "-0.8px",
              lineHeight: "32px",
            }}
          >
            {slide.title}
          </h1>

          <p
            className="text-center"
            style={{
              fontSize: 15,
              lineHeight: "24px",
              color: "#666666",
              fontWeight: 400,
            }}
          >
            {slide.body}
          </p>
        </div>

        <div
          className="flex flex-col items-center gap-4"
          style={{ padding: "0 28px 58px" }}
        >
          <div className="flex flex-row gap-2 mb-1">
            {SLIDES.map((_, i) => (
              <div
                key={i}
                style={{
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: i === 0 ? "#111111" : "#D0D0CC",
                  width: i === 0 ? 24 : 5,
                }}
              />
            ))}
          </div>

          <button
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
            <span
              style={{
                fontSize: 16,
                fontWeight: 600,
                color: "#F6F6F2",
                letterSpacing: "0.2px",
              }}
            >
              Next
            </span>
            <ArrowRight size={17} color="#F6F6F2" strokeWidth={2} />
          </button>

          <button
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: "4px 0",
            }}
          >
            <span
              style={{
                fontSize: 14,
                color: "#AAAAAA",
                fontWeight: 400,
                letterSpacing: "0.1px",
              }}
            >
              Skip
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
