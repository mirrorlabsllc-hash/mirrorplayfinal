import { sql } from "drizzle-orm";
import { index, jsonb, pgTable, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { authUsers, type JsonObject } from "./json";

export const onboardingData = pgTable(
  "onboarding_data",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    data: jsonb("data").$type<JsonObject>().notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("onboarding_data_user_id_idx").on(table.userId),
    uniqueIndex("onboarding_data_user_id_unique").on(table.userId),
  ],
);

export type OnboardingDataRow = typeof onboardingData.$inferSelect;
