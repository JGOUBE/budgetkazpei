import { createClient } from "npm:@supabase/supabase-js@2.106.2"
const cors={"Access-Control-Allow-Origin":"https://budgetkazpei.re","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"}
const reply=(status:number,body:object)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}})
const BUCKET="good-deal-pro-preview-media"
const SLOTS=["logo","photo-1","photo-2","photo-3"]
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:cors})
 if(req.method!=="POST")return reply(405,{code:"METHOD"})
 try{
   const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SERVICE_ROLE_KEY")
   if(!url||!key)return reply(503,{code:"UNAVAILABLE"})
   const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
   const token=req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1]
   if(!token)return reply(401,{code:"AUTH"})
   const {data:{user},error:authError}=await db.auth.getUser(token)
   if(authError||!user)return reply(401,{code:"AUTH"})
   const {category}=await req.json()
   if(!["all","local","food","home","transport","leisure"].includes(category))return reply(400,{code:"CATEGORY"})
   const {data,error}=await db.rpc("list_good_deal_pro_public",{p_category:category})
   if(error)throw Error()
   const rows=[]
   // Never sign files belonging to a draft, a masked listing or an expired subscription.
   for(const row of data||[]){
     const {data:files}=await db.storage.from(BUCKET).list(row.owner_id)
     const existing=new Set((files||[]).map((f:any)=>f.name))
     const slots=SLOTS.filter(s=>existing.has(s+".webp"))
     const paths=slots.map(s=>row.owner_id+"/"+s+".webp")
     const result=paths.length?await db.storage.from(BUCKET).createSignedUrls(paths,60):{data:[]}
     const photos=Object.fromEntries((result.data||[]).filter((x:any)=>x.signedUrl&&!x.error).map((x:any)=>[x.path.split("/").pop().replace(".webp",""),x.signedUrl]))
     rows.push({...row,photos})
   }
   return reply(200,{listings:rows})
 }catch{return reply(503,{code:"UNAVAILABLE"})}
})
