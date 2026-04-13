import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import type { Session } from "@supabase/supabase-js";

import { supabase } from "@/lib/supabase";
import { trackAnalyticsEvent } from "@/lib/analytics";

export type SocialProvider = "google" | "apple" | "facebook";
export type AuthMode = "signup" | "signin";

interface PasswordCredentials {
  email: string;
  password: string;
}

WebBrowser.maybeCompleteAuthSession();

const AUTH_REDIRECT_PATH = "login-callback";

function requireClient() {
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }
  return supabase;
}

export async function getSession(): Promise<Session | null> {
  const client = requireClient();
  const { data, error } = await client.auth.getSession();
  if (error) throw error;

  const session = data.session ?? null;
  if (session?.user?.id) {
    await trackAnalyticsEvent("user_authenticated", {
      method: "session",
      userId: session.user.id,
    });
  }

  return session;
}

export async function signIn(provider: SocialProvider): Promise<Session | null> {
  const client = requireClient();
  const redirectTo = Linking.createURL(AUTH_REDIRECT_PATH);

  const { data, error } = await client.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });

  if (error) throw error;
  if (!data?.url) throw new Error(`No ${provider} sign-in URL returned.`);

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== "success" || !result.url) {
    return null;
  }

  const url = new URL(result.url);
  const accessToken = url.hash.match(/access_token=([^&]+)/)?.[1];
  const refreshToken = url.hash.match(/refresh_token=([^&]+)/)?.[1];

  if (accessToken && refreshToken) {
    const { data: sessionData, error: setSessionError } = await client.auth.setSession({
      access_token: decodeURIComponent(accessToken),
      refresh_token: decodeURIComponent(refreshToken),
    });
    if (setSessionError) throw setSessionError;

    const session = sessionData.session ?? null;
    if (session?.user?.id) {
      await trackAnalyticsEvent("user_authenticated", {
        method: provider,
        userId: session.user.id,
      });
    }
    return session;
  }

  const fallbackSession = await getSession();
  if (fallbackSession?.user?.id) {
    await trackAnalyticsEvent("user_authenticated", {
      method: provider,
      userId: fallbackSession.user.id,
    });
  }
  return fallbackSession;
}

export async function signUpWithPassword({
  email,
  password,
}: PasswordCredentials): Promise<Session | null> {
  const client = requireClient();
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) throw error;

  const session = data.session ?? null;
  if (session?.user?.id) {
    await trackAnalyticsEvent("user_authenticated", {
      method: "email_signup",
      userId: session.user.id,
    });
    return session;
  }

  const maybeSession = await getSession();
  if (maybeSession?.user?.id) {
    await trackAnalyticsEvent("user_authenticated", {
      method: "email_signup",
      userId: maybeSession.user.id,
    });
  }
  return maybeSession;
}

export async function signInWithPassword({
  email,
  password,
}: PasswordCredentials): Promise<Session | null> {
  const client = requireClient();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;

  const session = data.session ?? null;
  if (session?.user?.id) {
    await trackAnalyticsEvent("user_authenticated", {
      method: "email_signin",
      userId: session.user.id,
    });
  }
  return session;
}

export async function signOut(): Promise<void> {
  const client = requireClient();
  const { error } = await client.auth.signOut();
  if (error) throw error;
}
