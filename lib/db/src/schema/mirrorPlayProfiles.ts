import { sql } from "drizzle-orm";
import { date, index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

import { authUsers, type JsonObject } from "./json";

export const mirrorPlayProfiles = pgTable("mirror_play_profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  profile: jsonb("profile")
    .$type<JsonObject>()
    .notNull()
    .default(sql`'{}'::jsonb`),
  preferences: jsonb("preferences")
    .$type<JsonObject>()
    .notNull()
    .default(sql`'{}'::jsonb`),
  xp: integer("xp").notNull().default(0),
  level: integer("level").notNull().default(1),
  currentStreak: integer("current_streak").notNull().default(0),
  longestStreak: integer("longest_streak").notNull().default(0),
  lastSessionDate: date("last_session_date"),
  dailySessionsToday: integer("daily_sessions_today").notNull().default(0),
  dailySessionsDate: date("daily_sessions_date"),
  totalSessions: integer("total_sessions").notNull().default(0),
  dailyMetaInsightsToday: integer("daily_meta_insights_today").notNull().default(0),
  dailyMetaInsightsDate: date("daily_meta_insights_date"),
  achievements: jsonb("achievements")
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  subscriptionTier: text("subscription_tier").notNull().default("free"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("mirror_play_profiles_xp_idx").on(table.xp),
  index("mirror_play_profiles_streak_idx").on(table.currentStreak),
]);

export const insertMirrorPlayProfileSchema = createInsertSchema(
  mirrorPlayProfiles,
).omit({
  createdAt: true,
  updatedAt: true,
});

export type MirrorPlayProfile = typeof mirrorPlayProfiles.$inferSelect;
export type InsertMirrorPlayProfile = z.infer<typeof insertMirrorPlayProfileSchema>;
