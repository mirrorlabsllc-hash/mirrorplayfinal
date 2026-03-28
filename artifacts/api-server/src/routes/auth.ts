import { Router, type IRouter, type Request, type Response } from "express";
import { createClient } from "@supabase/supabase-js";

const router: IRouter = Router();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_KEY;

const supabaseAdmin =
  supabaseUrl && supabaseServiceRoleKey
    ? createClient(supabaseUrl, supabaseServiceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
    : null;

/**
 * POST /auth/device
 * Creates (or signs into) a device-scoped user.
 * Body: { deviceId: string }
 * Returns: { email, password } — client stores these and uses signInWithPassword.
 */
router.post("/auth/device", async (req: Request, res: Response) => {
  if (!supabaseAdmin) {
    res.status(500).json({ error: "auth_not_configured" });
    return;
  }

  const { deviceId } = req.body as { deviceId?: string };
  if (!deviceId || typeof deviceId !== "string" || deviceId.length < 8) {
    res.status(400).json({ error: "invalid_device_id" });
    return;
  }

  const email = `device-${deviceId}@mirrorplay.app`;
  const password = `mp-${deviceId}-${supabaseServiceRoleKey!.slice(-12)}`;

  // Try to create the user (idempotent — if exists, we just sign in)
  const { error: createError } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (createError && !createError.message.includes("already been registered")) {
    console.error("Device user creation failed:", createError.message);
    res.status(500).json({ error: "user_creation_failed" });
    return;
  }

  res.json({ email, password });
});

export default router;
