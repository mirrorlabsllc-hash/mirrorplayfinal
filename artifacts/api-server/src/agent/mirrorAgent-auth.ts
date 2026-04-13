import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type DeviceAuthErrorCode =
  | "auth_not_configured"
  | "invalid_device_id"
  | "user_creation_failed";

export class DeviceAuthError extends Error {
  constructor(public readonly code: DeviceAuthErrorCode, message: string) {
    super(message);
    this.name = "DeviceAuthError";
  }
}

export interface DeviceCredentials {
  email: string;
  password: string;
}

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_KEY;

const supabaseAdmin: SupabaseClient | null =
  supabaseUrl && supabaseServiceRoleKey
    ? createClient(supabaseUrl, supabaseServiceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
    : null;

function isExistingUserErrorMessage(message: string): boolean {
  return message.includes("already been registered");
}

export async function issueDeviceCredentials(deviceId: string): Promise<DeviceCredentials> {
  if (!supabaseAdmin || !supabaseServiceRoleKey) {
    throw new DeviceAuthError("auth_not_configured", "Supabase auth is not configured.");
  }

  if (!deviceId || typeof deviceId !== "string" || deviceId.length < 8) {
    throw new DeviceAuthError("invalid_device_id", "Device id must be a string with length >= 8.");
  }

  const email = `device-${deviceId}@mirrorplay.app`;
  const password = `mp-${deviceId}-${supabaseServiceRoleKey.slice(-12)}`;

  const { error: createError } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (createError && !isExistingUserErrorMessage(createError.message)) {
    throw new DeviceAuthError("user_creation_failed", createError.message);
  }

  return { email, password };
}

