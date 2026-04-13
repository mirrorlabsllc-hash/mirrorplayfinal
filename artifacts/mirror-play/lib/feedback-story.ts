import type {
  ConversationStateSnapshot,
  FeedbackResponse,
  TurnMeta,
} from "@/lib/types";
import {
  getSafetyScore,
  getTensionScore,
  getReceptivityScore,
  getToneBucket,
} from "@/lib/emotion-ui";

export type FeedbackTimelineMessage = {
  role: "user" | "assistant";
  content: string;
  meta?: TurnMeta | null;
};

export type EmotionalMetricChange = {
  label: string;
  start: number;
  end: number;
  delta: number;
};

export type TurningPoint = {
  turnIndex: number;
  title: string;
  description: string;
  triggerLine?: string;
};

export type LineInsight = {
  line: string;
  reason: string;
  turnIndex: number;
};

export type ReplayHook = {
  title: string;
  subtitle: string;
  cta: string;
};

export type FeedbackStory = {
  headline: string;
  summary: string;
  outcomeLabel:
    | "strong_repair"
    | "partial_repair"
    | "stalled"
    | "damage"
    | "near_miss";
  turningPoint: TurningPoint | null;
  metrics: EmotionalMetricChange[];
  worked: string[];
  hurt: string[];
  bestLine: LineInsight | null;
  worstLine: LineInsight | null;
  nextRunFix: string;
  replayHook: ReplayHook;
};

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

function getMetaState(meta?: TurnMeta | null): ConversationStateSnapshot | null {
  if (!meta?.state) return null;
  return {
    frustration: meta.state.frustration ?? 0,
    defensiveness: meta.state.defensiveness ?? 0,
    warmth: meta.state.warmth ?? 50,
    trust: meta.state.trust ?? 50,
    openness: meta.state.openness ?? 50,
    pressure: meta.state.pressure ?? 0,
  };
}

function getUserTurns(
  timeline: FeedbackTimelineMessage[],
): Array<{ turnIndex: number; content: string; meta?: TurnMeta | null }> {
  const out: Array<{ turnIndex: number; content: string; meta?: TurnMeta | null }> = [];
  let assistantTurnIndex = -1;

  for (const message of timeline) {
    if (message.role === "assistant") {
      assistantTurnIndex += 1;
      continue;
    }

    out.push({
      turnIndex: assistantTurnIndex + 1,
      content: message.content,
      meta: undefined,
    });
  }

  return out;
}

function getAssistantTurnsWithMeta(
  timeline: FeedbackTimelineMessage[],
): Array<{ turnIndex: number; content: string; meta?: TurnMeta | null }> {
  const out: Array<{ turnIndex: number; content: string; meta?: TurnMeta | null }> = [];
  let assistantTurnIndex = -1;

  for (const message of timeline) {
    if (message.role !== "assistant") continue;
    assistantTurnIndex += 1;
    out.push({
      turnIndex: assistantTurnIndex,
      content: message.content,
      meta: message.meta,
    });
  }

  return out;
}

function firstState(states: Array<Partial<ConversationStateSnapshot> | null>): ConversationStateSnapshot {
  const found = states.find(Boolean) || {};
  return {
    frustration: found.frustration ?? 0,
    defensiveness: found.defensiveness ?? 0,
    warmth: found.warmth ?? 50,
    trust: found.trust ?? 50,
    openness: found.openness ?? 50,
    pressure: found.pressure ?? 0,
  };
}

function lastState(states: Array<Partial<ConversationStateSnapshot> | null>): ConversationStateSnapshot {
  let found: Partial<ConversationStateSnapshot> = {};
  for (let i = states.length - 1; i >= 0; i -= 1) {
    if (states[i]) {
      found = states[i] as Partial<ConversationStateSnapshot>;
      break;
    }
  }
  return {
    frustration: found.frustration ?? 0,
    defensiveness: found.defensiveness ?? 0,
    warmth: found.warmth ?? 50,
    trust: found.trust ?? 50,
    openness: found.openness ?? 50,
    pressure: found.pressure ?? 0,
  };
}

