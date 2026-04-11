import { NativeModules, Platform } from "react-native";
import Constants from "expo-constants";

const DEFAULT_LOCAL_API_PORT = 8080;
const DEFAULT_IOS_EMULATOR_HOST = "127.0.0.1";
const DEFAULT_ANDROID_EMULATOR_HOST = "10.0.2.2";

function toApiPortUrl(
  input: string | null | undefined,
  port: number,
  protocol: string
): string | null {
  if (!input) {
    return null;
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  const host = normalizeApiHost(trimmed).replace(/^https?:\/\//i, "");
  if (!host) {
    return null;
  }

  if (host.includes("/")) {
    return null;
  }

  return `${protocol}//${host}:${port}`;
}

function normalizeApiHost(host: string): string {
  const trimmed = host.trim().replace(/\/+$/, "");
  if (!trimmed) {
    return trimmed;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  // Local/private hosts should default to http, not https.
  if (
    /^(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(trimmed)
  ) {
    return `http://${trimmed}`;
  }

  return `https://${trimmed}`;
}

function hostFromExpoRuntime(): string | null {
  const possibleHostUris: Array<string | undefined> = [
    Constants.expoConfig?.hostUri,
    // Fallbacks across Expo runtime shapes.
    (Constants as any).manifest2?.extra?.expoClient?.hostUri,
    (Constants as any).manifest?.debuggerHost,
  ];

  for (const hostUri of possibleHostUris) {
    const value = hostUri?.trim();
    if (!value) continue;

    // Usually looks like "192.168.1.10:8081".
    const withoutProtocol = value.replace(/^https?:\/\//i, "");
    const host = withoutProtocol.split(":")[0]?.trim();
    if (host) return host;
  }

  return null;
}

function hostFromScriptUrl(): string | null {
  const scriptUrl: string | undefined = (NativeModules as any)?.SourceCode?.scriptURL;
  const value = scriptUrl?.trim();
  if (!value) return null;

  // Example: http://192.168.1.10:8081/index.bundle?... -> 192.168.1.10
  const withoutProtocol = value.replace(/^https?:\/\//i, "");
  const hostPort = withoutProtocol.split("/")[0];
  const host = hostPort?.split(":")[0]?.trim();
  return host || null;
}

export function getApiUrl(): string {
  const explicitApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (explicitApiUrl) {
    const normalized = normalizeApiHost(explicitApiUrl);
    // On a physical device, localhost/127.0.0.1 won't reach the dev machine.
    // Replace with the real LAN IP detected from Expo runtime metadata.
    if (
      Platform.OS !== "web" &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(normalized)
    ) {
      const lanHost = hostFromExpoRuntime() ?? hostFromScriptUrl();
      if (lanHost && lanHost !== "localhost" && lanHost !== "127.0.0.1") {
        return `${normalized.replace(/\/(localhost|127\.0\.0\.1)/, `/${lanHost}`)}/`;
      }
    }
    return `${normalized}/`;
  }

  const domain = process.env.EXPO_PUBLIC_DOMAIN?.trim();
  if (domain) {
    return `${normalizeApiHost(domain)}/`;
  }

  if (typeof window !== "undefined" && window.location?.origin) {
    const origin = window.location.origin;
    const apiProtocol = window.location.protocol;
    const apiOverride = toApiPortUrl(
      window.location.hostname,
      DEFAULT_LOCAL_API_PORT,
      apiProtocol
    );

    if (
      /^https?:\/\/(localhost|127\.0\.0\.1)/.test(origin) &&
      !origin.includes(`:${DEFAULT_LOCAL_API_PORT}`)
    ) {
      return apiOverride ? `${apiOverride}/` : `${origin.replace(/\/+$/, "")}/`;
    }

    return `${origin.replace(/\/+$/, "")}/`;
  }

  // Native + Expo Go/dev-client path: infer host from runtime metadata.
  const expoHost = hostFromExpoRuntime() ?? hostFromScriptUrl();
  if (expoHost) {
    return `http://${expoHost}:${DEFAULT_LOCAL_API_PORT}/`;
  }

  if (Platform.OS === "android") {
    return `http://${DEFAULT_ANDROID_EMULATOR_HOST}:${DEFAULT_LOCAL_API_PORT}/`;
  }

  return `http://${DEFAULT_IOS_EMULATOR_HOST}:${DEFAULT_LOCAL_API_PORT}/`;
}
