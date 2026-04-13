# Mirror Play Backend Refactor — Central mirrorAgent & Supabase Persistence

Date: 2026-03-28  
Owner: Codex  
Status: Draft for approval

## Goals & Non-Goals

### Goals

- Route logic becomes thin controllers; all conversation logic moves into a central `mirrorAgent`.
- Align every response to the envelope `{ sessionId, response, updatedState, updatedTopics, meta }` for both JSON and SSE frames.
- Use Supabase JWT (GoTrue) for auth; persist sessions/turns in Postgres via Drizzle with existing `mirror_play_*` tables and RLS.
- Scenarios source of truth is the `scenarios` table; in-file `SCENARIOS` is fallback-only for dev/offline.

### Non-Goals

- No schema changes (reuse existing migrations).
- No frontend changes beyond consuming the consistent envelope (handled later).
- No additional auth providers; only Supabase JWT Bearer verification.

## Architecture Overview

- **Routes (Express controllers, `routes/mirrorPlay.ts`)**
  - Parse/validate input, enforce auth, call agent, stream envelope, handle errors.
  - No business logic, no state mutation beyond invoking agent + persistence.
- **Auth middleware (`requireSupabaseUser`)**
  - Parse `Authorization: Bearer <token>`.
  - Call `supabase.auth.getUser(token)`; on failure return `401 { error: "unauthorized", code: "AUTH_401" }`.
  - Attach `req.userId`.
- **Agent core (`agent/mirrorAgent.ts`)**
  - Pure, side-effect free.
  - Responsibilities: build system prompt, update emotional state/topics, select style/opener, compute meta (with `version`), return envelope `{ sessionId, response, updatedState, updatedTopics, meta }`.
  - Functions: `listScenarios`, `startSession`, `continueTurn`, `generateFeedback`, `nextChallenge`, `completeSession`.
- **Persistence layer (`agent/repo.ts`)**
  - Drizzle against `mirror_play_sessions`, `mirror_play_turns`, `scenarios`.
  - Scenario fetch: `select * from scenarios order by sort_order`; if empty/error → return fallback `SCENARIOS` constant; add 30–60s in-memory cache.
  - Session shape: mirrors schema fields plus `scenario_snapshot` JSON (name, persona, opening_message, scenario_prompt, persona_prompt) for historical accuracy; includes `emotional_state`, `topics`, `history`, `last_meta`, `status`, `completed_at`.
  - Turn writes: store `turn_number`, `user_input`, `assistant_response`, `updated_state`, `updated_topics`, `meta`, optional `idempotency_key`.
- **OpenAI client**
  - Respect existing env lookup.
  - When missing, return graceful text fallback but still emit envelope + `meta.responseType="error"`.

## Data Flow by Endpoint

### POST /mirror-play/chat (SSE)

1) Auth → `userId`.
2) Validate `scenarioId`, `messages`, optional `sessionId`, optional `idempotency_key`.
3) Load scenarios (DB first, fallback array); verify scenario exists and unlocked for user.
4) Load or create session row:
   - New: insert `mirror_play_sessions` with initial state/topics/history/meta (empty) and `status="active"`, capturing `scenario_snapshot`.
   - Existing: fetch by id + userId; 404 if missing.
5) Persist user message immediately as a turn stub (`turn_number`, `user_input`, `idempotency_key`, empty assistant fields).
6) Update state/topics from latest user message via `mirrorAgent`.
7) Build system prompt; call OpenAI stream.
8) Stream SSE frames; each frame includes `sessionId`, `response`, `updatedState`, `updatedTopics`, `meta` (with `version`).
9) Final frame adds `meta.responseType="turn-complete"`.
10) Persist assistant side:
    - Update the same turn row with `assistant_response`, `updated_state`, `updated_topics`, `meta`, guarded by `idempotency_key` for retries.
    - Append to session history (user + assistant messages) and update `emotional_state`, `topics`, `last_meta`; keep `status="active"`.

### POST /mirror-play/feedback

