# Onboarding + Meta UX Redesign (Immersive Focus)
Date: 2026-04-03  
Owner: Codex  
Scope: Web (Vite) + Mobile (Expo)  
Priority: High – post-login experience, live meta, daily-limit clarity

## Goals
- Deliver a professional, immersive first impression for trainees after login.
- Capture “communication breakdown” self-assessment to tune agent tone/feedback.
- Expose live meta (response type, emotional state deltas, topics) during chat.
- Show session replay with meta context before/within feedback.
- Keep daily limit / Pro status transparent to reduce friction and upsell.

## Key Decisions
- Onboarding runs **after login** (per-user, persists completion flag).
- 3-screen full-screen flow (welcome → quiz → intensity slider) with required answers; optional note.
- Store quiz results + onboardingCompletedAt on profile (reuse /mirror-play/profile with new fields).
- Focus chips surface on home screen; live meta panel in chat; session replay in feedback.
- Non-blocking errors: allow “Skip for now” but reprompt next login until completion stored.

## User Flows
1. Login → redirect to `/welcome` (web) / WelcomeScreen (mobile) unless onboardingCompletedAt exists.
2. Screen 1: Hero, value prop, CTA “Start 60-sec setup”.
3. Screen 2: Quiz (radio, required) – “Where do conversations derail most?” options: defensive / ramble / go silent / escalate / avoid clarifying. Add a second quick question if available time: “What do you want to improve first?” with similar options.
4. Screen 3: Slider “How intense are your typical conversations?” (0–100) + optional free-text note.
5. Save to profile; set onboardingCompletedAt; toast “We’ll tune your agent to this.” → Go to scenarios.
6. Home: banner for daily limit/Pro; “Personal focus” chips rendered from quiz answers; scenario grid unchanged.
7. Chat: right-side meta panel (desktop) / slide-up sheet (mobile) showing latest response type, state bars (trust/defensiveness/openness/frustration/respect/patience/relationshipTrend), and topics list; updates per streamed turn.
8. Feedback: session replay timeline (messages + meta chips) above existing scores and suggestions.

## Data & API
- Extend `/mirror-play/profile` response with: `onboardingCompletedAt?: string`, `breakdownArea?: string`, `focusArea?: string`, `intensity?: number`, `note?: string`.
- New/extended POST `/mirror-play/profile/preferences` (or reuse upgrade route) body: `{ breakdownArea, focusArea?, intensity, note }` sets fields and onboardingCompletedAt=now.
- Frontend stores completion locally (e.g., react-query cache) to avoid loops.

## UI/Visual System
- Theme: deep navy/ink background, electric accent for primary, subtle glass cards, 12–16px radius, thin borders (#ffffff14), soft shadow (8–12 blur).
- Typography: modern humanist sans (e.g., Inter Tight/Geist as fallback), 600/700 for headings, 400/500 body.
- Motion: fade/slide between onboarding steps; state bars animate width; meta chips pulse on update.
- Components: pill chips for focus, progress dots on onboarding, slider with numeric label, CTA buttons primary/outline.

## Error & Edge Cases
- Profile fetch fail → hide focus chips/meta banner; show “Retry” link; chat still works.
- Quiz save fail → inline error + retry; “Skip for now” keeps reprompt on next login.
- Daily limit exceeded → show 429 message in chat; banner highlights limit; upsell CTA.

## Testing Checklist
- First login: onboarding appears, cannot bypass without completion/skip; data saved.
- Returning user: onboarding skipped when onboardingCompletedAt exists.
- Offline/error on save: graceful retry; skip path works.
- Chat meta updates on each streamed turn; panel visible desktop; accessible on mobile.
- Feedback page renders timeline with meta when provided; tolerates missing meta gracefully.
- Banner shows correct daily usage/Pro; hides on fetch failure.

## Open Questions
- Exact wording for quiz options (can refine with product).
- Whether to block access if onboarding skipped repeatedly (initially no).
- Mobile meta UI: bottom sheet vs tab—choose sheet for parity unless UX team prefers tab.
