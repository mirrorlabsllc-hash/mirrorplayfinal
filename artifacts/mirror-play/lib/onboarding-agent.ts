import { getApiUrl } from "@/lib/query-client";
import { authHeaders } from "@/lib/supabase";
import type { OnboardingAgentEnvelope } from "@/components/onboarding/types";

const ONBOARDING_ANALYZE_TIMEOUT_MS = 12000;
const ONBOARDING_ANALYZE_MAX_ATTEMPTS = 1;
const ONBOARDING_ANALYZE_RETRY_DELAY_MS = 400;

interface AnalyzeOnboardingInput {
  demoScenario: string;
  prompt: string;
  userResponse: string;
  previousState?: Record<string, unknown>;
  previousTopics?: unknown[];
}

type FallbackReason =
  | "missing_auth"
  | "timeout"
  | "network"
  | "unauthorized"
  | "server_error"
  | "invalid_response";

function sleep(ms: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isTimeoutError(error: unknown): boolean {
  return (
    (error instanceof Error &&
      (error.name === "AbortError" || error.name === "TimeoutError")) ||
    (typeof error === "string" && error.includes("timed out"))
  );
}

function isNetworkError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const normalized = error.message.toLowerCase();
  return (
    normalized.includes("network request failed") ||
    normalized.includes("failed to fetch") ||
    normalized.includes("load failed") ||
    normalized.includes("networkerror")
  );
}

function extractErrorCode(payload: Record<string, unknown>, status: number): string {
  if (typeof payload.error === "string") {
    return payload.error;
  }
  if (typeof payload.code === "string") {
    return payload.code;
  }
  return `http_${status}`;
}

function buildFallbackEnvelope(
  input: AnalyzeOnboardingInput,
  reason: FallbackReason,
): OnboardingAgentEnvelope {
  const responseText = input.userResponse.toLowerCase();
  const strongest =
    responseText.includes("not trying to fight") ||
    responseText.includes("okay with");
  const shutdown =
    responseText.includes("forget it") || responseText.includes("never mind");

  const breakdown = strongest
    ? {
        clarity: 76,
        emotionalControl: 82,
        assertiveness: 70,
        empathy: 64,
        effectiveness: 79,
      }
    : shutdown
      ? {
          clarity: 49,
          emotionalControl: 59,
          assertiveness: 38,
          empathy: 52,
          effectiveness: 45,
        }
      : {
          clarity: 57,
          emotionalControl: 53,
          assertiveness: 61,
          empathy: 46,
          effectiveness: 55,
        };

  const summary = strongest
    ? "You stayed controlled and clear. Keep this structure and add one empathy line to strengthen buy-in."
    : shutdown
      ? "You reduced conflict, but your point got lost. Keep calm while still stating your boundary clearly."
      : "You expressed your point, but extra heat made it less effective. Stay direct and lower blame language.";

  return {
    response: summary,
    updatedState: input.previousState ?? {},
    updatedTopics: input.previousTopics ?? [],
    meta: {
      responseType: "onboarding-analysis",
      fallback: true,
      fallbackReason: reason,
      feedback: {
        overall: Math.round(
          (breakdown.clarity +
            breakdown.emotionalControl +
            breakdown.assertiveness +
            breakdown.empathy +
            breakdown.effectiveness) /
            5,
        ),
        breakdown,
        feedback: [
          {
            type: "positive",
            message: strongest
              ? "You made your point without adding unnecessary heat."
              : "You stayed in the conversation instead of disengaging completely.",
          },
          {
            type: "improvement",
            message: shutdown
              ? "Keep your boundary clear even when you want to shut down."
              : "Use one lower-heat phrase before your main boundary statement.",
          },
        ],
        suggestions: [
          {
            original: input.userResponse,
            improved:
              "I am not trying to fight. I want to be clear about what I am okay with.",
          },
        ],
        summary,
        focusTip:
          "Lead with calm language, then make one specific boundary request.",
      },
    },
  };
}

export async function analyzeOnboardingTurn(
  input: AnalyzeOnboardingInput,
): Promise<OnboardingAgentEnvelope> {
  if (!input.demoScenario || !input.prompt || !input.userResponse) {
    throw new Error("Demo scenario and response are required before analysis.");
  }

  const baseUrl = getApiUrl();
  const headers = await authHeaders();

  if (!headers.Authorization) {
    return buildFallbackEnvelope(input, "missing_auth");
  }

  let response: Response | null = null;
  for (let attempt = 1; attempt <= ONBOARDING_ANALYZE_MAX_ATTEMPTS; attempt += 1) {
    const abortController = new AbortController();
    const timeoutError = new Error("Onboarding analysis request timed out. Please try again.");
    timeoutError.name = "TimeoutError";
    let timeoutHandle: ReturnType<typeof setTimeout> | null = null;

    try {
      const request = fetch(`${baseUrl}api/mirror-play/onboarding/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...headers,
        },
        body: JSON.stringify(input),
        signal: abortController.signal,
      });

      const timeoutRace = new Promise<never>((_, reject) => {
        timeoutHandle = setTimeout(() => {
          abortController.abort();
          reject(timeoutError);
        }, ONBOARDING_ANALYZE_TIMEOUT_MS);
      });

      response = await Promise.race([request, timeoutRace]);
      if (timeoutHandle) clearTimeout(timeoutHandle);
      break;
    } catch (error) {
      if (timeoutHandle) clearTimeout(timeoutHandle);

      if (!isTimeoutError(error)) {
        if (isNetworkError(error)) {
          return buildFallbackEnvelope(input, "network");
        }
        throw error;
      }

      if (attempt < ONBOARDING_ANALYZE_MAX_ATTEMPTS) {
        await sleep(ONBOARDING_ANALYZE_RETRY_DELAY_MS);
        continue;
      }

      return buildFallbackEnvelope(input, "timeout");
    }
  }

  if (!response) {
    return buildFallbackEnvelope(input, "timeout");
  }

  const raw = await response.text();
  let payload: Record<string, unknown> = {};
  try {
    payload = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    return buildFallbackEnvelope(input, "invalid_response");
  }

  if (!response.ok) {
    const authErrorCode =
      response.status === 401 &&
      (payload.code === "AUTH_401" || payload.error === "Sign in is required.");
    const errorCode = extractErrorCode(payload, response.status);
    if (authErrorCode || errorCode === "unauthorized") {
      return buildFallbackEnvelope(input, "unauthorized");
    }
    if (response.status >= 500) {
      return buildFallbackEnvelope(input, "server_error");
    }
    throw new Error(`Onboarding analysis failed: ${errorCode}. Please try again.`);
  }

  return {
    response: typeof payload.response === "string" ? payload.response : "",
    updatedState:
      payload.updatedState && typeof payload.updatedState === "object" && !Array.isArray(payload.updatedState)
        ? (payload.updatedState as Record<string, unknown>)
        : {},
    updatedTopics: Array.isArray(payload.updatedTopics) ? payload.updatedTopics : [],
    meta:
      payload.meta && typeof payload.meta === "object" && !Array.isArray(payload.meta)
        ? (payload.meta as Record<string, unknown>)
        : {},
  };
}
