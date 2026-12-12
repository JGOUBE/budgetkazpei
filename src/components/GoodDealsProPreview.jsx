import { useEffect, useState } from "react"
import { supabase } from "../services/supabase"

const TABLE = "good_deal_pro_preview"
const FIELDS = "owner_id,name,category,commune,coverage,description,website_url,social_url,contact_email,phone,selected_plan,moderation_hidden,moderation_reason,payment_state,payment_provider,paid_until"
const BUCKET = "good-deal-pro-preview-media"
const SLOTS = [["logo","Logo","Logo"],["photo-1","Photo 1","Foto 1"],["photo-2","Photo 2","Foto 2"],["photo-3","Photo 3","Foto 3"]]
async function toWebP(file) {
  if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 15*1024*1024) throw Error("invalid_image")
  const url=URL.createObjectURL(file)
  try {
    const img=new Image()
    await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url})
    if(!img.naturalWidth || !img.naturalHeight || img.naturalWidth*img.naturalHeight>50000000) throw Error("invalid_image")
    const scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight))
    const canvas=document.createElement("canvas")
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale))
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale))
    canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height)
    for(const quality of [.84,.65,.45]) {
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",quality))
      if(blob?.type==="image/webp" && blob.size<=1048576) return blob
    }
    throw Error("invalid_image")
  } finally {URL.revokeObjectURL(url)}
}
const CATEGORIES = [["local","Commerce local","Komers lokal"],["food","Restauration","Manzé"],["home","Maison et services","Kaz ek servis"],["transport","Transport","Transport"],["leisure","Loisirs et famille","Sorti ek famiy"]]

