import { createClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { trackAnalyticsEvent } from "./analytics";

type EnvLike = Record<string, string | undefined>;

const PLACEHOLDER_ANON_KEYS = new Set([
  "your_key_here",
  "replace-with-your-supabase-anon-key",
  "replace-with-local-anon-key",
]);

const env: EnvLike = {
  EXPO_PUBLIC_SUPABASE_URL: Constants.expoConfig?.extra?.supabaseUrl,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: Constants.expoConfig?.extra?.supabaseAnonKey,
};

const pickFirst = (candidates: Array<string | undefined>): string | undefined => {
  for (const value of candidates) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return undefined;
};

const supabaseUrl = pickFirst([
  env.EXPO_PUBLIC_SUPABASE_URL,
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.PUBLIC_SUPABASE_URL,
  env.SUPABASE_URL,
]);

const supabaseAnonKey = pickFirst([
  env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  env.PUBLIC_SUPABASE_ANON_KEY,
  env.SUPABASE_ANON_KEY,
]);

const isPlaceholderKey = (value?: string): boolean => {
  if (!value) return true;
  const normalized = value.trim();
  if (PLACEHOLDER_ANON_KEYS.has(normalized)) return true;
  return /your[_-]?supabase[_-]?anon[_-]?key/i.test(normalized);
};

export const hasSupabaseConfig = Boolean(
  supabaseUrl && supabaseUrl.startsWith("http") && !isPlaceholderKey(supabaseAnonKey)
);

export const supabase = hasSupabaseConfig
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

let ensureSessionPromise: Promise<void> | null = null;

/**
 * Ensure any already-persisted Supabase session is loaded.
 * Does NOT create anonymous/device sessions.
 */
export function ensureSession(): Promise<void> {
  if (!supabase) return Promise.resolve();
  if (ensureSessionPromise) return ensureSessionPromise;

  ensureSessionPromise = (async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      await trackAnalyticsEvent("user_authenticated", {
        method: "session",
        userId: data.session.user.id,
      });
      return;
    }
  })();

  return ensureSessionPromise;
}

/** Return the current user's access token, or null if not signed in. */
export async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

/** Build an Authorization header object for API calls. */
export async function authHeaders(): Promise<Record<string, string>> {
  const token = await getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
