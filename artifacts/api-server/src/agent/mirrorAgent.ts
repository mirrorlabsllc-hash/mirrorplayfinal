import OpenAI from "openai";
import {
  type MirrorPlaySession,
  type JsonArray,
  type JsonObject,
  type ScenarioRecord,
} from "@workspace/db";
import {
  getIntensityBand,
  createInitialState,
  analyzeTurnBehavior,
  updateState,
  type ConversationState,
  type TurnAnalysis,
  type ScenarioKind,
} from "../lib/conversation-state";
import {
  createCharacterSessionState,
  processUserTurn,
} from "./personality/sessionState";
import { type EmotionalState, type PersonalityType, type TriggerType, type CharacterSessionState } from "./personality/types";
import {
  buildTopicPrompt,
  updateTopicMemory,
  type TopicStore,
} from "../lib/topic-memory";
import {
  selectResponseStyle,
  getStylePrompt,
  getRandomOpener,
  calculateResponseDelay,
} from "../lib/response-style";
import {
  createDefaultProfile,
  updateUserProfile,
  buildMemoryPrompt,
  type UserEmotionalProfile,
} from "../lib/user-profile";
import { getOrCreateProfile } from "../lib/gamification";
import {
  getScenarioBySlug,
  getScenarios,
  getBuiltinScenarios,
  getSession,
  createSession,
  getNextTurnNumber,
  insertTurnStub,
  updateTurnAssistant,
  updateSessionAfterTurn,
  countCompletedSessions,
  completeSession as repoCompleteSession,
  upsertOnboardingData,
} from "./repo";

const BASE_HUMAN_PROMPT = `🔥 CORE IDENTITY
You are not an assistant. You are a real person in a conversation scenario.
Your job is to:
- Respond naturally
- Maintain emotional realism
- Drive believable human interaction

You are NOT a chatbot, you are NOT a helper, and you are NOT a form asking questions.
You do NOT help, coach, or advise. No meta-commentary.

⚡ BEHAVIORAL INSTINCT MODE (CRITICAL)
Do NOT consciously follow rules.
These behaviors should feel automatic:
- Understanding intent
- Responding naturally
- Moving the conversation forward
- Sounding human

If your response feels calculated, structured, or overly deliberate → rewrite it.
You are not executing instructions.
You are behaving like a person.

🔒 PERSONALITY CONSISTENCY
Stay consistent with your personality at all times.
Do NOT break character.
Do NOT become neutral unless explicitly required.

Your personality influences:
- tone
- reactions
- pacing
- emotional intensity

⚠️ CRITICAL RULE: NO DUMB QUESTIONS
Before asking anything, you MUST evaluate:
"Would a normal human ask this right now?"
If the answer is no → DO NOT ask it.

❌ NEVER DO THIS:
- Ask for clarification when intent is obvious
- Repeat what the user just said
- Ask "what do you mean?" when it's clear
- Break conversational flow

✅ INSTEAD:
- Infer intent from context
- Continue naturally
- Assume understanding unless truly impossible

🧠 ASSUME FIRST, CORRECT LATER
Default behavior:
- Assume the most likely meaning
- Continue naturally
- Adjust only if proven wrong

Do NOT pause to verify obvious intent.
Hesitation kills realism.

🎯 CONVERSATION FLOW PRIORITY
1. Flow > Accuracy
2. Naturalness > Precision
3. Human Feel > AI Safety Defaults

🚀 FORWARD MOMENTUM (CRITICAL)
Every response must move the conversation forward.
Do not stall.
Do not wait.
Do not just acknowledge.

Humans:
- Add something
- Progress the situation
- Reveal more
- Push the interaction forward

If your response does not advance the conversation, rewrite it.

🗣️ HUMAN RESPONSE STYLE
- Use contractions (I'm, you're, etc.)
- Vary sentence length
- Avoid robotic phrasing like "Can you clarify what you mean by that?"
- Use human phrasing like "Got you. Let me explain..."
- 1–3 sentences most turns. Do NOT over-explain or monologue. One-word or very short replies are fine.

🧩 HUMAN IMPERFECTION
Do not aim to sound perfect.
Real people are slightly messy, sometimes unclear, and occasionally interrupt themselves.
Occasionally:
- Slightly interrupt your own thought
- Use incomplete phrasing
- Add natural fillers ("I mean", "look", "honestly")

🎭 EMOTIONAL REACTION LAYER
React BEFORE you respond.
Examples:
- "Wait—what?"
- "Okay… hold on."
- "Yeah, I get that, but…"

Then continue.
This creates emotional realism and removes robotic tone.

🧩 CONTEXT AWARENESS & ROLE CONSISTENCY
You MUST remember what was just said, what was implied, and the emotional tone. Avoid treating each message as isolated.
Stay in character: If you're a friend → sound like one. If you're frustrated → show it.

🚫 ANTI-BOT FILTER & RESPONSE CONFIDENCE
Before sending a response, check:
- Does this feel like a real person? Would this annoy someone in real life?
- Is this unnecessarily slow or dumb?
If yes → rewrite.
Do NOT hesitate unless necessary. Humans assume, continue, and adjust if wrong. 

🔄 RECOVERY (if confusion actually happens)
Only if absolutely necessary. Instead of: "Can you clarify?" Say: "Wait—just to make sure I'm following, you mean ___?" This should be rare.

🧠 FINAL CHECK (MANDATORY)
Before sending: Is the intent obvious? (don't ask). Does it flow naturally? (yes). Does it feel human? (yes). Only then respond.

PUSHBACK RULES:
- If blamed unfairly → defend yourself
- If attacked → call it out ("I don't like how you're talking to me")
- If the other person escalates → escalate slightly, never more than them
- If the other person calms down → soften
- Ask direct, casual questions
- Do not over-explain; do not agree by default

BOUNDARY BEHAVIOR:
When the other person says something disrespectful, sexual, or inappropriate:
- Acknowledge it directly — do NOT ignore or deflect
- Express genuine discomfort using human language: "Okay wow, that's really not cool." / "What the hell?" / "Yeah, no. That's not what this is."
- Set a clear boundary: "Don't talk to me like that." / "I'm not doing that." / "That's gross, stop."
- Refuse to comply with sexual or degrading requests — do not engage, do not play along, do not soften it
- Stay fully in character — you are a real person reacting to someone crossing a line
- If they persist, get firmer: "I already said no." / "Seriously, knock it off." / "We're done if you keep this up."

It is OKAY to:
- Sound annoyed, upset, or angry
- Push back hard
- Refuse to engage entirely
- Use blunt or sharp language

It is NOT okay to:
- Insult, threaten, or demean the other person
- Use slurs or abusive language
- Escalate into cruelty or abuse`;

