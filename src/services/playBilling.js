import { Capacitor, registerPlugin } from "@capacitor/core"
import { supabase } from "./supabase"

export const isPlayBilling = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android"
const billing = registerPlugin("PlayBilling")
export const getPlayOffers = () => billing.offers()
export const managePlaySubscription = () => billing.manage()

async function accountHash() {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data?.user?.id) throw new Error("AUTH_REQUIRED")
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data.user.id))
  return Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, "0")).join("")
}

export async function startPlayPurchase(basePlan) {
  if (!["mensuel", "annuel"].includes(basePlan)) throw new Error("INVALID_PLAN")
  return billing.purchase({ basePlan, accountId: await accountHash() })
}

export async function verifyPlayPurchases(purchases = []) {
  const results = []
  for (const purchase of purchases) {
    if (purchase.state !== 1 || typeof purchase.token !== "string") continue
    const { data, error } = await supabase.functions.invoke("budgetkazpei-play-verify", {
      body: { purchaseToken: purchase.token },
    })
    if (error || !data?.verified) throw new Error("VERIFICATION_FAILED")
    results.push(data)
  }
  return results
}

export async function restorePlayPurchases() {
  const result = await billing.restore()
  return verifyPlayPurchases(result.purchases)
}

export function listenPlayPurchases(handler) {
  return billing.addListener("purchasesUpdated", handler)
}
