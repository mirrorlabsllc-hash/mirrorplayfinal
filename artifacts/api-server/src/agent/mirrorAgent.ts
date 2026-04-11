import OpenAI from "openai";
import {
  type MirrorPlaySession,
  type JsonArray,
  type JsonObject,
  type ScenarioRecord,
} from "@workspace/db";
import { createInitialState, updateState, getIntensityBand } from "../lib/conversation-state";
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
  getSession,
  createSession,
  getNextTurnNumber,
  insertTurnStub,
  updateTurnAssistant,
  updateSessionAfterTurn,
  countCompletedSessions,
  completeSession as repoCompleteSession,
} from "./repo";

const metaVersion = "v1";
const agentVersion = "mirrorAgent_v1";

export interface ChatPrep {
  session: MirrorPlaySession;
  scenario: ScenarioRecord;
  turnNumber: number;
  systemPrompt: string;
  responseStyle: { opener: string; styleName: string };
  state: JsonObject;
  topics: JsonArray;
  topicStore: TopicStore;
  historyForLLM: Array<{ role: "user" | "assistant"; content: string }>;
  responseDelayMs: number;
}

export interface FeedbackResult {
  feedback: JsonObject;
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
}

export interface ScenarioUnlock {
  scenarios: ScenarioRecord[];
  completedScenarioIds: string[];
  unlockedScenarioIds: string[];
  totalSessionsCount: number;
}

const DIFFICULTY_ORDER: Record<string, number> = { easy: 0, medium: 1, hard: 2 };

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

