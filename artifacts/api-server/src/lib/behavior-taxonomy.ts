import { getScenarioBehaviorProfile, type ReactionTraits, type ScenarioKind } from "./scenario-behavior-profiles";

const NEGATIVE_BEHAVIOR_CATEGORIES = [
  "blame",
  "accusation",
  "contempt",
  "insult",
  "mockery",
  "sarcasm",
  "dismissal",
  "invalidation",
  "defensiveness",
  "excuse_making",
  "minimization",
  "gaslighting_like_reframing",
  "stonewalling",
  "shutdown",
  "avoidance",
  "passive_aggression",
  "guilt_tripping",
  "manipulation",
  "pressure",
  "intimidation",
  "threat",
  "vulgarity",
  "sexual_impropriety",
  "disrespect",
  "condescension",
  "hostility",
  "impatience",
  "controlling_language",
  "exaggeration_absolutes",
  "emotional_dumping",
] as const;

const POSITIVE_BEHAVIOR_CATEGORIES = [
  "accountability",
  "apology",
  "repair_attempt",
  "validation",
  "empathy",
  "curiosity",
  "reflective_listening",
  "clarification",
  "calmness",
  "tact",
  "directness_respectful",
  "collaboration",
  "reassurance",
  "encouragement",
  "appreciation",
  "gratitude",
  "ownership",
  "vulnerability",
  "honesty",
  "emotional_regulation",
  "boundary_setting_respectful",
  "de_escalation",
  "problem_solving",
  "patience",
  "compromise",
  "perspective_taking",
  "invitation_to_dialogue",
  "respect",
  "professionalism",
  "consistency_follow_through",
] as const;

export const ALL_BEHAVIOR_CATEGORIES = [
  ...NEGATIVE_BEHAVIOR_CATEGORIES,
  ...POSITIVE_BEHAVIOR_CATEGORIES,
] as const;

export type BehaviorCategory = (typeof ALL_BEHAVIOR_CATEGORIES)[number];
export type BehaviorScores = Record<BehaviorCategory, number>;

export interface BehaviorSignal {
  category: BehaviorCategory;
  score: number;
}

export interface MatchedSignal {
  category: BehaviorCategory;
  phrase: string;
  score: number;
  ruleLabel?: string;
  weight: number;
  label?: string;
}

export interface ReactionAwareContext {
  scenarioKind: ScenarioKind;
  reactionTraits: ReactionTraits;
}

export interface AdaptiveReadinessSignals {
  tendencyTowardBlame: number;
  tendencyTowardShutdown: number;
  tendencyTowardRespectfulRepair: number;
  tendencyTowardOverExplaining: number;
  tendencyTowardEscalationUnderPressure: number;
}

export interface TurnAnalysis {
  scenarioKind?: ScenarioKind;
  scenarioReaction?: ReactionAwareContext;
  scenarioReactionTraits?: ReactionTraits;
  scores: BehaviorScores;
  topPositive: BehaviorSignal[];
  topNegative: BehaviorSignal[];
  matchedSignals: MatchedSignal[];
  primaryMatchedSignal?: MatchedSignal;
  secondaryMatchedSignals: MatchedSignal[];
  matches: MatchedSignal[];
  triggers: MatchedSignal[];
  primaryBehavior?: BehaviorCategory;
  primaryIssue?: BehaviorCategory;
  secondaryIssues: BehaviorCategory[];
  secondaryBehaviors: BehaviorCategory[];
  secondaryDrivers: BehaviorCategory[];
  coaching: string[];
  coachingHooks: string[];
  adaptiveReadinessSignals?: AdaptiveReadinessSignals;
  explanation: string;
  signalIntensity: number;
  rewriteSuggestions: RewriteSuggestion[];
}

export type BehaviorMatch = MatchedSignal;

