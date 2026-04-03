import { hasSupabaseConfig, supabase } from "@/lib/supabase";
import { fallbackScenarioCatalog } from "@/lib/scenario-catalog";
import { getApiUrl } from "@/lib/query-client";
import type { Difficulty, Scenario } from "@/lib/types";

type ScenarioRow = {
  id: string;
  slug: string;
  title: string;
  category: string;
  difficulty: Difficulty;
  description: string;
  persona: string;
  opening_message: string;
};

function toScenario(row: ScenarioRow): Scenario {
  return {
    id: row.slug,
    slug: row.slug,
    title: row.title,
    name: row.title,
    category: row.category,
    difficulty: row.difficulty,
    description: row.description,
    persona: row.persona,
    openingMessage: row.opening_message,
  };
}

let cachedApiScenarios: Scenario[] | null = null;

async function loadScenariosFromApi(): Promise<Scenario[]> {
  if (cachedApiScenarios) return cachedApiScenarios;

  try {
    const baseUrl = getApiUrl();
    const res = await fetch(`${baseUrl}api/mirror-play/scenarios`);
    if (!res.ok) return [];

    const json = await res.json();
    const raw = Array.isArray(json?.scenarios) ? json.scenarios : [];

    const mapped = raw
      .map((row: ScenarioRow) => toScenario(row))
      .filter((scenario: Scenario) => Boolean(scenario.slug && scenario.title));

    if (mapped.length > 0) {
      cachedApiScenarios = mapped;
    }

    return mapped;
  } catch (error) {
    console.warn("Fallback API scenario fetch failed", error);
    return [];
  }
}

export async function loadScenarios(): Promise<Scenario[]> {
  try {
    if (!hasSupabaseConfig || !supabase) {
      const apiScenarios = await loadScenariosFromApi();
      if (apiScenarios.length > 0) return apiScenarios;
      console.warn(
        "Supabase env is not configured for the Expo app yet. Falling back to the bundled scenario catalog."
      );
      return fallbackScenarioCatalog;
    }

    const { data, error } = await supabase
      .from("scenarios")
      .select("id, slug, title, category, difficulty, description, persona, opening_message")
      .order("sort_order", { ascending: true });

    if (error) {
      console.error("Failed to load scenarios from Supabase, attempting API fallback.", error);
      const apiScenarios = await loadScenariosFromApi();
      if (apiScenarios.length > 0) return apiScenarios;
      return fallbackScenarioCatalog;
    }

    if (!data || data.length === 0) {
      console.warn(
        "Supabase returned no scenarios. Falling back to the API and bundled catalog."
      );
      const apiScenarios = await loadScenariosFromApi();
      if (apiScenarios.length > 0) return apiScenarios;
      return fallbackScenarioCatalog;
    }

    return data.map((row) => toScenario(row as ScenarioRow));
  } catch (error) {
    console.error(
      "Unexpected error loading scenarios from Supabase. Falling back to API or bundled catalog.",
      error
    );
    const apiScenarios = await loadScenariosFromApi();
    if (apiScenarios.length > 0) return apiScenarios;
    return fallbackScenarioCatalog;
  }
}

export async function loadScenarioById(scenarioId: string): Promise<Scenario | null> {
  try {
    if (!hasSupabaseConfig || !supabase) {
      const apiScenario = (await loadScenariosFromApi()).find((s) => s.slug === scenarioId);
      return apiScenario ?? fallbackScenarioCatalog.find((scenario) => scenario.slug === scenarioId) ?? null;
    }

    const { data, error } = await supabase
      .from("scenarios")
      .select("id, slug, title, category, difficulty, description, persona, opening_message")
      .eq("slug", scenarioId)
      .maybeSingle();

    if (error) {
      console.error(
        `Failed to load scenario ${scenarioId} from Supabase. Trying API then bundled catalog.`,
        error
      );
      const apiScenario = (await loadScenariosFromApi()).find((s) => s.slug === scenarioId);
      return apiScenario ?? fallbackScenarioCatalog.find((scenario) => scenario.slug === scenarioId) ?? null;
    }

    return data
      ? toScenario(data as ScenarioRow)
      : (await loadScenariosFromApi()).find((s) => s.slug === scenarioId) ??
          fallbackScenarioCatalog.find((scenario) => scenario.slug === scenarioId) ?? null;
  } catch (error) {
    console.error(
      `Unexpected error loading scenario ${scenarioId} from Supabase. Falling back to API or bundled catalog.`,
      error
    );
    const apiScenario = (await loadScenariosFromApi()).find((s) => s.slug === scenarioId);
    return apiScenario ?? fallbackScenarioCatalog.find((scenario) => scenario.slug === scenarioId) ?? null;
  }
}