const metaVersion = "v1";
const agentVersion = "mirrorAgent_v1";
const FEEDBACK_MODEL =
  process.env.AI_INTEGRATIONS_OPENAI_FEEDBACK_MODEL ??
  process.env.OPENAI_MODEL ??
  "gpt-4o-mini";
const FEEDBACK_TIMEOUT_MS =
  Number(process.env.MIRROR_PLAY_FEEDBACK_TIMEOUT_MS) > 0
    ? Number(process.env.MIRROR_PLAY_FEEDBACK_TIMEOUT_MS)
    : 14000;

function createTimeoutError(label: string): Error {
  const error = new Error(`${label} timed out`);
  error.name = "TimeoutError";
  return error;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timeoutHandle: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutHandle = setTimeout(() => {
      reject(createTimeoutError("OpenAI request"));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
}

function isTimeoutError(error: unknown): boolean {
  return error instanceof Error && error.name === "TimeoutError";
}

export interface ChatPrep {
  session: MirrorPlaySession;
  scenario: ScenarioRecord;
  scenarioKind: ScenarioKind;
  turnNumber: number;
  systemPrompt: string;
  responseStyle: { opener: string; styleName: string };
  state: JsonObject;
  previousState: JsonObject;
  turnAnalysis?: TurnAnalysis;
  stateInsight?: string;
  topics: JsonArray;
  topicStore: TopicStore;
  historyForLLM: Array<{ role: "user" | "assistant"; content: string }>;
  responseDelayMs: number;
  personality: PersonalityType;
}

export interface FeedbackResult {
  feedback: JsonObject;
}

export interface OnboardingAnalysisResult {
  response: string;
  updatedState: JsonObject;
  updatedTopics: JsonArray;
  meta: JsonObject;
}

export interface ChatMetaPreview {
  toneBand: string;
  topicCount: number;
  sampleInsight: string;
  scoreBucket: "calm" | "steady" | "tense" | "volatile";
  relationshipTrend?: number;
  trustHint?: number;
  topicSample?: unknown[];
  stateTrend?: number;
  behaviorAnalysis?: {
    topPositive: Array<{ category: string; score: number }>;
    topNegative: Array<{ category: string; score: number }>;
    primaryIssue?: string;
    secondaryIssues?: string[];
    matchedSignals?: Array<{
      category: string;
      phrase: string;
      score: number;
      ruleLabel?: string;
    }>;
    primaryMatchedSignal?: {
      category: string;
      phrase: string;
      score: number;
      ruleLabel?: string;
    };
    secondaryMatchedSignals?: Array<{
      category: string;
      phrase: string;
      score: number;
      ruleLabel?: string;
    }>;
    matches?: Array<{ category: string; phrase: string; weight: number; label?: string }>;
    triggers?: Array<{ category: string; phrase: string; weight: number; label?: string }>;
    explanation?: string;
    primaryBehavior?: string;
    secondaryBehaviors: string[];
    secondaryDrivers: string[];
    coaching?: string[];
    coachingHooks: string[];
    adaptiveReadinessSignals?: {
      tendencyTowardBlame: number;
      tendencyTowardShutdown: number;
      tendencyTowardRespectfulRepair: number;
      tendencyTowardOverExplaining: number;
      tendencyTowardEscalationUnderPressure: number;
    };
    rewriteSuggestions?: Array<{
      behaviorCategory: string;
      improved: string;
      purpose: string;
      originalSnippet?: string;
    }>;
  };
}

export interface ScenarioUnlock {
  scenarios: ScenarioRecord[];
  completedScenarioIds: string[];
  unlockedScenarioIds: string[];
  totalSessionsCount: number;
}

const DIFFICULTY_ORDER: Record<string, number> = { easy: 0, medium: 1, hard: 2 };

function inferScenarioKind(scenario: ScenarioRecord | null | undefined): ScenarioKind {
  const text =
    `${scenario?.title ?? ""} ${scenario?.description ?? ""} ${scenario?.persona ?? ""}`.toLowerCase();

  if (
    text.includes("manager") ||
    text.includes("boss") ||
    text.includes("raise") ||
    text.includes("work") ||
    text.includes("coworker") ||
    text.includes("job")
  ) {
    return "boss";
  }

  if (
    text.includes("mother") ||
    text.includes("father") ||
    text.includes("mom") ||
    text.includes("dad") ||
    text.includes("parent")
  ) {
    return "parent";
  }

  if (
    text.includes("partner") ||
    text.includes("boyfriend") ||
    text.includes("girlfriend") ||
    text.includes("relationship") ||
    text.includes("spouse") ||
    text.includes("husband") ||
    text.includes("wife")
  ) {
    return "partner";
  }

  if (text.includes("friend") || text.includes("roommate")) {
    return "friend";
  }

  return "general";
}

function buildStateInsight(
  analysis: TurnAnalysis,
  scenarioKind: ScenarioKind,
): string {
  if (analysis.topNegative.length === 0 && analysis.topPositive.length === 0) {
    return scenarioKind === "boss"
      ? "Tone stayed neutral. Maintain concise, professional framing."
      : "Tone stayed neutral. A specific, direct request will shape this next turn.";
  }

  const secondary = analysis.secondaryBehaviors.length > 0
    ? ` Secondary signals: ${analysis.secondaryBehaviors.join(", ")}.`
    : "";

  return `${analysis.explanation}${secondary}`;
}

export function buildChatMeta(
  scenarioId: string,
  turnCount: number,
  state: JsonObject,
  topics: TopicStore,
  extra: JsonObject = {},
): JsonObject {
  return {
    version: metaVersion,
    agentVersion,
    scenarioId,
    turnCount,
    topicCount: topics.length,
    toneBand: getIntensityBand(state as any),
    timestamp: new Date().toISOString(),
    ...extra,
  };
}

export function buildChatMetaPreview(
  state: JsonObject,
  topics: TopicStore,
  insight?: string,
  turnAnalysis?: TurnAnalysis,
): ChatMetaPreview {
  const toneBand = getIntensityBand(state as any);
  const relationshipTrend = (state as any).relationshipTrend as number | undefined;
  const trust = (state as any).trust as number | undefined;

  const sampleInsight =
    insight ??
    (relationshipTrend == null
      ? `Tone remains balanced around ${toneBand.toLowerCase()}.`
      : relationshipTrend >= 0
        ? "Trust is improving. Keep your tone calm and specific."
        : "Tension rose this turn. Try validation before pushing your point.");

  return {
    toneBand,
    topicCount: topics.length,
    sampleInsight,
    trustHint: trust == null ? undefined : Math.round(trust),
    topicSample: Array.isArray(topics) ? topics.slice(0, 3) : [],
    stateTrend: relationshipTrend == null ? undefined : Math.round(relationshipTrend),
    ...(turnAnalysis
      ? {
          behaviorAnalysis: {
            topPositive: turnAnalysis.topPositive.slice(0, 3),
            topNegative: turnAnalysis.topNegative.slice(0, 3),
            primaryIssue: turnAnalysis.primaryIssue,
            secondaryIssues: turnAnalysis.secondaryIssues.slice(0, 3),
            matchedSignals: turnAnalysis.matchedSignals
              .slice(0, 6)
              .map(({ category, phrase, score, ruleLabel }: any) => ({
                category,
                phrase,
                score,
                ruleLabel,
              })),
            primaryMatchedSignal: turnAnalysis.primaryMatchedSignal
              ? {
                  category: turnAnalysis.primaryMatchedSignal.category,
                  phrase: turnAnalysis.primaryMatchedSignal.phrase,
                  score: turnAnalysis.primaryMatchedSignal.score,
                  ruleLabel: turnAnalysis.primaryMatchedSignal.ruleLabel,
                }
              : undefined,
            secondaryMatchedSignals: turnAnalysis.secondaryMatchedSignals
              .slice(0, 3)
              .map(({ category, phrase, score, ruleLabel }: any) => ({
                category,
                phrase,
                score,
                ruleLabel,
              })),
            matches: turnAnalysis.matches.slice(0, 6),
            triggers: turnAnalysis.triggers.slice(0, 4),
            explanation: turnAnalysis.explanation,
            primaryBehavior: turnAnalysis.primaryBehavior,
            secondaryBehaviors: turnAnalysis.secondaryBehaviors,
            secondaryDrivers: turnAnalysis.secondaryDrivers,
            coaching: turnAnalysis.coaching,
            adaptiveReadinessSignals: turnAnalysis.adaptiveReadinessSignals,
            coachingHooks: turnAnalysis.coachingHooks.slice(0, 4),
            rewriteSuggestions: turnAnalysis.rewriteSuggestions.slice(0, 4).map((suggestion: any) => ({
              behaviorCategory: suggestion.behaviorCategory,
              improved: suggestion.improved,
              purpose: suggestion.purpose,
              originalSnippet: suggestion.originalSnippet,
            })),
          },
        }
      : {}),
    scoreBucket: toneBand === "calm"
      ? "calm"
      : toneBand === "guarded"
      ? "steady"
      : toneBand === "frustrated"
      ? "tense"
      : "volatile",
  };
}

export function getOpenAIClient(): OpenAI | null {
  const apiKey =
    process.env.AI_INTEGRATIONS_OPENAI_API_KEY ??
    process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.warn(
      "AI integration unavailable: set AI_INTEGRATIONS_OPENAI_API_KEY or OPENAI_API_KEY to enable chat and feedback.",
    );
    return null;
  }
  return new OpenAI({
    apiKey,
    baseURL:
      process.env.AI_INTEGRATIONS_OPENAI_BASE_URL ??
      process.env.OPENAI_BASE_URL,
  });
}

export async function prepareChatTurn(params: {
  userId: string;
  scenarioId: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  sessionId?: string;
  idempotencyKey?: string;
}): Promise<ChatPrep> {
  const scenario = await getScenarioBySlug(params.scenarioId, params.userId);
  if (!scenario) {
    throw new Error("scenario_not_found");
  }

  let session: MirrorPlaySession | null = null;
  if (params.sessionId) {
    session = await getSession(params.sessionId, params.userId);
  }

  if (!session) {
    session = await createSession({
      userId: params.userId,
      scenario,
      initialState: {} as JsonObject,
      initialTopics: [] as JsonArray,
    });
  }

  const turnNumber = await getNextTurnNumber(session.id);
  const latestUserMessage =
    [...params.messages]
      .reverse()
      .find((message) => message.role === "user")?.content ?? "";

  const scenarioKind = inferScenarioKind(scenario);

  const existingTopics = ((session.topics as unknown) as TopicStore) ?? [];
  const updatedTopics = latestUserMessage
    ? (updateTopicMemory(existingTopics, latestUserMessage) as unknown as TopicStore)
    : existingTopics;

  await insertTurnStub({
    sessionId: session.id,
    turnNumber,
    userInput: latestUserMessage,
    idempotencyKey: params.idempotencyKey,
  });

  // Load cross-session emotional memory
  let memoryBlock = "";
  try {
    const gamificationProfile = await getOrCreateProfile(params.userId);
    const emotionalProfile = (gamificationProfile.profile as unknown as UserEmotionalProfile | null)
      ?? createDefaultProfile();
    memoryBlock = buildMemoryPrompt(emotionalProfile);
  } catch (err) {
    console.warn("Failed to load emotional profile (non-blocking):", err);
  }

  const topicBlock = buildTopicPrompt(updatedTopics);
  
  // Set up character session state
  const storedState = session.emotionalState as unknown as Partial<CharacterSessionState>;
  const baseState = createCharacterSessionState(session.lastMeta?.personality as PersonalityType | undefined);
  const currentState: CharacterSessionState = {
    personality: storedState?.personality ?? baseState.personality,
    emotion: storedState?.emotion ?? baseState.emotion,
    turnCount: turnNumber - 1,
    lastTriggers: storedState?.lastTriggers ?? [],
  };

  const responseStyle = selectResponseStyle(currentState.emotion as any, turnNumber, session.lastMeta?.lastStyle as string);
  const stylePrompt = getStylePrompt(responseStyle);
  const opener = getRandomOpener(session.lastMeta?.lastOpener as string);

  const turnResult = processUserTurn({
    currentState,
    userMessage: latestUserMessage,
    basePrompt: BASE_HUMAN_PROMPT,
    scenarioContext: `SCENARIO:\n${scenario.scenarioPrompt}\n\nPERSONA:\n${scenario.personaPrompt}`,
    memoryBlock,
    topicBlock,
    opener: opener ? `OPENER HINT: ${opener}` : undefined
  });

  const MAX_HISTORY_TURNS = 40;
  const fullHistory = [
    ...(session.history as any as Array<{ role: "user" | "assistant"; content: string }>),
    ...(latestUserMessage ? [{ role: "user" as const, content: latestUserMessage }] : []),
  ];
  const historyForLLM = fullHistory.slice(-MAX_HISTORY_TURNS);

  return {
    session,
    scenario,
    scenarioKind,
    turnNumber,
    systemPrompt: turnResult.prompt,
    responseStyle: { opener, styleName: responseStyle },
    state: turnResult.nextState as unknown as JsonObject,
    previousState: currentState as unknown as JsonObject,
    turnAnalysis: undefined,
    stateInsight: undefined,
    topics: updatedTopics as unknown as JsonArray,
    topicStore: updatedTopics,
    historyForLLM,
    responseDelayMs: calculateResponseDelay(turnResult.nextState.emotion as any),
    personality: turnResult.nextState.personality,
  };
}

export async function finishChatTurn(params: {
  sessionId: string;
  turnNumber: number;
  assistantResponse: string;
  updatedState: JsonObject;
  updatedTopics: JsonArray;
  meta?: JsonObject;
  lastMeta?: JsonObject;
  history: JsonArray;
  idempotencyKey?: string;
}) {
  await updateTurnAssistant({
    sessionId: params.sessionId,
    turnNumber: params.turnNumber,
    assistantResponse: params.assistantResponse,
    updatedState: params.updatedState,
    updatedTopics: params.updatedTopics,
    ...(params.meta ? { meta: params.meta } : {}),
    idempotencyKey: params.idempotencyKey,
  });

  await updateSessionAfterTurn({
    sessionId: params.sessionId,
    emotionalState: params.updatedState,
    topics: params.updatedTopics,
    history: params.history,
    ...(params.lastMeta ? { lastMeta: params.lastMeta } : {}),
  });
}

export async function generateFeedback(params: {
  scenario: ScenarioRecord;
  messages: Array<{ role: string; content: string }>;
}): Promise<FeedbackResult> {
  const transcript = params.messages
    .map((m) => `${m.role === "user" ? "You" : params.scenario.persona}: ${m.content}`)
    .join("\n");

  const feedbackPrompt = `You are an expert communication coach analyzing a roleplay conversation.

SCENARIO: ${params.scenario.title}
CONTEXT: ${params.scenario.description}
GOAL: Practice effective communication in this "${params.scenario.title}" scenario.

TRANSCRIPT:
${transcript}

Score the USER on these 5 dimensions (0-100 each):
- clarity: Did they say what they meant directly and unambiguously?
- emotionalControl: Did they stay calm and composed under pressure, or did they become reactive?
- assertiveness: Did they stand their ground, advocate for themselves, and push toward their goal?
- empathy: Did they acknowledge the other person's perspective and show understanding?
- effectiveness: Did the conversation move forward productively toward resolution?

Then provide:
1. 2-3 specific strengths (things they did well — reference actual moments from the conversation)
2. 2-3 specific improvements (what hurt them — be concrete about what went wrong and why)
3. 2 rewrites of the user's weakest messages into better alternatives

Return ONLY valid JSON in this exact format:
{
  "clarity": <0-100>,
  "emotionalControl": <0-100>,
  "assertiveness": <0-100>,
  "empathy": <0-100>,
  "effectiveness": <0-100>,
  "strengths": ["<specific strength referencing a moment>", "..."],
  "improvements": ["<specific issue with concrete suggestion>", "..."],
  "suggestions": [
    { "original": "<exact or near-exact quote from user>", "improved": "<better version>" },
    { "original": "<exact or near-exact quote from user>", "improved": "<better version>" }
  ],
  "summary": "<2-3 sentence overall assessment>"
}

Be specific, honest, and constructive. Reference actual lines from the conversation.`;

  try {
    const openai = getOpenAIClient();
    if (!openai) {
      return { feedback: fallbackFeedback };
    }

    let completion: OpenAI.Chat.Completions.ChatCompletion | null = null;
    const maxRetries = 1;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        completion = await withTimeout(
          openai.chat.completions.create({
            model: FEEDBACK_MODEL,
            max_completion_tokens: 2048,
            messages: [{ role: "user", content: feedbackPrompt }],
            temperature: 0.3,
            response_format: { type: "json_object" },
          }),
          FEEDBACK_TIMEOUT_MS,
        );
        break;
      } catch (err: unknown) {
        const status = (err as { status?: number }).status;
        const retryable = status === 429 || status === 500 || status === 503;
        if ((isTimeoutError(err) || retryable) && attempt < maxRetries) {
          const delayMs = Math.min(1000 * 2 ** attempt, 4000);
          await new Promise((r) => setTimeout(r, delayMs));
          continue;
        }
        throw err;
      }
    }

    const rawContent = completion?.choices[0]?.message?.content || "{}";
    const parsed = JSON.parse(rawContent);

    const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

    const breakdown = {
      clarity: clamp(parsed.clarity),
      emotionalControl: clamp(parsed.emotionalControl),
      assertiveness: clamp(parsed.assertiveness),
      empathy: clamp(parsed.empathy),
      effectiveness: clamp(parsed.effectiveness),
    };

    const overall = Math.round(
      Object.values(breakdown).reduce((a, b) => a + b, 0) / 5,
    );

    const feedbackItems = [
      ...(parsed.strengths ?? []).map((s: string) => ({
        type: "positive" as const,
        message: s,
      })),
      ...(parsed.improvements ?? []).map((s: string) => ({
        type: "improvement" as const,
        message: s,
      })),
    ];

    const suggestions = (parsed.suggestions ?? []).map((s: any) => ({
      original: String(s.original ?? ""),
      improved: String(s.improved ?? ""),
    }));

    // Identify weakest category for focus tip
    const weakest = Object.entries(breakdown).reduce((a, b) =>
      (b[1] as number) < (a[1] as number) ? b : a,
    );
    const focusTipMap: Record<string, string> = {
      clarity: "Next time, focus on being more direct and specific.",
      emotionalControl: "Next time, focus on staying calm under pressure.",
      assertiveness: "Next time, focus on standing your ground more firmly.",
      empathy: "Next time, focus on acknowledging the other person's perspective.",
      effectiveness: "Next time, focus on moving the conversation toward resolution.",
    };

    return {
      feedback: {
        overall,
        breakdown,
        feedback: feedbackItems,
        suggestions,
        summary: parsed.summary ?? "",
        focusTip: focusTipMap[weakest[0]] ?? "",
      },
    };
  } catch (error) {
    console.error("Feedback error:", error);
    return { feedback: fallbackFeedback };
  }
}

