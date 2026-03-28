import { createClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { getApiUrl } from "./query-client";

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
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : null;

let ensureSessionPromise: Promise<void> | null = null;

const DEVICE_CRED_KEY = "mirror-play-device-cred";

function generateDeviceId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/**
 * Silently ensure a Supabase session exists.
 * Tries anonymous sign-in first, then falls back to server-created device user.
 */
export function ensureSession(): Promise<void> {
  if (!supabase) return Promise.resolve();
  if (ensureSessionPromise) return ensureSessionPromise;

  ensureSessionPromise = (async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) return; // already signed in

    // Try anonymous sign-in first
    const { error: anonError } = await supabase.auth.signInAnonymously();
    if (!anonError) return;

    // Fallback: device-scoped user via server
    const stored = await AsyncStorage.getItem(DEVICE_CRED_KEY);
    if (stored) {
      const cred = JSON.parse(stored) as { email: string; password: string };
      const { error } = await supabase.auth.signInWithPassword(cred);
      if (!error) return;
    }

    // Request new device credentials from server
    const deviceId = stored
      ? (JSON.parse(stored) as { email: string }).email.replace("device-", "").replace("@mirrorplay.app", "")
      : generateDeviceId();

    try {
      const baseUrl = getApiUrl();
      const res = await fetch(`${baseUrl}api/auth/device`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId }),
      });
      const raw = await res.text();
      if (!res.ok) {
        throw new Error(`Device auth failed (${res.status}) from ${baseUrl}api/auth/device: ${raw.slice(0, 180)}`);
      }

      let cred: { email: string; password: string };
      try {
        cred = JSON.parse(raw) as { email: string; password: string };
      } catch {
        throw new Error(`Device auth returned non-JSON from ${baseUrl}api/auth/device: ${raw.slice(0, 180)}`);
      }

      const { error } = await supabase.auth.signInWithPassword(cred);
      if (error) throw new Error(`Sign-in failed: ${error.message}`);

      await AsyncStorage.setItem(DEVICE_CRED_KEY, JSON.stringify(cred));
    } catch (err) {
      console.error("Device auth failed:", err);
      ensureSessionPromise = null;
    }
  })();

  return ensureSessionPromise;
}

/** Return the current user's access token, or null if not signed in. */
export async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  await ensureSession();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

/** Build an Authorization header object for API calls. */
export async function authHeaders(): Promise<Record<string, string>> {
  const token = await getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
