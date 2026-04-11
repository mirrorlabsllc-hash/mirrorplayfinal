import { and, desc, eq, sql } from "drizzle-orm";
import { db, mirrorPlayProfiles, type MirrorPlayProfile } from "@workspace/db";

// ── XP / Level Constants ──────────────────────────────────────
// XP required = BASE * level^EXPONENT (exponential curve)
const XP_BASE = 100;
const XP_EXPONENT = 1.5;

// XP awards
const XP_SESSION_COMPLETE = 50;
const XP_SCORE_MULTIPLIER = 1.5; // overallScore * multiplier bonus XP
const XP_STREAK_BONUS_PER_DAY = 10; // streakDays * 10 bonus
const XP_FIRST_SESSION = 100; // bonus for first ever session
const XP_PERFECT_SCORE = 200; // bonus for 90+ overall
const XP_IMPROVEMENT_BONUS = 75; // bonus when score improves over previous

// Daily session limit for free users
const FREE_DAILY_LIMIT = 3;
const FREE_DAILY_META_LIMIT = 1;

// ── Achievement Definitions ───────────────────────────────────
export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string; // Feather icon name
  xpReward: number;
}

type MetaDisabledReason = "premium_required" | "free_meta_limit_reached" | null;

export interface MetaAccessResult {
  metaEnabled: boolean;
  metaDisabledReason: MetaDisabledReason;
  consumedToday: number;
  quotaRemaining: number;
  quotaLimit: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "first_session", title: "First Steps", description: "Complete your first session", icon: "play-circle", xpReward: 100 },
  { id: "streak_3", title: "On a Roll", description: "3-day practice streak", icon: "zap", xpReward: 150 },
  { id: "streak_7", title: "Dedicated", description: "7-day practice streak", icon: "award", xpReward: 300 },
  { id: "streak_14", title: "Unstoppable", description: "14-day practice streak", icon: "trending-up", xpReward: 500 },
  { id: "streak_30", title: "Master Streak", description: "30-day practice streak", icon: "star", xpReward: 1000 },
  { id: "sessions_5", title: "Getting Warmed Up", description: "Complete 5 sessions", icon: "message-circle", xpReward: 200 },
  { id: "sessions_10", title: "Consistent", description: "Complete 10 sessions", icon: "repeat", xpReward: 400 },
  { id: "sessions_25", title: "Veteran", description: "Complete 25 sessions", icon: "shield", xpReward: 750 },
  { id: "sessions_50", title: "Communication Pro", description: "Complete 50 sessions", icon: "target", xpReward: 1500 },
  { id: "score_80", title: "High Performer", description: "Score 80+ in a session", icon: "thumbs-up", xpReward: 200 },
  { id: "score_90", title: "Near Perfect", description: "Score 90+ in a session", icon: "sun", xpReward: 500 },
  { id: "all_easy", title: "Easy Street", description: "Complete all easy scenarios", icon: "check-circle", xpReward: 300 },
  { id: "all_medium", title: "Stepping Up", description: "Complete all medium scenarios", icon: "chevrons-up", xpReward: 500 },
  { id: "all_hard", title: "Mastery", description: "Complete all hard scenarios", icon: "crown", xpReward: 1000 },
  { id: "improver", title: "Growth Mindset", description: "Improve score on a retry", icon: "trending-up", xpReward: 150 },
  { id: "level_5", title: "Rising Star", description: "Reach level 5", icon: "star", xpReward: 250 },
  { id: "level_10", title: "Elite", description: "Reach level 10", icon: "award", xpReward: 500 },
];

// ── Helper Functions ──────────────────────────────────────────

export function xpForLevel(level: number): number {
  return Math.floor(XP_BASE * Math.pow(level, XP_EXPONENT));
}

export function levelFromXp(totalXp: number): { level: number; currentLevelXp: number; nextLevelXp: number } {
  let level = 1;
  let accumulated = 0;
  while (true) {
    const needed = xpForLevel(level);
    if (accumulated + needed > totalXp) {
      return {
        level,
        currentLevelXp: totalXp - accumulated,
        nextLevelXp: needed,
      };
    }
    accumulated += needed;
    level++;
  }
}

function todayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

// ── Profile CRUD ──────────────────────────────────────────────

export async function getOrCreateProfile(userId: string): Promise<MirrorPlayProfile> {
  const [existing] = await db
    .select()
    .from(mirrorPlayProfiles)
    .where(eq(mirrorPlayProfiles.userId, userId));

  if (existing) return existing;

  const [created] = await db
    .insert(mirrorPlayProfiles)
    .values({ userId })
    .onConflictDoNothing()
    .returning();

  if (created) return created;

  // Race condition: another request created it
  const [raced] = await db
    .select()
    .from(mirrorPlayProfiles)
    .where(eq(mirrorPlayProfiles.userId, userId));
  return raced;
}

