import { useState } from "react";

const STEPS = [
  {
    num: "01",
    icon: "🎯",
    title: "Choose your scenario",
    body: "Pick from curated real-world situations — a tough performance review, a breakup conversation, asking for a raise. Or describe your own.",
    color: "#6366F1",
    tag: "30 seconds",
  },
  {
    num: "02",
    icon: "🎭",
    title: "Step into the conversation",
    body: "The AI plays the other person — realistically. It pushes back, gets defensive, or stays evasive, just like it would in real life. You respond naturally.",
    color: "#10B981",
    tag: "5–15 minutes",
  },
  {
    num: "03",
    icon: "📊",
    title: "Get your debrief",
    body: "After the session, you're scored on empathy, clarity, composure, and effectiveness. You get specific, actionable coaching — not vague praise.",
    color: "#F59E0B",
    tag: "2 minutes",
  },
];

const SCENARIOS = ["Ask for a raise", "Apologize to a friend", "Set limits with a parent", "Give hard feedback"];

export function TheMethod() {
  const [expanded, setExpanded] = useState<number | null>(null);
  const [started, setStarted] = useState(false);

  if (started) {
    return (
      <div className="w-[390px] h-[844px] flex flex-col items-center justify-center px-8 gap-6"
        style={{ backgroundColor: "#0F0F1A", fontFamily: "system-ui, sans-serif" }}>
        <div className="text-5xl">✅</div>
        <h2 className="text-white text-2xl font-bold text-center">You're ready to start</h2>
        <p className="text-center text-[14px]" style={{ color: "#9CA3AF" }}>Which conversation do you want to tackle first?</p>
        <div className="flex flex-col gap-2 w-full">
          {SCENARIOS.map((s) => (
            <button key={s} onClick={() => setStarted(false)}
              className="w-full py-3 px-4 rounded-xl text-left text-[14px] font-medium text-white"
              style={{ backgroundColor: "#1C1C2E", border: "1px solid #2A2A40", cursor: "pointer" }}>
              {s}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-[390px] h-[844px] flex flex-col overflow-hidden"
      style={{ backgroundColor: "#0F0F1A", fontFamily: "system-ui, sans-serif" }}
    >
      <div className="px-6 pt-14 pb-5">
        <p className="text-xs font-semibold tracking-widest uppercase mb-2" style={{ color: "#6366F1" }}>
          How it works
        </p>
        <h1 className="text-white text-[26px] font-bold leading-tight">
          Three steps.<br />Real improvement.
        </h1>
        <p className="mt-2 text-[14px]" style={{ color: "#6B7280" }}>
          No fluff. No theory. Just deliberate practice.
        </p>
      </div>

      <div className="flex flex-col gap-0 px-5 flex-1">
        {STEPS.map((step, i) => {
          const isOpen = expanded === i;
          return (
            <button
              key={i}
              onClick={() => setExpanded(isOpen ? null : i)}
              className="flex flex-col rounded-2xl mb-3 text-left overflow-hidden transition-all"
              style={{
                backgroundColor: "#13131F",
                border: `1.5px solid ${isOpen ? step.color + "55" : "#1E1E35"}`,
                cursor: "pointer",
                outline: "none",
              }}
            >
              <div className="flex items-center gap-4 px-4 py-4">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
                  style={{ backgroundColor: step.color + "22" }}
                >
                  {step.icon}
                </div>
                <div className="flex flex-col flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold tabular-nums" style={{ color: step.color }}>{step.num}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                      style={{ backgroundColor: step.color + "22", color: step.color }}>
                      {step.tag}
                    </span>
                  </div>
                  <span className="text-white font-semibold text-[14px] mt-0.5">{step.title}</span>
                </div>
                <span className="text-lg" style={{ color: "#4B5563", transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>
                  ⌄
                </span>
              </div>
              {isOpen && (
                <div className="px-4 pb-4 pt-0">
                  <p className="text-[13px] leading-relaxed" style={{ color: "#9CA3AF" }}>
                    {step.body}
                  </p>
                </div>
              )}
            </button>
          );
        })}

        <div
          className="rounded-2xl px-4 py-3 flex items-center gap-3"
          style={{ backgroundColor: "#13131F", border: "1px solid #1E1E35" }}
        >
          <span className="text-xl">🔄</span>
          <p className="text-[13px]" style={{ color: "#6B7280" }}>
            Each session is unique. The AI never responds the same way twice.
          </p>
        </div>
      </div>

      <div className="px-5 pb-10 pt-4">
        <button
          onClick={() => setStarted(true)}
          className="w-full py-4 rounded-2xl text-white font-semibold text-[16px]"
          style={{ backgroundColor: "#6366F1", border: "none", cursor: "pointer" }}
        >
          I get it — let's start →
        </button>
      </div>
    </div>
  );
}
