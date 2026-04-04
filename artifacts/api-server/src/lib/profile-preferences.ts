import type { MirrorPlayProfile } from "@workspace/db";
import type { JsonObject } from "@workspace/db";
import { z } from "zod";

const nullableTrimmedString = z.string().transform((value) => {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
});

const isoStringOrNull = z.string().datetime({ offset: true }).nullable().catch(null);

const completedPreferencesInputSchema = z.object({
  breakdownArea: z.string().trim().min(1),
  focusArea: nullableTrimmedString.optional(),
  intensity: z.number().finite().min(0).max(100),
  note: nullableTrimmedString.optional(),
});

export const profilePreferencesInputSchema = completedPreferencesInputSchema;

const storedProfilePreferencesSchema = z.object({
  onboardingCompletedAt: isoStringOrNull,
  shouldRepromptOnboarding: z.boolean().catch(false),
  breakdownArea: z.string().nullable().catch(null),
  focusArea: z.string().nullable().catch(null),
  intensity: z.number().finite().catch(50),
  note: z.string().nullable().catch(null),
});

export type ProfilePreferences = z.infer<typeof storedProfilePreferencesSchema>;
export type ProfilePreferencesInput = z.infer<typeof completedPreferencesInputSchema>;

export function getDefaultProfilePreferences(): ProfilePreferences {
  return {
    onboardingCompletedAt: null,
    shouldRepromptOnboarding: false,
    breakdownArea: null,
    focusArea: null,
    intensity: 50,
    note: null,
  };
}

export function clampIntensity(value: number): number {
  return Math.max(0, Math.min(100, value));
}

export function parseStoredProfilePreferences(profile: MirrorPlayProfile): ProfilePreferences {
  const parsed = storedProfilePreferencesSchema.safeParse(profile.preferences ?? {});
  if (!parsed.success) {
    return getDefaultProfilePreferences();
  }

  return {
    ...parsed.data,
    intensity: clampIntensity(parsed.data.intensity),
    shouldRepromptOnboarding:
      Boolean(parsed.data.shouldRepromptOnboarding) && !parsed.data.onboardingCompletedAt,
  };
}

export function buildStoredProfilePreferences(
  input: ProfilePreferencesInput,
  nowIsoString: string
): JsonObject {
  return {
    onboardingCompletedAt: nowIsoString,
    shouldRepromptOnboarding: false,
    breakdownArea: input.breakdownArea,
    focusArea: input.focusArea ?? null,
    intensity: clampIntensity(input.intensity),
    note: input.note ?? null,
  };
}
