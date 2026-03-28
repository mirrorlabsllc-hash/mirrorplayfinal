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

export function Pulse() {
  const slide = SLIDES[0];
  const Icon = slide.icon;

  return (
    <div
      className="flex items-center justify-center min-h-screen"
      style={{ backgroundColor: "#060412" }}
    >
      <div
        className="relative flex flex-col overflow-hidden"
        style={{
          width: 390,
          height: 844,
          background: "linear-gradient(175deg, #100828 0%, #0B1535 55%, #0A0E1F 100%)",
          fontFamily: "'Inter', sans-serif",
        }}
      >
        <div
          className="absolute pointer-events-none"
          style={{
            top: -80,
            left: "50%",
            transform: "translateX(-50%)",
            width: 320,
            height: 320,
            borderRadius: "50%",
            background:
              "radial-gradient(circle, rgba(124,58,237,0.25) 0%, rgba(79,70,229,0.10) 50%, transparent 70%)",
            filter: "blur(24px)",
          }}
        />
        <div
          className="absolute pointer-events-none"
          style={{
            bottom: 60,
            right: -60,
            width: 240,
            height: 240,
            borderRadius: "50%",
            background:
              "radial-gradient(circle, rgba(59,130,246,0.12) 0%, transparent 70%)",
            filter: "blur(32px)",
          }}
        />

        <div className="flex-1 flex flex-col items-center justify-center px-9 gap-7 relative z-10">
          <div className="relative mb-2">
            <div
              className="absolute inset-0"
              style={{
                borderRadius: "50%",
                background:
                  "radial-gradient(circle, rgba(139,92,246,0.35) 0%, transparent 70%)",
                filter: "blur(14px)",
                transform: "scale(1.3)",
              }}
            />
            <div
              className="relative flex items-center justify-center"
              style={{
                width: 120,
                height: 120,
                borderRadius: "50%",
                border: "1.5px solid rgba(139,92,246,0.50)",
                background: "rgba(139,92,246,0.08)",
              }}
            >
              <div
                className="flex items-center justify-center"
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: "50%",
                  background: "rgba(139,92,246,0.18)",
                }}
              >
                <Icon size={38} color="#A78BFA" strokeWidth={1.5} />
              </div>
            </div>
          </div>

          <h1
            className="text-center"
            style={{
              fontSize: 27,
              fontWeight: 700,
              color: "#F0ECFF",
              letterSpacing: "-0.5px",
              lineHeight: "34px",
            }}
          >
            {slide.title}
          </h1>

          <p
            className="text-center"
            style={{
              fontSize: 15,
              lineHeight: "24px",
              color: "#8B9CC8",
              fontWeight: 400,
            }}
          >
            {slide.body}
          </p>
        </div>

        <div
          className="flex flex-col items-center gap-4 relative z-10"
          style={{ padding: "0 28px 58px" }}
        >
          <div className="flex flex-row gap-2 mb-1">
            {SLIDES.map((_, i) => (
              <div
                key={i}
                style={{
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: i === 0 ? "#8B5CF6" : "rgba(139,92,246,0.20)",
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
              borderRadius: 16,
              background: "linear-gradient(135deg, #7C3AED 0%, #4F46E5 100%)",
              border: "1px solid rgba(167,139,250,0.20)",
              cursor: "pointer",
              boxShadow: "0 4px 24px rgba(124,58,237,0.35)",
            }}
          >
            <span
              style={{
                fontSize: 16,
                fontWeight: 600,
                color: "#FFFFFF",
                letterSpacing: "0.1px",
              }}
            >
              Next
            </span>
            <ArrowRight size={17} color="#FFFFFF" strokeWidth={2} />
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
                color: "rgba(139,92,246,0.45)",
                fontWeight: 400,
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