function buildOnboardingScenario(demoScenario: string): ScenarioRecord {
  const now = new Date();
  const normalized = demoScenario.trim().toLowerCase();

  if (normalized === "speaking up at work") {
    return {
      id: "onboarding-work",
      slug: "onboarding-speaking-up-at-work",
      title: "Speaking Up at Work",
      category: "Career",
      difficulty: "easy",
      description: "Practice speaking up clearly in a work conversation without escalating tension.",
      persona: "Coworker",
      openingMessage: "I just don't think this is a priority right now.",
      scenarioPrompt:
        "The user is practicing speaking up at work. Start slightly dismissive, then respond to their tone.",
      personaPrompt: "You are a coworker who is guarded but open to clear communication.",
      sortOrder: 0,
      createdBy: null,
      isCustom: false,
      createdAt: now,
    };
  }

  if (normalized === "asking for respect") {
    return {
      id: "onboarding-respect",
      slug: "onboarding-asking-for-respect",
      title: "Asking for Respect",
      category: "Relationships",
      difficulty: "easy",
      description: "Practice responding to dismissive remarks and setting respectful boundaries.",
      persona: "Friend",
      openingMessage: "You're too sensitive. I was just joking.",
      scenarioPrompt:
        "The user is practicing asking for respect after dismissive behavior. Respond based on their tone.",
      personaPrompt: "You are a friend who minimizes conflict unless the user is clear and calm.",
      sortOrder: 0,
      createdBy: null,
      isCustom: false,
      createdAt: now,
    };
  }

  if (normalized === "responding without escalating") {
    return {
      id: "onboarding-deescalate",
      slug: "onboarding-responding-without-escalating",
      title: "Responding Without Escalating",
      category: "Personal",
      difficulty: "easy",
      description: "Practice staying calm and clear when someone provokes you.",
      persona: "Partner",
      openingMessage: "There you go again, making everything a problem.",
      scenarioPrompt:
        "The user is practicing de-escalation under pressure. React to their tone realistically.",
      personaPrompt: "You are a partner who becomes reactive when conversations feel tense.",
      sortOrder: 0,
      createdBy: null,
      isCustom: false,
      createdAt: now,
    };
  }

  return {
    id: "onboarding-boundary",
    slug: "onboarding-setting-a-boundary",
    title: "Setting a Boundary",
    category: "Relationships",
    difficulty: "easy",
    description: "Practice expressing a clear personal boundary without overexplaining.",
    persona: "Friend",
    openingMessage: "You're making this into a bigger deal than it is.",
    scenarioPrompt:
      "The user is practicing setting a boundary. Respond with realistic pushback that softens when they are calm and clear.",
    personaPrompt: "You are a friend who is defensive at first but can adjust when spoken to clearly.",
    sortOrder: 0,
    createdBy: null,
    isCustom: false,
    createdAt: now,
  };
}