export default function GoodDealsProPreview({ userId, isKreol, colors, theme, fallback = null }) {
  const [draft,setDraft] = useState(null)
  const [open,setOpen] = useState(false)
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState("")
  const [checkoutReady,setCheckoutReady]=useState(false)
  const [admin,setAdmin]=useState(false)
  const [reviewNote,setReviewNote]=useState("")
  const [showPreview,setShowPreview]=useState(false)
  const [media,setMedia] = useState({})
  const [mediaBusy,setMediaBusy] = useState(false)
  const [mediaMessage,setMediaMessage] = useState("")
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
  const allowed = !!userId && draft?.owner_id === userId
  useEffect(()=>{
    if(!allowed || !open) return
    let current=true
    async function refresh(){
      try {
        const {data,error}=await supabase.storage.from(BUCKET).list(userId)
        if(error) throw error
        const files=new Set(data.map(f=>f.name))
        const entries=await Promise.all(SLOTS.filter(([slot])=>files.has(slot+".webp")).map(async ([slot])=>{
          const {data,error}=await supabase.storage.from(BUCKET).createSignedUrl(userId+"/"+slot+".webp",300)
          if(error) throw error
          return [slot,data.signedUrl]
        }))
        if(current) setMedia(Object.fromEntries(entries))
      }catch{if(current) setMediaMessage(t("Impossible de charger les photos.","Pa réussi sarz bann foto."))}
    }
    refresh()
    const timer=setInterval(refresh,240000)
    return ()=>{current=false;clearInterval(timer)}
  },[allowed,open,userId,isKreol])
  useEffect(()=>{let current=true;if(allowed) supabase.rpc("good_deals_is_admin").then(({data,error})=>{if(current)setAdmin(!error&&data===true)}).catch(()=>{if(current)setAdmin(false)});return ()=>{current=false}},[allowed,userId])
  useEffect(()=>{let current=true;if(allowed&&open) supabase.rpc("good_deal_pro_checkout_status").then(({data,error})=>{if(current)setCheckoutReady(!error&&data===true)}).catch(()=>{if(current)setCheckoutReady(false)});return ()=>{current=false}},[allowed,open,userId])
  if(!allowed) return fallback
  const locked=false
  const paid=draft.payment_state==="active"&&Date.parse(draft.paid_until)>Date.now()
  const playContext=typeof window.getDigitalGoodsService==="function"||document.referrer.startsWith("android-app://")
  const statusLabel=draft.moderation_hidden?t("Fiche masquée","Fis kasiet"):paid?t("Abonnement actif","Abonman aktif"):t("Brouillon privé","Brouyon privé")
  async function refreshPayment(){
    if(busy||mediaBusy)return
    setBusy(true);setMessage("")
    try{const r=await supabase.functions.invoke("budgetkazpei-pro-stripe",{body:{action:"status"}});if(r.error||!r.data?.success)throw Error();const {data,error}=await supabase.from(TABLE).select(FIELDS).eq("owner_id",userId).single();if(error||!data)throw Error();setDraft(data);setMessage(t("Statut de l’abonnement actualisé.","Stati abonman lé azour."))}catch{setMessage(t("Impossible de vérifier le paiement pour le moment.","Pa réussi vérifi peyman pou le moman."))}finally{setBusy(false)}
  }
  async function moderate(hidden) {
    if(!admin||busy||mediaBusy)return
    if(hidden&&reviewNote.trim().length<3){setMessage(t("Indiquez le motif du masquage.","Mèt lo motif pou kasiet."));return}
    setBusy(true);setMessage("")
    try {
      const {data,error}=await supabase.rpc("moderate_good_deal_pro_preview",{p_hidden:hidden,p_reason:hidden?reviewNote.trim():""})
      if(error||!data)throw Error()
      setDraft(d=>({...d,moderation_hidden:hidden,moderation_reason:hidden?reviewNote.trim():""}));setReviewNote("");setMessage(t("Statut mis à jour en test.","Stati lé azour an test."))
    } catch {setMessage(t("Impossible de modifier la visibilité.","Pa réussi modifi vizibilité."))}
    finally{setBusy(false)}
  }
  async function editMedia(slot,file,remove=false) {
    if(mediaBusy || busy || locked) return
    setMediaBusy(true);setMediaMessage("")
    const path=userId+"/"+slot+".webp"
    try {
      if(remove) {
        const {error}=await supabase.storage.from(BUCKET).remove([path])
        if(error) throw error
        setMedia(old=>{const next={...old};delete next[slot];return next})
      } else {
        const blob=await toWebP(file)
        const {error}=await supabase.storage.from(BUCKET).upload(path,blob,{contentType:"image/webp",upsert:true,cacheControl:"0"})
        if(error) throw error
        const result=await supabase.storage.from(BUCKET).createSignedUrl(path,300)
        if(result.error) throw result.error
        setMedia(old=>({...old,[slot]:result.data.signedUrl}))
      }
      setMediaMessage(t("Photos mises à jour.","Bann foto lé azour."))
    } catch {setMediaMessage(t("Impossible de modifier la photo. Choisissez un JPEG, PNG ou WebP de moins de 15 Mo.","Pa réussi modifi foto. Swazi in JPEG, PNG ou WebP mwins 15 Mo."))}
    finally {setMediaBusy(false)}
  }
  const change = (field,value) => {setDraft(d=>({...d,[field]:value}));setMessage("")}
  async function save(e) {
    e.preventDefault()
    if(busy || mediaBusy || locked) return
    const submit=e.nativeEvent.submitter?.value==="continue"
    if(submit && (draft.name.trim().length<2 || draft.commune.trim().length<2 || draft.description.trim().length<20 || (!draft.contact_email.trim() && !draft.phone.trim()))) {
      setMessage(t("Renseignez le nom, la commune, une description d’au moins 20 caractères et un contact.","Mèt lo nom, kominn, in deskripsyon 20 karaktèr minimum ek in kontak."));return
    }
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
      const payload = Object.fromEntries(FIELDS.split(",").filter(k=>!["owner_id","moderation_hidden","moderation_reason","payment_state","payment_provider","paid_until"].includes(k)).map(k=>[k,draft[k]]))
      const {data,error} = await supabase.from(TABLE).update(payload).eq("owner_id",userId).select(FIELDS).single()
      if(error || data?.owner_id!==userId) throw Error()
      setDraft(data);
      if(!submit){setMessage(t("Brouillon enregistré.","Brouyon anrezistré."));return}
      if(playContext){setMessage(t("Le paiement Google Play est en préparation.","Peyman Google Play lé an préparasyon."));return}
      if(!checkoutReady){setMessage(t("Fiche enregistrée. Le paiement reste fermé pendant les tests.","Fis anrezistré. Peyman i res fermé pandan test."));return}
      try{const result=await supabase.functions.invoke("budgetkazpei-pro-stripe",{body:{action:"checkout"}});const url=result.data?.url;if(result.error||!result.data?.success||typeof url!=="string"||!url.startsWith("https://checkout.stripe.com/"))throw Error();window.location.assign(url)}catch{setMessage(t("Fiche enregistrée. Impossible d’ouvrir le paiement pour le moment.","Fis anrezistré. Pa réussi ouv peyman pou le moman."))}
    } catch {setMessage(t("Enregistrement impossible. Vérifiez votre connexion et votre accès.","Pa réussi anrezistré. Vérifi out koneksyon."))}
    finally {setBusy(false)}
  }
  const inputStyle = {width:"100%",boxSizing:"border-box",minHeight:44,border:"1px solid "+theme.border,borderRadius:10,padding:"10px 12px",font:"inherit",background:theme.cardBackground,color:colors.text}
  const selectStyle = {...inputStyle,appearance:"none",paddingRight:44}
  const selectWrap = {position:"relative",display:"block",minWidth:0}
  const arrow = <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{position:"absolute",right:16,top:"50%",transform:"translateY(-50%)",pointerEvents:"none"}}><path d="m6 9 6 6 6-6"/></svg>
  const buttonStyle = {minHeight:44,padding:"10px 16px",border:"1px solid "+theme.border,borderRadius:12,background:theme.greenSoft,color:colors.text,font:"inherit",fontWeight:800,cursor:"pointer"}
  const field = (key,label,type="text",maxLength=120) => <label style={{display:"grid",gap:6,fontWeight:700,fontSize:13}}>{label}<input type={type} maxLength={maxLength} value={draft[key]} onChange={e=>change(key,e.target.value)} style={inputStyle} disabled={busy}/></label>
  return <section style={{background:theme.cardBackground,border:"1px solid "+theme.border,borderRadius:18,padding:18,color:colors.text,display:"grid",gap:12}}>
    <div style={{fontSize:12,color:colors.muted}}>{t("Accès privé · version de travail","Aksé privé · version travay")}</div>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
      <div><h2 style={{fontSize:20,margin:"0 0 5px"}}>{t("Espace professionnel","Lespas profesionèl")}</h2><p style={{margin:0,fontSize:13,color:colors.muted}}>{t("Présentez votre activité aux Réunionnais.","Prézant out aktivité bann Rényoné.")}</p></div>
      <button type="button" onClick={()=>setOpen(!open)} aria-expanded={open} style={buttonStyle}>{open?t("Fermer","Fermé"):t("C’est par ici","Sé par isi")}</button>
    </div>
    {open && <><div style={{display:"grid",gap:10}}><strong>{statusLabel}</strong>{paid&&<small>{t("Abonnement valable jusqu’au","Abonman i fini le")} {new Date(draft.paid_until).toLocaleDateString("fr-FR",{timeZone:"Indian/Reunion"})}</small>}{!playContext&&(checkoutReady||draft.payment_provider==="stripe")&&<button type="button" disabled={busy||mediaBusy} style={buttonStyle} onClick={refreshPayment}>{t("Actualiser mon abonnement","Mèt mon abonman azour")}</button>}{draft.moderation_reason&&<p style={{margin:0,whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{draft.moderation_reason}</p>}<button type="button" style={buttonStyle} onClick={()=>setShowPreview(v=>!v)}>{showPreview?t("Masquer l’aperçu","Kasiet lapèrsi"):t("Voir ma fiche","War mon fis")}</button>{showPreview&&<article style={{display:"grid",gap:10,padding:14,border:"1px solid "+theme.border,borderRadius:12}}><small>{t("Aperçu privé · non publié","Lapèrsi privé · pa publié")}</small>{media.logo&&<img src={media.logo} alt="Logo" style={{width:80,height:80,objectFit:"contain"}}/>}<h3 style={{margin:0,overflowWrap:"anywhere"}}>{draft.name||t("Nom de votre activité","Nom out aktivité")}</h3><span>{CATEGORIES.find(c=>c[0]===draft.category)?.[isKreol?2:1]} · {draft.coverage==="island"?t("Toute La Réunion","Toute La Rényon"):draft.commune}</span><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",margin:0}}>{draft.description}</p><div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{SLOTS.slice(1).map(([slot,fr,kr])=>media[slot]&&<img key={slot} src={media[slot]} alt={t(fr,kr)} style={{width:100,height:90,objectFit:"contain"}}/>)}</div>{[draft.contact_email,draft.phone,draft.website_url,draft.social_url].filter(Boolean).map((value,i)=><div key={i} style={{overflowWrap:"anywhere",fontSize:13}}>{value}</div>)}</article>}{admin&&<section style={{display:"grid",gap:8,border:"1px solid "+theme.border,padding:12,borderRadius:12}}><strong>{t("Modération · test privé","Moderasyon · test privé")}</strong><label>{t("Motif du masquage","Motif pou kasiet")}<textarea value={reviewNote} onChange={e=>setReviewNote(e.target.value)} maxLength={1000} style={inputStyle} disabled={busy}/></label>{draft.moderation_hidden?<button type="button" style={buttonStyle} disabled={busy} onClick={()=>moderate(false)}>{t("Rétablir la visibilité (test)","Remèt vizibilité (test)")}</button>:<button type="button" style={buttonStyle} disabled={busy} onClick={()=>moderate(true)}>{t("Masquer la fiche (test)","Kasiet lo fis (test)")}</button>}</section>}</div><form onSubmit={save} style={{display:"grid",gap:14}}>
      <p style={{margin:0,fontSize:13,color:colors.muted}}>{t("Brouillon privé : aucun paiement ni publication pendant les tests.","Brouyon privé : pa peyman ni piblikasyon pou le test.")}</p>
      <fieldset disabled={locked||busy||mediaBusy} style={{display:"grid",gap:14,border:0,padding:0,margin:0,minWidth:0}}>
      {field("name",t("Nom de l’activité","Nom aktivité"))}
      <label style={{display:"grid",gap:6,fontWeight:700,fontSize:13}}>{t("Catégorie","Kategori")}<span style={selectWrap}><select value={draft.category} onChange={e=>change("category",e.target.value)} style={selectStyle} disabled={busy}>{CATEGORIES.map(([v,fr,kr])=><option key={v} value={v}>{t(fr,kr)}</option>)}</select>{arrow}</span></label>
      {field("commune",t("Commune","Kominn"),"text",100)}
      <label style={{display:"grid",gap:6,fontWeight:700,fontSize:13}}>{t("Zone couverte","Zone kouver")}<span style={selectWrap}><select value={draft.coverage} onChange={e=>change("coverage",e.target.value)} style={selectStyle} disabled={busy}><option value="commune">{t("Ma commune","Mon kominn")}</option><option value="island">{t("Toute La Réunion","Toute La Rényon")}</option></select>{arrow}</span></label>
      <label style={{display:"grid",gap:6,fontWeight:700,fontSize:13}}>{t("Description","Deskripsyon")}<textarea rows={5} maxLength={2000} value={draft.description} onChange={e=>change("description",e.target.value)} style={inputStyle} disabled={busy}/></label>
      {field("website_url",t("Site internet","Sit internet"),"url",500)}
      {field("social_url",t("Réseau social","Rézo sosyal"),"url",500)}
      {field("contact_email",t("Adresse e-mail professionnelle","Mail profesionèl"),"email",254)}
      {field("phone",t("Téléphone","Téléfon"),"tel",40)}
      <div style={{display:"grid",gap:10}}><h3 style={{margin:0,fontSize:16}}>{t("Logo et photos","Logo ek bann foto")}</h3><p style={{margin:0,fontSize:12,color:colors.muted}}>{t("Ajoutez un logo et jusqu’à trois photos. Elles restent privées et sont enregistrées immédiatement.","Azout in logo ek ziska trwa foto. Bann foto i res privé ek i anrezistre toutswit.")}</p><div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:10}}>{SLOTS.map(([slot,fr,kr])=><div key={slot} style={{display:"grid",gap:6,minWidth:0}}><strong style={{fontSize:13}}>{t(fr,kr)}</strong>{media[slot] && <img src={media[slot]} alt={t(fr,kr)} style={{width:"100%",height:100,objectFit:"contain"}}/>}<label style={{...buttonStyle,position:"relative",minHeight:54,fontSize:13,textAlign:"center",display:"flex",gap:6,alignItems:"center",justifyContent:"center",cursor:mediaBusy||busy?"default":"pointer"}}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/></svg>{media[slot]?t("Remplacer","Ranplasé"):t("Ajouter","Azouté")}<input type="file" accept="image/jpeg,image/png,image/webp" aria-label={t(fr,kr)} disabled={mediaBusy||busy} style={{position:"absolute",inset:0,width:"100%",height:"100%",opacity:0,cursor:"pointer"}} onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file) editMedia(slot,file)}}/></label>{media[slot]&&<button type="button" disabled={mediaBusy||busy} style={{...buttonStyle,background:theme.cardBackground,fontSize:12}} onClick={()=>editMedia(slot,null,true)}>{t("Supprimer","Suprimé")}</button>}</div>)}</div>{mediaMessage&&<p role="status" style={{margin:0,fontSize:12}}>{mediaMessage}</p>}</div>
      <p style={{margin:0,fontSize:13,color:colors.muted}}>{t("Après confirmation du paiement, votre fiche sera visible sans validation préalable. Une publication non conforme pourra être masquée avec un motif.","Kan peyman lé konfirmé, out fis sera vizib san validasyon avan. In piblikasyon i respekt pa bann règ i pé èt kasiet ek in motif.")}</p>
      <fieldset style={{margin:0,border:0,padding:0,display:"grid",gap:8}}><legend style={{fontWeight:700,marginBottom:8}}>{t("Formule envisagée","Formil swazir")}</legend>
        {[["monthly",t("2,99 € / mois","2,99 € / mwa")],["yearly",t("29,90 € / an","29,90 € / an")]].map(([v,label])=><label key={v} style={{display:"flex",gap:10,alignItems:"center",padding:12,border:"1px solid "+theme.border,borderRadius:10,background:draft.selected_plan===v?theme.greenSoft:theme.cardBackground}}><input type="radio" name="pro-preview-plan" value={v} checked={draft.selected_plan===v} onChange={()=>change("selected_plan",v)} disabled={busy}/>{label}</label>)}
      </fieldset>
      <button type="submit" value="draft" disabled={busy||mediaBusy} style={buttonStyle}>{busy?t("Enregistrement…","Anrezistreman…"):t("Enregistrer mon brouillon","Anrezistré mon brouyon")}</button>
      <button type="submit" value="continue" disabled={busy||mediaBusy||paid||!checkoutReady||playContext||draft.moderation_hidden} style={buttonStyle}>{checkoutReady&&!playContext?t("Continuer vers le paiement","Kontinyé ver peyman"):t("Paiement en préparation","Peyman an préparasyon")}</button>
      </fieldset>
    </form>{message && <p role="status" style={{margin:0,fontSize:13}}>{message}</p>}</>}
  </section>
}
