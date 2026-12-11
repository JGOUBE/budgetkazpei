import { Capacitor, registerPlugin } from "@capacitor/core"
import { supabase } from "./supabase"

export const isPlayAndroid = Capacitor.getPlatform() === "android" && Capacitor.isNativePlatform()
const PlayBilling = registerPlugin("PlayBilling")
export const playManageUrl = "https://play.google.com/store/account/subscriptions?sku=budgetkazpei-premium&package=com.budgetkazpei.app"
export const subscriptionChanged = "budgetkazpei-subscription-changed"

const playAccessStates = ["ACTIVE", "IN_GRACE_PERIOD", "CANCELED"]
const playRecoverableStates = ["PENDING", "ON_HOLD", "PAUSED"]

async function getPlaySubscriptions(userId, states) {
  const { data, error } = await supabase.from("budgetkazpei_play_purchases")
    .select("play_state,access_until").eq("user_id", userId).eq("superseded", false).in("play_state", states)
  if (error && !["42P01", "PGRST205"].includes(error.code)) throw error
  return data || []
}

const hasAccess = row => playAccessStates.includes(row.play_state) && Date.parse(row.access_until) > Date.now()

export async function getPlayEntitlement(userId) {
  return (await getPlaySubscriptions(userId, playAccessStates)).some(hasAccess)
}

export async function hasExistingPlaySubscription(userId) {
  const rows = await getPlaySubscriptions(userId, [...playAccessStates, ...playRecoverableStates])
  return rows.some(row => hasAccess(row) || playRecoverableStates.includes(row.play_state))
}

async function callBilling(body) {
  const { data, error } = await supabase.functions.invoke("budgetkazpei-play-billing", { body })
  if (error) {
    const details = await error.context?.json?.().catch(() => null)
    throw new Error(details?.code || "play_temporarily_unavailable")
  }
  return data
}

async function syncPurchases({ purchases }) {
  let active = false
  let pending = false
  for (const purchase of purchases) {
    if (purchase.pending) {
      pending = true
      continue
    }
    const result = await callBilling({ action: "sync", token: purchase.token })
    active ||= result.active
    pending ||= result.pending
  }
  if (active) window.dispatchEvent(new Event(subscriptionChanged))
  return { active, pending }
}

export const getPlayOffers = () => PlayBilling.offers()
export const openPlayManagement = () => isPlayAndroid
  ? PlayBilling.manage()
  : window.location.assign(playManageUrl)
export const restorePlayPurchases = async () => syncPurchases(await PlayBilling.restore())

export async function subscribeOnPlay(plan) {
  const restored = await restorePlayPurchases()
  if (restored.active || restored.pending) return restored
  const { account } = await callBilling({ action: "prepare" })
  try {
    return await syncPurchases(await PlayBilling.subscribe({ plan, account }))
  } catch (error) {
    if (error.code === "play_7") return restorePlayPurchases()
    if (error.code === "play_1") {
      await callBilling({ action: "release" }).catch(() => {})
      return { canceled: true }
    }
    throw error
  }
}
