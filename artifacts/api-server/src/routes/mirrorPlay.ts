import { Router, type IRouter, type Request, type Response } from "express";
import OpenAI from "openai";
import {
  prepareChatTurn,
  finishChatTurn,
  generateFeedback,
  getScenariosWithUnlock,
  getNextChallenge,
  completeSession as agentCompleteSession,
  buildChatMeta,
  buildChatMetaPreview,
  getOpenAIClient,
  type ChatMetaPreview,
} from "../agent/mirrorAgent";
import { getSession, getScenarioBySlug, listSessions, buildLastMessagePreview, createSession, getScenarios } from "../agent/repo";
import { requireSupabaseUser } from "../middlewares/requireSupabaseUser";
import { type JsonArray, type JsonObject, type MirrorPlaySession } from "@workspace/db";
import {
  getOrCreateProfile,
  checkDailyLimit,
  checkMetaAccess,
  consumeMetaCredit,
  rewardSessionComplete,
  ACHIEVEMENTS,
  levelFromXp,
  type AchievementDef,
  type SessionReward,
} from "../lib/gamification";

import {
  createDefaultStats,
  updateStats,
  type ScoreBreakdown,
} from "../lib/user-stats";
import {
  buildStoredProfilePreferences,
  parseStoredProfilePreferences,
  profilePreferencesInputSchema,
} from "../lib/profile-preferences";
import { db, mirrorPlayProfiles } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

type MetaDisabledReason = "premium_required" | "free_meta_limit_reached" | null;
type ChatMessage = { role: "user" | "assistant"; content: string };
type JsonPrimitive = string | number | boolean | null;
type JsonValue = JsonPrimitive | JsonObject | JsonArray;
type PremiumTier = "pro_monthly" | "pro_yearly";
type SubscriptionTier = "free" | PremiumTier;

type ChatSsePayload = {
  sessionId: string;
  response?: string;
  updatedState?: JsonObject;
  updatedTopics?: JsonArray;
  meta?: JsonObject;
  metaEnabled?: boolean;
  metaDisabledReason?: MetaDisabledReason;
  metaPreview?: JsonObject;
};

interface AuthenticatedRequest<
  TParams = Record<string, string>,
  TBody = unknown,
  TQuery = Record<string, unknown>,
> extends Request<TParams, unknown, TBody, TQuery> {
  userId: string;
}

const isString = (value: unknown): value is string => typeof value === "string";
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const asString = (value: unknown): string | undefined => (isString(value) ? value : undefined);

const isJsonValue = (value: unknown): value is JsonValue => {
  if (value === null) return true;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return true;
  if (Array.isArray(value)) return value.every(isJsonValue);
  return isRecord(value) && Object.values(value).every(isJsonValue);
};

const toJsonValue = (value: unknown): JsonValue | undefined => {
  if (isJsonValue(value)) return value;
  if (Array.isArray(value)) {
    return value.reduce<JsonArray>((memo, item) => {
      const nested = toJsonValue(item);
      if (nested !== undefined) {
        memo.push(nested);
      }
      return memo;
    }, []);
  }
  if (isRecord(value)) return asJsonObject(value);
  return undefined;
};

const asJsonObject = (value: unknown): JsonObject => {
  if (!isRecord(value)) return {};

  const output: JsonObject = {};
  for (const [key, candidate] of Object.entries(value)) {
    const normalized = toJsonValue(candidate);
    if (normalized !== undefined) {
      output[key] = normalized;
    }
  }
  return output;
};

const asJsonArray = (value: unknown): JsonArray => {
  if (!Array.isArray(value)) return [];
  return value.reduce<JsonArray>((memo, item) => {
    const normalized = toJsonValue(item);
    if (normalized !== undefined) {
      memo.push(normalized);
    }
    return memo;
  }, []);
};

const toMessagesHistory = (messages: ChatMessage[]): JsonArray =>
  messages.map((message: ChatMessage): JsonObject => ({ role: message.role, content: message.content }));

const isChatMessage = (value: unknown): value is ChatMessage => {
  if (!isRecord(value)) return false;
  return (value.role === "user" || value.role === "assistant") && isString(value.content);
};

const parseCompletedScenarioId = (raw: unknown): string | undefined => {
  if (isString(raw)) return raw;
  if (Array.isArray(raw) && raw.length > 0 && isString(raw[0])) return raw[0];
  return undefined;
};

