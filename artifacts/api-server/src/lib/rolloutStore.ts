const TABLE_NAME = "experiment_rollouts";
const ROLLOUT_TTL_DAYS = 180;

export interface RolloutDecision {
  experiment: string;
  winnerVariant: string;
  loserVariant: string | null;
  status: "deployed";
  changedAt: string;
  changedBy: "dashboard";
}

interface RolloutRecord {
  experiment: string;
  winner_variant: string;
  loser_variant: string | null;
  status: string;
  changed_at: string;
  changed_by: string;
}

interface RolloutPool {
  query: (sql: string, values?: unknown[]) => Promise<{ rows: RolloutRecord[] }>;
}

let poolPromise: Promise<RolloutPool | null> | null = null;
let schemaReady = false;
const memoryRollouts = new Map<string, RolloutDecision>();

function normalizeDecision(
  experiment: string,
  winnerVariant: string,
  loserVariant: string | null,
): RolloutDecision {
  return {
    experiment,
    winnerVariant,
    loserVariant,
    status: "deployed",
    changedAt: new Date().toISOString(),
    changedBy: "dashboard",
  };
}

async function getPool(): Promise<RolloutPool | null> {
  if (!process.env.DATABASE_URL) return null;

  if (!poolPromise) {
    // @ts-expect-error pg is an optional peer dependency
    poolPromise = import("pg").then(({ Pool }: { Pool: new (opts: { connectionString: string | undefined }) => RolloutPool }) => {
      return new Pool({ connectionString: process.env.DATABASE_URL }) as RolloutPool;
    }).catch((error) => {
      console.warn("[rollout-store] Failed to initialize database pool:", error);
      return null;
    });
  }

  return poolPromise;
}

async function ensureRolloutTable(pool: RolloutPool) {
  if (schemaReady) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${TABLE_NAME} (
      experiment TEXT PRIMARY KEY,
      winner_variant TEXT NOT NULL,
      loser_variant TEXT,
      status TEXT NOT NULL DEFAULT 'deployed',
      changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      changed_by TEXT NOT NULL DEFAULT 'dashboard',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(
    `CREATE INDEX IF NOT EXISTS ${TABLE_NAME}_changed_idx ON ${TABLE_NAME}(changed_at DESC);`,
  );

  schemaReady = true;
}

function toDecision(row: RolloutRecord): RolloutDecision {
  return {
    experiment: row.experiment,
    winnerVariant: row.winner_variant,
    loserVariant: row.loser_variant ?? null,
    status: "deployed",
    changedAt: row.changed_at,
    changedBy: "dashboard",
  };
}

export async function loadRolloutDecisions(): Promise<RolloutDecision[]> {
  const pool = await getPool();
  if (!pool) {
    return Array.from(memoryRollouts.values());
  }

  try {
    await ensureRolloutTable(pool);
    const result = await pool.query(
      `SELECT
          experiment,
          winner_variant,
          loser_variant,
          status,
          changed_at,
          changed_by
        FROM ${TABLE_NAME}
        WHERE changed_at > NOW() - INTERVAL '${ROLLOUT_TTL_DAYS} days'
        ORDER BY changed_at DESC
        LIMIT 200;`,
    );

    const rows = result.rows
      .map((row) => {
        if (typeof row.experiment !== "string" || typeof row.winner_variant !== "string") {
          return null;
        }
        return toDecision(row);
      })
      .filter(Boolean) as RolloutDecision[];

    for (const rollout of rows) {
      memoryRollouts.set(rollout.experiment, rollout);
    }

    return rows;
  } catch (error) {
    console.warn("[rollout-store] Failed to load rollouts from DB:", error);
    return Array.from(memoryRollouts.values());
  }
}

export async function loadRolloutDecision(
  experiment: string,
): Promise<RolloutDecision | null> {
  const normalizedExperiment = experiment.trim();
  if (!normalizedExperiment) return null;

  const pool = await getPool();
  if (!pool) {
    return memoryRollouts.get(normalizedExperiment) ?? null;
  }

  try {
    await ensureRolloutTable(pool);
    const result = await pool.query(
      `SELECT
        experiment,
        winner_variant,
        loser_variant,
        status,
        changed_at,
        changed_by
      FROM ${TABLE_NAME}
      WHERE experiment = $1
        AND changed_at > NOW() - INTERVAL '${ROLLOUT_TTL_DAYS} days'
      ORDER BY changed_at DESC
      LIMIT 1;`,
      [normalizedExperiment],
    );

    const row = result.rows.at(0);
    if (!row || typeof row.experiment !== "string" || typeof row.winner_variant !== "string") {
      return memoryRollouts.get(normalizedExperiment) ?? null;
    }

    const rollout = toDecision(row);
    memoryRollouts.set(normalizedExperiment, rollout);
    return rollout;
  } catch (error) {
    console.warn("[rollout-store] Failed to load rollout from DB:", error);
    return memoryRollouts.get(normalizedExperiment) ?? null;
  }
}

export async function saveRolloutDecision(
  experiment: string,
  winnerVariant: string,
  loserVariant: string | null,
): Promise<RolloutDecision> {
  const decision = normalizeDecision(experiment, winnerVariant, loserVariant);
  memoryRollouts.set(experiment, decision);

  const pool = await getPool();
  if (!pool) {
    return decision;
  }

  try {
    await ensureRolloutTable(pool);
    await pool.query(
      `INSERT INTO ${TABLE_NAME} (experiment, winner_variant, loser_variant, status, changed_at, changed_by)
       VALUES ($1, $2, $3, 'deployed', $4, 'dashboard')
       ON CONFLICT (experiment) DO UPDATE
       SET winner_variant = EXCLUDED.winner_variant,
           loser_variant = EXCLUDED.loser_variant,
           status = EXCLUDED.status,
           changed_at = EXCLUDED.changed_at,
           changed_by = EXCLUDED.changed_by`,
      [experiment, winnerVariant, loserVariant, decision.changedAt],
    );
    return decision;
  } catch (error) {
    console.warn("[rollout-store] Failed to persist rollout in DB:", error);
    return decision;
  }
}
