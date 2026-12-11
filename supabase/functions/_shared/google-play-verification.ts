// Server-only verification. No entitlement is granted by this module alone.
const PACKAGE = "com.budgetkazpei.app"
const PRODUCT = "budgetkazpei_premium"
const encoder = new TextEncoder()
export async function accountHash(id: string) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(id))), b => b.toString(16).padStart(2, "0")).join("")
}
function b64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_")
}
export async function googleAccessToken() {
  const credential = JSON.parse(Deno.env.get("GOOGLE_PLAY_SERVICE_ACCOUNT_JSON") || "{}")
  if (!credential.client_email || !credential.private_key) throw new Error("GOOGLE_NOT_CONFIGURED")
  const now = Math.floor(Date.now()/1000)
  const encode = (obj: unknown) => b64url(encoder.encode(JSON.stringify(obj)))
  const unsigned = encode({alg:"RS256",typ:"JWT"}) + "." + encode({
    iss: credential.client_email, scope:"https://www.googleapis.com/auth/androidpublisher",
    aud:"https://oauth2.googleapis.com/token", iat:now, exp:now+3600
  })
  const raw = Uint8Array.from(atob(credential.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"")), c=>c.charCodeAt(0))
  const key = await crypto.subtle.importKey("pkcs8",raw,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"])
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,encoder.encode(unsigned))
  const response = await fetch("https://oauth2.googleapis.com/token",{
    method:"POST",body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:unsigned+"."+b64url(new Uint8Array(sig))}),
    signal:AbortSignal.timeout(15000)
  })
  if (!response.ok) throw new Error("GOOGLE_AUTH_FAILED")
  const data = await response.json()
  if (typeof data.access_token !== "string") throw new Error("GOOGLE_AUTH_FAILED")
  return data.access_token as string
}
export async function readGoogleSubscription(token:string, access:string) {
  const res = await fetch("https://androidpublisher.googleapis.com/androidpublisher/v3/applications/"+PACKAGE+"/purchases/subscriptionsv2/tokens/"+encodeURIComponent(token),{
    headers:{Authorization:"Bearer "+access},signal:AbortSignal.timeout(15000)
  })
  if (!res.ok) throw new Error("GOOGLE_LOOKUP_FAILED")
  return await res.json()
}
export function evaluateSubscription(data: any, expectedAccount: string, now = Date.now()) {
  if (!expectedAccount || data?.externalAccountIdentifiers?.obfuscatedExternalAccountId !== expectedAccount) throw new Error("ACCOUNT_MISMATCH")
  const lines = Array.isArray(data.lineItems) ? data.lineItems : []
  const line = lines.find((x:any)=>x.productId===PRODUCT && ["mensuel","annuel"].includes(x.offerDetails?.basePlanId))
  if (!line) throw new Error("PRODUCT_MISMATCH")
  const expiry = Date.parse(line.expiryTime)
  const active = Number.isFinite(expiry) && expiry>now && ["SUBSCRIPTION_STATE_ACTIVE","SUBSCRIPTION_STATE_IN_GRACE_PERIOD","SUBSCRIPTION_STATE_CANCELED"].includes(data.subscriptionState)
  return {active, expiresAt:Number.isFinite(expiry)?new Date(expiry).toISOString():null, basePlan:line.offerDetails.basePlanId,state:data.subscriptionState, acknowledged:data.acknowledgementState==="ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED", testPurchase: data.testPurchase != null}
}