export interface RewriteSuggestion {
  originalSnippet?: string;
  behaviorCategory: BehaviorCategory;
  improved: string;
  purpose: string;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function scoreTo01(rawScore: number): number {
  return clamp01(rawScore / 6);
}

function deriveAdaptiveReadinessSignals(
  topNegative: BehaviorSignal[],
  topPositive: BehaviorSignal[],
): AdaptiveReadinessSignals {
  const scoreByCategory = new Map<BehaviorCategory, number>(
    [...topNegative, ...topPositive].map((signal) => [signal.category, signal.score]),
  );
  const escalation = Math.max(
    scoreByCategory.get("contempt") ?? 0,
    scoreByCategory.get("insult") ?? 0,
    scoreByCategory.get("threat") ?? 0,
    scoreByCategory.get("hostility") ?? 0,
    scoreByCategory.get("intimidation") ?? 0,
  );
  const disrespectfulRepairSignals = [
    scoreByCategory.get("repair_attempt") ?? 0,
    scoreByCategory.get("apology") ?? 0,
    scoreByCategory.get("ownership") ?? 0,
  ];
  const overExplaining = scoreByCategory.get("exaggeration_absolutes") ?? 0;

  return {
    tendencyTowardBlame: scoreTo01(scoreByCategory.get("blame") ?? 0),
    tendencyTowardShutdown: scoreTo01(scoreByCategory.get("shutdown") ?? 0),
    tendencyTowardRespectfulRepair: scoreTo01(Math.max(...disrespectfulRepairSignals)),
    tendencyTowardOverExplaining: scoreTo01(overExplaining),
    tendencyTowardEscalationUnderPressure: scoreTo01(
      Math.max(escalation, scoreByCategory.get("avoidance") ?? 0),
    ),
  };
}

type PatternRule = {
  category: BehaviorCategory;
  pattern: RegExp;
  weight: number;
  label?: string;
};

const EMPTY_SCORES = Object.fromEntries(
  ALL_BEHAVIOR_CATEGORIES.map((category) => [category, 0]),
) as BehaviorScores;

const NEGATIVE_CATEGORY_SET = new Set<BehaviorCategory>(NEGATIVE_BEHAVIOR_CATEGORIES);
const POSITIVE_CATEGORY_SET = new Set<BehaviorCategory>(POSITIVE_BEHAVIOR_CATEGORIES);

const COACHING_HINTS: Record<BehaviorCategory, string> = {
  blame: "Move from blame to ownership and specific impact statements.",
  accusation: "Replace accusation with observable facts and a concrete desired outcome.",
  contempt: "Drop contempt and keep language respectful and specific.",
  insult: "Avoid insults; use direct language tied to behavior.",
  mockery: "Use direct feedback without mocking tone.",
  sarcasm: "Keep tone neutral and literal to reduce confusion and friction.",
  dismissal: "Invite the other perspective before moving on.",
  invalidation: "Acknowledge the emotion before challenging the point.",
  defensiveness: "Answer the concern directly before defending position.",
  excuse_making: "State what you can change now, not just a reason.",
  minimization: "Do not minimize impact; validate why it mattered.",
  gaslighting_like_reframing: "Stay grounded in shared facts and avoid reframing intentions.",
  stonewalling: "Give one clear status update instead of emotional silence.",
  shutdown: "Keep a calm, low-friction invitation open.",
  avoidance: "Address the missed topic directly and move with one request.",
  passive_aggression: "State the need directly; remove passive conflict loops.",
  guilt_tripping: "Replace guilt framing with clear boundaries and next steps.",
  manipulation: "Be transparent and specific about needs and outcomes.",
  pressure: "Release pressure and ask for a slower, clearer pace.",
  intimidation: "Remove coercive language; keep boundaries clear and polite.",
  threat: "Replace threat with stated boundary and consequences only if needed.",
  vulgarity: "Pause tone, then respond with cleaner language.",
  sexual_impropriety: "Stay professional; set explicit boundary and reframe task.",
  disrespect: "Repair with respectful language and one small ask.",
  condescension: "Use equal language; avoid talking down.",
  hostility: "Use minimal statements and de-escalate the exchange.",
  impatience: "Acknowledge pace mismatch and ask for a short reset.",
  controlling_language: "Offer options instead of commands.",
  exaggeration_absolutes: "Replace absolutes with bounded, verifiable statements.",
  emotional_dumping: "Validate emotion, then move to one practical action.",
  accountability: "Keep it specific: what happened, and what you will do now.",
  apology: "Name the impact and repair action clearly.",
  repair_attempt: "Back the repair intent with a concrete change.",
  validation: "State what you heard before your own ask.",
  empathy: "Match the feeling first, then discuss the issue.",
  curiosity: "Ask one clarifying question before concluding.",
  reflective_listening: "Reflect and confirm their statement before replying.",
  clarification: "Resolve ambiguity with one direct request for detail.",
  calmness: "Use short, neutral language and controlled pace.",
  tact: "Keep directness with warmth.",
  directness_respectful: "Be direct without crossing into sharpness.",
  collaboration: "Frame the issue as shared problem-solving.",
  reassurance: "Give concise reassurance tied to action.",
  encouragement: "Use brief supportive language tied to progress.",
  appreciation: "Call out useful behaviors before shifting agenda.",
  gratitude: "Express thanks and move toward next step.",
  ownership: "Own your role and commit to follow-through.",
  vulnerability: "Keep vulnerability concrete and bounded.",
  honesty: "Keep honesty concise and non-defensive.",
  emotional_regulation: "Pause, breathe, and choose a neutral request.",
  boundary_setting_respectful: "State one boundary, one reason, one request.",
  de_escalation: "Reduce intensity and return to collaborative language.",
  problem_solving: "Propose one realistic next step.",
  patience: "Hold the line, allow time, avoid rapid escalation.",
  compromise: "Offer a middle ground that both sides can accept.",
  perspective_taking: "Summarize their likely view before your request.",
  invitation_to_dialogue: "Send a short, low-barrier invite.",
  respect: "Protect mutual dignity and acknowledge effort.",
  professionalism: "Use formal clarity: names, limits, and outcomes.",
  consistency_follow_through: "Match words to actions across turns.",
};

const BEHAVIOR_PATTERNS: PatternRule[] = [
  { category: "blame", pattern: /\byou (always|never)\b/i, weight: 1.0 },
  { category: "blame", pattern: /\bbecause of you\b/i, weight: 1.2 },
  { category: "blame", pattern: /\byou\s+are\s+wrong\b/i, weight: 0.8 },
  { category: "accusation", pattern: /\byou (are|were) (lying|making it up|misleading)/i, weight: 1.2 },
  { category: "accusation", pattern: /\byou did (it|this|that) on purpose\b/i, weight: 1.1 },
  { category: "contempt", pattern: /\b(stupid|idiot|pathetic|useless|worthless|moron)\b/i, weight: 1.1 },
  { category: "contempt", pattern: /\bf\*?uck(ed|ing)?\b|\basshole\b|\bbitch\b|\bgod damn\b/i, weight: 1.4 },
  { category: "insult", pattern: /\bshut up\b|\bgot nothing better\b/i, weight: 0.9 },
  { category: "mockery", pattern: /\b(lol|haha|nice)[^\n]{0,20}\bhow smart\b/i, weight: 0.9 },
  { category: "sarcasm", pattern: /\byeah right\b|\bas if\b|\bthat's rich\b/i, weight: 0.8 },
  { category: "dismissal", pattern: /\bwhatever\b|\bnot interested\b|\bi don't care\b/i, weight: 0.8 },
  { category: "invalidation", pattern: /\byou are overreacting\b|\byour feelings don't matter\b/i, weight: 1.0 },
  { category: "defensiveness", pattern: /\bi'm not wrong\b|\bi'm right\b/i, weight: 0.7 },
  { category: "excuse_making", pattern: /\bif i had known\b|\bi couldn't help\b|\bmy bad because\b/i, weight: 1.0 },
  { category: "minimization", pattern: /\bjust a misunderstanding\b|\bno big deal\b|\bnot that bad\b/i, weight: 0.9 },
  { category: "gaslighting_like_reframing", pattern: /\bthat never happened\b|\bi never said\b|\byou're reading too much\b/i, weight: 1.1 },
  { category: "stonewalling", pattern: /\bi won't talk\b|\bstop this topic\b|\bdo not continue\b/i, weight: 0.9 },
  { category: "shutdown", pattern: /\bi'm done\b|\bleave me alone\b|\bforget it\b/i, weight: 1.1 },
  { category: "shutdown", pattern: /\bi'm over it\b|\bi'm out\b/i, weight: 0.9 },
  { category: "avoidance", pattern: /\bmaybe later\b|\bnot now\b|\bcan't deal with this\b/i, weight: 0.8 },
  { category: "passive_aggression", pattern: /\bif you think\b|\byou can do it if you want\b|\bwhatever you want\b/i, weight: 0.8 },
  { category: "guilt_tripping", pattern: /\bif you loved\b|\bthat's how little you care\b/i, weight: 1.0 },
  { category: "manipulation", pattern: /\byou owe me\b|\bi need this from you\b|\bdon't say no\b/i, weight: 0.9 },
  { category: "pressure", pattern: /\bdo it now\b|\byou need to\b|\bwhy didn't you\b/i, weight: 0.8 },
  { category: "intimidation", pattern: /\bor else\b|\bdon't test me\b|\bI can make this hard\b/i, weight: 1.1 },
  { category: "threat", pattern: /\bi will\b\s+(not work with you|make sure|take it further|tell your|tell them)\b/i, weight: 1.4 },
  { category: "sexual_impropriety", pattern: /\beat my dick off\b/i, weight: 1.6, label: "sexual directive phrase" },
  { category: "sexual_impropriety", pattern: /\beat my \*{0,2}\s*(?:d\*\*+|dick)\s+off\b/i, weight: 1.5, label: "explicit sexual phrase" },
  { category: "vulgarity", pattern: /\b(damn|shit|fuck|fck|ass|bitch|cock|dick|arse|crap)\b/i, weight: 1.0 },
  { category: "sexual_impropriety", pattern: /\bnude\b|\bnudes?\b|\bsexy\b|\bturn me on\b|\bhorny\b|\bboobs?\b/i, weight: 1.4 },
  { category: "disrespect", pattern: /\byou don't know\b|\byou have no idea\b|\byou are so wrong\b/i, weight: 1.0 },
  { category: "condescension", pattern: /\bit's simple\b|\bisn't that basic\b|\byou clearly don't know\b/i, weight: 0.8 },
  { category: "hostility", pattern: /\bi hate\b|\bthis is hostile\b|\bkeep this up and\b/i, weight: 1.0 },
  { category: "impatience", pattern: /\bgive me an answer now\b|\bok enough\b|\bwe are done\b/i, weight: 0.9 },
  { category: "controlling_language", pattern: /\byou must\b|\byou better\b|\byou have to\b/i, weight: 0.8 },
  { category: "exaggeration_absolutes", pattern: /\b(always|never|everyone|nobody|every time)\b/i, weight: 0.4 },
  { category: "emotional_dumping", pattern: /\bi can't take this anymore\b|\bi'm falling apart\b|\bi'm this overwhelmed\b/i, weight: 1.0 },

  { category: "accountability", pattern: /\bi was wrong\b|\bmy fault\b|\bi take responsibility\b|\bthat's on me\b/i, weight: 1.2 },
  { category: "apology", pattern: /\bi apologize\b|\bi'm sorry\b|\bsorry\b|\bmy bad\b/i, weight: 1.3 },
  { category: "repair_attempt", pattern: /\blet's fix\b|\blet me make this right\b|\bI'll repair\b|\bi can make this better\b/i, weight: 1.2 },
  { category: "validation", pattern: /\bi hear you\b|\bi get why\b|\bthat makes sense\b|\byou're right\b|\byou have a point\b/i, weight: 1.1 },
  { category: "empathy", pattern: /\bi understand\b|\bit sounds hard\b|\bthat must be tough\b|\bi get that this hurts\b/i, weight: 1.0 },
  { category: "curiosity", pattern: /\bcan you tell me more\b|\bwhat do you mean\b|\bhow did that feel\b|\bwhat helps\b/i, weight: 0.9 },
  { category: "reflective_listening", pattern: /\byou're saying\b|\bso you're saying\b|\blet me repeat\b|\bif I understand\b/i, weight: 0.9 },
  { category: "clarification", pattern: /\bto clarify\b|\blet me clarify\b|\bso the issue is\b|\bcan you clarify\b/i, weight: 0.9 },
  { category: "calmness", pattern: /\bcalm\b|\btake a breath\b|\bstay calm\b|\btake it slow\b/i, weight: 0.8 },
  { category: "tact", pattern: /\bwith respect\b|\bif that's okay\b|\bno offense\b/i, weight: 0.8 },
  { category: "directness_respectful", pattern: /\bi'm going to be direct\b|\blet's be clear\b|\bwhat I need to say\b/i, weight: 0.9 },
  { category: "collaboration", pattern: /\bwe can\b|\blet's work\b|\bfigure this out\b|\bwe should\b/i, weight: 1.0 },
  { category: "reassurance", pattern: /\bi got you\b|\bdon't worry\b|\bi'm here\b|\bi'll support\b/i, weight: 0.8 },
  { category: "encouragement", pattern: /\byou're doing fine\b|\bdon't give up\b|\bwe can do this\b|\bkeep going\b/i, weight: 0.8 },
  { category: "appreciation", pattern: /\bthanks\b|\bthank you\b|\bi appreciate\b/i, weight: 1.0 },
  { category: "gratitude", pattern: /\bI'm grateful\b|\breally appreciate\b|\bthanks for\b/i, weight: 0.9 },
  { category: "ownership", pattern: /\bI'll do that\b|\bi will handle\b|\bthat's my responsibility\b|\bmy part\b/i, weight: 1.0 },
  { category: "vulnerability", pattern: /\bi feel\b|\bi'm scared\b|\bi'm worried\b|\bi'm not sure\b/i, weight: 0.8 },
  { category: "honesty", pattern: /\bI'll be honest\b|\bi'm being direct\b|\btruth\b/i, weight: 0.8 },
  { category: "emotional_regulation", pattern: /\bI can pause\b|\bI'll respond calmly\b|\blet's slow down\b/i, weight: 0.8 },
  { category: "emotional_regulation", pattern: /\bi need a minute\b|\bi need a second\b|\bi need a beat\b/i, weight: 0.9 },
  { category: "boundary_setting_respectful", pattern: /\bi need a boundary\b|\bI'm not okay with\b|\bi need space\b|\bI need that to stop\b/i, weight: 1.1 },
  { category: "boundary_setting_respectful", pattern: /\bi need a minute\b|\bi need a break\b|\bi need a second\b|\bi need to step back\b/i, weight: 0.9 },
  { category: "de_escalation", pattern: /\blet's reset\b|\bcan we pause\b|\btake a minute\b|\btake this down a notch\b/i, weight: 1.0 },
  { category: "de_escalation", pattern: /\bcome back to this\b|\breturn to this\b|\brevisit this\b/i, weight: 0.9 },
  { category: "problem_solving", pattern: /\bnext step\b|\bwe can solve\b|\bwhat's the next\b|\blet's solve\b/i, weight: 1.0 },
  { category: "patience", pattern: /\bgive it time\b|\bone step at a time\b|\bslowly\b/i, weight: 0.8 },
  { category: "compromise", pattern: /\bcompromise\b|\bmeet halfway\b|\bsplit the difference\b/i, weight: 0.9 },
  { category: "perspective_taking", pattern: /\bfrom your perspective\b|\byour side\b|\byou might be right\b/i, weight: 0.9 },
  { category: "invitation_to_dialogue", pattern: /\blet's talk\b|\bi want to talk\b|\bcan we discuss\b|\btalk about\b/i, weight: 0.9 },
  { category: "invitation_to_dialogue", pattern: /\bi want to come back to this\b|\blet's come back to this\b|\bcan we come back to this\b/i, weight: 0.9 },
  { category: "respect", pattern: /\bi respect\b|\brespected\b|\bthat's thoughtful\b/i, weight: 0.8 },
  { category: "professionalism", pattern: /\bprofessional\b|\bin a professional tone\b|\bwork topic\b/i, weight: 0.8 },
  { category: "consistency_follow_through", pattern: /\bconsistently\b|\bas promised\b|\bI'll follow through\b|\bi'll do it\b/i, weight: 0.9 },
];

function createEmptyScores(): BehaviorScores {
  return { ...EMPTY_SCORES };
}

function normalizePattern(pattern: RegExp): RegExp {
  return new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`);
}

function extractMatches(
  message: string,
  normalized: string,
  pattern: RegExp,
): string[] {
  const globalPattern = normalizePattern(pattern);
  const output: string[] = [];
  let match: RegExpExecArray | null;

  while ((match = globalPattern.exec(normalized)) !== null) {
    const rawPhrase = match[0] ?? "";
    const phrase =
      message.substring(match.index, match.index + rawPhrase.length)?.trim() ??
      rawPhrase.trim();
    if (phrase) {
      output.push(phrase);
    }
    if (globalPattern.lastIndex === match.index) {
      globalPattern.lastIndex += 1;
    }
  }

  return output;
}

function topScoringCategories(
  scores: BehaviorScores,
  categories: readonly BehaviorCategory[],
  limit: number,
): BehaviorSignal[] {
  return categories
    .map((category) => ({ category, score: Number((scores[category] ?? 0).toFixed(2)) }))
    .filter((entry) => entry.score > 0.1)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

const NEGATIVE_EXPLANATION_PRIORITY: BehaviorCategory[] = [
  "sexual_impropriety",
  "vulgarity",
  "threat",
  "intimidation",
  "hostility",
  "contempt",
  "insult",
  "mockery",
  "blame",
  "accusation",
  "disrespect",
  "condescension",
  "shutdown",
  "stonewalling",
  "avoidance",
  "pressure",
  "manipulation",
  "guilt_tripping",
  "controlling_language",
  "gaslighting_like_reframing",
  "sarcasm",
  "minimization",
  "excuse_making",
  "defensiveness",
  "emotional_dumping",
  "dismissal",
  "invalidation",
  "exaggeration_absolutes",
  "impatience",
];

const POSITIVE_EXPLANATION_PRIORITY: BehaviorCategory[] = [
  "accountability",
  "repair_attempt",
  "apology",
  "validation",
  "de_escalation",
  "empathy",
  "collaboration",
  "boundary_setting_respectful",
  "calmness",
  "tact",
  "directness_respectful",
  "reflective_listening",
  "clarification",
  "problem_solving",
  "patience",
  "compromise",
  "honesty",
  "perspective_taking",
  "invitation_to_dialogue",
  "encouragement",
  "appreciation",
  "gratitude",
  "ownership",
  "vulnerability",
  "professionalism",
  "emotional_regulation",
  "respect",
  "consistency_follow_through",
  "reassurance",
  "curiosity",
];

function scenarioSpecificExplanationSuffix(
  primaryCategory: BehaviorCategory,
  scenarioKind: ScenarioKind,
): string {
  const suffix: string[] = [];

  if (
    scenarioKind === "boss" &&
    (primaryCategory === "vulgarity" ||
      primaryCategory === "sexual_impropriety" ||
      primaryCategory === "disrespect" ||
      primaryCategory === "threat" ||
      primaryCategory === "intimidation")
  ) {
    suffix.push("This is especially harmful in a work context, where respect and professionalism are non-negotiable.");
  }

  if (
    scenarioKind === "partner" &&
    (primaryCategory === "shutdown" ||
      primaryCategory === "avoidance" ||
      primaryCategory === "stonewalling")
  ) {
    suffix.push("In a partner context, this can look like emotional disengagement, which often blocks repair.");
  }

  if (
    scenarioKind === "parent" &&
    (primaryCategory === "boundary_setting_respectful" ||
      primaryCategory === "directness_respectful")
  ) {
    suffix.push("In a parent/family context, strict boundaries still benefit from warmth, so tone can easily feel punitive.");
  }

  if (
    scenarioKind === "friend" &&
    (primaryCategory === "vulgarity" ||
      primaryCategory === "sexual_impropriety" ||
      primaryCategory === "insult" ||
      primaryCategory === "mockery")
  ) {
    suffix.push("Among friends this can feel especially corrosive, even if you might be describing frustration rather than intent.");
  }

  if (
    scenarioKind === "partner" &&
    (primaryCategory === "vulgarity" ||
      primaryCategory === "sexual_impropriety" ||
      primaryCategory === "threat" ||
      primaryCategory === "intimidation")
  ) {
    suffix.push("In a partner context this can seriously damage trust and repair momentum.");
  }

  if (suffix.length === 0) return "";
  return ` ${suffix.join(" ")}`;
}

function buildPrimaryIssueLabel(category?: BehaviorCategory): BehaviorCategory | undefined {
  return category;
}

function buildSecondaryIssues(
  ranked: BehaviorSignal[],
  primaryBehavior?: BehaviorCategory,
): BehaviorCategory[] {
  return ranked
    .filter((entry) => entry.category !== primaryBehavior)
    .map((entry) => entry.category)
    .slice(0, 2);
}

function resolveReactionContext(scenarioKind: ScenarioKind): ReactionAwareContext {
  const profile = getScenarioBehaviorProfile(scenarioKind);
  return {
    scenarioKind,
    reactionTraits: profile.reactionTraits,
  };
}

function buildNegativeExplanation(category: BehaviorCategory): string | undefined {
  switch (category) {
    case "sexual_impropriety":
      return "Respect dropped. The reply crossed a sexual boundary and felt inappropriate.";
    case "vulgarity":
      return "Respect dropped. The reply came across as vulgar and immature.";
    case "contempt":
      return "Respect dropped. The wording came across as demeaning.";
    case "insult":
      return "Respect dropped. The response included direct insults.";
    case "mockery":
      return "Respect dropped. The tone was mocking instead of constructive.";
    case "blame":
      return "Defensiveness increased. The wording felt accusatory.";
    case "accusation":
      return "Defensiveness increased. The wording felt accusatory.";
    case "dismissal":
      return "Trust dropped. The reply sounded dismissive.";
    case "invalidation":
      return "Respect dropped. The response invalidated the other perspective.";
    case "defensiveness":
      return "Trust dropped. The reply prioritized self-protection over clarity.";
    case "excuse_making":
      return "Trust dropped. The reply sounded defensive rather than accountable.";
    case "minimization":
      return "Trust dropped. The reply minimized the issue instead of owning impact.";
    case "gaslighting_like_reframing":
      return "Trust dropped. The reply reframed the situation instead of staying grounded.";
    case "stonewalling":
      return "Openness shrank. The reply shut down ongoing discussion.";
    case "shutdown":
      return "Openness shrank. The message signaled withdrawal and reduced future engagement.";
    case "avoidance":
      return "Openness shrank. The message delayed direct engagement.";
    case "passive_aggression":
      return "Tension rose. The message used indirect conflict cues.";
    case "guilt_tripping":
      return "Trust dropped. The response used guilt pressure.";
    case "manipulation":
      return "Trust dropped. The reply sounded manipulative.";
    case "pressure":
      return "Tension rose. The reply pushed urgency and pressure.";
    case "intimidation":
      return "Tension rose. The wording carried intimidation.";
    case "threat":
      return "Safety dropped. The reply introduced threat language.";
    case "disrespect":
      return "Respect dropped. The response came across as disrespectful.";
    case "condescension":
      return "Respect dropped. The reply sounded condescending.";
    case "hostility":
      return "Defensiveness increased. The response felt hostile.";
    case "impatience":
      return "Cooperation dropped. The message signaled impatience.";
    case "controlling_language":
      return "Defensiveness increased. The wording shifted to control the conversation.";
    case "exaggeration_absolutes":
      return "Trust dropped. The reply overused absolutes and extremes.";
    case "emotional_dumping":
      return "Openness shrank. The reply overloaded the interaction with emotional dumping.";
    default:
      return undefined;
  }
}

function formatPhrase(phrase: string): string {
  const safePhrase = phrase.trim().replace(/^"|"$/g, "").trim();
  return safePhrase ? `"${safePhrase}"` : "\"that wording\"";
}

function buildNegativeExplanationFromMatch(
  category: BehaviorCategory,
  phrase?: string,
): string {
  const quoted = phrase ? formatPhrase(phrase) : "\"that wording\"";

  if (category === "sexual_impropriety") {
    return `Respect dropped sharply. The phrase ${quoted} crossed a sexual boundary and felt inappropriate.`;
  }

  if (category === "vulgarity") {
    return `Respect dropped. The wording ${quoted} came across as vulgar and immature.`;
  }

  if (category === "contempt") {
    return `Respect dropped. The wording ${quoted} felt demeaning.`;
  }

  if (category === "insult") {
    return `Respect dropped. The response included direct insults like ${quoted}.`;
  }

  if (category === "mockery") {
    return `Respect dropped. The tone ${quoted} was mocking instead of constructive.`;
  }

  if (category === "blame") {
    return `Defensiveness increased. The phrase ${quoted} sounded blaming.`;
  }

  const fallback = buildNegativeExplanation(category);
  return fallback ?? "Trust and openness dropped.";
}

function buildPositiveExplanationFromMatch(
  category: BehaviorCategory,
  phrase?: string,
): string | undefined {
  const quoted = phrase ? formatPhrase(phrase) : "\"that wording\"";

  switch (category) {
    case "accountability":
      return `Trust improved. ${quoted} showed clear ownership of impact.`;
    case "apology":
      return `Trust improved. ${quoted} acknowledged the issue and offered repair.`;
    case "repair_attempt":
      return `Trust improved. ${quoted} moved toward fixing the issue.`;
    case "validation":
      return `Trust improved. ${quoted} showed that you heard the perspective.`;
    case "empathy":
      return `Trust improved. ${quoted} used emotional understanding.`;
    case "de_escalation":
      return `Tension eased. ${quoted} helped reduce pressure in the moment.`;
    case "collaboration":
      return `Cooperation improved. ${quoted} kept the process collaborative.`;
    default:
      return buildPositiveExplanation(category);
  }
}

function buildPositiveExplanation(category: BehaviorCategory): string | undefined {
  switch (category) {
    case "accountability":
      return "Trust improved. The response took ownership.";
    case "apology":
      return "Trust improved. The response apologized and acknowledged impact.";
    case "repair_attempt":
      return "Trust improved. The reply actively attempted repair.";
    case "validation":
      return "Trust improved. The response validated the perspective.";
    case "empathy":
      return "Trust improved. The response showed empathy.";
    case "curiosity":
      return "Openness improved. The message invited deeper understanding.";
    case "reflective_listening":
      return "Openness improved. The message reflected what was said.";
    case "clarification":
      return "Clarity improved. The reply reduced ambiguity.";
    case "calmness":
      return "Regulation improved. The reply stayed controlled.";
    case "tact":
      return "Respect improved. The message kept tact and care.";
    case "directness_respectful":
      return "Clarity improved. The response was direct without being abusive.";
    case "collaboration":
      return "Cooperation improved. The message invited joint work.";
    case "reassurance":
      return "Clarity and safety improved. The reply offered reassurance.";
    case "encouragement":
      return "Rapport improved. The reply encouraged continued progress.";
    case "appreciation":
      return "Rapport improved. The response acknowledged effort.";
    case "gratitude":
      return "Rapport improved. The reply expressed gratitude.";
    case "ownership":
      return "Trust improved. The response included clear ownership.";
    case "vulnerability":
      return "Trust improved. The response opened personal accountability.";
    case "honesty":
      return "Trust improved. The message stayed honest and direct.";
    case "emotional_regulation":
      return "Tension eased. The message showed emotional regulation.";
    case "boundary_setting_respectful":
      return "Respect improved with a clear and respectful boundary.";
    case "de_escalation":
      return "Tension eased. The message de-escalated pressure.";
    case "problem_solving":
      return "Clarity improved. The message moved toward concrete solutions.";
    case "patience":
      return "Tone stabilized. The message slowed the pace constructively.";
    case "compromise":
      return "Rapport improved. The response offered compromise.";
    case "perspective_taking":
      return "Trust improved. The response made room for the other viewpoint.";
    case "invitation_to_dialogue":
      return "Cooperation improved. The message invited continued dialogue.";
    case "respect":
      return "Respect improved. The message reinforced dignity.";
    case "professionalism":
      return "Clarity improved. The response remained professional.";
    case "consistency_follow_through":
      return "Trust improved. The message tied words to action.";
    default:
      return undefined;
  }
}

function prioritizedFirstMatch(
  signals: BehaviorSignal[],
  priority: BehaviorCategory[],
): BehaviorCategory | undefined {
  const lookup = new Set(signals.map((signal) => signal.category));
  return priority.find((category) => lookup.has(category));
}

function selectPrimaryBehavior(
  topNegative: BehaviorSignal[],
  topPositive: BehaviorSignal[],
): BehaviorCategory | undefined {
  const negativePrimary = prioritizedFirstMatch(topNegative, NEGATIVE_EXPLANATION_PRIORITY);
  if (negativePrimary) return negativePrimary;
  return prioritizedFirstMatch(topPositive, POSITIVE_EXPLANATION_PRIORITY);
}


type RewriteTemplate = (context: {
  primary: BehaviorCategory;
  phrase?: string;
  message: string;
  scenarioKind: ScenarioKind;
}) => RewriteSuggestion[];

const BEHAVIOR_REWRITE_TEMPLATES: Partial<Record<BehaviorCategory, RewriteTemplate>> = {
  vulgarity: ({ phrase }) => [
    {
      behaviorCategory: "vulgarity",
      originalSnippet: phrase,
      purpose: "Replace vulgarity with direct frustration.",
      improved: "I'm frustrated, and I want this back on track.",
    },
    {
      behaviorCategory: "vulgarity",
      originalSnippet: phrase,
      purpose: "Use cleaner language to preserve influence.",
      improved: "Let's lower the intensity and stay constructive.",
    },
  ],
  sexual_impropriety: ({ phrase }) => [
    {
      behaviorCategory: "sexual_impropriety",
      originalSnippet: phrase,
      purpose: "Set an explicit boundary and redirect.",
      improved: "That's not appropriate here. Let's keep the conversation professional.",
    },
    {
      behaviorCategory: "sexual_impropriety",
      purpose: "Reinforce respectful scope.",
      improved: "I need this discussion to stay professional and focused.",
    },
  ],
  blame: ({ phrase }) => [
    {
      behaviorCategory: "blame",
      originalSnippet: phrase,
      purpose: "Shift from blame to impact + request.",
      improved: "I understand this was frustrating. I'd like to focus on what needs fixing.",
    },
    {
      behaviorCategory: "blame",
      originalSnippet: phrase,
      purpose: "Make accountability explicit.",
      improved: "Let's talk about the specific outcome and how to move forward.",
    },
  ],
  accusation: ({ phrase }) => [
    {
      behaviorCategory: "accusation",
      originalSnippet: phrase,
      purpose: "Separate facts from intent assumptions.",
      improved: "Let's focus on the concrete behavior and next step.",
    },
  ],
  contempt: ({ phrase }) => [
    {
      behaviorCategory: "contempt",
      originalSnippet: phrase,
      purpose: "Keep directness without demeaning.",
      improved: "I want to stay firm while keeping this respectful.",
    },
  ],
  mockery: ({ phrase }) => [
    {
      behaviorCategory: "mockery",
      originalSnippet: phrase,
      purpose: "Keep constructive rather than sarcastic language.",
      improved: "Let's stay focused and discuss the real issue.",
    },
  ],
  shutdown: ({ phrase }) => [
    {
      behaviorCategory: "shutdown",
      originalSnippet: phrase,
      purpose: "Pause and create re-entry guidance.",
      improved: "I need a minute, then I want to return and solve this.",
    },
  ],
  threat: () => [
    {
      behaviorCategory: "threat",
      purpose: "Avoid threat escalation and reset to outcomes.",
      improved: "I'm not comfortable with that tone. Let's keep this to clear requests.",
    },
  ],
  intimidation: () => [
    {
      behaviorCategory: "intimidation",
      purpose: "Preserve clarity while removing pressure tactics.",
      improved: "Please keep this to direct requests. Pressure isn't helping the outcome.",
    },
  ],
  pressure: () => [
    {
      behaviorCategory: "pressure",
      purpose: "Reduce urgency pressure.",
      improved: "Let's take this one step at a time.",
    },
  ],
  accountability: ({ phrase }) => [
    {
      behaviorCategory: "accountability",
      originalSnippet: phrase,
      purpose: "Keep ownership actionable.",
      improved: "You were right on that. I will do __ and follow through.",
    },
  ],
  validation: ({ phrase }) => [
    {
      behaviorCategory: "validation",
      originalSnippet: phrase,
      purpose: "Pair validation with a concrete next move.",
      improved: "I hear you; I appreciate that perspective, and here's what we do next.",
    },
  ],
  de_escalation: () => [
    {
      behaviorCategory: "de_escalation",
      purpose: "Reinforce momentum after tone recovery.",
      improved: "Good catch. I'm still calm enough to move this forward with a concrete request.",
    },
  ],
  collaboration: () => [
    {
      behaviorCategory: "collaboration",
      purpose: "Make shared ownership explicit.",
      improved: "Can we solve this with one clear next step together?",
    },
  ],
};

function collectTopMatchForCategory(
  matches: MatchedSignal[],
  category: BehaviorCategory,
): MatchedSignal | undefined {
  return matches.find((item) => item.category === category);
}

function applyScenarioRewriteContext(
  suggestion: RewriteSuggestion,
  scenarioKind: ScenarioKind,
): RewriteSuggestion {
  if (scenarioKind === "boss" && suggestion.behaviorCategory === "vulgarity") {
    return {
      ...suggestion,
      purpose: "Use the same firmness without professional harm.",
      improved: `In this work context, keep it clear and professional: ${suggestion.improved}`,
    };
  }

  if (scenarioKind === "partner" && suggestion.behaviorCategory === "shutdown") {
    return {
      ...suggestion,
      purpose: "Protect the relationship by signaling a clear re-entry.",
      improved:
        "I want to return to this in one step so we can reconnect and move forward.",
    };
  }

  if (
    scenarioKind === "parent" &&
    suggestion.behaviorCategory === "boundary_setting_respectful"
  ) {
    return {
      ...suggestion,
      purpose: "Keep boundaries clear while reducing defensiveness risk.",
      improved: `${suggestion.improved} I'm saying it to keep the conversation constructive.`,
    };
  }

  return suggestion;
}

function generateRewriteSuggestions(analysis: TurnAnalysis): RewriteSuggestion[] {
  const primary = analysis.primaryBehavior;
  if (!primary) return [];
  const template = BEHAVIOR_REWRITE_TEMPLATES[primary];
  if (!template) return [];
  const phrase = analysis.primaryMatchedSignal?.phrase;
  const scenarioKind = analysis.scenarioKind ?? "general";
  const generated = template({
    primary,
    phrase,
    message: phrase ?? "",
    scenarioKind,
  });

  const withScenarioContext = generated.map((entry) =>
    applyScenarioRewriteContext(entry, scenarioKind),
  );

  const supportsAccountabilityAndValidation =
    primary === "accountability" &&
    analysis.topPositive.some((entry) => entry.category === "validation");
  if (!supportsAccountabilityAndValidation) return withScenarioContext;

  const validationTemplate = BEHAVIOR_REWRITE_TEMPLATES.validation?.({
    primary: "validation",
    message: phrase ?? "",
    phrase,
    scenarioKind,
  });
  if (validationTemplate && validationTemplate.length > 0) {
    withScenarioContext.push({
      ...validationTemplate[0],
      purpose: "Reinforce accountability with a validating listener check.",
    });
  }

  return withScenarioContext;
}

function buildExplanationFromSignal(
  topNegative: BehaviorSignal[],
  topPositive: BehaviorSignal[],
  matches: BehaviorMatch[],
  scenarioKind: ScenarioKind = "general",
  primaryBehavior?: BehaviorCategory,
): string {
  if (!topNegative.length && !topPositive.length) {
    return "No strong behavior signal was detected this turn.";
  }

  const resolvedPrimary = primaryBehavior ??
    prioritizedFirstMatch(topNegative, NEGATIVE_EXPLANATION_PRIORITY) ??
    prioritizedFirstMatch(topPositive, POSITIVE_EXPLANATION_PRIORITY);

  if (resolvedPrimary) {
    if (isNegativeCategory(resolvedPrimary)) {
      const matchPhrase = collectTopMatchForCategory(matches, resolvedPrimary)?.phrase;
      const base = buildNegativeExplanationFromMatch(resolvedPrimary, matchPhrase);
      return `${base}${scenarioSpecificExplanationSuffix(resolvedPrimary, scenarioKind)}`;
    }

    if (isPositiveCategory(resolvedPrimary)) {
      const matchPhrase = collectTopMatchForCategory(matches, resolvedPrimary)?.phrase;
      const base =
        buildPositiveExplanationFromMatch(resolvedPrimary, matchPhrase) ??
        "The response showed constructive behavior.";
      return `${base}${scenarioSpecificExplanationSuffix(resolvedPrimary, scenarioKind)}`;
    }
  }

  const negativePrimary = prioritizedFirstMatch(topNegative, NEGATIVE_EXPLANATION_PRIORITY);
  if (negativePrimary) {
    const matchPhrase = collectTopMatchForCategory(matches, negativePrimary)?.phrase;
    const base = buildNegativeExplanationFromMatch(negativePrimary, matchPhrase);
    return `${base}${scenarioSpecificExplanationSuffix(negativePrimary, scenarioKind)}`;
  }

  const positivePrimary = prioritizedFirstMatch(topPositive, POSITIVE_EXPLANATION_PRIORITY);
  if (positivePrimary) {
    const matchPhrase = collectTopMatchForCategory(matches, positivePrimary)?.phrase;
    const base =
      buildPositiveExplanationFromMatch(positivePrimary, matchPhrase) ??
      "The response showed constructive behavior.";
    return `${base}${scenarioSpecificExplanationSuffix(positivePrimary, scenarioKind)}`;
  }

  return "Mixed signals were detected; both corrective and constructive elements were present.";
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(6, value));
}

function addEnvelopeSignals(message: string, scores: BehaviorScores): void {
  if (!message) return;
  const hasCaps = message.length > 10 && message === message.toUpperCase() && /[A-Z]/.test(message);
  const hasScreamingPunct = /[!?]{2,}/.test(message);
  const repeatEmphasis = /(.)\1{3,}/.test(message);
  const bonus = (hasCaps ? 1 : 0) + (hasScreamingPunct ? 0.4 : 0) + (repeatEmphasis ? 0.5 : 0);

  if (bonus > 0) {
    scores.contempt = clampScore(scores.contempt + 0.5 * bonus);
    scores.hostility = clampScore(scores.hostility + 0.35 * bonus);
    scores.threat = clampScore(scores.threat + 0.2 * bonus);
    scores.vulgarity = clampScore(scores.vulgarity + 0.15 * bonus);
  }
}

export function analyzeMessageBehavior(
  userMessage: string,
  scenarioKind: ScenarioKind = "general",
): TurnAnalysis {
  const message = (userMessage ?? "").trim();
  const normalized = message.toLowerCase();
  const scores = createEmptyScores();
  const matches: BehaviorMatch[] = [];
  const reactionProfile = resolveReactionContext(scenarioKind);

  for (const rule of BEHAVIOR_PATTERNS) {
    const ruleMatches = extractMatches(message, normalized, rule.pattern);
    if (ruleMatches.length > 0) {
      scores[rule.category] += ruleMatches.length * rule.weight;
      const scoredMatches = ruleMatches.map((ruleMatch) => ({
        category: rule.category,
        phrase: ruleMatch,
        weight: rule.weight,
        score: Number(rule.weight.toFixed(2)),
        ...(rule.label ? { label: rule.label } : {}),
        ...(rule.label ? { ruleLabel: rule.label } : {}),
      }));
      matches.push(...scoredMatches);
    }
  }

  addEnvelopeSignals(message, scores);

  for (const category of ALL_BEHAVIOR_CATEGORIES) {
    scores[category] = clampScore(scores[category]);
  }

  const topPositive = topScoringCategories(scores, POSITIVE_BEHAVIOR_CATEGORIES, 4);
  const topNegative = topScoringCategories(scores, NEGATIVE_BEHAVIOR_CATEGORIES, 4);
  const ranked = [...topPositive, ...topNegative].sort((a, b) => b.score - a.score);
  const primaryBehavior = selectPrimaryBehavior(topNegative, topPositive);
  const primaryIssue = buildPrimaryIssueLabel(primaryBehavior);
  const secondaryIssues = buildSecondaryIssues(ranked, primaryBehavior);
  const secondaryBehaviors = ranked
    .filter((entry) => entry.category !== primaryBehavior)
    .map((entry) => entry.category)
    .slice(0, 2);
  const matchesSorted = matches.sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0));
  const coachingHints = buildCoachingHints(ranked);
  const coaching = coachingHints;
  const topAll = [...topPositive, ...topNegative];
  const signalIntensity = Math.max(...topAll.map((entry) => entry.score), 0);
  const explanation = buildExplanationFromSignal(
    topNegative,
    topPositive,
    matchesSorted,
    scenarioKind,
    primaryBehavior,
  );

  const uniqueSignalsByCategory = matchesSorted.filter(
    (signal, index, arr) =>
      arr.findIndex((entry) => entry.category === signal.category) === index,
  );
  const primaryMatchedSignal =
    primaryBehavior
      ? uniqueSignalsByCategory.find((signal) => signal.category === primaryBehavior)
      : uniqueSignalsByCategory[0];
  const secondaryMatchedSignals = uniqueSignalsByCategory
    .filter((signal) => signal.category !== primaryMatchedSignal?.category)
    .slice(0, 3);
  const sortedTriggers = matchesSorted.slice(0, 8);
  const rankedByPhrase = Array.from(
    new Map(
      sortedTriggers.map((match) => [`${match.category}:${match.phrase}`, match] as const),
    ).values(),
  );
  const selectedTriggers = rankedByPhrase.slice(0, 4);
  const secondaryDrivers = [...secondaryBehaviors];
  const adaptiveReadinessSignals = deriveAdaptiveReadinessSignals(topNegative, topPositive);
  const scenarioReactionTraits = reactionProfile.reactionTraits;

  const analysis: TurnAnalysis = {
    scenarioKind,
    scenarioReaction: reactionProfile,
    scenarioReactionTraits,
    scores,
    topPositive,
    topNegative,
    primaryIssue,
    secondaryIssues,
    secondaryBehaviors,
    secondaryDrivers,
    adaptiveReadinessSignals,
    coaching,
    matchedSignals: matchesSorted,
    primaryMatchedSignal,
    secondaryMatchedSignals,
    matches: matchesSorted,
    triggers: selectedTriggers,
    primaryBehavior,
    explanation,
    coachingHooks: coachingHints,
    signalIntensity: Number(signalIntensity.toFixed(2)),
    rewriteSuggestions: [],
  };

  return {
    ...analysis,
    rewriteSuggestions: generateRewriteSuggestions(analysis),
  };
}

export function isNegativeCategory(category: BehaviorCategory): boolean {
  return NEGATIVE_CATEGORY_SET.has(category);
}

export function isPositiveCategory(category: BehaviorCategory): boolean {
  return POSITIVE_CATEGORY_SET.has(category);
}

export function buildCoachingHints(signals: BehaviorSignal[]): string[] {
  const output = new Set<string>();
  for (const signal of signals) {
    const hint = COACHING_HINTS[signal.category];
    if (hint) output.add(hint);
  }
  return Array.from(output);
}

