import { supabase } from "./supabase";

const originalFetch = window.fetch.bind(window);
const configuredApiBase = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, "");

/**
 * Intercepts fetch calls to `/api/` routes and injects the Supabase
 * access token as an Authorization header. This makes all Orval-generated
 * hooks automatically authenticated without per-call configuration.
 */
window.fetch = async (
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> => {
  const url =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;

  if (url.startsWith("/api/") || url.startsWith("/api?")) {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const requestInput =
      configuredApiBase != null && configuredApiBase.length > 0 ? `${configuredApiBase}${url}` : input;

    if (session?.access_token) {
      const headers = new Headers(init?.headers);
      if (!headers.has("Authorization")) {
        headers.set("Authorization", `Bearer ${session.access_token}`);
      }
      return originalFetch(requestInput, { ...init, headers });
    }

    return originalFetch(requestInput, init);
  }

  return originalFetch(input, init);
};
