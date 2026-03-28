import type { ConversationState } from "./conversation-state";

export type ResponseStyle = "question" | "pushback" | "explain" | "short" | "deflect" | "vulnerable";

const OPENER_POOL = [
  "Okay…",
  "Hold on—",
  "Wait.",
  "Yeah…",
  "I mean…",
  "Look,",
  "Honestly?",
  "Alright,",
  "So…",
  "Hmm.",
  "Right…",
  "Fine.",
  "Ugh.",
  "…okay.",
  "Listen,",
  "Wow.",
  "Seriously?",
  "Huh.",
];

const STYLE_PROMPTS: Record<ResponseStyle, string> = {
  question: `RESPONSE STYLE THIS TURN: Ask a direct, casual question. Don't explain — probe. Examples: "What do you mean by that?", "And that's my fault how?", "So what are you saying?"`,
  pushback: `RESPONSE STYLE THIS TURN: Push back. Disagree or challenge what they said. Don't be aggressive, but don't fold. Examples: "That's not really fair.", "I don't think that's true.", "You're making it sound like I don't care."`,
  explain: `RESPONSE STYLE THIS TURN: Explain your perspective briefly. Share your side without over-talking. Keep it to 1-2 sentences max. Examples: "The reason I did that is…", "It's not that simple—", "There's more to it than that."`,
  short: `RESPONSE STYLE THIS TURN: Be short and blunt. One sentence max, maybe just a few words. Examples: "Okay.", "Sure.", "If you say so.", "…fine.", "Whatever."`,
  deflect: `RESPONSE STYLE THIS TURN: Deflect or dodge slightly. Change angle or avoid answering directly. Examples: "That's not really the point.", "Can we not do this right now?", "I don't wanna get into that."`,
  vulnerable: `RESPONSE STYLE THIS TURN: Show a small crack of vulnerability. Let something real slip through briefly. Examples: "…that actually hurt.", "I don't know what you want me to say.", "I'm trying, okay?"`,
};

export function selectResponseStyle(state: ConversationState, turnCount: number, lastStyle: string = ""): ResponseStyle {
  const pickFromWeights = (weights: [ResponseStyle, number][]): ResponseStyle => {
    const filtered = lastStyle
      ? weights.map(([s, w]) => [s, s === lastStyle ? w * 0.15 : w] as [ResponseStyle, number])
      : weights;
    const total = filtered.reduce((sum, [, w]) => sum + w, 0);
    let r = Math.random() * total;
    for (const [style, weight] of filtered) {
      r -= weight;
      if (r <= 0) return style;
    }
    return filtered[filtered.length - 1][0];
  };

  if (state.frustration > 70 || state.patience < 30) {
    return pickFromWeights([["short", 0.45], ["pushback", 0.30], ["deflect", 0.15], ["question", 0.10]]);
  }

  if (state.defensiveness > 60) {
    return pickFromWeights([["pushback", 0.40], ["question", 0.25], ["short", 0.15], ["deflect", 0.12], ["vulnerable", 0.08]]);
  }

  if (state.openness > 60 && state.trust > 50) {
    return pickFromWeights([["explain", 0.35], ["vulnerable", 0.25], ["question", 0.20], ["short", 0.20]]);
  }

  if (turnCount < 3) {
    return pickFromWeights([["question", 0.40], ["explain", 0.30], ["short", 0.15], ["pushback", 0.15]]);
  }

  return pickFromWeights([["question", 0.25], ["pushback", 0.20], ["explain", 0.15], ["short", 0.15], ["deflect", 0.13], ["vulnerable", 0.12]]);
}

export function getStylePrompt(style: ResponseStyle): string {
  return STYLE_PROMPTS[style];
}

export function getRandomOpener(lastOpener: string = ""): string {
  const candidates = lastOpener
    ? OPENER_POOL.filter((o) => o !== lastOpener)
    : OPENER_POOL;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function calculateResponseDelay(state: ConversationState): number {
  const intensity =
    state.frustration * 0.35 +
    state.defensiveness * 0.25 +
    (100 - state.patience) * 0.25 +
    (100 - state.trust) * 0.15;

  const normalized = Math.max(0, Math.min(100, intensity));

  const minDelay = 200;
  const maxDelay = 1200;
  const delay = maxDelay - (normalized / 100) * (maxDelay - minDelay);

  const jitter = (Math.random() - 0.5) * 150;

  return Math.round(Math.max(minDelay, Math.min(maxDelay, delay + jitter)));
}