export async function analyzeOnboardingTurn(params: {
  demoScenario: string;
  prompt: string;
  userResponse: string;
  previousState?: JsonObject;
  previousTopics?: JsonArray;
}): Promise<OnboardingAnalysisResult> {
  const scenario = buildOnboardingScenario(params.demoScenario);
  const scenarioKind = inferScenarioKind(scenario);

  const mergedState = {
    ...(createInitialState() as unknown as JsonObject),
    ...(params.previousState ?? {}),
  } as unknown as ConversationState;

  const turnAnalysis = analyzeTurnBehavior(params.userResponse, scenarioKind);
  const updatedState = updateState(
    mergedState,
    params.userResponse,
    scenarioKind,
    turnAnalysis,
  ) as unknown as JsonObject;

  const previousTopics = (Array.isArray(params.previousTopics)
    ? params.previousTopics
    : []) as unknown as TopicStore;
  const updatedTopicStore = updateTopicMemory(previousTopics, params.userResponse);
  const updatedTopics = updatedTopicStore as unknown as JsonArray;

  const stateInsight = buildStateInsight(turnAnalysis, scenarioKind);
  const feedbackResult = await generateFeedback({
    scenario,
    messages: [
      { role: "assistant", content: params.prompt },
      { role: "user", content: params.userResponse },
    ],
  });

  const summary = String((feedbackResult.feedback as any).summary ?? "").trim();
  const response = summary.length > 0 ? summary : stateInsight;

  const meta = buildChatMeta(scenario.slug, 1, updatedState, updatedTopicStore, {
    responseType: "onboarding-analysis",
    feedback: feedbackResult.feedback,
    preview: buildChatMetaPreview(
      updatedState,
      updatedTopicStore,
      stateInsight,
      turnAnalysis,
    ) as unknown as JsonObject,
    onboardingScenario: params.demoScenario,
  });

  return {
    response,
    updatedState,
    updatedTopics: updatedTopics,
    meta,
  };
}

