import { useState } from "react";

const SAMPLE_MESSAGES = [
  { from: "ai", text: "I've been thinking about your pitch and I'm not sure the timing is right." },
  { from: "user", text: "I understand your concern. Can you tell me more about what's holding you back?" },
  { from: "ai", text: "Budget's tight this quarter. Also honestly, I'd need sign-off from three people above me." },
  { from: "user", text: "What if we started with a smaller pilot? Lower risk, easier to get approval." },
];

export function MeetYourPartner() {
  const [agreed, setAgreed] = useState(false);
  const [visibleCount, setVisibleCount] = useState(2);

  return (
    <div
      className="w-[390px] h-[844px] flex flex-col overflow-hidden"
      style={{ backgroundColor: "#09090F", fontFamily: "system-ui, sans-serif" }}
    >
      <div className="flex-1 overflow-hidden flex flex-col">
        <div className="px-6 pt-14 pb-4">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold text-white"
              style={{ background: "linear-gradient(135deg, #6366F1, #8B5CF6)" }}>
              A
            </div>
            <div>
              <div className="text-white font-semibold text-[15px]">Alex</div>
              <div className="text-[12px] flex items-center gap-1" style={{ color: "#10B981" }}>
                <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: "#10B981" }} />
                Your AI practice partner
              </div>
            </div>
            <div className="ml-auto px-3 py-1 rounded-full text-[11px] font-semibold"
              style={{ backgroundColor: "#6366F122", color: "#818CF8", border: "1px solid #6366F133" }}>
              Always available
            </div>
          </div>

          <h1 className="text-white text-[24px] font-bold leading-tight mb-2">
            See what a session feels like
          </h1>
          <p className="text-[14px] leading-relaxed" style={{ color: "#6B7280" }}>
            Alex plays the other person. You respond naturally. Here's a real example — a tricky conversation with a manager.
          </p>
        </div>

        <div
          className="mx-5 rounded-2xl p-4 flex flex-col gap-3 overflow-hidden"
          style={{ backgroundColor: "#13131F", border: "1px solid #1E1E35", maxHeight: 280 }}
        >
          <div className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: "#4B5563" }}>
            Scenario: Pitching to a resistant manager
          </div>
          {SAMPLE_MESSAGES.slice(0, visibleCount).map((msg, i) => (
            <div key={i} className={`flex ${msg.from === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className="max-w-[80%] px-3.5 py-2.5 rounded-2xl text-[13px] leading-relaxed"
                style={{
                  backgroundColor: msg.from === "user" ? "#6366F1" : "#1E1E35",
                  color: msg.from === "user" ? "#fff" : "#D1D5DB",
                  borderBottomRightRadius: msg.from === "user" ? 4 : undefined,
                  borderBottomLeftRadius: msg.from === "ai" ? 4 : undefined,
                }}
              >
                {msg.text}
              </div>
            </div>
          ))}
          {visibleCount < SAMPLE_MESSAGES.length && (
            <button
              onClick={() => setVisibleCount((v) => Math.min(v + 2, SAMPLE_MESSAGES.length))}
              className="text-[12px] text-center py-1"
              style={{ color: "#6366F1", background: "none", border: "none", cursor: "pointer" }}
            >
              See more of the conversation ↓
            </button>
          )}
        </div>

        <div className="px-5 pt-5 flex flex-col gap-3">
          <div className="flex gap-4">
            {[
              { label: "10k+", sub: "Sessions practiced" },
              { label: "4.8★", sub: "User rating" },
              { label: "94%", sub: "Feel more prepared" },
            ].map((stat) => (
              <div key={stat.label} className="flex-1 rounded-xl py-3 px-2 text-center"
                style={{ backgroundColor: "#13131F", border: "1px solid #1E1E35" }}>
                <div className="text-white font-bold text-[16px]">{stat.label}</div>
                <div className="text-[10px] mt-0.5" style={{ color: "#6B7280" }}>{stat.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="px-5 pb-10 pt-4 flex flex-col gap-3">
        <label className="flex items-start gap-3 cursor-pointer" onClick={() => setAgreed(!agreed)}>
          <div className="w-5 h-5 rounded flex items-center justify-center mt-0.5 flex-shrink-0"
            style={{ backgroundColor: agreed ? "#6366F1" : "transparent", border: `2px solid ${agreed ? "#6366F1" : "#374151"}` }}>
            {agreed && <span className="text-white text-xs">✓</span>}
          </div>
          <span className="text-[12px] leading-relaxed" style={{ color: "#6B7280" }}>
            I understand Alex is an AI and conversations are for practice only.
          </span>
        </label>
        <button
          disabled={!agreed}
          className="w-full py-4 rounded-2xl text-white font-semibold text-[16px]"
          style={{
            background: agreed ? "linear-gradient(135deg, #6366F1, #8B5CF6)" : "#1C1C2E",
            color: agreed ? "#fff" : "#4B5563",
            border: "none",
            cursor: agreed ? "pointer" : "not-allowed",
          }}
        >
          Start a session with Alex →
        </button>
      </div>
    </div>
  );
}
