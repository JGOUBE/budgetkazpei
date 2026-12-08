import { useEffect, useState } from "react"
import { Sparkles, X, ChevronRight, ChevronDown } from "lucide-react"
import { supabase } from "../../services/supabase"
import { handoffToAdvisor } from "../../services/advisorHandoff"
import { loadRecordedPurchases } from "../../../supabase/functions/assistant-aisupabase/engine/purchases/recordedPurchases.mjs"
import { buildProactiveAdvisorNotice, shouldShowAdvisorNotice, noticeFingerprint, createNoticeLoader, loadAdministrativeReminders, buildExplicitBudgetNotice, buildProfileCompletionNotice } from "../../services/ai/proactiveAdvisor"

const loader=createNoticeLoader(async userId=>{
  const [summary,administrativeReminders]=await Promise.all([
    loadRecordedPurchases(supabase,userId).catch(()=>({available:false})),
    loadAdministrativeReminders(supabase,userId).catch(()=>[])
  ])
  return {...summary,administrativeReminders}
})
// Invalidate even when the home screen is unmounted during a scan.
if(typeof window!=="undefined"){
  window.addEventListener("budgetkazpei:transactions-updated",()=>loader.clear())
  window.addEventListener("budgetkazpei:demarches-updated",()=>loader.clear())
}
const keyFor=userId=>"bkp-advisor-notice-dismissed-v1:"+userId
function readDismissed(userId){
  try{
    const data=JSON.parse(localStorage.getItem(keyFor(userId))||"null")
    if(typeof data==="number")return {at:data,fingerprints:[]}
    const fingerprints=Array.isArray(data?.fingerprints)?data.fingerprints.filter(x=>typeof x==="string").slice(0,12):data?.fingerprint?[String(data.fingerprint)]:[]
    return {at:Number(data?.at)||0,fingerprints}
  }catch{return {at:0,fingerprints:[]}}
}
const buttonStyle={background:"#DCECE5",border:"1px solid #B7D8CD",color:"#286558",borderRadius:9,padding:"9px 12px",fontSize:13,fontWeight:650,cursor:"pointer",display:"inline-flex",alignItems:"center",gap:6,fontFamily:"inherit"}
export default function ProactiveAdvisorNotice({userId,language="fr",enabled=false,onNavigate,budgetEvidence=[],profile=null}){
  const [result,setResult]=useState(null)
  const [hidden,setHidden]=useState(null)
  const [expanded,setExpanded]=useState(false)
  const [revision,setRevision]=useState(0)
  const [sessionDismissed,setSessionDismissed]=useState({userId:null,at:0,fingerprints:[]})
  const kr=["kr","cr","kreol"].includes(String(language).toLowerCase())
  useEffect(()=>{
    if(!enabled||!userId){loader.clear();return}
    const refresh=()=>{loader.clear();setRevision(x=>x+1)}
    window.addEventListener("budgetkazpei:transactions-updated",refresh)
    window.addEventListener("budgetkazpei:demarches-updated",refresh)
    return ()=>{window.removeEventListener("budgetkazpei:transactions-updated",refresh);window.removeEventListener("budgetkazpei:demarches-updated",refresh)}
  },[userId,enabled])
  useEffect(()=>{
    let active=true
    setResult(null)
    setExpanded(false)
    if(!enabled||!userId)return
    const stored=readDismissed(userId)
    const dismissed=sessionDismissed.userId===userId?{at:Math.max(stored.at,sessionDismissed.at),fingerprints:[...new Set([...stored.fingerprints,...sessionDismissed.fingerprints])]}:stored
    // Personal reminders must not be hidden by a shopping notice cooldown.
    loader.get(userId).then(summary=>{
      if(active)setResult({userId,language,notice:buildProactiveAdvisorNotice(summary,language,new Date(),dismissed.fingerprints)})
    }).catch(()=>{if(active)setResult(null)})
    return ()=>{active=false}
  },[userId,language,enabled,revision,sessionDismissed])
  const dataNotice=enabled&&result?.userId===userId&&result?.language===language?result.notice:null
  const stored=readDismissed(userId)
  const dismissed=sessionDismissed.userId===userId?{at:Math.max(stored.at,sessionDismissed.at),fingerprints:[...new Set([...stored.fingerprints,...sessionDismissed.fingerprints])]}:stored
  const budgetNotice=enabled&&userId?buildExplicitBudgetNotice(budgetEvidence,language):null
  const eligibleBudget=budgetNotice&&!dismissed.fingerprints.includes(noticeFingerprint(budgetNotice))?budgetNotice:null
  const profileNotice=enabled?buildProfileCompletionNotice(profile,userId,language):null
  const eligibleProfile=profileNotice&&!dismissed.fingerprints.includes(noticeFingerprint(profileNotice))?profileNotice:null
  const notice=dataNotice?.kind==="admin_reminder"?dataNotice:eligibleBudget||eligibleProfile||dataNotice
  const fingerprint=noticeFingerprint(notice)
  if(!notice||hidden?.userId===userId&&hidden?.fingerprint===fingerprint||dismissed.fingerprints.includes(fingerprint)||!shouldShowAdvisorNotice(notice,["admin_reminder","budget_target","profile_completion"].includes(notice.kind)?0:dismissed.at))return null
  function dismiss(){
    const at=["admin_reminder","budget_target","profile_completion"].includes(notice.kind)?dismissed.at:Date.now()
    try{localStorage.setItem(keyFor(userId),JSON.stringify({at,fingerprints:[fingerprint,...dismissed.fingerprints.filter(x=>x!==fingerprint)].slice(0,12)}))}catch{}
    setSessionDismissed({userId,at,fingerprints:[fingerprint,...dismissed.fingerprints].slice(0,12)})
    setHidden({userId,fingerprint})
  }
  function open(){
    // Opening a suggestion is not the same as explicitly dismissing it.
    if(["shoppingSavingsOnly","demarches","depenses","profil"].includes(notice.destination) && typeof onNavigate==="function"){onNavigate(notice.destination);return}
    if(notice.prompt)handoffToAdvisor({mode:"general",prompt:notice.prompt})
  }
  return (
    <aside aria-label={kr?"In constat mon konseye":"Un constat de mon conseiller"} style={{background:"#EDF5F1",border:"1px solid #B7D8CD",borderRadius:14,padding:"14px 15px",marginBottom:18,color:"#344D47"}}>
      <div style={{display:"flex",alignItems:"flex-start",gap:8}}>
        <Sparkles size={19} color="#397B68" strokeWidth={1.8} aria-hidden="true" style={{flexShrink:0}}/>
        <strong style={{flex:1,fontSize:14,color:"#286558",lineHeight:1.4}}>{kr?"Mon konseyé la vu in keksoz pou moin":"Votre Conseiller a remarqué quelque chose"}</strong>
        <button type="button" aria-label={kr?"Ferm sa message-la":"Fermer le constat"} onClick={dismiss} style={{background:"transparent",color:"#45665C",border:0,padding:5,minWidth:44,minHeight:44,alignItems:"center",justifyContent:"center",cursor:"pointer",display:"flex"}}><X size={19} aria-hidden="true"/></button>
      </div>
      <p style={{fontSize:14,lineHeight:1.5,margin:"9px 0 11px"}}>{notice.text}</p>
      <button type="button" aria-expanded={expanded} onClick={()=>setExpanded(x=>!x)} style={buttonStyle}>
        {expanded?(kr?"Maske détay":"Masquer le détail"):(kr?"Voir kosa li la repéré":"Découvrir le constat")}<ChevronDown size={16} aria-hidden="true" style={{transform:expanded?"rotate(180deg)":undefined}}/>
      </button>
      {expanded&&<div style={{borderTop:"1px solid #B7D8CD",marginTop:12,paddingTop:12}}>
        {notice.rows?.length ? <div style={{marginBottom:12}}>
          <ul style={{listStyle:"none",margin:0,padding:0}}>
            {notice.rows.map((row,index)=><li key={row.label} style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:12,padding:"9px 0",borderTop:index===0?"none":"1px solid #DCE6E1"}}>
              <span style={{flex:1,minWidth:0,fontSize:13,fontWeight:600,lineHeight:1.45,overflowWrap:"anywhere"}}>{row.label}</span>
              <span style={{fontSize:12,lineHeight:1.4,flexShrink:0,color:"#48665B",whiteSpace:"nowrap"}}>{row.meta}</span>
            </li>)}
          </ul>
          <p style={{fontSize:12,lineHeight:1.5,margin:"5px 0 0",color:"#48665B"}}>{notice.period}</p>
        </div> : <p style={{fontWeight:650,fontSize:14,lineHeight:1.6,margin:"0 0 8px",overflowWrap:"anywhere"}}>{notice.detail}</p>}
        <p style={{fontSize:13,lineHeight:1.6,margin:"0 0 12px"}}>{notice.action}</p>
        <button type="button" onClick={open} style={buttonStyle}>{notice.destination==="profil"?(kr?"Complète mon profil":"Compléter mon profil"):notice.destination==="depenses"?(kr?"Voir mon bann dépans":"Voir mes dépenses"):notice.destination==="demarches"?(kr?"Voir mon démarche":"Voir ma démarche"):notice.destination==="shoppingSavingsOnly"?(kr?"Mon bann lékonomi":"Voir mes économies"):(kr?"Koz ek mon konseyé":"En parler au Conseiller")}<ChevronRight size={16} aria-hidden="true"/></button>
      </div>}
    </aside>
  )
}