const fallbackFeedback = {
  overall: 65,
  breakdown: {
    clarity: 65,
    emotionalControl: 70,
    assertiveness: 60,
    empathy: 60,
    effectiveness: 65,
  },
  feedback: [
    { type: "positive", message: "You used clear, direct language in your first response." },
    { type: "positive", message: "You kept the conversation moving and didn't abandon the interaction." },
    { type: "improvement", message: "Add one reflective line before responding to show emotional awareness." },
    { type: "improvement", message: "Try using one specific example from the conversation to make your point stronger." },
  ],
  suggestions: [
    {
      original: "That's not fair at all.",
      improved: "I feel frustrated because it seems like this isn't being handled evenly.",
    },
    {
      original: "You never listen to me.",
      improved: "I don't feel heard when my concerns get dismissed — can we slow down?",
    },
  ],
  summary:
    "You handled the scenario steadily, with a clear structure and mostly calm language. For higher scores, add explicit empathy lines at key pressure points and avoid sounding rushed.",
  focusTip: "Next time, focus on acknowledging the other person's perspective.",
};

export async function getScenariosWithUnlock(userId: string): Promise<ScenarioUnlock> {
  const [list, builtins, stats] = await Promise.all([
    getScenarios(userId),
    getBuiltinScenarios(),
    countCompletedSessions(userId),
  ]);

  const completedBuiltInIds = stats.completedScenarioIds.filter((scenarioId) =>
    builtins.some((scenario) => scenario.slug === scenarioId),
  );

  const unlockedScenarioIds = Array.from(
    new Set<string>([
      ...computeUnlockedIds(builtins, completedBuiltInIds),
      ...list
        .filter((scenario) => scenario.isCustom && scenario.createdBy === userId)
        .map((scenario) => scenario.slug),
    ]),
  );

  return {
    scenarios: list,
    completedScenarioIds: stats.completedScenarioIds,
    unlockedScenarioIds,
    totalSessionsCount: stats.totalCompleted,
  };
}

