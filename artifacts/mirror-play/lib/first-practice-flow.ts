import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Difficulty, GamificationProfile, Scenario } from "./types";

export const ONBOARDING_COMPLETE_KEY = "mirror_play_onboarding_completed_at";
export const FIRST_PRACTICE_COMPLETE_KEY = "mirror_play_first_practice_completed";
const PRACTICE_DRAFT_KEY = "mirror_play_first_practice_draft_v1";
const PRACTICE_SCENARIO_KEY_PREFIX = "mirror_play_first_practice_scenario_";

export type PracticeCategory =
  | "Work"
  | "Dating"
  | "Family"
  | "Boundaries"
  | "Conflict"
  | "Custom";

export const PRACTICE_CATEGORIES: PracticeCategory[] = [
  "Work",
  "Dating",
  "Family",
  "Boundaries",
  "Conflict",
  "Custom",
];

export const PRESSURE_CHIPS = [
  "They're defensive",
  "They avoid the issue",
  "They get emotional",
  "They have power over me",
  "I shut down easily",
  "I overexplain",
] as const;

export interface FirstPracticeDraft {
  category: PracticeCategory;
  description: string;
  pressureChips: string[];
  createdAt: string;
}

export interface GeneratedPracticeScenario {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  persona: string;
  openingMessage: string;
  personaLabel: string;
  contextSummary: string;
  challengeTone: string;
}

export interface LoadedFirstPracticeScenario {
  scenario: Scenario;
  isFirstPractice: boolean;
}

export interface FirstPracticeFlowState {
  hasCompletedOnboarding: boolean;
  hasCompletedFirstPracticeSession: boolean;
}

interface ProfileFlags {
  hasCompletedOnboarding?: boolean;
  hasCompletedFirstPracticeSession?: boolean;
  hasCommunityAccess?: boolean;
}

interface ToneRule {
  needle: string[];
  tone: string;
}

interface PersistedFirstPracticeScenario {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  persona: string;
  openingMessage: string;
  personaLabel?: string;
  contextSummary?: string;
  challengeTone?: string;
  difficulty?: Difficulty;
  name: string;
  isFirstPractice?: boolean;
}

const CATEGORY_PERSONAS: Record<
  PracticeCategory,
  {
    persona: string[];
    defaultTone: string;
  }
> = {
  Work: {
    persona: ["your coworker", "your manager", "your client", "a colleague", "your team lead"],
    defaultTone: "high-stakes professional pressure",
  },
  Dating: {
    persona: ["your partner", "the person you're seeing", "a close romantic match", "your date"],
    defaultTone: "emotionally charged relationship tension",
  },
  Family: {
    persona: ["your parent", "your sibling", "a family member", "an older relative"],
    defaultTone: "close personal pressure",
  },
  Boundaries: {
    persona: ["a friend who crosses lines", "a coworker", "a family member", "a classmate"],
    defaultTone: "boundary pressure",
  },
  Conflict: {
    persona: ["the person in conflict with you", "your opponent", "the person escalating things"],
    defaultTone: "disagreement and emotional escalation",
  },
  Custom: {
    persona: ["the person you're addressing", "the person on the other side", "the other person"],
    defaultTone: "real-world pressure",
  },
};

const CHIP_TONE_RULES: ToneRule[] = [
  { needle: ["defensive"], tone: "defensive pushback and self-protection" },
  { needle: ["avoid the issue"], tone: "issue avoidance and derailment" },
  { needle: ["emotional"], tone: "emotion spikes and strong feelings" },
  { needle: ["power over me"], tone: "power imbalance and pressure dynamics" },
  { needle: ["shut down"], tone: "shutdown and withdrawal" },
  { needle: ["overexplain"], tone: "overexplaining that blurs your point" },
];

const DEFAULT_CHIPS = new Set<string>(PRESSURE_CHIPS);

function readFlag(raw: string | null): boolean {
  return raw === "1";
}

