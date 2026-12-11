import { createClient } from "npm:@supabase/supabase-js@2.106.2"
import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from "npm:jose@6.1.3"

const product = "budgetkazpei-premium"
const app = "com.budgetkazpei.app"
const publisher = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${app}/purchases`
const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"))
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!)
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}
const reply = (status: number, body: object) => Response.json(body, { status, headers })
const allowedStates = ["ACTIVE", "IN_GRACE_PERIOD", "CANCELED"]
const guardedStates = [...allowedStates, "PENDING", "ON_HOLD", "PAUSED"]
const oauthUrl = "https://oauth2.googleapis.com/token"
let accessToken: { value: string; until: number } | undefined

async function googleAuth() {
  if (accessToken && accessToken.until > Date.now() + 60_000) return accessToken.value
  const credentials = JSON.parse(Deno.env.get("PLAY_PUBLISHER_SERVICE_ACCOUNT") || "{}")
  const key = await importPKCS8(credentials.private_key, "RS256")
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/androidpublisher" })
    .setProtectedHeader({ alg: "RS256" }).setIssuer(credentials.client_email)
    .setAudience(oauthUrl).setIssuedAt().setExpirationTime("5m").sign(key)
  const result = await fetch(oauthUrl, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  })
  if (!result.ok) throw new Error("publisher_oauth")
  const { access_token, expires_in } = await result.json()
  accessToken = { value: access_token, until: Date.now() + expires_in * 1000 }
  return access_token as string
}

type LineItem = {
  productId: string
  expiryTime: string
  latestSuccessfulOrderId?: string
  offerDetails?: {basePlanId?: string}
  autoRenewingPlan?: {autoRenewEnabled?: boolean}
}

type PlayPurchase = {
  lineItems?: LineItem[]
  subscriptionState?: string
  linkedPurchaseToken?: string
  acknowledgementState?: string
  externalAccountIdentifiers?: {obfuscatedExternalAccountId?: string}
  latestOrderId?: string
  testPurchase?: unknown
}

async function applyPurchase(token: string, expectedUser?: string) {
  const auth = { Authorization: `Bearer ${await googleAuth()}` }
  const checkedAt = new Date().toISOString()
  const encoded = encodeURIComponent(token)
  const response = await fetch(`${publisher}/subscriptionsv2/tokens/${encoded}`, { headers: auth })
  if ([400, 404, 410].includes(response.status)) return { code: "purchase_not_found" }
  if (!response.ok) throw new Error("publisher_lookup")
  const purchase: PlayPurchase = await response.json()
  if (purchase.testPurchase && Deno.env.get("PLAY_ACCEPT_TEST_PURCHASES") !== "true") {
    return { code: "test_purchase_disabled" }
  }
  const line = purchase.lineItems?.find(item =>
    item.productId === product && ["monthly", "annual"].includes(item.offerDetails?.basePlanId || ""))
  if (!line) return { code: "invalid_product" }
  const state = purchase.subscriptionState?.replace(/^SUBSCRIPTION_STATE_/, "") || "UNSPECIFIED"
  const expiresAt = Date.parse(line.expiryTime)
  if (allowedStates.includes(state) && !Number.isFinite(expiresAt)) throw new Error("publisher_expiry")

  const { data: existing, error: existingError } = await admin.from("budgetkazpei_play_purchases")
    .select("user_id,purchase_token").in("purchase_token", purchase.linkedPurchaseToken ? [token, purchase.linkedPurchaseToken] : [token])
  if (existingError) throw existingError
  const accountKey = purchase.externalAccountIdentifiers?.obfuscatedExternalAccountId
  let userId: string | undefined
  if (accountKey) {
    const { data, error } = await admin.from("budgetkazpei_play_accounts")
      .select("user_id").eq("account_key", accountKey).maybeSingle()
    if (error) throw error
    userId = data?.user_id
  }
  const owner = userId || existing.find(row => row.purchase_token === token)?.user_id || existing[0]?.user_id
  if (existing.some(row => row.user_id !== owner) || (expectedUser && expectedUser !== owner)) {
    return { code: "purchase_account_mismatch" }
  }
  userId = owner
  if (!userId) return { code: "purchase_account_unknown" }

  const { error } = await admin.rpc("budgetkazpei_store_play_purchase", {
    p_token: token,
    p_user: userId,
    p_period: line.offerDetails!.basePlanId,
    p_state: state,
    p_until: new Date(Number.isFinite(expiresAt) ? expiresAt : 0).toISOString(),
    p_renews: line.autoRenewingPlan?.autoRenewEnabled === true,
    p_checked: checkedAt,
    p_replaces: purchase.linkedPurchaseToken || null,
  })
  if (error) throw error

  const active = allowedStates.includes(state) && expiresAt > Date.now()
  if (active && purchase.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING") {
    const ack = await fetch(`${publisher}/subscriptions/${product}/tokens/${encoded}:acknowledge`, {
      method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: "{}",
    })
    if (!ack.ok && ack.status !== 409) throw new Error("publisher_acknowledgement")
  }
  const order = line.latestSuccessfulOrderId || purchase.latestOrderId
  if (!expectedUser && !purchase.testPurchase && order) {
    await sendNotice({ token, userId, state, expiresAt, order,
      renews: line.autoRenewingPlan?.autoRenewEnabled === true })
  }
  return { active, pending: state === "PENDING" }
}

async function sendNotice({ token, userId, state, expiresAt, order, renews }: {
  token: string; userId: string; state: string; expiresAt: number; order: string; renews: boolean
}) {
  const apiKey = Deno.env.get("RESEND_API_KEY")
  const from = Deno.env.get("PLAY_BILLING_EMAIL_FROM")
  if (!apiKey || !from) return
  const daysLeft = (expiresAt - Date.now()) / 86_400_000
  const failed = ["IN_GRACE_PERIOD", "ON_HOLD"].includes(state)
  const reminder = state === "ACTIVE" && renews && daysLeft > 0 && daysLeft <= 3
  if (!failed && !reminder) return

  const eventKey = `${failed ? "payment-failed" : "renewal-reminder"}:${order}`
  const { error: insertError } = await admin.from("budgetkazpei_play_notices")
    .upsert({ purchase_token: token, event_key: eventKey }, {
      onConflict: "purchase_token,event_key", ignoreDuplicates: true,
    })
  if (insertError) throw insertError
  const { data: notice, error } = await admin.from("budgetkazpei_play_notices")
    .select("notice_id,sent_at,created_at").eq("purchase_token", token)
    .eq("event_key", eventKey).single()
  if (error) throw error
  // Resend's idempotency window is 24 hours. Avoid replaying an uncertain
  // delivery outside that window after a mail provider or database outage.
  if (notice.sent_at || Date.now() - Date.parse(notice.created_at) >= 86_400_000) return
  const { data, error: accountError } = await admin.auth.admin.getUserById(userId)
  if (accountError) throw accountError
  if (!data.user?.email || !data.user.email_confirmed_at) return

  const url = `https://play.google.com/store/account/subscriptions?sku=${product}&package=${app}`
  const date = new Intl.DateTimeFormat("fr-RE", {
    dateStyle: "long", timeZone: "Indian/Reunion",
  }).format(Number.isFinite(expiresAt) ? expiresAt : Date.now())
  const subject = failed ? "BudgetKazPéi Premium · Paiement à vérifier" : "BudgetKazPéi Premium · Renouvellement à venir"
  const text = failed
    ? `Google Play n’a pas pu renouveler votre abonnement Premium. Vérifiez votre moyen de paiement ici.

${url}`
    : `Votre abonnement Premium doit se renouveler le ${date} via Google Play. Consultez le tarif et gérez le renouvellement ici.

${url}`
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json",
      "Idempotency-Key": `bkp-play-${notice.notice_id}`,
    },
    body: JSON.stringify({ from, to: [data.user.email], subject, text }),
  })
  if (!response.ok) throw new Error("play_email_delivery")
  const { error: markError } = await admin.from("budgetkazpei_play_notices")
    .update({ sent_at: new Date().toISOString() }).eq("notice_id", notice.notice_id)
  if (markError) throw markError
}

