import { and, desc, eq } from "drizzle-orm";
import {
  db,
  mirrorPlaySessions,
  mirrorPlayTurns,
  scenarios,
  type MirrorPlaySession,
  type MirrorPlayTurn,
  type ScenarioRecord,
  type JsonArray,
  type JsonObject,
} from "@workspace/db";
import { FALLBACK_SCENARIOS } from "./scenarioFallback";

let cachedScenarios: { data: ScenarioRecord[]; fetchedAt: number } | null = null;
const SCENARIO_CACHE_TTL_MS = 60_000;

export async function getScenarios(): Promise<ScenarioRecord[]> {
  const now = Date.now();
  if (cachedScenarios && now - cachedScenarios.fetchedAt < SCENARIO_CACHE_TTL_MS) {
    return cachedScenarios.data;
  }
  try {
    const rows = await db.select().from(scenarios).orderBy(scenarios.sortOrder);
    if (rows.length > 0) {
      cachedScenarios = { data: rows, fetchedAt: now };
      return rows;
    }
  } catch (error) {
    console.warn("Failed to load scenarios from DB, using fallback", error);
  }
  cachedScenarios = { data: FALLBACK_SCENARIOS, fetchedAt: now };
  return FALLBACK_SCENARIOS;
}

export async function getScenarioBySlug(slug: string): Promise<ScenarioRecord | null> {
  const list = await getScenarios();
  return list.find((s) => s.slug === slug) ?? null;
}

export async function createSession(params: {
  userId: string;
  scenario: ScenarioRecord;
  initialState: JsonObject;
  initialTopics: JsonArray;
}): Promise<MirrorPlaySession> {
  const now = new Date();
  const [row] = await db
    .insert(mirrorPlaySessions)
    .values({
      userId: params.userId,
      scenarioId: params.scenario.slug,
      scenarioVersion: "v1",
      emotionalState: params.initialState,
      topics: params.initialTopics,
      history: [],
      lastMeta: {
        scenarioSnapshot: {
          id: params.scenario.id,
          slug: params.scenario.slug,
          title: params.scenario.title,
          category: params.scenario.category,
          difficulty: params.scenario.difficulty,
          description: params.scenario.description,
          persona: params.scenario.persona,
          openingMessage: params.scenario.openingMessage,
          scenarioPrompt: params.scenario.scenarioPrompt,
          personaPrompt: params.scenario.personaPrompt,
        },
      } as JsonObject,
      status: "active",
      createdAt: now,
      updatedAt: now,
      completedAt: null,
    })
    .returning();
  return row;
}

export async function getSession(sessionId: string, userId: string): Promise<MirrorPlaySession | null> {
  const [row] = await db
    .select()
    .from(mirrorPlaySessions)
    .where(and(eq(mirrorPlaySessions.id, sessionId), eq(mirrorPlaySessions.userId, userId)));
  return row ?? null;
}

export async function listSessions(userId: string): Promise<MirrorPlaySession[]> {
  return db
    .select()
    .from(mirrorPlaySessions)
    .where(eq(mirrorPlaySessions.userId, userId))
    .orderBy(desc(mirrorPlaySessions.createdAt));
}

export async function getNextTurnNumber(sessionId: string): Promise<number> {
  const [row] = await db
    .select()
    .from(mirrorPlayTurns)
    .where(eq(mirrorPlayTurns.sessionId, sessionId))
    .orderBy(desc(mirrorPlayTurns.turnNumber))
    .limit(1);
  if (!row) return 1;
  return (row.turnNumber ?? 0) + 1;
}

export async function insertTurnStub(params: {
  sessionId: string;
  turnNumber: number;
  userInput: string;
  idempotencyKey?: string;
}) {
  const meta: JsonObject = params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : {};
  await db.insert(mirrorPlayTurns).values({
    sessionId: params.sessionId,
    turnNumber: params.turnNumber,
    userInput: params.userInput,
    assistantResponse: "",
    updatedState: {},
    updatedTopics: [],
    meta,
  }).onConflictDoNothing();
}

export async function updateTurnAssistant(params: {
  sessionId: string;
  turnNumber: number;
  assistantResponse: string;
  updatedState: JsonObject;
  updatedTopics: JsonArray;
  meta?: JsonObject;
  idempotencyKey?: string;
}) {
  const updateFields: {
    assistantResponse: string;
    updatedState: JsonObject;
    updatedTopics: JsonArray;
    meta?: JsonObject;
  } = {
    assistantResponse: params.assistantResponse,
    updatedState: params.updatedState,
    updatedTopics: params.updatedTopics,
  };

  if (params.meta) {
    const mergedMeta = {
      ...(params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : {}),
      ...params.meta,
    };
    updateFields.meta = mergedMeta;
  } else if (params.idempotencyKey) {
    // Preserve idempotency key for duplicate handling without storing sensitive meta.
    updateFields.meta = { idempotencyKey: params.idempotencyKey };
  }

  await db
    .update(mirrorPlayTurns)
    .set({
      ...updateFields,
    })
    .where(
      and(
        eq(mirrorPlayTurns.sessionId, params.sessionId),
        eq(mirrorPlayTurns.turnNumber, params.turnNumber),
      ),
    );
}

export async function updateSessionAfterTurn(params: {
  sessionId: string;
  emotionalState: JsonObject;
  topics: JsonArray;
  history: JsonArray;
  lastMeta?: JsonObject;
}) {
  const updateFields: {
    emotionalState: JsonObject;
    topics: JsonArray;
    history: JsonArray;
    updatedAt: Date;
    lastMeta?: JsonObject;
  } = {
    emotionalState: params.emotionalState,
    topics: params.topics,
    history: params.history,
    updatedAt: new Date(),
  };

  if (params.lastMeta) {
    updateFields.lastMeta = params.lastMeta;
  }

  await db
    .update(mirrorPlaySessions)
    .set({
      ...updateFields,
    })
    .where(eq(mirrorPlaySessions.id, params.sessionId));
}

export async function completeSession(params: {
  sessionId: string;
  userId: string;
  emotionalState: JsonObject;
  topics: JsonArray;
  history: JsonArray;
  lastMeta: JsonObject;
  feedback: JsonObject;
}) {
  const mergedMeta: JsonObject = { ...params.lastMeta, feedback: params.feedback };
  await db
    .update(mirrorPlaySessions)
    .set({
      emotionalState: params.emotionalState,
      topics: params.topics,
      history: params.history,
      lastMeta: mergedMeta,
      status: "completed",
      completedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(mirrorPlaySessions.id, params.sessionId), eq(mirrorPlaySessions.userId, params.userId)));
}

export async function countCompletedSessions(userId: string): Promise<{
  completedScenarioIds: string[];
  totalCompleted: number;
}> {
  const rows = await db
    .select({
      scenarioId: mirrorPlaySessions.scenarioId,
    })
    .from(mirrorPlaySessions)
    .where(and(eq(mirrorPlaySessions.userId, userId), eq(mirrorPlaySessions.status, "completed")));

  const completedScenarioIds = Array.from(new Set(rows.map((r) => r.scenarioId)));
  return { completedScenarioIds, totalCompleted: rows.length };
}

export function buildLastMessagePreview(history: JsonArray): string | null {
  if (!Array.isArray(history) || history.length === 0) return null;
  const last = history[history.length - 1];
  if (last && typeof last === "object" && "content" in last) {
    const content = (last as Record<string, unknown>).content;
    return typeof content === "string" ? content.slice(0, 200) : null;
  }
  return null;
}
