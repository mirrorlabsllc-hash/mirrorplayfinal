import { useState } from "react";

const CATEGORIES = [
  {
    id: "work",
    emoji: "💼",
    label: "Work & Career",
    sub: "Boss, colleagues, salary talks",
    color: "#6366F1",
    bg: "#EEF2FF",
  },
  {
    id: "family",
    emoji: "🏠",
    label: "Family",
    sub: "Parents, siblings, partners",
    color: "#10B981",
    bg: "#ECFDF5",
  },
  {
    id: "friends",
    emoji: "🤝",
    label: "Friendships",
    sub: "Setting limits, resolving tension",
    color: "#F59E0B",
    bg: "#FFFBEB",
  },
  {
    id: "romantic",
    emoji: "💛",
    label: "Romantic",
    sub: "Partners, dating, vulnerability",
    color: "#EC4899",
    bg: "#FDF2F8",
  },
  {
    id: "other",
    emoji: "✦",
    label: "Something else",
    sub: "I'll know it when I see it",
    color: "#8B5CF6",
    bg: "#F5F3FF",
  },
];

export function PickYourBattle() {
  const [selected, setSelected] = useState<string | null>(null);
  const [screen, setScreen] = useState<"pick" | "ready">("pick");

  if (screen === "ready") {
    const cat = CATEGORIES.find((c) => c.id === selected)!;
    return (
      <div className="w-[390px] h-[844px] flex flex-col items-center justify-center px-8 gap-8" style={{ backgroundColor: "#0F0F1A", fontFamily: "system-ui, sans-serif" }}>
        <div className="w-20 h-20 rounded-full flex items-center justify-center text-4xl" style={{ backgroundColor: cat.bg }}>
          {cat.emoji}
        </div>
        <div className="text-center flex flex-col gap-3">
          <h2 className="text-white text-2xl font-bold">{cat.label}</h2>
          <p style={{ color: "#9CA3AF" }} className="text-[15px] leading-relaxed">
            We'll find you the right scenario to practice. Let's build that confidence.
          </p>
        </div>
        <button
          onClick={() => setScreen("pick")}
          className="w-full py-4 rounded-2xl text-white font-semibold text-[16px]"
          style={{ backgroundColor: cat.color, border: "none", cursor: "pointer" }}
        >
          Find my first scenario →
        </button>
        <button
          onClick={() => setScreen("pick")}
          style={{ background: "none", border: "none", cursor: "pointer", color: "#6B7280", fontSize: 14 }}
        >
          ← Choose differently
        </button>
      </div>
    );
  }

  return (
    <div
      className="w-[390px] h-[844px] flex flex-col"
      style={{ backgroundColor: "#0F0F1A", fontFamily: "system-ui, sans-serif" }}
    >
      <div className="flex flex-col pt-16 pb-6 px-6">
        <p className="text-xs font-semibold tracking-widest uppercase mb-3" style={{ color: "#6366F1" }}>
          Step 1 of 2
        </p>
        <h1 className="text-white text-[28px] font-bold leading-tight">
          What kind of conversation do you want to practice?
        </h1>
        <p className="mt-2 text-[14px]" style={{ color: "#6B7280" }}>
          Choose a focus area — you can always switch later.
        </p>
      </div>

      <div className="flex flex-col gap-3 px-5 flex-1 overflow-auto pb-4">
        {CATEGORIES.map((cat) => {
          const isSelected = selected === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setSelected(cat.id)}
              className="flex items-center gap-4 rounded-2xl px-4 py-4 text-left transition-all"
              style={{
                backgroundColor: isSelected ? cat.color + "22" : "#1C1C2E",
                border: `1.5px solid ${isSelected ? cat.color : "#2A2A40"}`,
                cursor: "pointer",
                outline: "none",
              }}
            >
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
                style={{ backgroundColor: cat.bg }}
              >
                {cat.emoji}
              </div>
              <div className="flex flex-col">
                <span className="font-semibold text-[15px]" style={{ color: isSelected ? cat.color : "#E5E7EB" }}>
                  {cat.label}
                </span>
                <span className="text-[12px]" style={{ color: "#6B7280" }}>
                  {cat.sub}
                </span>
              </div>
              {isSelected && (
                <div className="ml-auto w-5 h-5 rounded-full flex items-center justify-center text-white text-xs font-bold"
                  style={{ backgroundColor: cat.color }}>✓</div>
              )}
            </button>
          );
        })}
      </div>

      <div className="px-5 pb-10 pt-2">
        <button
          disabled={!selected}
          onClick={() => selected && setScreen("ready")}
          className="w-full py-4 rounded-2xl text-white font-semibold text-[16px] transition-all"
          style={{
            backgroundColor: selected ? "#6366F1" : "#2A2A40",
            color: selected ? "#fff" : "#4B5563",
            border: "none",
            cursor: selected ? "pointer" : "not-allowed",
          }}
        >
          {selected ? `Start with ${CATEGORIES.find(c => c.id === selected)?.label} →` : "Pick a focus to continue"}
        </button>
      </div>
    </div>
  );
}