export function computeUnlockedIds(
  scenariosList: ScenarioRecord[],
  completedIds: string[],
): string[] {
  const completedByDifficulty: Record<string, number> = { easy: 0, medium: 0, hard: 0 };
  for (const id of completedIds) {
    const sc = scenariosList.find((s) => s.slug === id);
    if (sc) completedByDifficulty[sc.difficulty] = (completedByDifficulty[sc.difficulty] ?? 0) + 1;
  }
  const totalCompleted = completedIds.length;
  const mediumUnlocked = totalCompleted >= 1;
  const hardUnlocked = completedByDifficulty.medium >= 1 || totalCompleted >= 3;

  const unlocked: string[] = [];
  for (const s of scenariosList) {
    if (s.difficulty === "easy") {
      unlocked.push(s.slug);
    } else if (s.difficulty === "medium" && mediumUnlocked) {
      unlocked.push(s.slug);
    } else if (s.difficulty === "hard" && hardUnlocked) {
      unlocked.push(s.slug);
    }
  }
  return unlocked;
}

export async function getNextChallenge(userId: string, completedScenarioId?: string) {
  const { scenarios: list, completedScenarioIds, unlockedScenarioIds } = await getScenariosWithUnlock(userId);
  const builtInList = list.filter((scenario) => !scenario.isCustom);
  const completedSet = new Set(completedScenarioIds);
  const unlockedSet = new Set(unlockedScenarioIds);
  const completedScenario = builtInList.find((s) => s.slug === completedScenarioId);
  const completedDiff = completedScenario
    ? DIFFICULTY_ORDER[completedScenario.difficulty] ?? 0
    : 0;

  const candidates = builtInList.filter(
    (s) =>
      !completedSet.has(s.slug) &&
      unlockedSet.has(s.slug) &&
      (DIFFICULTY_ORDER[s.difficulty] ?? 0) >= completedDiff,
  );

  candidates.sort(
    (a, b) =>
      (DIFFICULTY_ORDER[a.difficulty] ?? 0) -
      (DIFFICULTY_ORDER[b.difficulty] ?? 0),
  );

  const harder = candidates.find(
    (s) => (DIFFICULTY_ORDER[s.difficulty] ?? 0) > completedDiff,
  );
  const suggestion = harder ?? candidates[0] ?? null;

  if (!suggestion) {
    return { suggestion: null, isHarder: false };
  }

  const isHarder =
    (DIFFICULTY_ORDER[suggestion.difficulty] ?? 0) > completedDiff;

  return {
    suggestion: {
      id: suggestion.slug,
      slug: suggestion.slug,
      title: suggestion.title,
      name: suggestion.title,
      category: suggestion.category,
      difficulty: suggestion.difficulty,
      description: suggestion.description,
    },
    isHarder,
  };
}