function metricChange(
  label: string,
  start: number,
  end: number,
): EmotionalMetricChange {
  return {
    label,
    start: clamp(start),
    end: clamp(end),
    delta: clamp(end) - clamp(start),
  };
}

function getOutcomeLabel(
  startState: ConversationStateSnapshot,
  endState: ConversationStateSnapshot,
): FeedbackStory["outcomeLabel"] {
  const startSafety = getSafetyScore(startState);
  const endSafety = getSafetyScore(endState);
  const startTension = getTensionScore(startState);
  const endTension = getTensionScore(endState);

  const safetyGain = endSafety - startSafety;
  const tensionDrop = startTension - endTension;
  const tensionRise = endTension - startTension;

  if (safetyGain >= 12 && tensionDrop >= 10) return "strong_repair";
  if (safetyGain >= 6 || tensionDrop >= 6) return "partial_repair";
  if (safetyGain >= 4 && tensionRise <= 6) return "near_miss";
  if (tensionRise >= 10) return "damage";
  return "stalled";
}

function getHeadline(outcome: FeedbackStory["outcomeLabel"], endState: ConversationStateSnapshot): string {
  const tone = getToneBucket(endState);

  switch (outcome) {
    case "strong_repair":
      return "You helped turn it around";
    case "partial_repair":
      return "You made progress";
    case "near_miss":
      return tone === "repairing" ? "You almost had them" : "This was close";
    case "damage":
      return tone === "shut_down" ? "You lost them here" : "You lost ground fast";
    case "stalled":
    default:
      return tone === "guarded"
        ? "You stayed composed, but they stayed guarded"
        : "The conversation stayed stuck";
  }
}

function getSummary(
  startState: ConversationStateSnapshot,
  endState: ConversationStateSnapshot,
): string {
  const startTone = getToneBucket(startState);
  const endTone = getToneBucket(endState);

  const startSafety = getSafetyScore(startState);
  const endSafety = getSafetyScore(endState);
  const startTension = getTensionScore(startState);
  const endTension = getTensionScore(endState);

  const safetyMoved =
    endSafety > startSafety + 5
      ? "started to feel safer"
      : endSafety < startSafety - 5
      ? "never felt safe enough"
      : "did not meaningfully change in safety";

  const tensionMoved =
    endTension > startTension + 6
      ? "tension rose"
      : endTension < startTension - 6
      ? "tension came down"
      : "tension mostly held steady";

  return `They started ${startTone.replace("_", " ")}, ended ${endTone.replace("_", " ")}, ${tensionMoved}, and the conversation ${safetyMoved}.`;
}

function extractPrimaryIssue(meta?: TurnMeta | null): string | undefined {
  return meta?.behaviorAnalysis?.primaryIssue ?? meta?.behaviorAnalysis?.primaryBehavior;
}

function extractPrimaryPhrase(meta?: TurnMeta | null): string | undefined {
  return (
    meta?.behaviorAnalysis?.primaryMatchedSignal?.phrase ??
    meta?.behaviorAnalysis?.triggers?.[0]?.phrase ??
    undefined
  );
}

function scoreTurningPoint(meta?: TurnMeta | null): number {
  const state = getMetaState(meta);
  if (!state) return 0;

  const tension = getTensionScore(state);
  const safety = getSafetyScore(state);
  const receptivity = getReceptivityScore(state);

  const issueBonus = extractPrimaryIssue(meta) ? 10 : 0;
  const phraseBonus = extractPrimaryPhrase(meta) ? 6 : 0;

  return tension + (100 - safety) * 0.4 + (100 - receptivity) * 0.3 + issueBonus + phraseBonus;
}

