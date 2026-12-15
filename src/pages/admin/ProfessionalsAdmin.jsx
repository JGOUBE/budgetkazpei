import { useEffect, useState } from "react"
import { supabase } from "../../services/supabase"
import { ds } from "../../styles/designSystem"

export default function ProfessionalsAdmin({ language="fr" }) {
  const kr=language==="cr"||language==="kr"||language==="kreol"
  const t=(fr,k)=>kr?k:fr
  const [rows,setRows]=useState([])
  const [expanded,setExpanded]=useState(false)
  const [loading,setLoading]=useState(false)
  const [error,setError]=useState(false)
  const [selected,setSelected]=useState(null)
  const [reason,setReason]=useState("")
  const [saving,setSaving]=useState(false)
  const [filter,setFilter]=useState("all")
  async function load(){
    setLoading(true);setError(false)
    try{const {data,error}=await supabase.rpc("list_good_deal_pro_admin");if(error)throw error;setRows(data||[])}catch{setError(true);setRows([])}finally{setLoading(false)}
  }
  useEffect(()=>{if(expanded)load()},[expanded])
  const active=r=>r.payment_state==="active"&&Date.parse(r.paid_until)>Date.now()
  const counts={all:rows.length,active:rows.filter(r=>active(r)&&!r.moderation_hidden).length,hidden:rows.filter(r=>r.moderation_hidden).length,inactive:rows.filter(r=>!active(r)).length}
  const filtered=rows.filter(r=>filter==="all"||(filter==="active"&&active(r)&&!r.moderation_hidden)||(filter==="hidden"&&r.moderation_hidden)||(filter==="inactive"&&!active(r)))
  const button={background:ds.surface,color:ds.textPrimary,border:"1px solid "+ds.border,borderRadius:12,padding:"10px 14px",font:"inherit",cursor:"pointer",minHeight:44}
  async function moderate(row){
    if(saving||(!row.moderation_hidden&&reason.trim().length<3))return
    setSaving(true);setError(false)
    try{const {data,error}=await supabase.rpc("admin_moderate_good_deal_pro",{p_owner:row.owner_id,p_hidden:!row.moderation_hidden,p_reason:row.moderation_hidden?"":reason.trim()});if(error||!data)throw Error();setSelected(null);setReason("");await load()}catch{setError(true)}finally{setSaving(false)}
  }
  return <section style={{display:"grid",gap:12,padding:16,border:"1px solid "+ds.border,borderRadius:16,background:ds.surface,color:ds.textPrimary}}>
    <h2 style={{margin:0,fontSize:19}}>{t("Professionnels","Bann profesionèl")}</h2>
    <p style={{margin:0,fontSize:13,color:ds.textSecondary}}>{t("Suivi des abonnements et modération. Accès privé, aucune publication réelle pendant les tests.","Swivi abonman ek moderasyon. Aksé privé, pa de piblikasyon pou le test.")}</p>
    <button style={button} type="button" onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded}>{expanded?t("Fermer","Fermé"):t("Gérer les professionnels","Zéré bann profesionèl")}</button>
    {expanded&&<><div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>{[["all","Tous","Tout"],["active","Actifs","Aktif"],["hidden","Masqués","Kasiet"],["inactive","Sans abonnement actif","San abonman aktif"]].map(([key,fr,k])=><button key={key} style={{...button,background:filter===key?"#E2EEDB":ds.surface,color:filter===key?"#365B37":ds.textPrimary}} aria-pressed={filter===key} onClick={()=>setFilter(key)}><strong>{counts[key]}</strong><div style={{fontSize:12}}>{t(fr,k)}</div></button>)}</div>
    <button type="button" onClick={load} disabled={loading||saving} style={button}>{loading?t("Chargement…","Sarjman…"):t("Actualiser","Mèt azour")}</button>
    {error&&<p role="alert">{t("Impossible de charger ou modifier les données.","Pa réussi sarz ou modifi bann doné.")}</p>}
    {!loading&&!filtered.length&&<p>{t("Aucune fiche dans ce filtre.","Pwin fis dann se filtre.")}</p>}
    {filtered.map(row=><article key={row.owner_id} style={{display:"grid",gap:8,borderTop:"1px solid "+ds.border,paddingTop:12,overflowWrap:"anywhere"}}><strong>{row.name||t("Brouillon sans nom","Brouyon san nom")}</strong><span>{row.commune} · {row.selected_plan==="yearly"?t("Annuel","Anyèl"):t("Mensuel","Mansyèl")}</span><span>{row.payment_provider==="google_play"?"Google Play":row.payment_provider==="stripe"?"Stripe":t("Aucun paiement","Pwin peyman")} · {active(row)?t("Abonnement actif","Abonman aktif"):t("Non actif","Pa aktif")}</span>{row.paid_until&&<span>{t("Échéance","Dat fin")} : {new Date(row.paid_until).toLocaleDateString("fr-FR",{timeZone:"Indian/Reunion"})}</span>}<p style={{margin:0,whiteSpace:"pre-wrap"}}>{row.description}</p><span>{row.contact_email} {row.phone}</span>{row.moderation_hidden&&<p style={{margin:0}}>{t("Motif du masquage","Motif pou kasiet")} : {row.moderation_reason}</p>}
    <button type="button" style={button} disabled={saving} onClick={()=>{setSelected(selected===row.owner_id?null:row.owner_id);setReason("")}}>{row.moderation_hidden?t("Rétablir","Remèt"):t("Masquer","Kasiet")}</button>
    {selected===row.owner_id&&<div style={{display:"grid",gap:8}}>{!row.moderation_hidden&&<label>{t("Motif obligatoire","Motif obligatwar")}<textarea value={reason} onChange={e=>setReason(e.target.value)} maxLength={1000} style={{...button,width:"100%",boxSizing:"border-box",minHeight:80}}/></label>}<button type="button" style={button} disabled={saving||(!row.moderation_hidden&&reason.trim().length<3)} onClick={()=>moderate(row)}>{t("Confirmer","Konfirmé")}</button></div>}</article>)}</>}
  </section>
}
