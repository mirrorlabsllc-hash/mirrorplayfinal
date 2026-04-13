import { Router, type IRouter, type Request, type Response } from "express";
import { DeviceAuthError, issueDeviceCredentials } from "../agent/mirrorAgent-auth";

const router: IRouter = Router();

/**
 * POST /auth/device
 * Creates (or signs into) a device-scoped user.
 * Body: { deviceId: string }
 * Returns: { email, password } — client stores these and uses signInWithPassword.
 */
router.post("/auth/device", async (req: Request, res: Response) => {
  const { deviceId } = req.body as { deviceId?: string };

  try {
    const credentials = await issueDeviceCredentials(deviceId ?? "");
    res.json(credentials);
  } catch (error) {
    if (error instanceof DeviceAuthError) {
      const status = error.code === "invalid_device_id" ? 400 : 500;
      if (error.code === "user_creation_failed") {
        console.error("Device user creation failed:", error.message);
      }
      res.status(status).json({ error: error.code });
      return;
    }

    console.error("Unexpected device auth error:", error);
    res.status(500).json({ error: "user_creation_failed" });
  }
});

export default router;

