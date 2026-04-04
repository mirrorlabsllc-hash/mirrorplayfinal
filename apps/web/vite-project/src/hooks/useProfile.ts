import { useQuery } from "@tanstack/react-query";

export interface ProfileResponse {
  xp: number;
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  currentStreak: number;
  longestStreak: number;
  totalSessions: number;
  subscriptionTier: string | null;
  dailySessionsUsed: number;
  dailySessionsLimit: number | null;
  isPremium: boolean;
  onboardingCompletedAt: string | null;
  shouldRepromptOnboarding: boolean;
  breakdownArea: string | null;
  focusArea: string | null;
  intensity: number;
  note: string | null;
  achievements: Array<{ id: string; title: string; earned: boolean }>;
}

export const profileQueryKey = ["mirror-play", "profile"] as const;

async function fetchProfile(): Promise<ProfileResponse> {
  const res = await fetch("/api/mirror-play/profile");
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  return (await res.json()) as ProfileResponse;
}

export function useProfile() {
  return useQuery({
    queryKey: profileQueryKey,
    queryFn: fetchProfile,
    retry: 1,
  });
}
