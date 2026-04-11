-- Live meta usage: add free-tier daily limit tracking
-- This keeps premium users unlimited while free users receive one live-meta insight per day.

ALTER TABLE mirror_play_profiles
  ADD COLUMN IF NOT EXISTS daily_meta_insights_today integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS daily_meta_insights_date date;
