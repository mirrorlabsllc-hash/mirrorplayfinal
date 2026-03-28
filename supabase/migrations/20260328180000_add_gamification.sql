-- Gamification: streaks, XP, levels, achievements, daily limits
-- Adds columns to mirror_play_profiles and creates achievements table

-- Ensure profiles table has gamification columns
ALTER TABLE mirror_play_profiles
  ADD COLUMN IF NOT EXISTS xp integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS level integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS current_streak integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS longest_streak integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_session_date date,
  ADD COLUMN IF NOT EXISTS daily_sessions_today integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS daily_sessions_date date,
  ADD COLUMN IF NOT EXISTS total_sessions integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS achievements jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS subscription_tier text NOT NULL DEFAULT 'free';

-- Index for leaderboard queries
CREATE INDEX IF NOT EXISTS mirror_play_profiles_xp_idx ON mirror_play_profiles (xp DESC);
CREATE INDEX IF NOT EXISTS mirror_play_profiles_streak_idx ON mirror_play_profiles (current_streak DESC);

-- RLS policies for profiles (read/write own only)
ALTER TABLE mirror_play_profiles ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'mirror_play_profiles' AND policyname = 'Users can read own profile'
  ) THEN
    CREATE POLICY "Users can read own profile"
      ON mirror_play_profiles FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'mirror_play_profiles' AND policyname = 'Users can update own profile'
  ) THEN
    CREATE POLICY "Users can update own profile"
      ON mirror_play_profiles FOR UPDATE
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'mirror_play_profiles' AND policyname = 'Users can insert own profile'
  ) THEN
    CREATE POLICY "Users can insert own profile"
      ON mirror_play_profiles FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;
