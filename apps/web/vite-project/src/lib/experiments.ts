import type { RolloutDecision } from "@/pages/dashboard/lib/analyticsApi";

export const PAYWALL_EXPERIMENTS = {
  paywall_headline: {
    A: {
      label: "headline",
      value: "See what you're missing.",
    },
    B: {
      label: "headline",
      value: "You know the right answer. Train faster.",
    },
  },
  cta_text: {
    A: {
      label: "ctaText",
      value: "Unlock Insights",
    },
    B: {
      label: "ctaText",
      value: "Unlock premium feedback",
    },
  },
} as const;

export type ExperimentName = keyof typeof PAYWALL_EXPERIMENTS;
export type Variant = keyof (typeof PAYWALL_EXPERIMENTS)[ExperimentName];
export type VariantAssignments = Record<ExperimentName, Variant>;

const EXPERIMENT_VARIANTS = {
  paywall_headline: ["A", "B"] as const,
  cta_text: ["A", "B"] as const,
};

const STORAGE_KEY_PREFIX = "mirror-play-experiment-variant:";
const STORAGE_TTL_MS = 1000 * 60 * 60 * 24; // 24h

interface StoredVariant {
  variant: Variant;
  updatedAt: string;
}

function readStoredVariant(experiment: ExperimentName): StoredVariant | null {
  const key = `${STORAGE_KEY_PREFIX}${experiment}`;
  const raw = window.localStorage.getItem(key);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as StoredVariant;
    if (
      typeof parsed.variant !== "string" ||
      !EXPERIMENT_VARIANTS[experiment].includes(parsed.variant as Variant)
    ) {
      return null;
    }

    const updatedAt = Date.parse(parsed.updatedAt);
    if (!Number.isFinite(updatedAt)) return null;
    if (Date.now() - updatedAt > STORAGE_TTL_MS) {
      window.localStorage.removeItem(key);
      return null;
    }

    return { variant: parsed.variant as Variant, updatedAt: new Date(updatedAt).toISOString() };
  } catch {
    return null;
  }
}

function storeVariant(experiment: ExperimentName, variant: Variant) {
  const key = `${STORAGE_KEY_PREFIX}${experiment}`;
  window.localStorage.setItem(
    key,
    JSON.stringify({
      variant,
      updatedAt: new Date().toISOString(),
    }),
  );
}

function getFallbackVariant(experiment: ExperimentName): Variant {
  const index = Math.floor(Math.random() * EXPERIMENT_VARIANTS[experiment].length);
  return EXPERIMENT_VARIANTS[experiment][index];
}

export function getExperimentVariant(
  experiment: ExperimentName,
  rollouts?: Record<string, RolloutDecision>,
): Variant {
  const rollout = rollouts?.[experiment];
  if (rollout?.status !== "deployed") {
    const stored = readStoredVariant(experiment);
    return stored ? stored.variant : getFallbackVariant(experiment);
  }

  const rolloutWinner = rollout?.winnerVariant;
  if (
    typeof rolloutWinner === "string" &&
    EXPERIMENT_VARIANTS[experiment].includes(rolloutWinner as Variant)
  ) {
    return rolloutWinner as Variant;
  }

  const stored = readStoredVariant(experiment);
  if (stored) return stored.variant;

  const chosen = getFallbackVariant(experiment);
  storeVariant(experiment, chosen);
  return chosen;
}

export function getAssignmentsFromRollouts(
  rollouts: RolloutDecision[],
): Record<ExperimentName, Variant> {
  const byExperiment = Object.fromEntries(
    rollouts.map((rollout) => [rollout.experiment, rollout]),
  ) as Record<string, RolloutDecision>;

  return {
    paywall_headline: getExperimentVariant("paywall_headline", byExperiment),
    cta_text: getExperimentVariant("cta_text", byExperiment),
  };
}
