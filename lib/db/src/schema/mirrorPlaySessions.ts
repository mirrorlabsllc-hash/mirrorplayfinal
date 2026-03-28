import { sql } from "drizzle-orm";
import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

import { authUsers, type JsonArray, type JsonObject } from "./json";

export const mirrorPlaySessionStatus = pgEnum("mirror_play_session_status", [
  "active",
  "completed",
  "abandoned",
]);

export const mirrorPlaySessions = pgTable(
  "mirror_play_sessions",
  {
    id: uuid("id").primaryKey().default(sql`extensions.gen_random_uuid()`),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    scenarioId: text("scenario_id").notNull(),
    scenarioVersion: text("scenario_version"),
    status: mirrorPlaySessionStatus("status").notNull().default("active"),
    emotionalState: jsonb("emotional_state")
      .$type<JsonObject>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    topics: jsonb("topics").$type<JsonArray>().notNull().default(sql`'[]'::jsonb`),
    history: jsonb("history").$type<JsonArray>().notNull().default(sql`'[]'::jsonb`),
    lastMeta: jsonb("last_meta")
      .$type<JsonObject>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    index("mirror_play_sessions_user_created_at_idx").on(
      table.userId,
      table.createdAt,
    ),
    index("mirror_play_sessions_status_created_at_idx").on(
      table.status,
      table.createdAt,
    ),
  ],
);

export const insertMirrorPlaySessionSchema = createInsertSchema(
  mirrorPlaySessions,
).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
});

export type MirrorPlaySession = typeof mirrorPlaySessions.$inferSelect;
export type InsertMirrorPlaySession = z.infer<typeof insertMirrorPlaySessionSchema>;
