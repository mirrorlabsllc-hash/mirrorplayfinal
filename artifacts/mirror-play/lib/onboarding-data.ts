import { getApiUrl } from "@/lib/query-client";
import { authHeaders } from "@/lib/supabase";

const PERSIST_ONBOARDING_TIMEOUT_MS = 8000;

export interface PersistOnboardingPayload {
  goal?: string;
  contexts: string[];
  demoScenario?: string;
  demoResponse?: string;
  feedbackResponse?: string;
  updatedState?: Record<string, unknown>;
  updatedTopics?: unknown[];
  meta?: Record<string, unknown>;
}

export async function persistOnboardingData(
  onboardingData: PersistOnboardingPayload,
): Promise<void> {
  const baseUrl = getApiUrl();
  const abortController = new AbortController();
  const timeoutHandle = setTimeout(() => {
    abortController.abort();
  }, PERSIST_ONBOARDING_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${baseUrl}api/mirror-play/onboarding/persist`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(await authHeaders()),
      },
      body: JSON.stringify({ onboardingData }),
      signal: abortController.signal,
    });
  } finally {
    clearTimeout(timeoutHandle);
  }

  if (!response.ok) {
    throw new Error(`Persist onboarding failed: http_${response.status}`);
  }
}
