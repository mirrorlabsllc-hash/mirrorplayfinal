import { and, desc, eq, or } from "drizzle-orm";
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
import { onboardingData } from "@workspace/db/schema";
import { FALLBACK_SCENARIOS } from "./scenarioFallback";

type ScenarioCache = { data: ScenarioRecord[]; fetchedAt: number };
let cachedScenarios: ScenarioCache | null = null;
const cachedScenariosByUser = new Map<string, ScenarioCache>();
const SCENARIO_CACHE_TTL_MS = 60_000;

function buildScenarioCacheKey(userId?: string): string {
  return userId ? `user:${userId}` : "builtin";
}

function readScenarioCache(cacheKey: string): ScenarioCache | null {
  const now = Date.now();

  if (cacheKey === "builtin") {
    if (cachedScenarios && now - cachedScenarios.fetchedAt < SCENARIO_CACHE_TTL_MS) {
      return cachedScenarios;
    }
    return null;
  }

  const userCache = cachedScenariosByUser.get(cacheKey);
  if (userCache && now - userCache.fetchedAt < SCENARIO_CACHE_TTL_MS) {
    return userCache;
  }

  return null;
}

function writeScenarioCache(cacheKey: string, data: ScenarioRecord[]): void {
  const now = Date.now();

  if (cacheKey === "builtin") {
    cachedScenarios = { data, fetchedAt: now };
    return;
  }

  cachedScenariosByUser.set(cacheKey, { data, fetchedAt: now });
}

function clearScenarioCache(userId?: string): void {
  if (userId) {
    cachedScenariosByUser.delete(`user:${userId}`);
    return;
  }

  cachedScenarios = null;
}

type CustomScenarioInput = {
  title: string;
  description?: string;
  persona?: string;
  category: string;
  difficulty: string;
};

function toSlug(value: string): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return base.length > 0 ? base : "custom-scenario";
}

function normalizeOptionalText(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed?.length ? trimmed : undefined;
}

function normalizeDifficulty(value: string): "easy" | "medium" | "hard" {
  if (value === "easy" || value === "hard") return value;
  return "medium";
}

async function getNextScenarioSortOrder(): Promise<number> {
  const rows = await db
    .select({ sortOrder: scenarios.sortOrder })
    .from(scenarios)
    .orderBy(desc(scenarios.sortOrder))
    .limit(1);

  return (rows[0]?.sortOrder ?? 0) + 1;
}

function buildCustomOpeningMessage(input: CustomScenarioInput, description: string): string {
  if (description) {
    return `Let's talk about this situation: ${description.slice(0, 120)}.`;
  }

  return `Hi, I wanted to discuss this with you. Can we talk this through?`;
}

function buildCustomScenarioPrompt(input: CustomScenarioInput, description: string): string {
  const topic = input.title;
  const context = description || "a situation you care about";
  return `The user is practicing a conversation about ${topic}. ` +
    `The context is: ${context}. ` +
    `You are expected to stay in character as a real person responding under pressure. ` +
    `If the user is respectful and clear, you may soften. ` +
    `If they press too hard or become dismissive, you may become more defensive. ` +
    `Keep the exchange concrete and emotionally grounded.`;
}

function buildCustomPersonaPrompt(input: CustomScenarioInput): string {
  return input.persona?.trim()
    ? `You are ${input.persona.trim()}. Respond with a realistic tone for this person.`
    : "You are a real person in this conversation. Be realistic, human, and emotionally responsive.";
}

export async function getScenarios(userId?: string): Promise<ScenarioRecord[]> {
  const cacheKey = buildScenarioCacheKey(userId);
  const cached = readScenarioCache(cacheKey);
  if (cached) {
    return cached.data;
  }

  const now = Date.now();
  const baseWhere = userId === undefined
    ? eq(scenarios.isCustom, false)
    : or(
        eq(scenarios.isCustom, false),
        and(eq(scenarios.isCustom, true), eq(scenarios.createdBy, userId)),
      );

  try {
    const rows = await db
      .select()
      .from(scenarios)
      .where(baseWhere)
      .orderBy(scenarios.sortOrder);

    if (rows.length > 0) {
      writeScenarioCache(cacheKey, rows);
      return rows;
    }
  } catch (error) {
    console.warn("Failed to load scenarios from DB, using fallback", error);
  }

  writeScenarioCache(cacheKey, FALLBACK_SCENARIOS);
  return FALLBACK_SCENARIOS;
}

export async function getBuiltinScenarios(): Promise<ScenarioRecord[]> {
  return getScenarios();
}

export async function createCustomScenario(
  userId: string,
  input: CustomScenarioInput,
): Promise<ScenarioRecord> {
  const title = input.title.trim();
  const description = normalizeOptionalText(input.description) ??
    `A custom practice scenario about: ${title}.`;
  const persona = normalizeOptionalText(input.persona) ??
    "a person with a direct communication style";
  const difficulty = normalizeDifficulty(input.difficulty);
  const category = input.category && input.category.trim().length > 0
    ? input.category.trim()
    : "Custom";

  const slug = `custom-${toSlug(title)}-${Date.now()}`;
  const sortOrder = await getNextScenarioSortOrder();

  const [row] = await db
    .insert(scenarios)
    .values({
      slug,
      title,
      category,
      difficulty,
      description,
      persona,
      openingMessage: buildCustomOpeningMessage(input, description),
      scenarioPrompt: buildCustomScenarioPrompt(input, description),
      personaPrompt: buildCustomPersonaPrompt(input),
      createdBy: userId,
      isCustom: true,
      sortOrder,
      createdAt: new Date(),
    })
    .returning();

  clearScenarioCache(userId);
  clearScenarioCache();
  return row;
}

export async function getScenarioBySlug(
  slug: string,
  userId?: string,
): Promise<ScenarioRecord | null> {
  try {
    const rows = await db
      .select()
      .from(scenarios)
      .where(
        userId === undefined
          ? and(eq(scenarios.slug, slug), eq(scenarios.isCustom, false))
          : and(
              eq(scenarios.slug, slug),
              or(eq(scenarios.isCustom, false), and(eq(scenarios.isCustom, true), eq(scenarios.createdBy, userId))),
            ),
      )
      .limit(1);
    if (rows.length > 0) return rows[0];
  } catch (error) {
    console.warn("Failed to load scenario by slug, using fallback", error);
  }

  const list = await getScenarios(userId);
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

export async function upsertOnboardingData(userId: string, data: JsonObject): Promise<void> {
  await db
    .insert(onboardingData)
    .values({
      userId,
      data,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: onboardingData.userId,
      set: {
        data,
        updatedAt: new Date(),
      },
    });
}