const parseChatRequestBody = (body: unknown): { scenarioId: string; messages: ChatMessage[]; sessionId?: string; idempotencyKey?: string } | null => {
  if (!isRecord(body)) return null;
  if (!isString(body.scenarioId) || !Array.isArray(body.messages)) return null;

  const rawMessages: unknown[] = body.messages;
  const messages: ChatMessage[] = rawMessages.filter(isChatMessage);
  if (messages.length !== rawMessages.length) return null;

  return {
    scenarioId: body.scenarioId,
    messages,
    sessionId: isString(body.sessionId) ? body.sessionId : undefined,
    idempotencyKey: isString(body.idempotencyKey) ? body.idempotencyKey : undefined,
  };
};

const parseFeedbackRequestBody = (
  body: unknown,
): { scenarioId: string; messages: ChatMessage[] } | null => {
  const parsed = parseChatRequestBody(body);
  if (!parsed) return null;
  return { scenarioId: parsed.scenarioId, messages: parsed.messages };
};

const parseSessionCompleteBody = (
  body: unknown,
): { scenarioId: string; messages: ChatMessage[]; feedback: JsonObject; sessionId?: string } | null => {
  if (!isRecord(body)) return null;
  if (!isString(body.scenarioId) || !Array.isArray(body.messages)) return null;

  const rawMessages: unknown[] = body.messages;
  const messages: ChatMessage[] = rawMessages.filter(isChatMessage);
  if (messages.length !== rawMessages.length) return null;

  return {
    scenarioId: body.scenarioId,
    messages,
    feedback: asJsonObject(body.feedback),
    sessionId: isString(body.sessionId) ? body.sessionId : undefined,
  };
};

const buildChatMetaPreviewPayload = (preview: ChatMetaPreview): JsonObject => ({
  toneBand: preview.toneBand,
  topicCount: preview.topicCount,
  sampleInsight: preview.sampleInsight,
  scoreBucket: preview.scoreBucket,
  ...(preview.relationshipTrend === undefined ? {} : { relationshipTrend: preview.relationshipTrend }),
  ...(preview.trustHint === undefined ? {} : { trustHint: preview.trustHint }),
  ...(preview.stateTrend === undefined ? {} : { stateTrend: preview.stateTrend }),
  ...(preview.topicSample === undefined ? {} : { topicSample: preview.topicSample }),
});

const getUserId = (req: AuthenticatedRequest): string => req.userId;
const getScenarioNameFromMeta = (lastMeta: JsonObject): string => {
  const snapshot: JsonObject = asJsonObject(lastMeta.scenarioSnapshot);
  return asString(snapshot.title) ?? asString(snapshot.name) ?? "";
};
const isPremiumTier = (value: unknown): value is PremiumTier =>
  value === "pro_monthly" || value === "pro_yearly";

const parseUpgradeRequestBody = (
  body: unknown,
): { tier: PremiumTier; platform?: string; receiptToken?: string } | null => {
  if (!isRecord(body)) return null;
  const tier = isPremiumTier(body.tier) ? body.tier : null;
  if (!tier) return null;
  return {
    tier,
    platform: isString(body.platform) ? body.platform : undefined,
    receiptToken: isString(body.receiptToken) ? body.receiptToken : undefined,
  };
};

const writeSse = (res: Response, payload: ChatSsePayload): void => {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
};

const buildProfileResponse = (
  profile: Awaited<ReturnType<typeof getOrCreateProfile>>,
): Record<string, JsonValue> => {
  const lvl = levelFromXp(profile.xp);
  const dailyLimit = checkDailyLimit(profile);
  const earnedIds: Set<string> = new Set(
    Array.isArray(profile.achievements) ? profile.achievements.filter((achievement: unknown): achievement is string => isString(achievement)) : [],
  );
  const preferences = parseStoredProfilePreferences(profile);

  return {
    xp: profile.xp,
    level: lvl.level,
    currentLevelXp: lvl.currentLevelXp,
    nextLevelXp: lvl.nextLevelXp,
    currentStreak: profile.currentStreak,
    longestStreak: profile.longestStreak,
    totalSessions: profile.totalSessions,
    subscriptionTier: profile.subscriptionTier,
    dailySessionsUsed: dailyLimit.sessionsUsed,
    dailySessionsLimit: dailyLimit.isPremium ? null : dailyLimit.sessionsLimit,
    isPremium: dailyLimit.isPremium,
    onboardingCompletedAt: preferences.onboardingCompletedAt,
    shouldRepromptOnboarding: preferences.shouldRepromptOnboarding,
    breakdownArea: preferences.breakdownArea,
    focusArea: preferences.focusArea,
    intensity: preferences.intensity,
    note: preferences.note,
    achievements: ACHIEVEMENTS.map((a: AchievementDef) => ({
      ...a,
      earned: earnedIds.has(a.id),
    })),
  };
};

