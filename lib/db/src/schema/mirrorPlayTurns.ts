import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

import { type JsonArray, type JsonObject } from "./json";
import { mirrorPlaySessions } from "./mirrorPlaySessions";

export const mirrorPlayTurns = pgTable(
  "mirror_play_turns",
  {
    id: uuid("id").primaryKey().default(sql`extensions.gen_random_uuid()`),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => mirrorPlaySessions.id, { onDelete: "cascade" }),
    turnNumber: integer("turn_number").notNull(),
    userInput: text("user_input").notNull(),
    assistantResponse: text("assistant_response").notNull(),
    updatedState: jsonb("updated_state")
      .$type<JsonObject>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    updatedTopics: jsonb("updated_topics")
      .$type<JsonArray>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    meta: jsonb("meta").$type<JsonObject>().notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("mirror_play_turns_session_turn_number_key").on(
      table.sessionId,
      table.turnNumber,
    ),
    index("mirror_play_turns_session_created_at_idx").on(
      table.sessionId,
      table.createdAt,
    ),
  ],
);

export const insertMirrorPlayTurnSchema = createInsertSchema(mirrorPlayTurns).omit({
  id: true,
  createdAt: true,
});

export type MirrorPlayTurn = typeof mirrorPlayTurns.$inferSelect;
export type InsertMirrorPlayTurn = z.infer<typeof insertMirrorPlayTurnSchema>;
