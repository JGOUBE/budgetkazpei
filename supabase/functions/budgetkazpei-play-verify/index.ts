import { createClient } from "npm:@supabase/supabase-js@2.106.2"
import { accountHash, googleAccessToken, readGoogleSubscription, evaluateSubscription } from "../_shared/google-play-verification.ts"
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"}
function reply(status:number, body:object) { return new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}}) }
Deno.serve(async req => {
  if(req.method==="OPTIONS") return new Response(null,{headers:cors})
  if(req.method!=="POST") return reply(405,{verified:false})
  const authorization=req.headers.get("Authorization") || ""
  if(!authorization.startsWith("Bearer ")) return reply(401,{verified:false})
  try {
    const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}})
    const {data:{user},error:authError}=await db.auth.getUser(authorization.slice(7))
    if(authError || !user) return reply(401,{verified:false})
    const {purchaseToken}=await req.json()
    if(typeof purchaseToken!=="string" || purchaseToken.length<8 || purchaseToken.length>4096) return reply(400,{verified:false})
    const access=await googleAccessToken()
    const observedAt=new Date().toISOString()
    const google=await readGoogleSubscription(purchaseToken,access)
    const result=evaluateSubscription(google,await accountHash(user.id))
    // Test purchases are deliberately not allowed to grant production entitlements.
    if(result.testPurchase) return reply(200,{verified:true,active:false,testPurchase:true})
    // Never reassign a token to a different account. Upsert uses an atomic, owner-bound RPC.
    const save=async (acknowledged:boolean)=>{
      const {error}=await db.rpc("budgetkazpei_record_play_purchase",{p_token:purchaseToken,p_user:user.id,p_plan:result.basePlan,p_state:result.state,p_expiry:result.expiresAt,p_ack:acknowledged,p_observed:observedAt})
      if(error) throw new Error("STORE_FAILED")
    }
    await save(result.acknowledged)
    if(result.active && !result.acknowledged){
      const response=await fetch("https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.budgetkazpei.app/purchases/subscriptions/budgetkazpei_premium/tokens/"+encodeURIComponent(purchaseToken)+":acknowledge",{method:"POST",headers:{Authorization:"Bearer "+access,"Content-Type":"application/json"},body:"{}",signal:AbortSignal.timeout(15000)})
      if(!response.ok) {
        const refreshed=await readGoogleSubscription(purchaseToken,access)
        const checked=evaluateSubscription(refreshed,await accountHash(user.id))
        if(!checked.acknowledged) throw new Error("ACK_FAILED")
      }
      await save(true)
    }
    const {data:record,error:readError}=await db.from("budgetkazpei_play_purchases").select("acknowledged,expires_at,subscription_state").eq("purchase_token",purchaseToken).eq("user_id",user.id).single()
    if(readError) throw new Error("STORE_FAILED")
    const active=record.acknowledged && Date.parse(record.expires_at)>Date.now() && ["SUBSCRIPTION_STATE_ACTIVE","SUBSCRIPTION_STATE_IN_GRACE_PERIOD","SUBSCRIPTION_STATE_CANCELED"].includes(record.subscription_state)
    return reply(200,{verified:true,active,expiresAt:record.expires_at})
  } catch(e) {
    const code=e instanceof Error?e.message:"UNKNOWN"
    if(["ACCOUNT_MISMATCH","PRODUCT_MISMATCH"].includes(code)) return reply(403,{verified:false,code})
    return reply(503,{verified:false,code:"VERIFICATION_UNAVAILABLE"})
  }
})