router.get("/mirror-play/scenarios", requireSupabaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId: string = getUserId(req);
  const result = await getScenariosWithUnlock(userId);
  res.json(result);
});

router.get(
  "/mirror-play/next-challenge",
  requireSupabaseUser,
  async (
    req: AuthenticatedRequest<unknown, unknown, { completedScenarioId?: string | string[] }>,
    res: Response,
  ): Promise<void> => {
    const userId: string = getUserId(req);
    const completedScenarioId: string | undefined = parseCompletedScenarioId(req.query.completedScenarioId);
  const suggestion = await getNextChallenge(userId, completedScenarioId);
  res.json(suggestion);
});

router.post("/mirror-play/chat", requireSupabaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId: string = getUserId(req);
  const parsedBody:
    | {
        scenarioId: string;
        messages: ChatMessage[];
        sessionId?: string;
        idempotencyKey?: string;
      }
    | null = parseChatRequestBody(req.body);

  if (!parsedBody) {
    res.status(400).json({ error: "invalid_request" });
    return;
  }
  const {
    scenarioId,
    messages,
    sessionId,
    idempotencyKey,
  }: {
    scenarioId: string;
    messages: ChatMessage[];
    sessionId?: string;
    idempotencyKey?: string;
  } = parsedBody;

  if (sessionId) {
    const existingSession: MirrorPlaySession | null = await getSession(sessionId, userId);
    if (!existingSession) {
      res.status(404).json({
        error: "not_found",
        code: "SESSION_NOT_FOUND",
      });
      return;
    }
    if (existingSession.scenarioId !== scenarioId) {
      res.status(409).json({
        error: "scenario_mismatch",
        code: "SCENARIO_MISMATCH",
        requestedScenarioId: scenarioId,
        sessionScenarioId: existingSession.scenarioId,
      });
      return;
    }
  }

  const profile: Awaited<ReturnType<typeof getOrCreateProfile>> = await getOrCreateProfile(userId);
  const metaAccess = checkMetaAccess(profile);
  const metaEnabled: boolean = metaAccess.metaEnabled;
  let lockedPreview: JsonObject | undefined;
  const writeUnlockedMetaState = (meta: JsonObject): ChatSsePayload => ({
    metaEnabled: true,
    meta,
    metaDisabledReason: null,
  });
  const writeLockedMetaState = (): ChatSsePayload => ({
    metaEnabled: false,
    metaDisabledReason: metaAccess.metaDisabledReason,
    ...(lockedPreview ? { metaPreview: lockedPreview } : {}),
  });

  if (!sessionId) {
    const dailyLimit = checkDailyLimit(profile);
    if (!dailyLimit.allowed) {
      res.status(429).json({
        error: "daily_limit_reached",
        code: "DAILY_LIMIT",
        sessionsUsed: dailyLimit.sessionsUsed,
        sessionsLimit: dailyLimit.sessionsLimit,
      });
      return;
    }
  }

  try {
    const prep = await prepareChatTurn({
      userId,
      scenarioId,
      messages,
      sessionId,
      idempotencyKey,
    });

    const prepLockedPreview = metaEnabled
      ? undefined
      : buildChatMetaPreviewPayload(buildChatMetaPreview(prep.state, prep.topicStore));
    lockedPreview = prepLockedPreview;

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();

    writeSse(res, { sessionId: prep.session.id });

    const openai: OpenAI | null = getOpenAIClient();
    if (!openai) {
      const fallbackResponse =
        "AI is not configured right now. Please add an OpenAI API key.";
      const fallbackPayload =
        metaEnabled
          ? writeUnlockedMetaState(
              buildChatMeta(scenarioId, prep.turnNumber, prep.state, prep.topicStore, {
                responseType: "error",
              }),
            )
          : writeLockedMetaState();

      writeSse(res, {
        sessionId: prep.session.id,
        response: fallbackResponse,
        updatedState: prep.state,
        updatedTopics: prep.topics,
        ...fallbackPayload,
      });

      if (metaEnabled && profile.subscriptionTier === "free") {
        try {
          await consumeMetaCredit(userId);
        } catch (err) {
          console.warn("Failed to consume free live meta credit (fallback path)", err);
        }
      }

      res.write("data: [DONE]\n\n");
      res.end();
      return;
    }

    const chatMessages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: "system", content: prep.systemPrompt },
      ...prep.historyForLLM.map((m: { role: string; content: string }) => ({
        role: m.role as OpenAI.Chat.ChatCompletionRole,
        content: m.content,
      })),
    ];

    const stream: AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk> =
      await openai.chat.completions.create({
      model: "gpt-5.2-mini",
      max_completion_tokens: 700,
      messages: chatMessages,
      stream: true,
    });

    let assistantResponse: string = "";
    const start: number = Date.now();

    for await (const chunk of stream) {
      const content: string = chunk.choices[0]?.delta?.content || "";
      if (!content) continue;

      assistantResponse += content;

      const chunkPayload =
        metaEnabled
          ? writeUnlockedMetaState(
              buildChatMeta(
                scenarioId,
                prep.turnNumber,
                prep.state,
                prep.topicStore,
                { responseType: "chunk" },
              ),
            )
          : writeLockedMetaState();

      writeSse(res, {
        sessionId: prep.session.id,
        response: content,
        updatedState: prep.state,
        updatedTopics: prep.topics,
        ...chunkPayload,
      });
    }

    // If the entire response is only ellipsis, substitute a natural fallback
    if (assistantResponse.trim() === "...") {
      assistantResponse = "I'm not sure what to say to that.";
    }

    const latencyMs = Date.now() - start;

    if (metaEnabled) {
      const finalMeta = buildChatMeta(
        scenarioId,
        prep.turnNumber,
        prep.state,
        prep.topicStore,
        { responseType: "turn-complete", latencyMs },
      );
      const finalMetaWithSnapshot: JsonObject = {
        ...asJsonObject(prep.session.lastMeta),
        ...asJsonObject(finalMeta),
      };

      if (profile.subscriptionTier === "free") {
        try {
          await consumeMetaCredit(userId);
        } catch (err) {
          console.warn("Failed to consume free live meta credit", err);
        }
      }

      const updatedHistory: JsonArray = [
        ...asJsonArray(prep.session.history),
        { role: "user", content: messages[messages.length - 1]?.content ?? "" },
        { role: "assistant", content: assistantResponse },
      ];

      await finishChatTurn({
        sessionId: prep.session.id,
        turnNumber: prep.turnNumber,
        assistantResponse,
        updatedState: prep.state,
        updatedTopics: prep.topics,
        meta: finalMetaWithSnapshot,
        lastMeta: finalMetaWithSnapshot,
        history: updatedHistory,
        idempotencyKey,
      });

      writeSse(res, {
        sessionId: prep.session.id,
        response: "",
        updatedState: prep.state,
        updatedTopics: prep.topics,
        ...writeUnlockedMetaState(finalMetaWithSnapshot),
      });
      res.write("data: [DONE]\n\n");
      res.end();
      return;
    }

    const lockedHistory: JsonArray = [
      ...asJsonArray(prep.session.history),
      { role: "user", content: messages[messages.length - 1]?.content ?? "" },
      { role: "assistant", content: assistantResponse },
    ];

    await finishChatTurn({
      sessionId: prep.session.id,
      turnNumber: prep.turnNumber,
      assistantResponse,
      updatedState: prep.state,
      updatedTopics: prep.topics,
      history: lockedHistory,
      idempotencyKey,
    });

    writeSse(res, {
      sessionId: prep.session.id,
      response: "",
      updatedState: prep.state,
      updatedTopics: prep.topics,
      ...writeLockedMetaState(),
    });
    res.write("data: [DONE]\n\n");
    res.end();
  } catch (error) {
    console.error("Chat error:", error);
    res.write(
      `data: ${JSON.stringify({
        sessionId: sessionId ?? "",
        response: "...",
        updatedState: {},
        updatedTopics: [],
        ...(metaEnabled
          ? {
              meta: {
                responseType: "error",
                error: error instanceof Error ? error.message : "unknown",
              },
              metaEnabled: true,
            }
          : writeLockedMetaState()),
      })}\n\n`,
    );
    res.write("data: [DONE]\n\n");
    res.end();
  }
});

