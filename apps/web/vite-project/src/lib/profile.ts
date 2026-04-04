import type { ProfileResponse } from "@/hooks/useProfile";

export type FocusOption = {
  value: string;
  label: string;
  description: string;
};

export const breakdownOptions: FocusOption[] = [
  {
    value: "defensive",
    label: "I get defensive fast",
    description: "I tense up, protect myself, and stop hearing the other person.",
  },
  {
    value: "ramble",
    label: "I over-explain",
    description: "I keep adding context until the point gets muddy.",
  },
  {
    value: "go_silent",
    label: "I go quiet",
    description: "I retreat instead of saying what I actually mean.",
  },
  {
    value: "escalate",
    label: "I escalate",
    description: "My tone sharpens before I can reset.",
  },
  {
    value: "avoid_clarifying",
    label: "I avoid clarifying",
    description: "I assume instead of checking what the other person means.",
  },
];

export const focusAreaOptions: FocusOption[] = [
  {
    value: "stay_calm",
    label: "Stay calm under pressure",
    description: "Keep your tone steady when the room gets hot.",
  },
  {
    value: "say_less_better",
    label: "Say less, but say it clearly",
    description: "Trim the extra explanation and land the point.",
  },
  {
    value: "hold_boundaries",
    label: "Hold boundaries without snapping",
    description: "Be direct without sounding punitive.",
  },
  {
    value: "ask_better_questions",
    label: "Ask sharper clarifying questions",
    description: "Slow the spiral by checking assumptions earlier.",
  },
  {
    value: "not_sure",
    label: "Not sure yet",
    description: "I want the system to learn from a few sessions first.",
  },
];

const labelLookup = new Map(
  [...breakdownOptions, ...focusAreaOptions].map((option) => [option.value, option.label]),
);

export function getPreferenceLabel(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  return labelLookup.get(value) ?? value.replace(/_/g, " ");
}

export function getIntensityLabel(value: number): string {
  if (value <= 30) {
    return "Low heat";
  }
  if (value <= 70) {
    return "Steady pressure";
  }
  return "High stakes";
}

export function buildFocusChips(profile: ProfileResponse) {
  const chips = [] as Array<{ label: string; tone?: "accent" | "neutral" }>;

  const breakdownLabel = getPreferenceLabel(profile.breakdownArea);
  if (breakdownLabel) {
    chips.push({ label: `Breakdown: ${breakdownLabel}`, tone: "accent" });
  }

  const focusLabel = getPreferenceLabel(profile.focusArea);
  if (focusLabel && profile.focusArea !== "not_sure") {
    chips.push({ label: `Practice: ${focusLabel}` });
  }

  chips.push({ label: `${getIntensityLabel(profile.intensity)} (${Math.round(profile.intensity)})` });

  if (profile.note) {
    chips.push({ label: `Note: ${profile.note}` });
  }

  return chips;
}