function buildTurningPoint(
  assistantTurns: Array<{ turnIndex: number; content: string; meta?: TurnMeta | null }>,
  userTurns: Array<{ turnIndex: number; content: string; meta?: TurnMeta | null }>,
): TurningPoint | null {
  if (!assistantTurns.length) return null;

  const ranked = [...assistantTurns]
    .filter((turn) => turn.meta?.state)
    .sort((a, b) => scoreTurningPoint(b.meta) - scoreTurningPoint(a.meta));

  const picked = ranked[0];
  if (!picked) return null;

  const pairedUserTurn =
    [...userTurns].reverse().find((turn) => turn.turnIndex <= picked.turnIndex) ?? null;

  const issue = extractPrimaryIssue(picked.meta);
  const phrase = extractPrimaryPhrase(picked.meta);
  const state = getMetaState(picked.meta) ?? {
    frustration: 0,
    defensiveness: 0,
    warmth: 50,
    trust: 50,
    openness: 50,
    pressure: 0,
  };

  const tension = getTensionScore(state);
  const safety = getSafetyScore(state);

  let title = "The moment it shifted";
  let description = "This is where the conversation changed direction.";

  if (issue) {
    const normalized = issue.replace(/_/g, " ");
    if (normalized.includes("blame")) {
      title = "Blame changed the tone";
      description = "This is where blame made the conversation harder to recover.";
    } else if (normalized.includes("dismiss")) {
      title = "They felt dismissed here";
      description = "This is where the tone hardened and trust became harder to rebuild.";
    } else if (normalized.includes("pressure")) {
      title = "Pressure took over here";
      description = "This is where the conversation started feeling too intense.";
    } else if (normalized.includes("repair") || normalized.includes("respect")) {
      title = "This was the first real opening";
      description = "This is where the tone finally started to soften.";
    }
  } else if (tension >= 70 && safety <= 40) {
    title = "This is where you lost them";
    description = "This is where defensiveness and tension took over.";
  }

  if (phrase) {
    description += ` The line that mattered most was "${phrase}".`;
  }

  return {
    turnIndex: picked.turnIndex,
    title,
    description,
    ...(pairedUserTurn?.content ? { triggerLine: pairedUserTurn.content } : {}),
  };
}

function sentenceCase(input: string): string {
  if (!input) return input;
  return input.charAt(0).toUpperCase() + input.slice(1);
}

function pickWorked(feedback: FeedbackResponse, endState: ConversationStateSnapshot): string[] {
  const positives = feedback.feedback
    .filter((item) => item.type === "positive")
    .map((item) => sentenceCase(item.message.trim()))
    .slice(0, 3);

  if (positives.length >= 2) return positives;

  const fallback: string[] = [];
  if (getSafetyScore(endState) >= 55) fallback.push("You made the conversation feel safer by the end.");
  if (getReceptivityScore(endState) >= 55) fallback.push("They stayed more open than they looked at first.");
  if (getTensionScore(endState) <= 50) fallback.push("You kept the tone from fully boiling over.");

  return [...positives, ...fallback].slice(0, 3);
}

function pickHurt(feedback: FeedbackResponse, endState: ConversationStateSnapshot): string[] {
  const negatives = feedback.feedback
    .filter((item) => item.type === "improvement")
    .map((item) => sentenceCase(item.message.trim()))
    .slice(0, 3);

  if (negatives.length >= 2) return negatives;

  const fallback: string[] = [];
  if (getTensionScore(endState) >= 65) fallback.push("The conversation stayed more tense than it needed to.");
  if (getSafetyScore(endState) <= 45) fallback.push("They never felt fully safe with your tone.");
  if (getReceptivityScore(endState) <= 40) fallback.push("You pushed before they were ready to open up.");

  return [...negatives, ...fallback].slice(0, 3);
}