router.post("/mirror-play/feedback", requireSupabaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId: string = getUserId(req);
  const parsedBody: { scenarioId: string; messages: ChatMessage[] } | null = parseFeedbackRequestBody(req.body);

  if (!parsedBody) {
    res.status(400).json({ error: "invalid_request" });
    return;
  }
  const { scenarioId, messages }: { scenarioId: string; messages: ChatMessage[] } = parsedBody;

  const profile = await getOrCreateProfile(userId);
  const dailyLimit = checkDailyLimit(profile);
  if (!dailyLimit.allowed) {
    res.status(429).json({
      error: "daily_limit_reached",
      code: "DAILY_LIMIT",
      sessionsUsed: dailyLimit.sessionsUsed,
      sessionsLimit: dailyLimit.sessionsLimit,
    });
    return;
  }

  const unlockResult = await getScenariosWithUnlock(userId);
  const sessionScenario = unlockResult.scenarios.find((s: { slug: string }) => s.slug === scenarioId);
  if (!sessionScenario) {
    res.status(404).json({ error: "not_found", code: "SCENARIO_404" });
    return;
  }

  const result = await generateFeedback({ scenario: sessionScenario, messages });
  res.json(result.feedback);
});

router.post("/mirror-play/sessions", requireSupabaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId: string = getUserId(req);
  const parsedBody:
    | {
        scenarioId: string;
        messages: ChatMessage[];
        feedback: JsonObject;
        sessionId?: string;
      }
    | null = parseSessionCompleteBody(req.body);

  if (!parsedBody) {
    res.status(400).json({ error: "invalid_request" });
    return;
  }
  const { scenarioId, messages, feedback, sessionId }: {
    scenarioId: string;
    messages: ChatMessage[];
    feedback: JsonObject;
    sessionId?: string;
  } = parsedBody;

  const session: MirrorPlaySession | null = sessionId ? await getSession(sessionId, userId) : null;
  if (sessionId && !session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  const emotionalState: JsonObject = session ? asJsonObject(session.emotionalState) : {};
  const topics: JsonArray = session ? asJsonArray(session.topics) : [];
  const history: JsonArray = session ? asJsonArray(session.history) : toMessagesHistory(messages);
  const lastMeta: JsonObject = session ? asJsonObject(session.lastMeta) : {};

  let effectiveSessionId: string | undefined = session?.id;

  if (!effectiveSessionId) {
    const scenario = await getScenarioBySlug(scenarioId);
    if (!scenario) {
      res.status(404).json({ error: "Scenario not found" });
      return;
    }
    const newSession = await createSession({
      userId,
      scenario,
      initialState: emotionalState,
      initialTopics: topics,
    });
    effectiveSessionId = newSession.id;
  }

  await agentCompleteSession({
    sessionId: effectiveSessionId,
    userId,
    emotionalState,
    topics,
    history,
    lastMeta,
    feedback,
  });

  // ── Gamification rewards ────────────────────────────────────
  const overallScore: number = typeof feedback.overall === "number" ? feedback.overall : 50;
  const previousScore: number | null =
    typeof feedback.previousOverall === "number" ? feedback.previousOverall : null;

  // Build scenario difficulty map for achievement checking
  const allScenarios: {
    difficulty: string;
    slug: string;
  }[] = await getScenarios();
  const completedSessions: MirrorPlaySession[] = await listSessions(userId);
  const completedScenarioIds = [...new Set(
    completedSessions
      .filter((s: MirrorPlaySession) => s.status === "completed")
      .map((s: MirrorPlaySession) => s.scenarioId),
  )];
  if (!completedScenarioIds.includes(scenarioId)) completedScenarioIds.push(scenarioId);

  const allScenariosByDifficulty: { easy: string[]; medium: string[]; hard: string[] } = {
    easy: allScenarios
      .filter((s: { difficulty: string }) => s.difficulty === "easy")
      .map((s: { slug: string }) => s.slug),
    medium: allScenarios
      .filter((s: { difficulty: string }) => s.difficulty === "medium")
      .map((s: { slug: string }) => s.slug),
    hard: allScenarios
      .filter((s: { difficulty: string }) => s.difficulty === "hard")
      .map((s: { slug: string }) => s.slug),
  };

  let rewards: SessionReward | null = null;
  try {
    rewards = await rewardSessionComplete({
      userId,
      overallScore,
      previousScore,
      completedScenarioIds,
      allScenariosByDifficulty,
    });
  } catch (err) {
    console.error("Gamification reward failed (non-blocking):", err);
  }

  res.status(201).json({
    id: effectiveSessionId,
    scenarioId,
    history,
    feedback,
    rewards,
    createdAt: session?.createdAt ?? new Date().toISOString(),
    completedAt: new Date().toISOString(),
  });
});