export function checkMetaAccess(profile: MirrorPlayProfile): MetaAccessResult {
  const isPremium = profile.subscriptionTier !== "free";
  if (isPremium) {
    return {
      metaEnabled: true,
      metaDisabledReason: null,
      consumedToday: 0,
      quotaRemaining: Infinity,
      quotaLimit: Infinity,
    };
  }

  const today = todayDateStr();
  const consumedToday = profile.dailyMetaInsightsDate === today ? profile.dailyMetaInsightsToday : 0;
  const quotaRemaining = Math.max(0, FREE_DAILY_META_LIMIT - consumedToday);

  return {
    metaEnabled: consumedToday < FREE_DAILY_META_LIMIT,
    metaDisabledReason: consumedToday < FREE_DAILY_META_LIMIT ? null : "free_meta_limit_reached",
    consumedToday,
    quotaRemaining,
    quotaLimit: FREE_DAILY_META_LIMIT,
  };
}

export async function consumeMetaCredit(userId: string): Promise<void> {
  const today = todayDateStr();
  await db
    .update(mirrorPlayProfiles)
    .set({
      dailyMetaInsightsToday: sql`CASE WHEN ${mirrorPlayProfiles.dailyMetaInsightsDate} = ${today} THEN COALESCE(${mirrorPlayProfiles.dailyMetaInsightsToday}, 0) + 1 ELSE 1 END`,
      dailyMetaInsightsDate: today,
      updatedAt: new Date(),
    })
    .where(eq(mirrorPlayProfiles.userId, userId));
}

// ── Daily Limit Check ─────────────────────────────────────────

export function checkDailyLimit(profile: MirrorPlayProfile): {
  allowed: boolean;
  sessionsUsed: number;
  sessionsLimit: number;
  isPremium: boolean;
} {
  const isPremium = profile.subscriptionTier !== "free";
  if (isPremium) {
    return { allowed: true, sessionsUsed: 0, sessionsLimit: Infinity, isPremium };
  }

  const today = todayDateStr();
  const sessionsUsed = profile.dailySessionsDate === today ? profile.dailySessionsToday : 0;

  return {
    allowed: sessionsUsed < FREE_DAILY_LIMIT,
    sessionsUsed,
    sessionsLimit: FREE_DAILY_LIMIT,
    isPremium,
  };
}

// ── Session Complete Reward ───────────────────────────────────

export interface SessionReward {
  xpEarned: number;
  xpBreakdown: { label: string; amount: number }[];
  newLevel: number;
  previousLevel: number;
  leveledUp: boolean;
  newAchievements: AchievementDef[];
  currentStreak: number;
  longestStreak: number;
  dailySessionsUsed: number;
  dailySessionsLimit: number;
  totalXp: number;
  currentLevelXp: number;
  nextLevelXp: number;
}

