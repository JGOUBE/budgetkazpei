import { useEffect, useState } from "react"
import { supabase } from "../services/supabase"

const TABLE = "good_deal_pro_preview"
const FIELDS = "owner_id,name,category,commune,coverage,description,website_url,social_url,contact_email,phone,selected_plan"
const CATEGORIES = [["local","Commerce local","Komers lokal"],["food","Restauration","Manzé"],["home","Maison et services","Kaz ek servis"],["transport","Transport","Transport"],["leisure","Loisirs et famille","Sorti ek famiy"]]

export default function GoodDealsProPreview({ userId, isKreol, colors, theme, fallback = null }) {
  const [draft,setDraft] = useState(null)
  const [open,setOpen] = useState(false)
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState("")
  const t = (fr,kr) => isKreol ? kr : fr
  useEffect(() => {
    let current = true
    if (!userId) return
    async function load() {
      try {
        const {data,error} = await supabase.from(TABLE).select(FIELDS).eq("owner_id",userId).maybeSingle()
        if(current) setDraft(!error && data?.owner_id === userId ? data : null)
      } catch {
        if(current) setDraft(null)
      }
    }
    load()
    return () => {current=false}
  },[userId])
  if(!userId || !draft || draft.owner_id !== userId) return fallback
  const change = (field,value) => {setDraft(d=>({...d,[field]:value}));setMessage("")}
  async function save(e) {
    e.preventDefault()
    if(busy) return
    for(const field of ["website_url","social_url"]) {
      if(!draft[field].trim()) continue
      try {
        if(!["https:","http:"].includes(new URL(draft[field].trim()).protocol)) throw Error()
      } catch {
        setMessage(t("Utilisez un lien commençant par https:// ou http://.","Mèt in lien https:// ou http://."))
        return
      }
    }
    setBusy(true);setMessage("")
    try {
      const payload = Object.fromEntries(FIELDS.split(",").filter(k=>k!=="owner_id").map(k=>[k,draft[k]]))
      const {data,error} = await supabase.from(TABLE).update(payload).eq("owner_id",userId).select(FIELDS).single()
      if(error || data?.owner_id!==userId) throw Error()
      setDraft(data);setMessage(t("Brouillon enregistré.","Brouyon anrezistré."))
    } catch {setMessage(t("Enregistrement impossible. Vérifiez votre connexion et votre accès.","Pa réussi anrezistré. Vérifi out koneksyon."))}
    finally {setBusy(false)}
  }
  const inputStyle = {width:"100%",boxSizing:"border-box",minHeight:44,border:"1px solid "+theme.border,borderRadius:10,padding:"10px 12px",font:"inherit",background:theme.cardBackground,color:colors.text}
  const buttonStyle = {minHeight:44,padding:"10px 16px",border:"1px solid "+theme.border,borderRadius:12,background:theme.greenSoft,color:colors.text,font:"inherit",fontWeight:800,cursor:"pointer"}
  const field = (key,label,type="text",maxLength=120) => <label style={{display:"grid",gap:6,fontWeight:700,fontSize:13}}>{label}<input type={type} maxLength={maxLength} value={draft[key]} onChange={e=>change(key,e.target.value)} style={inputStyle} disabled={busy}/></label>
  return <section style={{background:theme.cardBackground,border:"1px solid "+theme.border,borderRadius:18,padding:18,color:colors.text,display:"grid",gap:12}}>
    <div style={{fontSize:12,color:colors.muted}}>{t("Accès privé · version de travail","Aksé privé · version travay")}</div>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
      <div><h2 style={{fontSize:20,margin:"0 0 5px"}}>{t("Espace professionnel","Lespas profesionèl")}</h2><p style={{margin:0,fontSize:13,color:colors.muted}}>{t("Présentez votre activité aux Réunionnais.","Prézant out aktivité bann Rényoné.")}</p></div>
      <button type="button" onClick={()=>setOpen(!open)} aria-expanded={open} style={buttonStyle}>{open?t("Fermer","Fermé"):t("C’est par ici","Sé par isi")}</button>
    </div>
    {open && <form onSubmit={save} style={{display:"grid",gap:14}}>
      <p style={{margin:0,fontSize:13,color:colors.muted}}>{t("Brouillon privé : aucun paiement ni publication pendant les tests.","Brouyon privé : pa peyman ni piblikasyon pou le test.")}</p>
      {field("name",t("Nom de l’activité","Nom aktivité"))}
      <label style={{display:"grid",gap:6,fontWeight:700,fontSize:13}}>{t("Catégorie","Kategori")}<select value={draft.category} onChange={e=>change("category",e.target.value)} style={inputStyle} disabled={busy}>{CATEGORIES.map(([v,fr,kr])=><option key={v} value={v}>{t(fr,kr)}</option>)}</select></label>
      {field("commune",t("Commune","Kominn"),"text",100)}
      <label style={{display:"grid",gap:6,fontWeight:700,fontSize:13}}>{t("Zone couverte","Zone kouver")}<select value={draft.coverage} onChange={e=>change("coverage",e.target.value)} style={inputStyle} disabled={busy}><option value="commune">{t("Ma commune","Mon kominn")}</option><option value="island">{t("Toute La Réunion","Toute La Rényon")}</option></select></label>
      <label style={{display:"grid",gap:6,fontWeight:700,fontSize:13}}>{t("Description","Deskripsyon")}<textarea rows={5} maxLength={2000} value={draft.description} onChange={e=>change("description",e.target.value)} style={inputStyle} disabled={busy}/></label>
      {field("website_url",t("Site internet","Sit internet"),"url",500)}
      {field("social_url",t("Réseau social","Rézo sosyal"),"url",500)}
      {field("contact_email",t("Adresse e-mail professionnelle","Mail profesionèl"),"email",254)}
      {field("phone",t("Téléphone","Téléfon"),"tel",40)}
      <fieldset style={{margin:0,border:0,padding:0,display:"grid",gap:8}}><legend style={{fontWeight:700,marginBottom:8}}>{t("Formule envisagée","Formil swazir")}</legend>
        {[["monthly",t("2,99 € / mois","2,99 € / mwa")],["yearly",t("29,90 € / an","29,90 € / an")]].map(([v,label])=><label key={v} style={{display:"flex",gap:10,alignItems:"center",padding:12,border:"1px solid "+theme.border,borderRadius:10,background:draft.selected_plan===v?theme.greenSoft:theme.cardBackground}}><input type="radio" name="pro-preview-plan" value={v} checked={draft.selected_plan===v} onChange={()=>change("selected_plan",v)} disabled={busy}/>{label}</label>)}
      </fieldset>
      <button type="submit" disabled={busy} style={buttonStyle}>{busy?t("Enregistrement…","Anrezistreman…"):t("Enregistrer mon brouillon","Anrezistré mon brouyon")}</button>
      {message && <p role="status" style={{margin:0,fontSize:13}}>{message}</p>}
    </form>}
  </section>
}