router.get("/mirror-play/sessions", requireSupabaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId: string = getUserId(req);
  const sessions: MirrorPlaySession[] = await listSessions(userId);
  const result: Array<{
    id: string;
    scenarioId: string;
    scenario_name: string;
    status: string;
    last_meta: JsonObject | null;
    created_at: string;
    completed_at: string | null;
    last_message_preview: string;
  }> = sessions.map((s: MirrorPlaySession) => ({
    id: s.id,
    scenarioId: s.scenarioId,
    scenario_name: getScenarioNameFromMeta(asJsonObject(s.lastMeta)),
    status: s.status,
    last_meta: s.lastMeta,
    created_at: s.createdAt,
    completed_at: s.completedAt,
    last_message_preview: buildLastMessagePreview(asJsonArray(s.history)),
  }));
  res.json(result);
});

router.get("/mirror-play/sessions/:id", requireSupabaseUser, async (req: AuthenticatedRequest<{ id: string }>, res: Response): Promise<void> => {
  const userId: string = getUserId(req);
  const sessionIdParam: string = req.params.id;
  const session = await getSession(sessionIdParam, userId);
  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  res.json(session);
});

router.get("/mirror-play/stats", requireSupabaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId: string = getUserId(req);
  const sessions: MirrorPlaySession[] = await listSessions(userId);

  const completed = sessions.filter((s: MirrorPlaySession) => s.status === "completed");
  if (completed.length === 0) {
    res.json({});
    return;
  }

  let stats: ReturnType<typeof createDefaultStats> = createDefaultStats();

  for (const s of completed) {
    const fb: JsonObject = asJsonObject(s.lastMeta).feedback;
    const bd: JsonObject = asJsonObject(fb).breakdown;
    const breakdownValues: JsonObject = asJsonObject(bd);
    const scoreBreakdown = {
      clarity: isNumber(breakdownValues.clarity) ? breakdownValues.clarity : undefined,
      emotionalControl: isNumber(breakdownValues.emotionalControl) ? breakdownValues.emotionalControl : undefined,
      assertiveness: isNumber(breakdownValues.assertiveness) ? breakdownValues.assertiveness : undefined,
      empathy: isNumber(breakdownValues.empathy) ? breakdownValues.empathy : undefined,
      effectiveness: isNumber(breakdownValues.effectiveness) ? breakdownValues.effectiveness : undefined,
    };
    if (!isNumber(scoreBreakdown.clarity) || !isNumber(scoreBreakdown.emotionalControl) || !isNumber(scoreBreakdown.assertiveness) || !isNumber(scoreBreakdown.empathy) || !isNumber(scoreBreakdown.effectiveness)) {
      continue;
    }
    const bdTyped: ScoreBreakdown = {
      clarity: scoreBreakdown.clarity,
      emotionalControl: scoreBreakdown.emotionalControl,
      assertiveness: scoreBreakdown.assertiveness,
      empathy: scoreBreakdown.empathy,
      effectiveness: scoreBreakdown.effectiveness,
    };
    stats = updateStats(stats, bdTyped);
  }

  if (stats.sessionsCompleted === 0) {
    res.json({});
    return;
  }

  res.json({
    sessionsCompleted: stats.sessionsCompleted,
    averageClarity: Math.round(stats.averageClarity),
    averageEmotionalControl: Math.round(stats.averageEmotionalControl),
    averageAssertiveness: Math.round(stats.averageAssertiveness),
    averageEmpathy: Math.round(stats.averageEmpathy),
    averageEffectiveness: Math.round(stats.averageEffectiveness),
    lastBreakdown: stats.lastBreakdown,
    previousBreakdown: stats.previousBreakdown,
  });
});