function normalizeScenarioText(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function safeJsonParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function toUrlSafeId(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function hasStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function hasObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function detectPersona(category: PracticeCategory, description: string): string {
  const source = normalizeScenarioText(description).toLowerCase();
  const candidates = CATEGORY_PERSONAS[category].persona;
  const keywordMap: Record<string, string> = {
    boss: candidates[1] ?? candidates[0],
    manager: candidates[1] ?? candidates[0],
    client: candidates[2] ?? candidates[0],
    sibling: candidates[2] ?? candidates[0],
    parent: candidates[1] ?? candidates[0],
    boyfriend: candidates[1] ?? candidates[0],
    girlfriend: candidates[1] ?? candidates[0],
    date: candidates[1] ?? candidates[0],
    partner: candidates[1] ?? candidates[0],
    family: candidates[3] ?? candidates[2] ?? candidates[0],
    coworker: candidates[3] ?? candidates[0],
    teammate: candidates[3] ?? candidates[0],
    friend: category === "Boundaries" ? candidates[0] : candidates[3] ?? candidates[0],
    "work issue": candidates[1] ?? candidates[0],
    "power game": candidates[2] ?? candidates[0],
  };

  for (const [needle, persona] of Object.entries(keywordMap)) {
    if (source.includes(needle)) return persona;
  }

  if (category === "Custom") {
    return "the other person";
  }

  if (category === "Work" && source.includes("team")) {
    return candidates[4] ?? candidates[0];
  }

  return candidates[candidates.length - 1] ?? candidates[0];
}

function inferTone(category: PracticeCategory, pressureChips: string[], description: string): string {
  const lowerText = normalizeScenarioText(description).toLowerCase();
  const lowerChipSet = new Set(pressureChips.map((chip) => chip.toLowerCase()));

  for (const rule of CHIP_TONE_RULES) {
    if (rule.needle.some((token) => lowerChipSet.has(token))) return rule.tone;
  }

  for (const rule of CHIP_TONE_RULES) {
    if (rule.needle.some((token) => lowerText.includes(token))) return rule.tone;
  }

  return CATEGORY_PERSONAS[category].defaultTone;
}

function toOpeningMessage(scenario: GeneratedPracticeScenario): string {
  return `You are preparing for this real conversation with ${scenario.personaLabel}. ${scenario.contextSummary} Tone: ${scenario.challengeTone}.`;
}

function buildScenarioId(category: PracticeCategory): string {
  return `${category.toLowerCase()}-first-practice-${Date.now()}`;
}

function isStoredScenario(raw: unknown): raw is PersistedFirstPracticeScenario {
  if (!hasObject(raw)) return false;

  if (typeof raw.id !== "string" || !raw.id.trim()) return false;
  if (typeof raw.slug !== "string" || !raw.slug.trim()) return false;
  if (typeof raw.title !== "string" || !raw.title.trim()) return false;
  if (typeof raw.name !== "string" || !raw.name.trim()) return false;
  if (typeof raw.category !== "string" || !raw.category.trim()) return false;
  if (typeof raw.description !== "string") return false;
  if (typeof raw.persona !== "string" || !raw.persona.trim()) return false;
  if (typeof raw.openingMessage !== "string" || !raw.openingMessage.trim()) return false;
  if (typeof raw.difficulty !== "undefined" && raw.difficulty !== "easy" && raw.difficulty !== "medium" && raw.difficulty !== "hard") {
    return false;
  }

  return true;
}

export async function getStoredPracticeFlowState(): Promise<FirstPracticeFlowState> {
  const values = await AsyncStorage.multiGet([
    ONBOARDING_COMPLETE_KEY,
    FIRST_PRACTICE_COMPLETE_KEY,
  ]);

  const onboarding = values.find(([key]) => key === ONBOARDING_COMPLETE_KEY)?.[1];
  const practice = values.find(([key]) => key === FIRST_PRACTICE_COMPLETE_KEY)?.[1];

  return {
    hasCompletedOnboarding: Boolean(onboarding),
    hasCompletedFirstPracticeSession: readFlag(practice ?? null),
  };
}

function asProfileFlags(profile: unknown): ProfileFlags {
  if (!hasObject(profile)) return {};
  const candidate = profile as unknown as ProfileFlags & GamificationProfile;

  return {
    hasCompletedOnboarding: candidate.hasCompletedOnboarding,
    hasCompletedFirstPracticeSession: candidate.hasCompletedFirstPracticeSession,
    hasCommunityAccess: candidate.hasCommunityAccess,
  };
}

export function deriveFlowState(
  profile: GamificationProfile | null | undefined,
  localState?: FirstPracticeFlowState | null,
): FirstPracticeFlowState {
  const stored = localState ?? {
    hasCompletedOnboarding: false,
    hasCompletedFirstPracticeSession: false,
  };
  const flags = asProfileFlags(profile);

  const profileOnboardingCompleted = Boolean(
    profile?.preferences?.onboardingCompletedAt || flags.hasCompletedOnboarding,
  );
  const profileFirstPracticeCompleted = Boolean(
    flags.hasCompletedFirstPracticeSession ||
      (profile && Number(profile.totalSessions ?? 0) > 0),
  );

  return {
    hasCompletedOnboarding: stored.hasCompletedOnboarding || profileOnboardingCompleted,
    hasCompletedFirstPracticeSession:
      stored.hasCompletedFirstPracticeSession || profileFirstPracticeCompleted,
  };
}

export function hasCommunityAccess(profile: GamificationProfile | null | undefined): boolean {
  const flags = asProfileFlags(profile);
  if (typeof flags.hasCommunityAccess === "boolean") return flags.hasCommunityAccess;
  return Boolean(profile?.isPremium);
}

export async function setCompletedOnboarding(isCompleted: boolean): Promise<void> {
  if (isCompleted) {
    await AsyncStorage.setItem(ONBOARDING_COMPLETE_KEY, new Date().toISOString());
  } else {
    await AsyncStorage.removeItem(ONBOARDING_COMPLETE_KEY);
  }
}

export async function setCompletedFirstPractice(isCompleted: boolean): Promise<void> {
  if (isCompleted) {
    await AsyncStorage.setItem(FIRST_PRACTICE_COMPLETE_KEY, "1");
    return;
  }

  await AsyncStorage.removeItem(FIRST_PRACTICE_COMPLETE_KEY);
}

export async function saveDraft(draft: Omit<FirstPracticeDraft, "createdAt">): Promise<void> {
  await AsyncStorage.setItem(
    PRACTICE_DRAFT_KEY,
    JSON.stringify({
      ...draft,
      createdAt: new Date().toISOString(),
    } satisfies FirstPracticeDraft),
  );
}

export async function loadDraft(): Promise<FirstPracticeDraft | null> {
  const raw = await AsyncStorage.getItem(PRACTICE_DRAFT_KEY);
  const parsed = safeJsonParse<FirstPracticeDraft>(raw);
  if (!parsed || !parsed.category || !hasStringArray(parsed.pressureChips)) {
    return null;
  }

  return {
    category: PRACTICE_CATEGORIES.includes(parsed.category as PracticeCategory)
      ? (parsed.category as PracticeCategory)
      : "Work",
    description: String(parsed.description ?? ""),
    pressureChips: parsed.pressureChips.filter((chip) => DEFAULT_CHIPS.has(chip)),
    createdAt: parsed.createdAt,
  };
}

export async function clearDraft(): Promise<void> {
  await AsyncStorage.removeItem(PRACTICE_DRAFT_KEY);
}

export function buildScenarioFromDraft(draft: FirstPracticeDraft): GeneratedPracticeScenario {
  const cleanDescription = normalizeScenarioText(draft.description);
  const personaLabel = detectPersona(draft.category, draft.description);
  const challengeTone = inferTone(draft.category, draft.pressureChips, draft.description);

  const contextSummary = cleanDescription
    ? `You want to practice this real situation: ${cleanDescription}.`
    : "You want a realistic first practice conversation before it happens.";

  const title = draft.category === "Custom"
    ? `Practice: ${cleanDescription ? cleanDescription.slice(0, 46) : "custom situation"}`
    : `${draft.category} practice: ${cleanDescription ? cleanDescription.slice(0, 30) : "real conversation"}`;

  const id = buildScenarioId(draft.category);
  const slug = `${toUrlSafeId(`${draft.category}-${id}`)}-${Date.now()}`;

  const scenario: GeneratedPracticeScenario = {
    id,
    slug,
    title,
    category: draft.category,
    description: contextSummary,
    persona: personaLabel,
    personaLabel,
    contextSummary,
    challengeTone,
    openingMessage: "",
  };
  scenario.openingMessage = toOpeningMessage(scenario);
  return scenario;
}

export async function saveScenarioForSession(scenario: GeneratedPracticeScenario): Promise<string> {
  const scenarioPayload: PersistedFirstPracticeScenario = {
    ...scenario,
    difficulty: "easy",
    name: scenario.title,
    isFirstPractice: true,
  };

  await AsyncStorage.setItem(
    `${PRACTICE_SCENARIO_KEY_PREFIX}${scenario.slug}`,
    JSON.stringify(scenarioPayload),
  );
  return scenario.slug;
}

export async function loadScenarioForSession(
  scenarioId: string,
): Promise<LoadedFirstPracticeScenario | null> {
  const primaryKey = `${PRACTICE_SCENARIO_KEY_PREFIX}${scenarioId}`;
  const raw = await AsyncStorage.getItem(primaryKey);
  const parsed = safeJsonParse<PersistedFirstPracticeScenario>(raw);
  const resolved = parsed && isStoredScenario(parsed)
    ? parsed
    : null;

  if (!resolved) {
    const keys = await AsyncStorage.getAllKeys();
    const scenarioKeys = keys.filter((key) => key.startsWith(PRACTICE_SCENARIO_KEY_PREFIX));
    const values = await AsyncStorage.multiGet(scenarioKeys);
    for (const [key, keyRaw] of values) {
      const value = safeJsonParse<PersistedFirstPracticeScenario>(keyRaw);
      if (!value || !isStoredScenario(value)) continue;
      if (value.slug === scenarioId || key === primaryKey) {
        return {
          scenario: {
            id: value.id,
            slug: value.slug,
            title: value.title,
            name: value.name,
            category: value.category,
            difficulty: value.difficulty ?? "easy",
            description: value.description,
            persona: value.persona,
            openingMessage: value.openingMessage,
          },
          isFirstPractice: value.isFirstPractice === true,
        };
      }
    }
    return null;
  }

  return {
    scenario: {
      id: resolved.id,
      slug: resolved.slug,
      title: resolved.title,
      name: resolved.name,
      category: resolved.category,
      difficulty: resolved.difficulty ?? "easy",
      description: resolved.description,
      persona: resolved.persona,
      openingMessage: resolved.openingMessage,
    },
    isFirstPractice: resolved.isFirstPractice === true,
  };
}

export async function clearScenarioForSession(scenarioId: string): Promise<void> {
  await AsyncStorage.removeItem(`${PRACTICE_SCENARIO_KEY_PREFIX}${scenarioId}`);
}
