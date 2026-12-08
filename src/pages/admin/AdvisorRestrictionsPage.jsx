import { useEffect, useState } from "react"
import { supabase } from "../../services/supabase"
import { ds } from "../../styles/designSystem"
import { useTheme } from "../../styles/ThemeProvider"

const fmtDate = value => value ? new Date(value).toLocaleString("fr-FR", {timeZone:"Indian/Reunion"}) : "—"
const reasons = {
  hourly_rate_limit:"Demandes répétées après limitation horaire",
  rate_minute:"Appels rapprochés malgré la limitation",
  rate_hour:"Appels répétés malgré la limitation horaire",
}
const events = {
  auto_24h:"Restriction automatique de 24 h",
  auto_review:"Récidive — intervention administrative",
  admin_suspend:"Restriction administrative",
  admin_release:"Accès rétabli",
}

export default function AdvisorRestrictionsPage({profile,profileLoading}) {
  useTheme()
  const [rows,setRows]=useState([])
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState("")
  const [notice,setNotice]=useState("")
  const [filter,setFilter]=useState("all")
  const [selection,setSelection]=useState(null)
  const [reason,setReason]=useState("")
  const [saving,setSaving]=useState(false)
  const admin=profile?.is_admin===true
  async function load() {
    setLoading(true);setError("")
    try {
      const {data,error:rpcError}=await supabase.rpc("advisor_admin_restrictions")
      if(rpcError||!Array.isArray(data)) throw new Error("load")
      setRows(data)
    } catch {setError("Impossible de charger les restrictions. Vérifiez votre accès et réessayez.")}
    finally {setLoading(false)}
  }
  useEffect(()=>{ if(admin) load() },[admin])
  async function save() {
    if(!selection||!reason.trim()||saving||!admin)return
    setSaving(true);setError("");setNotice("")
    try {
      const {data,error:rpcError}=await supabase.rpc("advisor_admin_set_restriction",{
        p_user_id:selection.userId,p_action:selection.action,p_reason:reason.trim(),
      })
      if(rpcError||typeof data?.restricted!=="boolean") throw new Error("save")
      setSelection(null);setReason("")
      setNotice("Modification enregistrée.")
      await load()
    } catch {setError("La modification n'a pas pu être enregistrée.")}
    finally {setSaving(false)}
  }
  if(profileLoading)return <p>Vérification de vos droits…</p>
  if(!admin)return <p>Accès réservé à l'administration.</p>
  const visible=rows.filter(r=>filter==="all"||(filter==="active"?r.restricted:!r.restricted))
  const card={background:ds.card,border:`1px solid ${ds.border}`,borderRadius:14,padding:16,marginBottom:12,color:ds.textPrimary}
  const btn={background:ds.card,border:`1px solid ${ds.border}`,borderRadius:10,padding:"9px 13px",color:ds.textPrimary,cursor:"pointer"}
  function choose(row,action){setSelection({userId:row.user_id,action});setReason("");setNotice("")}
  return <section className="bkp-premium-zone" style={{color:ds.textPrimary}}>
    <h2>Protection du conseiller</h2>
    <p>Surveillez les utilisations inhabituelles. Les restrictions concernent uniquement le conseiller, jamais le compte ou les autres fonctions Premium. Aucun contenu de conversation n'est conservé dans ce journal.</p>
    <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:14}}>
      <span>{rows.filter(r=>r.restricted).length} restriction(s) active(s)</span>
      <span>· {rows.length} compte(s) signalé(s)</span>
      <button style={btn} onClick={load} disabled={loading||saving}>Actualiser</button>
      <select aria-label="Filtrer les restrictions" value={filter} onChange={e=>setFilter(e.target.value)} style={btn}>
        <option value="all">Tous les signalements</option><option value="active">Restrictions actives</option><option value="inactive">Sans restriction active</option>
      </select>
    </div>
    {error&&<p role="alert">{error}</p>}
    {notice&&<p role="status">{notice}</p>}
    {loading?<p>Chargement…</p>:visible.length===0?<div style={card}>Aucun compte correspondant à ce filtre.</div>:visible.map(row=><article key={row.user_id} style={card}>
      <strong style={{overflowWrap:"anywhere"}}>{row.email||row.user_id}</strong>
      <p>{row.restricted?(row.admin_review?"Suspendu — validation administrative requise":"Suspendu jusqu'au "+fmtDate(row.restricted_until)):"Aucune restriction active"}</p>
      <p>Dernier signalement : {fmtDate(row.last_denied_at)} · {reasons[row.last_reason]||row.last_reason||"—"}</p>
      <p>Refus rapprochés : {row.denied_count} · Appels IA sur 30 jours : {row.calls_30d} · Coût comptabilisé : {Number(row.cost_30d||0).toLocaleString("fr-FR",{minimumFractionDigits:2,maximumFractionDigits:4})} €</p>
      <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
        {row.restricted?<button style={btn} disabled={saving} onClick={()=>choose(row,"release")}>Rétablir l'accès</button>:<button style={btn} disabled={saving} onClick={()=>choose(row,"suspend_24h")}>Suspendre 24 h</button>}
        <button style={btn} disabled={saving} onClick={()=>choose(row,"suspend_review")}>Suspendre jusqu'à validation</button>
      </div>
      {selection?.userId===row.user_id&&<div style={{marginTop:12}}>
        <label>Motif de la décision ({selection.action==="release"?"rétablissement":selection.action==="suspend_24h"?"suspension 24 h":"suspension administrative"})
          <textarea maxLength={200} value={reason} onChange={e=>setReason(e.target.value)} style={{...btn,width:"100%",boxSizing:"border-box",marginTop:6}} placeholder="Motif interne, sans données personnelles sensibles"/>
        </label>
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          <button style={btn} disabled={!reason.trim()||saving} onClick={save}>Confirmer</button>
          <button style={btn} disabled={saving} onClick={()=>{setSelection(null);setReason("")}}>Annuler</button>
        </div>
      </div>}
      <details style={{marginTop:12}}><summary>Historique des décisions ({row.history?.length||0})</summary>
        {(row.history||[]).map((event,i)=><p key={i}>{fmtDate(event.created_at)} — {events[event.event_type]||event.event_type} : {reasons[event.reason]||event.reason}</p>)}
      </details>
    </article>)}
  </section>
}
