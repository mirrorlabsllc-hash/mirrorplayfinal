import { type Request, type Response, type NextFunction } from "express";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_KEY;

const supabase = supabaseUrl && supabaseServiceRoleKey
  ? createClient(supabaseUrl, supabaseServiceRoleKey)
  : null;

export async function requireSupabaseUser(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.header("authorization") || req.header("Authorization");
    if (!authHeader || !authHeader.toLowerCase().startsWith("bearer ")) {
      res.status(401).json({ error: "unauthorized", code: "AUTH_401" });
      return;
    }
    const token = authHeader.slice(7).trim();
    if (!supabase) {
      console.error("Supabase client not configured");
      res.status(401).json({ error: "unauthorized", code: "AUTH_401" });
      return;
    }
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) {
      res.status(401).json({ error: "unauthorized", code: "AUTH_401" });
      return;
    }
    (req as Request & { userId?: string }).userId = data.user.id;
    next();
  } catch (err) {
    console.error("Auth error", err);
    res.status(401).json({ error: "unauthorized", code: "AUTH_401" });
  }
}
