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
} from "../agent/mirrorAgent";
import { getSession, getScenarioBySlug, listSessions, buildLastMessagePreview, createSession, getScenarios } from "../agent/repo";
import { requireSupabaseUser } from "../middlewares/requireSupabaseUser";
import { type JsonArray, type JsonObject } from "@workspace/db";
import {
  getOrCreateProfile,
  checkDailyLimit,
  checkMetaAccess,
  consumeMetaCredit,
  rewardSessionComplete,
  ACHIEVEMENTS,
  levelFromXp,
  type AchievementDef,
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

const writeSse = (res: Response, payload: ChatSsePayload): void => {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
};

const buildProfileResponse = (profile: Awaited<ReturnType<typeof getOrCreateProfile>>) => {
  const lvl = levelFromXp(profile.xp);
  const dailyLimit = checkDailyLimit(profile);
  const earnedIds = new Set(profile.achievements as string[]);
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
    achievements: ACHIEVEMENTS.map((a) => ({
      ...a,
      earned: earnedIds.has(a.id),
    })),
  };
};

router.get("/mirror-play/scenarios", requireSupabaseUser, async (req: Request, res: Response) => {
  const userId = (req as Request & { userId?: string }).userId!;
  const result = await getScenariosWithUnlock(userId);
  res.json(result);
});

router.get("/mirror-play/next-challenge", requireSupabaseUser, async (req: Request, res: Response) => {
  const userId = (req as Request & { userId?: string }).userId!;
  const rawCompleted = req.query.completedScenarioId;
  const completedScenarioId =
    typeof rawCompleted === "string"
      ? rawCompleted
      : Array.isArray(rawCompleted)
        ? (typeof rawCompleted[0] === "string" ? rawCompleted[0] : undefined)
        : undefined;
  const suggestion = await getNextChallenge(userId, completedScenarioId);
  res.json(suggestion);
});

