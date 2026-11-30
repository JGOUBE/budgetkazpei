import { useState, useMemo } from "react"
import { Lightbulb, Bookmark, ArrowLeft, ChevronRight } from "lucide-react"
import { ADVISOR_DISCOVERIES, DISCOVERY_CATEGORIES, selectDiscovery } from "../../services/ai/advisorDiscoveries.js"

const keyFor=id=>"bkp-discovery-preferences-v1:"+id
function read(id){
 try{const x=JSON.parse(localStorage.getItem(keyFor(id))||"{}");return {saved:Array.isArray(x.saved)?x.saved:[],seen:Array.isArray(x.seen)?x.seen:[],day:x.day||"",dailyId:x.dailyId||""}}catch{return {saved:[],seen:[],day:"",dailyId:""}}
}
export default function AdvisorDiscoveries({userId,isKreol,open,onClose,onOpen,hasHistory,focusId,standalone=false,premium=true,returnToAdvisor=false,onDiscover}){
 const [state,setState]=useState(()=>read(userId))
 const [category,setCategory]=useState("all")
 const [query,setQuery]=useState("")
 const [limit,setLimit]=useState(12)
 const day=new Intl.DateTimeFormat("en-CA",{timeZone:"Indian/Reunion",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())
 const daily=useMemo(()=>state.day===day?ADVISOR_DISCOVERIES.find(t=>t.id===state.dailyId):selectDiscovery({day,seen:state.seen}),[day,state.day,state.dailyId,state.seen])
 const update=fn=>setState(old=>{const next=fn(old);try{localStorage.setItem(keyFor(userId),JSON.stringify(next))}catch{}return next})
 const mark=tip=>{if(tip)update(old=>({...old,day,dailyId:tip.id,seen:[...new Set([...old.seen,tip.id])]}))}
 const toggle=tip=>update(old=>({...old,saved:old.saved.includes(tip.id)?old.saved.filter(id=>id!==tip.id):[...old.saved,tip.id]}))
 const tr=(fr,kr)=>isKreol?kr:fr
 const name=t=>isKreol?t.titleKr:t.title
 const body=t=>isKreol?t.bodyKr:t.body
 const rows=ADVISOR_DISCOVERIES.filter(t=>(category==="all"||category==="saved"&&state.saved.includes(t.id)||category===t.category)&&(!query||[t.title,t.body,t.titleKr,t.bodyKr,t.keywords].join(" ").toLowerCase().includes(query.trim().toLowerCase()))).sort((a,b)=>Number(b.id===focusId)-Number(a.id===focusId)).filter(t=>premium||t.id===focusId)
 if(!open)return hasHistory||!daily?null:<button type="button" className="bkp-discovery-daily" onClick={()=>{mark(daily);onOpen()}}><Lightbulb size={20} aria-hidden="true"/><span><strong>{tr("Le saviez-vous ?","Ou té koné ?")}</strong><b>{name(daily)}</b><span>{body(daily)}</span></span><ChevronRight size={16} aria-hidden="true"/></button>
 return <section className="bkp-discovery-library" aria-label={tr("Le saviez-vous ?","Ou té koné ?")}>
 <header><button type="button" onClick={onClose}><ArrowLeft size={18}/>{standalone&&!returnToAdvisor?tr("Retour à l’accueil","Retour akèy"):tr("Retour au Conseiller","Retour Konseyé")}</button><h3><Lightbulb size={22}/>{tr("Le saviez-vous ?","Ou té koné ?")}</h3><p>{tr("Des découvertes pour mieux consommer.","Bann découvertes pou mié consommer.")}</p></header>
 {premium&&<><label>{tr("Rechercher une connaissance","Rod in connaissance")}<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setLimit(12)}}/></label>
 <label>{tr("Catégorie","Catégorie")}<select value={category} onChange={e=>{setCategory(e.target.value);setLimit(12)}}><option value="all">{tr("Toutes les catégories","Tout catégories")}</option><option value="saved">{tr("Mes favoris","Mon favoris")}</option>{DISCOVERY_CATEGORIES.map(c=><option key={c.id} value={c.id}>{isKreol?c.kr:c.fr}</option>)}</select></label></>}
 <div className="bkp-discovery-list">{rows.slice(0,limit).map(t=><article key={t.id}><div><small>{tr(DISCOVERY_CATEGORIES.find(c=>c.id===t.category)?.fr,DISCOVERY_CATEGORIES.find(c=>c.id===t.category)?.kr)}</small>{premium&&<button type="button" aria-pressed={state.saved.includes(t.id)} aria-label={tr("Favori : ","Favori : ")+name(t)} onClick={()=>toggle(t)}><Bookmark size={18} fill={state.saved.includes(t.id)?"currentColor":"none"}/></button>}</div><h4>{name(t)}</h4><p>{body(t)}</p></article>)}</div>
 {!premium&&<article className="bkp-discovery-upgrade"><p>{tr("Retrouvez toutes les découvertes, les catégories et vos favoris avec Premium.","Retrouv tout découvertes, catégories ek favoris ek Premium.")}</p><button type="button" onClick={onDiscover}>{tr("Découvrir Premium","Dékouv Premium")}</button></article>}
 {!rows.length&&<p>{tr("Aucune connaissance dans cette sélection.","Poin connaissance dann sélection-la.")}</p>}
 {rows.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+12)}>{tr("Afficher la suite","War la suite")}</button>}
 </section>
}
