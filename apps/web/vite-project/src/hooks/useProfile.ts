import { useEffect, useState } from "react";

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
  dailySessionsLimit: number;
  isPremium: boolean;
  achievements: Array<{ id: string; title: string; earned: boolean }>;
}

export function useProfile() {
  const [data, setData] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/mirror-play/profile");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as ProfileResponse;
        if (!cancelled) setData(json);
      } catch (err) {
        if (!cancelled)
          setError(err instanceof Error ? err.message : "Failed to load profile");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return { data, loading, error };
}