// ── Gamification Endpoints ────────────────────────────────────

router.get("/mirror-play/profile", requireSupabaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId: string = getUserId(req);
  let profile = await getOrCreateProfile(userId);

  // ── Sync subscription status with RevenueCat (if configured) ──
  // Prevents ghost premium users whose subscription expired
  const RC_API_KEY = process.env.REVENUECAT_API_KEY;
  if (RC_API_KEY && profile.subscriptionTier !== "free") {
    try {
      const { isActive, tier } = await checkRevenueCatEntitlements(userId, RC_API_KEY);
      const syncedTier = isActive ? tier : "free";

      if (syncedTier !== profile.subscriptionTier) {
        await db
          .update(mirrorPlayProfiles)
          .set({ subscriptionTier: syncedTier, updatedAt: new Date() })
          .where(eq(mirrorPlayProfiles.userId, userId));
        profile = await getOrCreateProfile(userId);
      }
    } catch {
      // RC check failed — serve cached tier rather than blocking profile
    }
  }

  res.json(buildProfileResponse(profile));
});

router.post("/mirror-play/profile/preferences", requireSupabaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId: string = getUserId(req);
  const parsed = profilePreferencesInputSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: "invalid_request" });
    return;
  }

  await getOrCreateProfile(userId);

  const preferences = buildStoredProfilePreferences(parsed.data, new Date().toISOString());

  await db
    .update(mirrorPlayProfiles)
    .set({
      preferences,
      updatedAt: new Date(),
    })
    .where(eq(mirrorPlayProfiles.userId, userId));

  const updatedProfile = await getOrCreateProfile(userId);
  res.json(buildProfileResponse(updatedProfile));
});

