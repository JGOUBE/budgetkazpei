import { createClient } from "npm:@supabase/supabase-js@2.106.2"
import { createRemoteJWKSet, jwtVerify } from "npm:jose@6.1.3"
import { accountHash, googleAccessToken, readGoogleSubscription, evaluateSubscription } from "../_shared/google-play-verification.ts"
const audience="https://gndqeqbizhydbktgedjg.supabase.co/functions/v1/budgetkazpei-play-rtdn"
const email="budgetkazpei-billing@budgetkazpei-billing.iam.gserviceaccount.com"
const keys=createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"))
Deno.serve(async req=>{
 if(req.method!=="POST") return new Response(null,{status:405})
 try {
  const auth=req.headers.get("authorization") || ""
  if(!auth.startsWith("Bearer ")) return new Response(null,{status:401})
  const {payload}=await jwtVerify(auth.slice(7),keys,{issuer:["https://accounts.google.com","accounts.google.com"],audience,algorithms:["RS256"],requiredClaims:["exp","iat","sub"]})
  if(payload.email!==email || payload.email_verified!==true || payload.sub!=="115055009918499282737") return new Response(null,{status:403})
 } catch {return new Response(null,{status:401})}
 try {
  const envelope=await req.json()
  if(envelope.subscription!=="projects/budgetkazpei-billing/subscriptions/budgetkazpei-play-push") return new Response(null,{status:400})
  const event=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(envelope.message.data),c=>c.charCodeAt(0))))
  if(event.packageName!=="com.budgetkazpei.app") return new Response(null,{status:400})
  if(event.testNotification) {
   await googleAccessToken()
   console.info("RTDN_TEST_GOOGLE_OAUTH_OK")
   return new Response(null,{status:204})
  }
  const token=event.subscriptionNotification?.purchaseToken || event.voidedPurchaseNotification?.purchaseToken
  if(typeof token!=="string" || token.length<8 || token.length>4096) return new Response(null,{status:204})
  const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data:record,error}=await db.from("budgetkazpei_play_purchases").select("user_id").eq("purchase_token",token).maybeSingle()
  if(error) throw Error("DB_READ_FAILED")
  if(!record) {console.info("RTDN_UNREGISTERED_PURCHASE");return new Response(null,{status:503})}
  const access=await googleAccessToken()
  const observed=new Date().toISOString()
  const result=evaluateSubscription(await readGoogleSubscription(token,access),await accountHash(record.user_id))
  if(result.testPurchase) return new Response(null,{status:204})
  const {error:saveError}=await db.rpc("budgetkazpei_record_play_purchase",{p_token:token,p_user:record.user_id,p_plan:result.basePlan,p_state:result.state,p_expiry:result.expiresAt,p_ack:result.acknowledged,p_observed:observed})
  if(saveError) throw Error("DB_WRITE_FAILED")
  console.info("RTDN_SUBSCRIPTION_SYNC_OK")
  return new Response(null,{status:204})
 } catch {console.warn("RTDN_PROCESSING_FAILED");return new Response(null,{status:503})}
})
