import { Platform } from "react-native";
import Purchases, {
  type CustomerInfo,
  type PurchasesPackage,
  LOG_LEVEL,
} from "react-native-purchases";
import { getApiUrl } from "@/lib/query-client";
import { authHeaders } from "@/lib/supabase";

// Replace with your actual RevenueCat API keys
const RC_IOS_KEY = "your_revenuecat_ios_api_key";
const RC_ANDROID_KEY = "your_revenuecat_android_api_key";

const ENTITLEMENT_ID = "pro";

let initialized = false;

export async function initPurchases(userId: string) {
  if (initialized) return;
  if (Platform.OS === "web") return; // RevenueCat doesn't work on web

  const apiKey = Platform.OS === "ios" ? RC_IOS_KEY : RC_ANDROID_KEY;

  Purchases.setLogLevel(LOG_LEVEL.DEBUG);
  await Purchases.configure({ apiKey, appUserID: userId });
  initialized = true;
}

export async function getOfferings(): Promise<PurchasesPackage[]> {
  if (Platform.OS === "web") return [];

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
  if (Platform.OS === "web") return false;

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
  if (Platform.OS === "web") return { isPro: false };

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
      body: JSON.stringify({ tier, receiptToken }),
    });
  } catch (e) {
    console.error("Failed to sync subscription to server:", e);
  }
}