1) Auth → `userId`.
2) Validate `scenarioId`, `messages`.
3) `mirrorAgent.generateFeedback` (OpenAI or fallback) returns scores + narrative + `raw_feedback`.
4) Return feedback JSON; include `raw_feedback`, clamped scores, optional `confidence_score`/`tone_score`/`clarity_score`; route does not write DB (write occurs on session completion).

### POST /mirror-play/sessions (complete)

1) Auth → `userId`.
2) Body: `scenarioId`, `messages`, `feedback`, `sessionId`.
3) If `sessionId` present: update session to `status="completed"`, set `completed_at`, store `feedback` (including `raw_feedback`), update `emotional_state/topics/history/last_meta` from latest turn if needed.
4) If no `sessionId`: create completed session row with provided history/feedback (edge fallback).
5) Return stored session summary.

### GET /mirror-play/sessions

- Auth → `userId`.
- List user sessions ordered by `created_at desc`, projecting id, scenarioId, scenario_name, status, last_meta, created_at, completed_at, last_message_preview.

### GET /mirror-play/sessions/:id

- Auth → `userId`.
- Return full session (history, topics, meta, feedback); 404 if not owned.

### GET /mirror-play/scenarios

- Auth optional? (keep current behavior if public; if protected, reuse middleware).
- Return scenario rows (DB) + unlocked info computed per user stats (sessions completed, completed scenarios).
- `completedScenarioIds` & `unlockedScenarioIds` derived from DB sessions, not in-memory.

### GET /mirror-play/next-challenge

- Auth → `userId`.
- Use user’s completed scenarios (from DB) to propose next by difficulty order; uses DB scenarios list.

## State & Topics

- State type unchanged (trust, defensiveness, openness, frustration, respect, patience, relationshipTrend).
- Topic store unchanged; updated every turn and persisted in both session and turn rows.
- Every agent call returns updated copies; controllers treat them as authoritative.

## Response Envelope Contract

- `{ sessionId, response, updatedState, updatedTopics, meta }`
- `meta` includes: `version: "v1"`, `agentVersion` (e.g., `mirrorAgent_v1`), optional `timestamp` (`created_at`), `scenarioId`, `turnCount`, `topicCount`, `toneBand`, optional `latencyMs`, optionally `responseType` (`turn-complete`, `error`), and any extra scoring/signals.
- SSE chunks always include envelope; final chunk marks completion.

## Error Handling

- Missing/invalid token → 401 JSON `{ error: "unauthorized", code: "AUTH_401" }`.
- Scenario not found → 404 `{ error: "not_found", code: "SCENARIO_404" }`; locked → 403 `{ error: "locked", code: "SCENARIO_LOCKED" }`.
- OpenAI missing/error → SSE/JSON with fallback response, `meta.responseType="error"`, HTTP 200 to keep UX flowing.
- Persistence failure → 500 JSON (non-SSE) or SSE final frame with `responseType="error"` then close.

## Testing Plan

- Unit: mirrorAgent prompt build, state update, topic update, meta composition.
- Integration (supertest): auth 401, scenario fetch fallback, chat creates session+turn, completion marks status, sessions list scoped per user, locked scenario returns 403.
- SSE contract: stream emits envelope fields, final frame has `responseType="turn-complete"`.
- DB: Drizzle against test DB (or Supabase local) to assert rows inserted and RLS respected (positive + negative userId).

## Migration / Config

- No new migrations. Ensure `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` (client) and service role key for server if needed; OpenAI key optional but recommended.
- Reuse existing `drizzle` config in `lib/db`.

## Rollout Steps

1) Implement agent + repo modules, refactor routes to thin controllers.
2) Wire auth middleware.
3) Replace in-memory stores with DB calls.
4) Keep `SCENARIOS` array as fallback only.
5) Verify SSE envelope + session persistence end-to-end.
6) Update frontend to rely on envelope (separate task if needed).

## Open Questions / Assumptions

- Auth is required for all session/turn routes; scenarios list can remain public or gated—default to gated for consistency. (Confirm in implementation.)
- Response streaming stays SSE; WebSockets not in scope.
