import { Platform } from "react-native";
import Purchases, {
  type CustomerInfo,
  type PurchasesPackage,
  LOG_LEVEL,
} from "react-native-purchases";
import { getApiUrl } from "@/lib/query-client";
import { authHeaders } from "@/lib/supabase";

// Replace with your actual RevenueCat API keys from:
// https://app.revenuecat.com → Project → API Keys → Public app-specific API keys
const RC_IOS_KEY = process.env.EXPO_PUBLIC_RC_IOS_KEY ?? "";
const RC_ANDROID_KEY = process.env.EXPO_PUBLIC_RC_ANDROID_KEY ?? "";

const PLACEHOLDER_KEYS = new Set([
  "",
  "your_revenuecat_ios_api_key",
  "your_revenuecat_android_api_key",
]);

function isKeyConfigured(key: string): boolean {
  return !PLACEHOLDER_KEYS.has(key);
}

const ENTITLEMENT_ID = "pro";

let initialized = false;

export async function initPurchases(userId: string): Promise<boolean> {
  if (initialized) return true;
  if (Platform.OS === "web") return false;

  const apiKey = Platform.OS === "ios" ? RC_IOS_KEY : RC_ANDROID_KEY;

  if (!isKeyConfigured(apiKey)) {
    console.warn(
      `[Mirror-Play] RevenueCat ${Platform.OS} API key not configured.\n` +
      `Set EXPO_PUBLIC_RC_IOS_KEY / EXPO_PUBLIC_RC_ANDROID_KEY in your .env.\n` +
      `Purchases will be unavailable.`
    );
    return false;
  }

  try {
    Purchases.setLogLevel(LOG_LEVEL.DEBUG);
    await Purchases.configure({ apiKey, appUserID: userId });
    initialized = true;
    return true;
  } catch (e) {
    console.error("Failed to initialize RevenueCat:", e);
    initialized = false;
    return false;
  }
}

export function isPurchasesInitialized(): boolean {
  return initialized;
}

export async function getOfferings(): Promise<PurchasesPackage[]> {
  if (Platform.OS === "web" || !initialized) return [];

  try {
    const offerings = await Purchases.getOfferings();
    if (offerings.current?.availablePackages) {
      return offerings.current.availablePackages;
    }
    return [];
  } catch (e) {
    console.error("Failed to get offerings:", e);
    return [];
  }
}

export async function purchasePackage(
  pkg: PurchasesPackage
): Promise<{ success: boolean; tier?: string }> {
  if (!initialized) {
    console.warn("[Mirror-Play] Cannot purchase — RevenueCat not initialized");
    return { success: false };
  }

  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    const isPro = customerInfo.entitlements.active[ENTITLEMENT_ID] !== undefined;

    if (isPro) {
      // Notify server of upgrade
      const tier = pkg.packageType === "ANNUAL" ? "pro_yearly" : "pro_monthly";
      await syncSubscriptionToServer(tier, "revenuecat");
      return { success: true, tier };
    }

    return { success: false };
  } catch (e: any) {
    if (e.userCancelled) {
      return { success: false };
    }
    console.error("Purchase failed:", e);
    throw e;
  }
}

export async function restorePurchases(): Promise<boolean> {
  if (Platform.OS === "web" || !initialized) return false;

  try {
    const customerInfo = await Purchases.restorePurchases();
    return customerInfo.entitlements.active[ENTITLEMENT_ID] !== undefined;
  } catch (e) {
    console.error("Restore failed:", e);
    return false;
  }
}

export async function checkSubscriptionStatus(): Promise<{
  isPro: boolean;
  expiresAt?: string;
}> {
  if (Platform.OS === "web" || !initialized) return { isPro: false };

  try {
    const customerInfo = await Purchases.getCustomerInfo();
    const entitlement = customerInfo.entitlements.active[ENTITLEMENT_ID];
    return {
      isPro: entitlement !== undefined,
      expiresAt: entitlement?.expirationDate ?? undefined,
    };
  } catch {
    return { isPro: false };
  }
}

async function syncSubscriptionToServer(tier: string, receiptToken: string) {
  try {
    const baseUrl = getApiUrl();
    await fetch(`${baseUrl}api/mirror-play/upgrade`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ tier, receiptToken, platform: Platform.OS }),
    });
  } catch (e) {
    console.error("Failed to sync subscription to server:", e);
  }
}
