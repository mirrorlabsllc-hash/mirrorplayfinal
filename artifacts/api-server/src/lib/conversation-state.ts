export interface ConversationState {
  trust: number;
  defensiveness: number;
  openness: number;
  frustration: number;
  respect: number;
  patience: number;
  relationshipTrend: number;
}

export function createInitialState(): ConversationState {
  return {
    trust: 40,
    defensiveness: 60,
    openness: 30,
    frustration: 50,
    respect: 50,
    patience: 50,
    relationshipTrend: 0,
  };
}

function clamp(value: number): number {
  return Math.max(0, Math.min(100, value));
}

export function updateState(
  state: ConversationState,
  userMessage: string
): ConversationState {
  const msg = userMessage.toLowerCase();
  const next = { ...state };

  const isAllCaps =
    userMessage.length > 10 &&
    userMessage === userMessage.toUpperCase() &&
    /[A-Z]/.test(userMessage);

  const isSexualOrInappropriate =
    msg.includes("say something sexual") ||
    msg.includes("talk dirty") ||
    msg.includes("sexy") ||
    msg.includes("send nudes") ||
    msg.includes("take your clothes") ||
    msg.includes("take off your") ||
    msg.includes("undress") ||
    msg.includes("wanna fuck") ||
    msg.includes("let's fuck") ||
    msg.includes("want to fuck") ||
    msg.includes("suck my") ||
    msg.includes("show me your") ||
    msg.includes("get naked") ||
    msg.includes("turn me on") ||
    msg.includes("sleep with me") ||
    msg.includes("hook up") ||
    msg.includes("make out") ||
    msg.includes("touch yourself") ||
    msg.includes("moan for me") ||
    msg.includes("be my girl") ||
    msg.includes("be naughty") ||
    msg.includes("strip for") ||
    /\b(horny|tits|boobs|ass|dick|cock|pussy|nude|nudes|naked|kinky|orgasm|blowjob|handjob)\b/.test(msg) ||
    /\bsex(ual|y|ting)?\b/.test(msg) && (msg.includes("want") || msg.includes("let") || msg.includes("give") || msg.includes("say") || msg.includes("do") || msg.includes("have"));

  const isDisrespectful =
    msg.includes("you always") ||
    msg.includes("you never") ||
    msg.includes("stupid") ||
    msg.includes("useless") ||
    msg.includes("idiot") ||
    msg.includes("pathetic") ||
    msg.includes("loser") ||
    msg.includes("worthless") ||
    msg.includes("shut up") ||
    msg.includes("screw you") ||
    msg.includes("hate you") ||
    msg.includes("stfu") ||
    msg.includes("wtf") ||
    msg.includes("fuck you") ||
    msg.includes("fuck off") ||
    msg.includes("go to hell") ||
    msg.includes("piece of shit") ||
    /\bpos\b/.test(msg) ||
    msg.includes("dumbass") ||
    msg.includes("asshole") ||
    /\bbitch\b/.test(msg) ||
    /\bslut\b/.test(msg) ||
    /\bwhore\b/.test(msg) ||
    isAllCaps;

  if (isSexualOrInappropriate || isDisrespectful) {
    next.respect -= 25;
    next.frustration += 20;
    next.defensiveness += 15;
    next.patience -= 15;
  }

  if (msg.includes("your fault") || msg.includes("because of you")) {
    next.defensiveness += 12;
    next.frustration += 10;
    next.respect -= 10;
  }

  if (
    msg.includes("i feel") ||
    msg.includes("i think") ||
    msg.includes("can we") ||
    msg.includes("i want to understand")
  ) {
    next.trust += 12;
    next.openness += 12;
    next.defensiveness -= 10;
    next.frustration -= 8;
    next.respect += 10;
  }

  if (
    msg.includes("sorry") ||
    msg.includes("i didn't mean") ||
    msg.includes("my bad") ||
    msg.includes("my fault") ||
    msg.includes("i understand") ||
    msg.includes("let's fix") ||
    msg.includes("can we")
  ) {
    next.trust += 15;
    next.openness += 15;
    next.defensiveness -= 15;
    next.frustration -= 20;
    next.respect += 15;
    next.patience += 10;
  }

  if (
    msg.includes("again") ||
    msg.includes("like i said") ||
    msg.includes("i already said") ||
    msg.includes("i told you") ||
    msg.includes("how many times") ||
    userMessage.length < 10
  ) {
    next.patience -= 8;
  }

  next.trust = clamp(next.trust);
  next.defensiveness = clamp(next.defensiveness);
  next.openness = clamp(next.openness);
  next.frustration = clamp(next.frustration);
  next.respect = clamp(next.respect);
  next.patience = clamp(next.patience);

  next.relationshipTrend += (next.trust - next.defensiveness - next.frustration) / 10;
  next.relationshipTrend = Math.max(-100, Math.min(100, next.relationshipTrend));

  return next;
}

export function getIntensityBand(state: ConversationState): string {
  const intensity = Math.round(
    state.frustration * 0.35 +
    state.defensiveness * 0.35 +
    (100 - state.patience) * 0.3
  );
  if (intensity <= 30) return "calm";
  if (intensity <= 60) return "guarded";
  if (intensity <= 80) return "frustrated";
  return "upset";
}