export async function rewardSessionComplete(params: {
  userId: string;
  overallScore: number;
  previousScore?: number | null;
  completedScenarioIds: string[];
  allScenariosByDifficulty: { easy: string[]; medium: string[]; hard: string[] };
}): Promise<SessionReward> {
  const profile = await getOrCreateProfile(params.userId);
  const today = todayDateStr();

  // ── Calculate XP ────────────────────────────────────────────
  const xpBreakdown: { label: string; amount: number }[] = [];

  // Base XP
  xpBreakdown.push({ label: "Session complete", amount: XP_SESSION_COMPLETE });

  // Score bonus
  const scoreBonus = Math.round(params.overallScore * XP_SCORE_MULTIPLIER);
  xpBreakdown.push({ label: "Score bonus", amount: scoreBonus });

  // First session bonus
  const isFirst = profile.totalSessions === 0;
  if (isFirst) {
    xpBreakdown.push({ label: "First session!", amount: XP_FIRST_SESSION });
  }

  // Perfect score bonus
  if (params.overallScore >= 90) {
    xpBreakdown.push({ label: "Near perfect!", amount: XP_PERFECT_SCORE });
  }

  // Improvement bonus
  if (params.previousScore != null && params.overallScore > params.previousScore) {
    xpBreakdown.push({ label: "Improved!", amount: XP_IMPROVEMENT_BONUS });
  }

  // ── Streak ──────────────────────────────────────────────────
  let newStreak = profile.currentStreak;
  const lastDate = profile.lastSessionDate;

  if (!lastDate || lastDate < yesterday()) {
    // Streak broken or first session
    newStreak = 1;
  } else if (lastDate === yesterday()) {
    // Continuing streak
    newStreak = profile.currentStreak + 1;
  } else if (lastDate === today) {
    // Same day — streak stays
    newStreak = Math.max(profile.currentStreak, 1);
  }

  // Streak XP bonus
  if (newStreak > 1) {
    const streakBonus = Math.min(newStreak, 30) * XP_STREAK_BONUS_PER_DAY;
    xpBreakdown.push({ label: `${newStreak}-day streak`, amount: streakBonus });
  }

  const totalXpEarned = xpBreakdown.reduce((sum, b) => sum + b.amount, 0);
  const newTotalXp = profile.xp + totalXpEarned;
  const newLongestStreak = Math.max(profile.longestStreak, newStreak);
  const newTotalSessions = profile.totalSessions + 1;

  // ── Level ───────────────────────────────────────────────────
  const prevLevelInfo = levelFromXp(profile.xp);
  const newLevelInfo = levelFromXp(newTotalXp);

  // ── Achievements ────────────────────────────────────────────
  const existingAchievements = new Set(profile.achievements as string[]);
  const newAchievements: AchievementDef[] = [];

  function checkAchievement(id: string) {
    if (!existingAchievements.has(id)) {
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (def) newAchievements.push(def);
    }
  }

  // Session count achievements
  if (isFirst) checkAchievement("first_session");
  if (newTotalSessions >= 5) checkAchievement("sessions_5");
  if (newTotalSessions >= 10) checkAchievement("sessions_10");
  if (newTotalSessions >= 25) checkAchievement("sessions_25");
  if (newTotalSessions >= 50) checkAchievement("sessions_50");

  // Streak achievements
  if (newStreak >= 3) checkAchievement("streak_3");
  if (newStreak >= 7) checkAchievement("streak_7");
  if (newStreak >= 14) checkAchievement("streak_14");
  if (newStreak >= 30) checkAchievement("streak_30");

  // Score achievements
  if (params.overallScore >= 80) checkAchievement("score_80");
  if (params.overallScore >= 90) checkAchievement("score_90");

  // Improvement
  if (params.previousScore != null && params.overallScore > params.previousScore) {
    checkAchievement("improver");
  }

  // Difficulty completion
  const { easy, medium, hard } = params.allScenariosByDifficulty;
  if (easy.length > 0 && easy.every((id) => params.completedScenarioIds.includes(id))) {
    checkAchievement("all_easy");
  }
  if (medium.length > 0 && medium.every((id) => params.completedScenarioIds.includes(id))) {
    checkAchievement("all_medium");
  }
  if (hard.length > 0 && hard.every((id) => params.completedScenarioIds.includes(id))) {
    checkAchievement("all_hard");
  }

  // Level achievements
  if (newLevelInfo.level >= 5) checkAchievement("level_5");
  if (newLevelInfo.level >= 10) checkAchievement("level_10");

  // Add achievement XP
  const achievementXp = newAchievements.reduce((sum, a) => sum + a.xpReward, 0);
  const finalTotalXp = newTotalXp + achievementXp;
  const finalLevelInfo = levelFromXp(finalTotalXp);
  const allAchievementIds = [
    ...(profile.achievements as string[]),
    ...newAchievements.map((a) => a.id),
  ];

  // ── Daily session count ─────────────────────────────────────
  const dailySessions = profile.dailySessionsDate === today
    ? profile.dailySessionsToday + 1
    : 1;

  // ── Persist ─────────────────────────────────────────────────
  await db
    .update(mirrorPlayProfiles)
    .set({
      xp: finalTotalXp,
      level: finalLevelInfo.level,
      currentStreak: newStreak,
      longestStreak: newLongestStreak,
      lastSessionDate: today,
      dailySessionsToday: dailySessions,
      dailySessionsDate: today,
      totalSessions: newTotalSessions,
      achievements: allAchievementIds,
      updatedAt: new Date(),
    })
    .where(eq(mirrorPlayProfiles.userId, params.userId));

  return {
    xpEarned: totalXpEarned + achievementXp,
    xpBreakdown: [
      ...xpBreakdown,
      ...newAchievements.map((a) => ({ label: `🏆 ${a.title}`, amount: a.xpReward })),
    ],
    newLevel: finalLevelInfo.level,
    previousLevel: prevLevelInfo.level,
    leveledUp: finalLevelInfo.level > prevLevelInfo.level,
    newAchievements,
    currentStreak: newStreak,
    longestStreak: newLongestStreak,
    dailySessionsUsed: dailySessions,
    dailySessionsLimit: profile.subscriptionTier === "free" ? FREE_DAILY_LIMIT : Infinity,
    totalXp: finalTotalXp,
    currentLevelXp: finalLevelInfo.currentLevelXp,
    nextLevelXp: finalLevelInfo.nextLevelXp,
  };
}

// ── Helpers ───────────────────────────────────────────────────

function yesterday(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}
