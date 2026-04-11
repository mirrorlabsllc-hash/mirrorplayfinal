import { supabase } from "@/lib/supabase";

/**
 * Get auth headers for API calls.
 */
async function authHeaders(): Promise<Record<string, string>> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token
    ? { Authorization: `Bearer ${session.access_token}` }
    : {};
}

/**
 * Simulate a purchase receipt.
 * Replace with RevenueCat Web SDK once billing is live.
 *
 * Production flow:
 *   1. Initialize RevenueCat with your web API key
 *   2. Present offerings / packages
 *   3. Complete purchase → SDK returns receipt token
 *   4. Pass token to upgradeToPro()
 */
async function simulatePurchase(): Promise<string> {
  return "rc_web_test_receipt";
}

export async function upgradeToPro({
  tier,
}: {
  tier: "pro_monthly" | "pro_yearly";
}): Promise<{ success: boolean; tier: string }> {
  const receiptToken = await simulatePurchase();

  const res = await fetch("/api/mirror-play/upgrade", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
    },
    body: JSON.stringify({ tier, receiptToken, platform: "web" }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: "Upgrade failed" }));
    throw new Error(body.error ?? `HTTP ${res.status}`);
  }

  return (await res.json()) as { success: boolean; tier: string };
}

/**
 * Restore purchases — asks the server to check RevenueCat for
 * an active entitlement and sync the DB accordingly.
 */
export async function restorePurchases(): Promise<{ success: boolean }> {
  const res = await fetch("/api/mirror-play/restore", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
    },
  });

  if (!res.ok) {
    throw new Error("Restore failed");
  }

  return (await res.json()) as { success: boolean };
}