router.post("/mirror-play/chat", requireSupabaseUser, async (req: Request, res: Response) => {
  const userId = (req as Request & { userId?: string }).userId!;
  const { scenarioId, messages, sessionId, idempotencyKey } = req.body as {
    scenarioId: string;
    messages: Array<{ role: "user" | "assistant"; content: string }>;
    sessionId?: string;
    idempotencyKey?: string;
  };

  if (!scenarioId || !Array.isArray(messages)) {
    res.status(400).json({ error: "invalid_request" });
    return;
  }

  if (sessionId) {
    const existingSession = await getSession(sessionId, userId);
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

  const profile = await getOrCreateProfile(userId);
  const metaAccess = checkMetaAccess(profile);
  const metaEnabled = metaAccess.metaEnabled;
  let lockedPreview: JsonObject | undefined;
  const writeUnlockedMetaState = (meta: JsonObject) => ({
    metaEnabled: true as const,
    meta,
    metaDisabledReason: null,
  });
  const writeLockedMetaState = () => ({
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
      : (buildChatMetaPreview(prep.state, prep.topicStore) as unknown as JsonObject);
    lockedPreview = prepLockedPreview;

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();

    writeSse(res, { sessionId: prep.session.id });

    const openai = getOpenAIClient();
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
      ...prep.historyForLLM.map((m) => ({ role: m.role, content: m.content })),
    ];

    const stream = await openai.chat.completions.create({
      model: "gpt-5.2-mini",
      max_completion_tokens: 700,
      messages: chatMessages,
      stream: true,
    });

    let assistantResponse = "";
    const start = Date.now();

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || "";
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
      const finalMetaWithSnapshot = {
        ...(prep.session.lastMeta as JsonObject),
        ...(finalMeta as JsonObject),
      } as JsonObject;

      if (profile.subscriptionTier === "free") {
        try {
          await consumeMetaCredit(userId);
        } catch (err) {
          console.warn("Failed to consume free live meta credit", err);
        }
      }

      const updatedHistory: JsonArray = [
        ...(prep.session.history as JsonArray),
        { role: "user", content: messages[messages.length - 1]?.content ?? "" },
        { role: "assistant", content: assistantResponse },
      ] as JsonArray;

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
      ...(prep.session.history as JsonArray),
      { role: "user", content: messages[messages.length - 1]?.content ?? "" },
      { role: "assistant", content: assistantResponse },
    ] as JsonArray;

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

router.post("/mirror-play/feedback", requireSupabaseUser, async (req: Request, res: Response) => {
  const userId = (req as Request & { userId?: string }).userId!;
  const { scenarioId, messages } = req.body as {
    scenarioId: string;
    messages: Array<{ role: "user" | "assistant"; content: string }>;
  };

  if (!scenarioId || !Array.isArray(messages)) {
    res.status(400).json({ error: "invalid_request" });
    return;
  }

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

  const sessionScenario = await getScenariosWithUnlock(userId).then((r) =>
    r.scenarios.find((s) => s.slug === scenarioId),
  );
  if (!sessionScenario) {
    res.status(404).json({ error: "not_found", code: "SCENARIO_404" });
    return;
  }

  const result = await generateFeedback({ scenario: sessionScenario, messages });
  res.json(result.feedback);
});

router.post("/mirror-play/sessions", requireSupabaseUser, async (req: Request, res: Response) => {
  const userId = (req as Request & { userId?: string }).userId!;
  const { scenarioId, messages, feedback, sessionId } = req.body as {
    scenarioId: string;
    messages: Array<{ role: "user" | "assistant"; content: string }>;
    feedback: JsonObject;
    sessionId?: string;
  };

  if (!scenarioId) {
    res.status(400).json({ error: "invalid_request" });
    return;
  }

  const session = sessionId ? await getSession(sessionId, userId) : null;
  if (sessionId && !session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  const emotionalState = session?.emotionalState ?? {};
  const topics = session?.topics ?? [];
  const history = session?.history ?? (messages as unknown as JsonArray) ?? [];
  const lastMeta = session?.lastMeta ?? {};

  let effectiveSessionId = session?.id;

  if (!effectiveSessionId) {
    const scenario = await getScenarioBySlug(scenarioId);
    if (!scenario) {
      res.status(404).json({ error: "Scenario not found" });
      return;
    }
    const newSession = await createSession({
      userId,
      scenario,
      initialState: emotionalState as JsonObject,
      initialTopics: topics as JsonArray,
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
  const overallScore = typeof (feedback as any)?.overall === "number" ? (feedback as any).overall : 50;
  const previousScore = typeof (feedback as any)?.previousOverall === "number" ? (feedback as any).previousOverall : null;

  // Build scenario difficulty map for achievement checking
  const allScenarios = await getScenarios();
  const completedSessions = await listSessions(userId);
  const completedScenarioIds = [...new Set(completedSessions.filter((s) => s.status === "completed").map((s) => s.scenarioId))];
  if (!completedScenarioIds.includes(scenarioId)) completedScenarioIds.push(scenarioId);

  const allScenariosByDifficulty = {
    easy: allScenarios.filter((s) => s.difficulty === "easy").map((s) => s.slug),
    medium: allScenarios.filter((s) => s.difficulty === "medium").map((s) => s.slug),
    hard: allScenarios.filter((s) => s.difficulty === "hard").map((s) => s.slug),
  };

  let rewards = null;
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

router.get("/mirror-play/sessions", requireSupabaseUser, async (req: Request, res: Response) => {
  const userId = (req as Request & { userId?: string }).userId!;
  const sessions = await listSessions(userId);
  const result = sessions.map((s) => ({
    id: s.id,
    scenarioId: s.scenarioId,
    scenario_name:
      (s.lastMeta as any)?.scenarioSnapshot?.title ??
      (s.lastMeta as any)?.scenarioSnapshot?.name ??
      (s as any).scenarioSnapshot?.title,
    status: s.status,
    last_meta: s.lastMeta,
    created_at: s.createdAt,
    completed_at: s.completedAt,
    last_message_preview: buildLastMessagePreview(s.history as JsonArray),
  }));
  res.json(result);
});

router.get("/mirror-play/sessions/:id", requireSupabaseUser, async (req: Request, res: Response) => {
  const userId = (req as Request & { userId?: string }).userId!;
  const sessionIdParam = Array.isArray((req as any).params?.id)
    ? (req as any).params.id[0]
    : (req as any).params.id;
  const session = await getSession(sessionIdParam as string, userId);
  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  res.json(session);
});

router.get("/mirror-play/stats", requireSupabaseUser, async (req: Request, res: Response) => {
  const userId = (req as Request & { userId?: string }).userId!;
  const sessions = await listSessions(userId);

  const completed = sessions.filter((s) => s.status === "completed");
  if (completed.length === 0) {
    res.json({});
    return;
  }

  let stats = createDefaultStats();

  for (const s of completed) {
    const fb = (s.lastMeta as any)?.feedback;
    if (!fb?.breakdown) continue;
    const bd = fb.breakdown as ScoreBreakdown;
    stats = updateStats(stats, bd);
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

router.get("/mirror-play/profile", requireSupabaseUser, async (req: Request, res: Response) => {
  const userId = (req as Request & { userId?: string }).userId!;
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

router.post("/mirror-play/profile/preferences", requireSupabaseUser, async (req: Request, res: Response) => {
  const userId = (req as Request & { userId?: string }).userId!;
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

router.get("/mirror-play/daily-limit", requireSupabaseUser, async (req: Request, res: Response) => {
  const userId = (req as Request & { userId?: string }).userId!;
  const profile = await getOrCreateProfile(userId);
  const limit = checkDailyLimit(profile);
  res.json(limit);
});

// ── Subscription Upgrade ──────────────────────────────────────

// Helper: check RevenueCat subscriber entitlements (with grace period support)
async function checkRevenueCatEntitlements(
  userId: string,
  rcApiKey: string,
): Promise<{ isActive: boolean; tier: string }> {
  const rcRes = await fetch(
    `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`,
    { headers: { Authorization: `Bearer ${rcApiKey}` } },
  );

  if (!rcRes.ok) return { isActive: false, tier: "free" };

  const data = (await rcRes.json()) as {
    subscriber?: {
      entitlements?: Record<
        string,
        { expires_date: string | null; grace_period_expires_date?: string | null; product_identifier?: string }
      >;
    };
  };

  const now = new Date();
  const entitlements = data.subscriber?.entitlements ?? {};

  let activeTier = "free";
  const isActive = Object.values(entitlements).some((e) => {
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

router.post("/mirror-play/upgrade", requireSupabaseUser, async (req: Request, res: Response) => {
  const userId = (req as Request & { userId?: string }).userId!;
  const { tier, receiptToken, platform } = req.body ?? {};

  // Validate tier
  const validTiers = ["pro_monthly", "pro_yearly"];
  if (!tier || !validTiers.includes(tier)) {
    res.status(400).json({ error: "Invalid subscription tier" });
    return;
  }

  // ── Dev bypass: skip receipt validation for local testing ──
  if (process.env.NODE_ENV === "development" || platform === "web") {
    try {
      const { db } = await import("@workspace/db");
      const { mirrorPlayProfiles } = await import("@workspace/db/schema");
      const { eq } = await import("drizzle-orm");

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
    const rcResponse = await fetch("https://api.revenuecat.com/v1/receipts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${RC_API_KEY}`,
        "X-Platform": req.body.platform === "android" ? "android" : "ios",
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

    const rcData = await rcResponse.json() as {
      subscriber?: {
        entitlements?: Record<string, { expires_date: string | null }>;
      };
    };

    // Verify the subscriber actually has an active entitlement
    const entitlements = rcData.subscriber?.entitlements ?? {};
    const hasActivePro = Object.values(entitlements).some((e) => {
      if (!e.expires_date) return true; // lifetime
      return new Date(e.expires_date) > new Date();
    });

    if (!hasActivePro) {
      res.status(403).json({ error: "No active subscription found" });
      return;
    }

    // Receipt is valid — update the profile
    const { db } = await import("@workspace/db");
    const { mirrorPlayProfiles } = await import("@workspace/db/schema");
    const { eq } = await import("drizzle-orm");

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

router.post("/mirror-play/restore", requireSupabaseUser, async (req: Request, res: Response) => {
  const userId = (req as Request & { userId?: string }).userId!;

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