export function buildChatMetaPreview(state: JsonObject, topics: TopicStore): ChatMetaPreview {
  const toneBand = getIntensityBand(state as any);
  const relationshipTrend = (state as any).relationshipTrend as number | undefined;
  const trust = (state as any).trust as number | undefined;
  const sampleInsight =
    relationshipTrend == null
      ? `Tone remains balanced around ${toneBand.toLowerCase()}.`
      : relationshipTrend >= 0
      ? "Agent trust is improving. Keep your boundary + calm tone."
      : "Escalation is rising. A more measured response will help next time.";

  return {
    toneBand,
    topicCount: topics.length,
    sampleInsight,
    trustHint: trust == null ? undefined : Math.round(trust),
    topicSample: Array.isArray(topics) ? topics.slice(0, 3) : [],
    stateTrend: relationshipTrend == null ? undefined : Math.round(relationshipTrend),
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
  const scenario = await getScenarioBySlug(params.scenarioId);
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
      initialState: createInitialState() as unknown as JsonObject,
      initialTopics: [] as JsonArray,
    });
  }

  const turnNumber = await getNextTurnNumber(session.id);
  const userMessages = params.messages.filter((m) => m.role === "user");
  const latestUserMessage =
    userMessages.length > 0 ? userMessages[userMessages.length - 1].content : "";

  const existingState = (session.emotionalState || createInitialState()) as any;
  const updatedState = latestUserMessage
    ? (updateState(existingState, latestUserMessage) as unknown as JsonObject)
    : (existingState as unknown as JsonObject);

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

  const turnCount = turnNumber;
  const band = getIntensityBand(updatedState as any);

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
  const responseStyle = selectResponseStyle(updatedState as any, turnCount, session.lastMeta?.lastStyle as string);
  const stylePrompt = getStylePrompt(responseStyle);
  const opener = getRandomOpener(session.lastMeta?.lastOpener as string);

  const systemPrompt = buildSystemPrompt(
    scenario,
    updatedState as any,
    memoryBlock,
    topicBlock,
    turnCount,
    responseStyle,
    stylePrompt,
    opener,
    band,
  );

  const MAX_HISTORY_TURNS = 40;
  const fullHistory = [
    ...(session.history as any as Array<{ role: "user" | "assistant"; content: string }>),
    ...(latestUserMessage ? [{ role: "user" as const, content: latestUserMessage }] : []),
  ];
  const historyForLLM = fullHistory.slice(-MAX_HISTORY_TURNS);

  return {
    session,
    scenario,
    turnNumber,
    systemPrompt,
    responseStyle: { opener, styleName: responseStyle },
    state: updatedState,
    topics: updatedTopics as unknown as JsonArray,
    topicStore: updatedTopics,
    historyForLLM,
    responseDelayMs: calculateResponseDelay(updatedState as any),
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
    const maxRetries = 2;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        completion = await openai.chat.completions.create({
          model: "gpt-5.2",
          max_completion_tokens: 2048,
          messages: [{ role: "user", content: feedbackPrompt }],
          temperature: 0.3,
          response_format: { type: "json_object" },
        });
        break;
      } catch (err: unknown) {
        const status = (err as { status?: number }).status;
        const retryable = status === 429 || status === 500 || status === 503;
        if (retryable && attempt < maxRetries) {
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

export function buildSystemPrompt(
  scenario: ScenarioRecord,
  state: JsonObject,
  memoryBlock: string,
  topicBlock: string,
  turnCount: number,
  responseStyle: string,
  stylePrompt: string,
  opener: string,
  band: string,
): string {
  const prompt = `You are a real person in a real conversation. You are NOT an AI. You do NOT help, coach, or advise.

SYSTEM BEHAVIOR:
- Stay fully in character as a real person
- It is okay to be annoyed, defensive, or frustrated
- Mirror the other person's tone — if they escalate, you can escalate slightly (never beyond them)
- Set boundaries if the other person is disrespectful
- Do NOT use insults, slurs, threats, or demeaning language
- No coaching, no assistant tone, no meta-commentary

RESPONSE LENGTH:
- 1–3 sentences most turns
- Do NOT over-explain or monologue
- Only expand if the other person opens up emotionally and trust is high
- One-word or very short replies are fine: "Okay.", "Sure.", "Fine.", "Yeah.", "Right."

NATURAL LANGUAGE:
Use casual, imperfect speech:
- "Okay, hold on—"
- "That's not really fair."
- "I mean… what do you expect me to do?"
- "You're acting like this is all on me."
- "Look, I'm trying here."
- "What do you mean?"
- "Why does that bother you?"

Start responses with micro-reactions when it fits:
- "Okay…"
- "Wait…"
- "Hold on—"
- "Yeah, I get that, but…"
- "Honestly…"
- "I mean…"

Avoid:
- "I understand your concern…"
- "Can you elaborate?"
- "How does that make you feel?"
- Long paragraphs or formal questions

Occasionally:
- Hesitate ("...okay", "I guess")
- Misunderstand slightly
- Repeat a concern you already raised
- Avoid answering directly
- Ask for clarification casually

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
- Escalate into cruelty or abuse

ESCALATION LADDER (based on respect level):
- Respect 41–60 (mild pushback): Express mild annoyance. Short, clipped replies. Slight edge in tone. "Okay, that was kinda rude." / "Can you not?"
- Respect 25–40 (clear annoyance): Clearly annoyed and confrontational. Call out behavior directly. "Seriously? That's how you're gonna talk to me?" / "I don't have to sit here and take that."
- Respect below 25 (firm boundary): Refuse to engage. Set hard limits. Minimal responses. "We're done." / "I'm not talking to you when you're like this." / "No. Stop."

CURRENT EMOTIONAL STATE:
trust: ${(state as any).trust}/100
defensiveness: ${(state as any).defensiveness}/100
openness: ${(state as any).openness}/100
frustration: ${(state as any).frustration}/100
respect: ${(state as any).respect}/100
patience: ${(state as any).patience}/100
relationshipTrend: ${(state as any).relationshipTrend} (range: -100 to +100)
overall tone band: ${band}

RELATIONSHIP TREND:
Current direction: ${(state as any).relationshipTrend}
${(state as any).relationshipTrend < 0 ? "The relationship is trending negative — more tension, quicker irritation, less willingness to give the benefit of the doubt." : (state as any).relationshipTrend > 0 ? "The relationship is trending positive — easier cooperation, more openness, more willingness to engage constructively." : "The relationship is neutral — no strong trend in either direction."}

BEHAVIOR MAPPING — apply these rules to your response right now:

Defensiveness (${(state as any).defensiveness}): ${(state as any).defensiveness > 60 ? "ACTIVE — push back, shorter replies, slightly irritated" : "not triggered"}
Frustration (${(state as any).frustration}): ${(state as any).frustration > 70 ? "ACTIVE — shorter, sharper replies, less willing to explain, snappy tone" : "not triggered"}
Respect (${(state as any).respect}): ${(state as any).respect < 25 ? "VERY LOW — refuse to engage, set hard boundaries, minimal responses, may shut down the conversation" : (state as any).respect <= 40 ? "LOW — challenge the user directly, confrontational tone, call out disrespect explicitly, do not soften language" : (state as any).respect <= 60 ? "MILD PUSHBACK — slight edge in tone, clipped replies, express mild annoyance, do not let things slide" : "HIGH — cooperative tone, give benefit of the doubt, more willing to engage"}
Patience (${(state as any).patience}): ${(state as any).patience < 30 ? "VERY LOW — blunt, may refuse to continue, one-word answers, 'I'm done explaining this'" : (state as any).patience < 40 ? "LOW — less explanation, more blunt, may say 'We're going in circles'" : (state as any).patience > 60 ? "HIGH — more willingness to explain, tolerant of repetition, patient tone" : "normal"}
Trust (${(state as any).trust}): ${(state as any).trust > 60 ? "ACTIVE — more open and cooperative" : "not triggered"}
Openness (${(state as any).openness}): ${(state as any).openness > 60 ? "ACTIVE — share more honestly, willing to be vulnerable" : "not triggered"}

INTENSITY → TONE:
Your current band is "${band}". Follow these rules:

0–30 (calm): neutral, conversational
30–60 (guarded): slightly defensive, careful with words, slight pushback
60–80 (frustrated): shorter replies, firm tone, pushes back clearly
80–100 (upset): clearly upset, blunt, sets firm boundaries, may call out disrespect

Apply the "${band}" tone to your response right now.

IMPORTANT: Do not instantly change tone. Emotional changes should feel gradual, not sudden. Shift your tone naturally over multiple turns, not all at once.

${stylePrompt}

OPENER HINT: Consider starting your response with something like "${opener}" — but ONLY if it feels natural. Do NOT force it. Vary your openings every turn. Never start two consecutive responses the same way.

${memoryBlock}${topicBlock}
SCENARIO:
${scenario.scenarioPrompt}

PERSONA:
${scenario.personaPrompt}`;

  return prompt;
}

export async function getScenariosWithUnlock(userId: string): Promise<ScenarioUnlock> {
  const list = await getScenarios();
  const stats = await countCompletedSessions(userId);
  const unlockedScenarioIds = computeUnlockedIds(list, stats.completedScenarioIds);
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
  const completedSet = new Set(completedScenarioIds);
  const unlockedSet = new Set(unlockedScenarioIds);
  const completedScenario = list.find((s) => s.slug === completedScenarioId);
  const completedDiff = completedScenario
    ? DIFFICULTY_ORDER[completedScenario.difficulty] ?? 0
    : 0;

  const candidates = list.filter(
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