function buildBestWorstLines(
  feedback: FeedbackResponse,
): { bestLine: LineInsight | null; worstLine: LineInsight | null } {
  const positives = feedback.feedback.filter((item) => item.type === "positive");
  const negatives = feedback.feedback.filter((item) => item.type === "improvement");

  const suggestionBest = feedback.suggestions?.[0];
  const suggestionWorst = feedback.suggestions?.[0];

  const bestLine =
    suggestionBest?.improved
      ? {
          line: suggestionBest.improved,
          reason: positives[0]?.message ?? "This is closer to the tone that helps people stay open.",
          turnIndex: 0,
        }
      : null;

  const worstLine =
    suggestionWorst?.original
      ? {
          line: suggestionWorst.original,
          reason: negatives[0]?.message ?? "This line cost you more than it looked like in the moment.",
          turnIndex: 0,
        }
      : null;

  return { bestLine, worstLine };
}

function buildNextRunFix(
  outcome: FeedbackStory["outcomeLabel"],
  hurt: string[],
  turningPoint: TurningPoint | null,
): string {
  const text = `${hurt.join(" ")} ${turningPoint?.description ?? ""}`.toLowerCase();

  if (text.includes("blame")) return "Replace blame with observation.";
  if (text.includes("pressure")) return "Slow down before pushing your point.";
  if (text.includes("safe")) return "Show understanding before making your case.";
  if (text.includes("guard")) return "Lower the threat before asking for change.";
  if (text.includes("dismiss")) return "Acknowledge their side before correcting them.";

  switch (outcome) {
    case "damage":
      return "Reduce pressure earlier.";
    case "near_miss":
      return "Keep the better tone you found late.";
    case "partial_repair":
      return "Try getting to the softer tone sooner.";
    case "strong_repair":
      return "See if you can create the same repair earlier.";
    case "stalled":
    default:
      return "Open them up before trying to resolve it.";
  }
}

function buildReplayHook(
  outcome: FeedbackStory["outcomeLabel"],
  nextRunFix: string,
): ReplayHook {
  switch (outcome) {
    case "strong_repair":
      return {
        title: "Good recovery",
        subtitle: "Now see if you can do it earlier.",
        cta: "Run it back",
      };
    case "partial_repair":
      return {
        title: "You were getting somewhere",
        subtitle: nextRunFix,
        cta: "Try the better version",
      };
    case "near_miss":
      return {
        title: "This was close",
        subtitle: "One better response could’ve changed the outcome.",
        cta: "Run it back",
      };
    case "damage":
      return {
        title: "You lost them here",
        subtitle: nextRunFix,
        cta: "Replay with less pressure",
      };
    case "stalled":
    default:
      return {
        title: "You stayed in it",
        subtitle: nextRunFix,
        cta: "Take another shot",
      };
  }
}

export function buildFeedbackStory(
  feedback: FeedbackResponse,
  timeline: FeedbackTimelineMessage[],
): FeedbackStory {
  const assistantTurns = getAssistantTurnsWithMeta(timeline);
  const userTurns = getUserTurns(timeline);

  const states = assistantTurns.map((turn) => getMetaState(turn.meta));
  const startState = firstState(states);
  const endState = lastState(states);

  const metrics = [
    metricChange("How safe it felt", getSafetyScore(startState), getSafetyScore(endState)),
    metricChange("How tense it got", getTensionScore(startState), getTensionScore(endState)),
    metricChange("How open they stayed", getReceptivityScore(startState), getReceptivityScore(endState)),
  ];

  const outcomeLabel = getOutcomeLabel(startState, endState);
  const headline = getHeadline(outcomeLabel, endState);
  const summary = getSummary(startState, endState);
  const turningPoint = buildTurningPoint(assistantTurns, userTurns);
  const worked = pickWorked(feedback, endState);
  const hurt = pickHurt(feedback, endState);
  const { bestLine, worstLine } = buildBestWorstLines(feedback);
  const nextRunFix = buildNextRunFix(outcomeLabel, hurt, turningPoint);
  const replayHook = buildReplayHook(outcomeLabel, nextRunFix);

  return {
    headline,
    summary,
    outcomeLabel,
    turningPoint,
    metrics,
    worked,
    hurt,
    bestLine,
    worstLine,
    nextRunFix,
    replayHook,
  };
}