async function reconcile() {
  const { data, error } = await admin.from("budgetkazpei_play_purchases")
    .select("purchase_token").eq("superseded", false).in("play_state", guardedStates)
    .lt("checked_at", new Date(Date.now() - 3_600_000).toISOString())
    .order("checked_at").limit(50)
  if (error) throw error
  let failures = 0
  for (const { purchase_token } of data) {
    try {
      const result = await applyPurchase(purchase_token)
      if (result.code === "purchase_not_found") {
        await admin.from("budgetkazpei_play_purchases").update({
          checked_at: new Date().toISOString(),
        }).eq("purchase_token", purchase_token).throwOnError()
      }
    } catch {
      failures++
    }
  }
  return reply(failures ? 503 : 200, { checked: data.length, failures })
}

async function notification(body: Record<string, unknown>, bearer: string) {
  const audience = Deno.env.get("PLAY_PUBSUB_AUDIENCE")
  const email = Deno.env.get("PLAY_PUBSUB_PUSH_EMAIL")
  if (!audience || !email) return reply(503, { code: "notifications_unconfigured" })
  const { payload } = await jwtVerify(bearer, googleKeys, {
    issuer: ["https://accounts.google.com", "accounts.google.com"], audience,
  }).catch(() => ({ payload: null }))
  if (!payload || payload.email !== email || payload.email_verified !== true) return reply(401, {})
  const message = body.message as { data?: string } | undefined
  if (typeof message?.data !== "string") return reply(400, {})
  const event = JSON.parse(atob(message.data))
  if (event.packageName !== app) return reply(400, {})
  const token = event.subscriptionNotification?.purchaseToken || event.voidedPurchaseNotification?.purchaseToken
  if (typeof token !== "string") return reply(200, { received: true })
  const result = await applyPurchase(token)
  // Unknown accounts can be reconciled after a pending client restore.
  if (result.code === "purchase_account_unknown") return reply(503, result)
  return reply(200, { received: true })
}

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response(null, { headers })
  if (request.method !== "POST") return reply(405, {})
  const bearer = request.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1]
  if (!bearer) return reply(401, {})
  try {
    const body = await request.json()
    if (body?.message) return await notification(body, bearer)
    if (body?.action === "reconcile") {
      const secret = Deno.env.get("PLAY_RECONCILE_SECRET")
      if (!secret || bearer !== secret) return reply(401, {})
      return await reconcile()
    }
    const { data: { user }, error } = await admin.auth.getUser(bearer)
    if (error || !user) return reply(401, {})
    if (body?.action === "sync" && typeof body.token === "string" && body.token.length <= 2048) {
      const result = await applyPurchase(body.token, user.id)
      return reply(result.code ? 409 : 200, result)
    }
    if (body?.action === "release") {
      const { error: releaseError } = await admin.from("budgetkazpei_play_accounts")
        .update({ checkout_until: new Date().toISOString() }).eq("user_id", user.id)
      if (releaseError) throw releaseError
      return reply(200, {})
    }
    if (body?.action !== "prepare") return reply(400, {})
    const [stripe, play] = await Promise.all([
      admin.from("user_subscriptions").select("status")
        .eq("user_id", user.id).in("status", ["active", "trialing", "past_due", "unpaid", "paused"]).limit(1),
      admin.from("budgetkazpei_play_purchases").select("play_state,access_until")
        .eq("user_id", user.id).eq("superseded", false).in("play_state", guardedStates),
    ])
    if (stripe.error || play.error) throw stripe.error || play.error
    const blocked = stripe.data.length > 0 || play.data.some(row =>
      ["PENDING", "ON_HOLD", "PAUSED"].includes(row.play_state) || Date.parse(row.access_until) > Date.now())
    if (blocked) return reply(409, { code: "existing_subscription" })

    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(user.id))
    const account = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")
    const { data: reserved, error: saveError } = await admin.rpc("budgetkazpei_reserve_play_checkout", {
      p_user: user.id,
      p_account: account,
    })
    if (saveError) throw saveError
    return reserved ? reply(200, { account }) : reply(409, { code: "checkout_in_progress" })
  } catch {
    // Purchase tokens and Google credential material must never appear in logs.
    console.error("BKP_PLAY_BILLING_REQUEST_FAILED")
    return reply(503, { code: "play_temporarily_unavailable" })
  }
})
