import { Mic, ArrowRight } from "lucide-react";

const SLIDES = [
  {
    id: "1",
    icon: Mic,
    title: "Welcome to Mirror Play",
    body: "Practice the conversations that matter most — difficult talks with your boss, family, or friends — in a safe, judgment-free space powered by AI.",
    accentColor: "#C07A3C",
  },
  {
    id: "2",
    icon: Mic,
    title: "How a session works",
    body: "Pick a scenario and step into a realistic back-and-forth. The AI plays the other person. Take your time — no rush, no wrong answers.",
    accentColor: "#C07A3C",
  },
  {
    id: "3",
    icon: Mic,
    title: "Learn from every session",
    body: "After each conversation you'll get scored on empathy, clarity, composure and effectiveness — with specific tips to improve next time.",
    accentColor: "#C07A3C",
  },
];

export function Sanctum() {
  const slide = SLIDES[0];
  const Icon = slide.icon;

  return (
    <div
      className="flex items-center justify-center min-h-screen"
      style={{ backgroundColor: "#0F0B07" }}
    >
      <div
        className="relative flex flex-col overflow-hidden"
        style={{
          width: 390,
          height: 844,
          backgroundColor: "#1A130C",
          fontFamily: "'Inter', sans-serif",
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 60% 40% at 50% 20%, rgba(192,122,60,0.12) 0%, transparent 70%)",
          }}
        />

        <div className="flex-1 flex flex-col items-center justify-center px-9 gap-6 relative z-10">
          <div
            className="relative flex items-center justify-center mb-2"
            style={{
              width: 120,
              height: 120,
              borderRadius: "50%",
              border: "1.5px solid rgba(192,122,60,0.30)",
            }}
          >
            <div
              className="flex items-center justify-center"
              style={{
                width: 96,
                height: 96,
                borderRadius: "50%",
                backgroundColor: "rgba(192,122,60,0.14)",
              }}
            >
              <Icon size={38} color="#C07A3C" strokeWidth={1.5} />
            </div>
          </div>

          <h1
            className="text-center leading-tight"
            style={{
              fontFamily: "'Playfair Display', Georgia, serif",
              fontSize: 26,
              fontWeight: 700,
              color: "#F0E4D0",
              letterSpacing: "-0.3px",
            }}
          >
            {slide.title}
          </h1>

          <p
            className="text-center"
            style={{
              fontSize: 15,
              lineHeight: "24px",
              color: "#8C7A66",
              fontWeight: 400,
            }}
          >
            {slide.body}
          </p>
        </div>

        <div
          className="flex flex-col items-center gap-4 relative z-10"
          style={{ paddingLeft: 28, paddingRight: 28, paddingBottom: 58 }}
        >
          <div className="flex flex-row gap-2 mb-1">
            {SLIDES.map((_, i) => (
              <div
                key={i}
                style={{
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: i === 0 ? "#C07A3C" : "#3A2A1A",
                  width: i === 0 ? 24 : 5,
                  transition: "all 0.3s",
                }}
              />
            ))}
          </div>

          <button
            className="flex flex-row items-center justify-center gap-2 w-full"
            style={{
              paddingTop: 16,
              paddingBottom: 16,
              borderRadius: 14,
              background: "linear-gradient(135deg, #C07A3C 0%, #A05C22 100%)",
              border: "none",
              cursor: "pointer",
            }}
          >
            <span
              style={{
                fontSize: 16,
                fontWeight: 600,
                color: "#FFF8F0",
                letterSpacing: "0.1px",
              }}
            >
              Next
            </span>
            <ArrowRight size={17} color="#FFF8F0" strokeWidth={2} />
          </button>

          <button
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              paddingTop: 4,
              paddingBottom: 4,
            }}
          >
            <span style={{ fontSize: 14, color: "#5A4A38", fontWeight: 400 }}>
              Skip
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