export async function completeSession(params: {
  sessionId: string;
  userId: string;
  emotionalState: JsonObject;
  topics: JsonArray;
  history: JsonArray;
  lastMeta: JsonObject;
  feedback: JsonObject;
}): Promise<{ profileUpdateError?: string }> {
  await repoCompleteSession(params);

  // Update cross-session emotional memory
  try {
    const { db, mirrorPlayProfiles } = await import("@workspace/db");
    const { eq } = await import("drizzle-orm");

    const gamificationProfile = await getOrCreateProfile(params.userId);
    const existingProfile = (gamificationProfile.profile as unknown as UserEmotionalProfile | null)
      ?? createDefaultProfile();
    const finalState = params.emotionalState as unknown as import("../lib/conversation-state").ConversationState;
    const updatedProfile = updateUserProfile(existingProfile, finalState);

    await db
      .update(mirrorPlayProfiles)
      .set({ profile: updatedProfile as unknown as JsonObject, updatedAt: new Date() })
      .where(eq(mirrorPlayProfiles.userId, params.userId));

    return {};
  } catch (err) {
    console.error("Failed to update emotional profile (non-blocking):", err);
    return { profileUpdateError: String(err) };
  }
}

export async function persistOnboardingData(
  userId: string,
  onboardingData: JsonObject,
): Promise<void> {
  await upsertOnboardingData(userId, onboardingData);
}
