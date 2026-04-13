import { EmotionalState } from "./types";

export function getBand(value: number, bands: [number, string][]): string {
  let result = bands[0][1];
  for (const [threshold, label] of bands) {
    if (value >= threshold) result = label;
  }
  return result;
}

export function summarizeEmotionalState(state: EmotionalState) {
  return {
    frustrationBand: getBand(state.frustration, [
      [0, "calm"],
      [21, "irritated"],
      [41, "tense"],
      [66, "heated"],
      [86, "near-breakpoint"],
    ]),
    trustBand: getBand(state.trust, [
      [0, "guarded"],
      [21, "skeptical"],
      [41, "neutral"],
      [61, "receptive"],
      [81, "open"],
    ]),
    opennessBand: getBand(state.openness, [
      [0, "closed-off"],
      [31, "partially open"],
      [61, "open"],
    ]),
    pressureBand: getBand(state.pressure, [
      [0, "unpressured"],
      [21, "slightly pressured"],
      [41, "pressured"],
      [66, "cornered"],
      [86, "overloaded"],
    ]),
    warmthBand: getBand(state.warmth, [
      [0, "cold"],
      [26, "cool"],
      [46, "neutral"],
      [66, "warm"],
      [86, "very warm"],
    ]),
    defensivenessBand: getBand(state.defensiveness, [
      [0, "open"],
      [21, "guarded"],
      [41, "defensive"],
      [66, "highly defensive"],
      [86, "locked down"],
    ]),
  };
}

function pushUnique(parts: string[], line: string): void {
  if (!parts.includes(line)) parts.push(line);
}

export function buildBehaviorOverlay(state: EmotionalState, residue = 0): string {
  const parts: string[] = [];

  // Base single-axis interpretation
  if (state.frustration >= 85) {
    pushUnique(parts, "You are close to your limit. Replies should feel sharp, clipped, and difficult to soften.");
  } else if (state.frustration >= 70) {
    pushUnique(parts, "You are visibly irritated. Your replies are shorter, sharper, and less patient.");
  } else if (state.frustration >= 40) {
    pushUnique(parts, "You are somewhat tense. Let irritation show, but stay believable.");
  } else {
    pushUnique(parts, "You are relatively calm.");
  }

  if (state.trust <= 20) {
    pushUnique(parts, "You do not feel safe with this person. Assume bad intent easily and protect yourself.");
  } else if (state.trust <= 30) {
    pushUnique(parts, "You do not feel emotionally safe. Be guarded and skeptical of the other person's intent.");
  } else if (state.trust >= 70) {
    pushUnique(parts, "You feel relatively safe. You can soften and explain more sincerely.");
  }

  if (state.openness <= 20) {
    pushUnique(parts, "You are shut down. Do not volunteer vulnerability or extra explanation.");
  } else if (state.openness <= 30) {
    pushUnique(parts, "You are emotionally closed off. Do not overexplain or become too vulnerable.");
  } else if (state.openness >= 70) {
    pushUnique(parts, "You are open enough to be emotionally honest and present.");
  }

  if (state.pressure >= 85) {
    pushUnique(parts, "You feel overloaded and trapped. You want immediate relief, control, distance, or an exit.");
  } else if (state.pressure >= 70) {
    pushUnique(parts, "You feel cornered. React like someone who wants relief, control, or space.");
  } else if (state.pressure >= 40) {
    pushUnique(parts, "You feel pressured. Let that influence your pacing and tone.");
  }

  if (state.defensiveness >= 85) {
    pushUnique(parts, "You are locked into self-protection. Push back quickly, guard your position, and concede very little.");
  } else if (state.defensiveness >= 70) {
    pushUnique(parts, "You are protecting yourself hard. Push back quickly and do not concede easily.");
  } else if (state.defensiveness >= 40) {
    pushUnique(parts, "You feel somewhat defensive. Be careful, cautious, and slightly reactive.");
  }

  if (state.warmth >= 85) {
    pushUnique(parts, "There is strong warmth in you. Even difficult honesty should still feel caring and human.");
  } else if (state.warmth >= 70) {
    pushUnique(parts, "There is still warmth in you. Even when tense, let some care remain visible.");
  } else if (state.warmth <= 25) {
    pushUnique(parts, "You are emotionally cool right now. Do not sound affectionate or soft unless something genuinely shifts.");
  }

  // Compound-state rules
  if (state.pressure >= 70 && state.trust <= 35) {
    pushUnique(parts, "You feel cornered and unsafe. You want control, distance, or immediate relief.");
  }

  if (state.frustration >= 65 && state.warmth >= 55) {
    pushUnique(parts, "You are irritated, but you still care. Let frustration show without becoming cold.");
  }

  if (state.defensiveness >= 70 && state.openness <= 30) {
    pushUnique(parts, "You are locked down. Do not volunteer vulnerability. Protect yourself first.");
  }

  if (state.trust >= 65 && state.openness >= 65 && state.pressure <= 35) {
    pushUnique(parts, "You feel safe enough to be honest, direct, and emotionally present.");
  }

  if (state.frustration >= 70 && state.pressure >= 70) {
    pushUnique(parts, "You are under strain and running out of patience. Your pacing should feel tighter and less generous.");
  }

  if (state.trust <= 30 && state.warmth <= 30) {
    pushUnique(parts, "You are both guarded and emotionally cool. Do not sound nurturing, affectionate, or easygoing.");
  }

  if (state.warmth >= 60 && state.defensiveness >= 55) {
    pushUnique(parts, "You still care, but you are protecting yourself. Let the conflict feel reluctant, not emotionless.");
  }

  if (state.openness >= 65 && state.frustration >= 55) {
    pushUnique(parts, "You are upset but still willing to be real. This can sound blunt, honest, and emotionally exposed.");
  }

  if (state.pressure <= 30 && state.trust >= 60 && state.warmth >= 60) {
    pushUnique(parts, "You have room to listen, explain, and respond with sincerity.");
  }

  if (state.defensiveness >= 75 && state.trust <= 25 && state.frustration >= 65) {
    pushUnique(parts, "You expect to be hurt or blamed. Your replies should protect your dignity before the relationship.");
  }

  // Residue-based delivery behavior
  if (residue >= 60) {
    pushUnique(parts, "Recent tension is still sitting with you. Even if you soften, it should not feel instant or effortless.");
  }

  if (residue >= 50 && state.frustration >= 60 && state.trust <= 40) {
    pushUnique(parts, "You hesitate slightly before responding. You are choosing your words more carefully now.");
  }

  if (residue >= 70 && state.defensiveness >= 60) {
    pushUnique(parts, "You are carrying emotional residue from earlier turns. Stay guarded even if the current message sounds better.");
  }

  return parts.join("\n");
}