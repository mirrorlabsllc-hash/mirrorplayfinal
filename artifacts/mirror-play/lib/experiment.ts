import type { FunnelVariant } from "@/components/onboarding/types";

export function getVariant(): FunnelVariant {
  const variants: FunnelVariant[] = ["mastery", "relief", "identity"];
  return variants[1];
}