router.get("/mirror-play/daily-limit", requireSupabaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId: string = getUserId(req);
  const profile = await getOrCreateProfile(userId);
  const limit = checkDailyLimit(profile);
  res.json(limit);
});

// ── Subscription Upgrade ──────────────────────────────────────

// Helper: check RevenueCat subscriber entitlements (with grace period support)
type RevenueCatEntitlement = {
  expires_date: string | null;
  grace_period_expires_date?: string | null;
  product_identifier?: string;
};

const asNullableString = (value: unknown): string | null => {
  return value === null || value === undefined ? null : isString(value) ? value : null;
};

const toRevenueCatEntitlements = (value: unknown): Record<string, RevenueCatEntitlement> => {
  if (!isRecord(value)) return {};
  const subscriber = value.subscriber;
  if (!isRecord(subscriber)) return {};
  const rawEntitlements = subscriber.entitlements;
  if (!isRecord(rawEntitlements)) return {};

  const entitlements: Record<string, RevenueCatEntitlement> = {};
  for (const entitlementKey of Object.keys(rawEntitlements)) {
    const ent = rawEntitlements[entitlementKey];
    if (!isRecord(ent)) {
      continue;
    }
    entitlements[entitlementKey] = {
      expires_date: asNullableString(ent.expires_date),
      grace_period_expires_date: asNullableString(ent.grace_period_expires_date),
      product_identifier: isString(ent.product_identifier) ? ent.product_identifier : undefined,
    };
  }
  return entitlements;
};

async function checkRevenueCatEntitlements(
  userId: string,
  rcApiKey: string,
): Promise<{ isActive: boolean; tier: SubscriptionTier }> {
  const rcRes = await fetch(
    `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`,
    { headers: { Authorization: `Bearer ${rcApiKey}` } },
  );

  if (!rcRes.ok) return { isActive: false, tier: "free" };

  const data = await rcRes.json();

  const now = new Date();
  const entitlements = toRevenueCatEntitlements(data);

  let activeTier: SubscriptionTier = "free";
  const isActive = Object.values(entitlements).some((e: RevenueCatEntitlement) => {
    const alive =
      !e.expires_date ||
      new Date(e.expires_date) > now ||
      (e.grace_period_expires_date && new Date(e.grace_period_expires_date) > now);

    if (alive) {
      activeTier = e.product_identifier?.includes("yearly") ? "pro_yearly" : "pro_monthly";
    }
    return alive;
  });

  return { isActive, tier: isActive ? activeTier : "free" };
}

