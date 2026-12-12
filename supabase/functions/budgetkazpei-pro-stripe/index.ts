import { createClient } from "npm:@supabase/supabase-js@2.106.2"

const PRICES:Record<string,{id:string,amount:number}>={
 monthly:{id:"price_1UlUrIBQ1hdaYjbCF2NjknR5",amount:299},
 yearly:{id:"price_1Uln5aBQ1hdaYjbC8CNxd3AL",amount:2990},
}
const SCOPE="budgetkazpei_professional"
const BASE="https://budgetkazpei.re/app"
const cors={"Access-Control-Allow-Origin":"https://budgetkazpei.re","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"}
const reply=(status:number,body:object)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}})
const id=(x:any)=>typeof x==="string"?x:typeof x?.id==="string"?x.id:""
const isUuid=(s:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)
const enc=new TextEncoder()
async function signed(raw:string,header:string,secret:string){
 const parts=header.split(",").map(x=>x.trim())
 const timestamp=Number(parts.find(x=>x.startsWith("t="))?.slice(2))
 if(!Number.isSafeInteger(timestamp)||Math.abs(Date.now()/1000-timestamp)>300)return false
 const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"])
 const expected=Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",key,enc.encode(timestamp+"."+raw))),x=>x.toString(16).padStart(2,"0")).join("")
 return parts.filter(x=>x.startsWith("v1=")).some(x=>{const s=x.slice(3);if(s.length!==expected.length)return false;let d=0;for(let i=0;i<s.length;i++)d|=s.charCodeAt(i)^expected.charCodeAt(i);return d===0})
}
async function stripe(path:string,body?:URLSearchParams,key?:string){
 const secret=Deno.env.get("STRIPE_SECRET_KEY")
 if(!secret)throw Error("STRIPE_UNAVAILABLE")
 const headers:Record<string,string>={Authorization:"Bearer "+secret,"Stripe-Version":"2024-06-20"}
 if(body)headers["Content-Type"]="application/x-www-form-urlencoded"
 if(key)headers["Idempotency-Key"]=key
 const r=await fetch("https://api.stripe.com/v1/"+path,{method:body?"POST":"GET",headers,body,signal:AbortSignal.timeout(15000)})
 if(!r.ok)throw Error("STRIPE_REQUEST_FAILED_"+r.status)
 return await r.json()
}
const events=new Set(["checkout.session.completed","checkout.session.async_payment_succeeded","customer.subscription.created","customer.subscription.updated","customer.subscription.deleted","invoice.paid","invoice.payment_failed","charge.refunded","charge.dispute.created"])
async function sync(db:any,subId:string,eventId:string,expectedOwner?:string){
 if(!/^sub_[A-Za-z0-9]+$/.test(subId))return false
 const observed=new Date().toISOString()
 const sub=await stripe("subscriptions/"+encodeURIComponent(subId))
 if(sub.livemode!==true||sub.metadata?.bkp_scope!==SCOPE)return false
 const owner=String(sub.metadata?.owner_id||""),attempt=String(sub.metadata?.attempt_id||"")
 if(!isUuid(owner)||!isUuid(attempt)||(expectedOwner&&expectedOwner!==owner))return false
 const items=sub.items?.data
 const plan=Object.entries(PRICES).find(([,v])=>v.id===id(items?.[0]?.price))
 if(!plan||items?.length!==1||items[0].quantity!==1)return false
 const {data:row,error}=await db.from("good_deal_pro_preview").select("owner_id,enabled,provider_subscription_id,payment_provider").eq("owner_id",owner).maybeSingle()
 if(error)throw Error("LOOKUP_FAILED")
 if(!row?.enabled)return false
 const {data:reservation,error:lookup}=await db.from("good_deal_pro_checkout").select("attempt_id,plan").eq("owner_id",owner).maybeSingle()
 if(lookup)throw Error("LOOKUP_FAILED")
 if(!(row.payment_provider==="stripe"&&row.provider_subscription_id===subId)&&!(reservation?.attempt_id===attempt&&reservation.plan===plan[0]))return false
 let state="inactive",until:string|null=null
 if(["active","past_due"].includes(sub.status)){
   const invoices=await stripe("invoices?"+new URLSearchParams({subscription:subId,status:"paid",limit:"1","expand[]":"data.charge"}))
   const invoice=invoices.data?.[0]
   const lines=invoice?.lines?.data
   const line=lines?.find((x:any)=>x.type==="subscription"&&!x.proration&&id(x.price)===plan[1].id&&x.quantity===1)
   const end=Number(line?.period?.end)
   const charge=invoice?.charge
   if(invoice?.livemode===true&&invoice.status==="paid"&&invoice.currency==="eur"&&invoice.amount_paid>=plan[1].amount&&id(invoice.subscription)===subId&&line&&Number.isSafeInteger(end)&&end*1000>Date.now()&&charge?.paid===true&&charge?.captured===true&&charge.currency==="eur"&&charge.amount_captured>=plan[1].amount){
     if(charge.refunded||charge.disputed||charge.amount_refunded>=charge.amount_captured)state="revoked"
     else{state="active";until=new Date(end*1000).toISOString()}
   }
 }else if(["canceled","unpaid","incomplete_expired","paused"].includes(sub.status))state="revoked"
 const {error:save}=await db.rpc("record_good_deal_pro_payment",{p_owner:owner,p_provider:"stripe",p_event_id:eventId,p_subscription_id:subId,p_observed:observed,p_state:state,p_paid_until:until})
 if(save)throw Error("RECORD_FAILED")
 return true
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:cors})
 if(req.method!=="POST")return reply(405,{code:"METHOD"})
 try{
   const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SERVICE_ROLE_KEY")
   if(!url||!key)return reply(503,{code:"UNAVAILABLE"})
   const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
   const header=req.headers.get("stripe-signature")
   const raw=await req.text()
   if(raw.length>1048576)return reply(413,{code:"SIZE"})
   if(header){
     const {data:secret,error}=await db.rpc("get_good_deal_pro_stripe_webhook_secret")
     if(error||!secret)return reply(503,{code:"UNAVAILABLE"})
     if(!await signed(raw,header,secret))return reply(400,{code:"SIGNATURE"})
     const event=JSON.parse(raw),obj=event.data?.object
     if(event.livemode!==true||!/^evt_[A-Za-z0-9]+$/.test(event.id)||!events.has(event.type))return reply(200,{received:true})
     let subId=""
     if(event.type.startsWith("customer.subscription.")){
       if(obj?.metadata?.bkp_scope!==SCOPE)return reply(200,{received:true})
       subId=id(obj)
     }else if(event.type.startsWith("checkout.session.")){
       if(obj?.metadata?.bkp_scope!==SCOPE)return reply(200,{received:true})
       subId=id(obj.subscription)
     }else if(event.type.startsWith("invoice.")){
       if(obj?.subscription_details?.metadata?.bkp_scope!==SCOPE)return reply(200,{received:true})
       subId=id(obj.subscription)
     }else{
       const charge=event.type==="charge.refunded"?obj:await stripe("charges/"+encodeURIComponent(id(obj.charge)))
       const invoiceId=id(charge?.invoice)
       if(!invoiceId)return reply(200,{received:true})
       const invoice=await stripe("invoices/"+encodeURIComponent(invoiceId))
       if(invoice?.subscription_details?.metadata?.bkp_scope!==SCOPE)return reply(200,{received:true})
       subId=id(invoice.subscription)
     }
     if(subId)await sync(db,subId,event.id)
     return reply(200,{received:true})
   }
   const token=req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1]
   if(!token)return reply(401,{code:"AUTH"})
   const {data:{user},error:authError}=await db.auth.getUser(token)
   if(authError||!user?.email_confirmed_at||!user.email)return reply(401,{code:"AUTH"})
   const body=JSON.parse(raw||"{}")
   const {data:row,error}=await db.from("good_deal_pro_preview").select("enabled,moderation_hidden,payment_state,payment_provider,paid_until,provider_subscription_id").eq("owner_id",user.id).maybeSingle()
   if(error||!row?.enabled)return reply(403,{code:"ACCESS"})
   if(body.action==="status"){
     if(row.payment_provider==="stripe"&&row.provider_subscription_id)await sync(db,row.provider_subscription_id,"sync-"+crypto.randomUUID(),user.id)
     else{
       const {data:r,error:e}=await db.from("good_deal_pro_checkout").select("stripe_session_id").eq("owner_id",user.id).maybeSingle()
       if(e)throw Error("LOOKUP_FAILED")
       if(r?.stripe_session_id){const s=await stripe("checkout/sessions/"+encodeURIComponent(r.stripe_session_id));if(s.status==="complete"&&id(s.subscription))await sync(db,id(s.subscription),"sync-"+crypto.randomUUID(),user.id)}
     }
     return reply(200,{success:true})
   }
   if(body.action!=="checkout")return reply(400,{code:"ACTION"})
   const {data:gate,error:gateError}=await db.from("good_deal_pro_billing_config").select("checkout_enabled,public_enabled").eq("id",true).single()
   if(gateError||!gate?.checkout_enabled||!gate?.public_enabled)return reply(409,{code:"CHECKOUT_DISABLED"})
   if(row.moderation_hidden||(row.payment_state==="active"&&Date.parse(row.paid_until)>Date.now()))return reply(409,{code:"ALREADY_ACTIVE_OR_HIDDEN"})
   if(row.provider_subscription_id&&row.payment_provider==="stripe"){
     const sub=await stripe("subscriptions/"+encodeURIComponent(row.provider_subscription_id))
     if(!["canceled","incomplete_expired"].includes(sub.status))return reply(409,{code:"MANAGE_EXISTING"})
   }
   let {data:reserved,error:reserveError}=await db.rpc("reserve_good_deal_pro_checkout",{p_owner:user.id,p_email:user.email})
   if(reserveError||!reserved?.length)return reply(409,{code:"CHECKOUT_UNAVAILABLE"})
   let r=reserved[0]
   if(r.stripe_session_id){
     const old=await stripe("checkout/sessions/"+encodeURIComponent(r.stripe_session_id))
     if(old.status==="open"&&typeof old.url==="string"&&old.url.startsWith("https://checkout.stripe.com/"))return reply(200,{success:true,url:old.url})
     if(old.status==="complete"){
       const subId=id(old.subscription)
       if(!subId)return reply(409,{code:"MANAGE_EXISTING"})
       const prior=await stripe("subscriptions/"+encodeURIComponent(subId))
       if(prior.metadata?.bkp_scope!==SCOPE||prior.metadata?.owner_id!==user.id||!["canceled","incomplete_expired"].includes(prior.status))return reply(409,{code:"MANAGE_EXISTING"})
       await sync(db,subId,"sync-"+crypto.randomUUID(),user.id)
     }else if(old.status!=="expired")return reply(409,{code:"CHECKOUT_UNAVAILABLE"})
     const {error:del}=await db.from("good_deal_pro_checkout").delete().eq("owner_id",user.id).eq("attempt_id",r.attempt_id)
     if(del)throw Error("RESERVATION_FAILED")
     const next=await db.rpc("reserve_good_deal_pro_checkout",{p_owner:user.id,p_email:user.email})
     if(next.error||!next.data?.length)throw Error("RESERVATION_FAILED")
     r=next.data[0]
     if(r.stripe_session_id)return reply(409,{code:"RETRY"})
   }
   // A lost response must not produce another subscription. Reuse the same
   // Stripe idempotency key and immutable reservation inputs, or fail closed.
   const expires=Math.floor(Date.parse(r.created_at)/1000)+3600
   if(expires-Math.floor(Date.now()/1000)<1800)return reply(409,{code:"RESERVATION_EXPIRED"})
   const price=PRICES[r.plan]
   if(!price)throw Error("PLAN")
   const params=new URLSearchParams({mode:"subscription","line_items[0][price]":price.id,"line_items[0][quantity]":"1",customer_email:r.email,client_reference_id:user.id,success_url:BASE,cancel_url:BASE,expires_at:String(expires),locale:"fr","metadata[bkp_scope]":SCOPE,"metadata[owner_id]":user.id,"subscription_data[metadata][bkp_scope]":SCOPE,"subscription_data[metadata][owner_id]":user.id,"subscription_data[metadata][attempt_id]":r.attempt_id})
   const session=await stripe("checkout/sessions",params,"bkp-pro-"+r.attempt_id)
   if(session.livemode!==true||!session.id||!session.url?.startsWith("https://checkout.stripe.com/"))throw Error("INVALID_SESSION")
   const {error:store}=await db.from("good_deal_pro_checkout").update({stripe_session_id:session.id}).eq("owner_id",user.id).eq("attempt_id",r.attempt_id)
   if(store)throw Error("STORE_FAILED")
   return reply(200,{success:true,url:session.url})
 }catch{console.error("BKP_PRO_STRIPE_REQUEST_FAILED");return reply(503,{code:"UNAVAILABLE"})}
})
