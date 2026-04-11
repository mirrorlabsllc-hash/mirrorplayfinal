-- Persist auto-rollout decisions from the analytics dashboard.
CREATE TABLE IF NOT EXISTS experiment_rollouts (
  experiment TEXT PRIMARY KEY,
  winner_variant TEXT NOT NULL,
  loser_variant TEXT,
  status TEXT NOT NULL DEFAULT 'deployed',
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  changed_by TEXT NOT NULL DEFAULT 'dashboard',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS experiment_rollouts_changed_at_idx
  ON experiment_rollouts (changed_at DESC);