router.post("/mirror-play/upgrade", requireSupabaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId: string = getUserId(req);
  const parsedUpgrade = parseUpgradeRequestBody(req.body);
  if (!parsedUpgrade) {
    res.status(400).json({ error: "Invalid subscription tier" });
    return;
  }
  const { tier, receiptToken, platform }: { tier: PremiumTier; receiptToken?: string; platform?: string } = parsedUpgrade;

  // ── Dev bypass: skip receipt validation for local testing ──
  if (process.env.NODE_ENV === "development" || platform === "web") {
    try {
      // TODO: In production, validate Stripe session (web) or RevenueCat receipt (mobile) before activating
      await db
        .update(mirrorPlayProfiles)
        .set({ subscriptionTier: tier, updatedAt: new Date() })
        .where(eq(mirrorPlayProfiles.userId, userId));

      res.json({ success: true, tier });
    } catch (err) {
      console.error("Upgrade failed:", err);
      res.status(500).json({ error: "Upgrade failed" });
    }
    return;
  }

  // ── Mobile path: RevenueCat receipt validation ──
  if (!receiptToken) {
    res.status(400).json({ error: "Missing receipt token" });
    return;
  }

  // ── Server-side receipt validation via RevenueCat REST API ──
  const RC_API_KEY = process.env.REVENUECAT_API_KEY;
  if (!RC_API_KEY) {
    console.error("REVENUECAT_API_KEY not configured — cannot validate receipts");
    res.status(503).json({ error: "Payment validation unavailable" });
    return;
  }

  try {
    // POST receipt to RevenueCat to validate and associate with user
    const rcResponse: Response = await fetch("https://api.revenuecat.com/v1/receipts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${RC_API_KEY}`,
        "X-Platform": platform === "android" ? "android" : "ios",
      },
      body: JSON.stringify({
        app_user_id: userId,
        fetch_token: receiptToken,
      }),
    });

    if (!rcResponse.ok) {
      const errBody = await rcResponse.text();
      console.error("RevenueCat validation failed:", rcResponse.status, errBody);
      res.status(403).json({ error: "Receipt validation failed" });
      return;
    }

    const rcData: unknown = await rcResponse.json();

    // Verify the subscriber actually has an active entitlement
    const entitlements = toRevenueCatEntitlements(rcData);
    const hasActivePro = Object.values(entitlements).some((e) => {
      if (!e.expires_date) return true; // lifetime
      return new Date(e.expires_date) > new Date();
    });

    if (!hasActivePro) {
      res.status(403).json({ error: "No active subscription found" });
      return;
    }

    // Receipt is valid — update the profile
    await db
      .update(mirrorPlayProfiles)
      .set({ subscriptionTier: tier, updatedAt: new Date() })
      .where(eq(mirrorPlayProfiles.userId, userId));

    res.json({ success: true, tier });
  } catch (err) {
    console.error("Upgrade failed:", err);
    res.status(500).json({ error: "Upgrade failed" });
  }
});

// ── Restore Purchases ─────────────────────────────────────────

router.post("/mirror-play/restore", requireSupabaseUser, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId: string = getUserId(req);

  const RC_API_KEY = process.env.REVENUECAT_API_KEY;

  // Dev mode: no RC key → just report current DB state
  if (!RC_API_KEY) {
    const profile = await getOrCreateProfile(userId);
    res.json({ success: profile.subscriptionTier !== "free" });
    return;
  }

  try {
    const { isActive, tier } = await checkRevenueCatEntitlements(userId, RC_API_KEY);

    const newTier = isActive ? tier : "free";

    await db
      .update(mirrorPlayProfiles)
      .set({ subscriptionTier: newTier, updatedAt: new Date() })
      .where(eq(mirrorPlayProfiles.userId, userId));

    res.json({ success: isActive });
  } catch (err) {
    console.error("Restore failed:", err);
    res.status(500).json({ error: "Restore failed" });
  }
});

export default router;
