// One additional, evidence-based opportunity in a relevant conversation.
const norm=v=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim()
const money=v=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(v)
const clean=v=>String(v||"").replace(/[<>*_`\r\n]/g," ").trim().slice(0,100)
const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(v)?v.slice(0,10):""
const validDay=v=>{const d=date(v);return d&&Number.isFinite(Date.parse(d))&&new Date(Date.parse(d)).toISOString().slice(0,10)===d?d:""}
const scope=/\b(?:mes courses|mes achats|mes tickets|mon budget alimentaire|mon budget courses|mes depenses alimentaires|mon bann achats|out bann achats|mon bann courses|out bann courses|mon bidze manze)\b/
const intent=/\b(?:economis\w*|economies?|reduire|moins cher|optimis\w*|analyse\w*|ekonomiz\w*|lekonomi\w*|l ekonomie|baisse\w*|depans moins|paye moins cher|gagne larzan)\b/
const excluded=/\b(?:sans|sauf|ne veux pas|ne souhaite pas|je prefere garder|je tiens a|pas de|pa envie|mi ve pa|mi veu pa|mi prefere garde|pa besoin|allerg\w*|intoler\w*|regime|diabete|urgence|caf|rsa|ccas|aide alimentaire|fiction|invente|imagine|hypothetique|aujourd hui|prix du jour|et aussi|puis|et comment|et combien)\b/
const narrow=/\b(?:lait|cafe|lessive|riz|pates|oeufs|pain|biscuits|gateaux|chocolat|alcool|biere|vin|soda|thon|viande|poulet|poisson|fruits|legumes|yaourt|fromage|carburant|assurance|loyer|electricite|eau|credit|telephone|abonnement)\b/
export function selectAdvisorInitiative({question="",answer="",insights={},history=[],language="fr",mode="general",unavailable=false,now=new Date()}={}){
 const q=norm(question),a=norm(answer),kr=["kr","kreol","cr"].includes(language)
 if(unavailable||!["general","budget_depenses"].includes(mode)||!scope.test(q)||!intent.test(q)||excluded.test(q)||narrow.test(q)||!a||/\b(?:aucune donnee|aucun ticket|pas assez|ne peux pas|indisponible|mi pe pa|mi nana pa)\b/.test(a)||(String(question).match(/\?/g)||[]).length>1)return null
 const recent=Array.isArray(history)?history:[]
 // Do not add a suggestion to consecutive answers, even if a different idea exists.
 if(recent.slice(0,2).some(x=>x?.contextualDiscovery))return null
 const previous=new Set(recent.slice(0,20).map(x=>x?.discoveryId).filter(Boolean))
 const h=insights.shoppingHabits
 if(h?.available!==true||insights.dataAvailability?.shoppingItems!==true||insights.savings?.hasReliableComparison!==true||!Array.isArray(insights.savings.suggestions))return null
 const today=validDay(h.end)||validDay(now.toISOString())
 if(!today)return null
 const cutoff=new Date(Date.parse(today)-30*86400000).toISOString().slice(0,10)
 const products=[...(Array.isArray(h.products)?h.products:[]),...(Array.isArray(h.recentProducts)?h.recentProducts:[])].filter(p=>p?.label&&Number(p.purchaseDays)>=2&&Number(p.purchaseVisits)>=2)
 const candidates=insights.savings.suggestions.filter(c=>{
   const label=norm(c.product),ref=validDay(c.referenceDate),alt=validDay(c.lastObservedAt)
   return c.wording==="historical_observation"&&label&&products.some(p=>norm(p.label)===label)&&!a.includes(label)&&!previous.has("initiative:price:"+label)&&ref&&alt&&ref>=cutoff&&ref<=today&&alt>=cutoff&&alt<=ref&&norm(c.referenceStore)&&norm(c.bestStore)&&norm(c.referenceStore)!==norm(c.bestStore)&&Number(c.comparedStoresCount)>=2&&Number.isFinite(c.referencePrice)&&Number.isFinite(c.alternativePrice)&&c.referencePrice>c.alternativePrice&&c.alternativePrice>0&&Number.isFinite(c.potentialSaving)&&c.potentialSaving>=0.5&&(!c.normalizedComparison||["€/kg","€/L","€/unité"].includes(c.unitLabel))
 }).sort((a,b)=>b.potentialSaving-a.potentialSaving)
 const c=candidates[0];if(!c)return null
 const unit=c.normalizedComparison?" "+c.unitLabel:""
 const dates=v=>validDay(v).split("-").reverse().join("/")
 const body=clean(c.product)+" : "+money(c.referencePrice)+unit+" ("+clean(c.referenceStore)+", "+dates(c.referenceDate)+") ; "+money(c.alternativePrice)+unit+" ("+clean(c.bestStore)+", "+dates(c.lastObservedAt)+"). "+(kr?"Pou minm quantité référence, différence possible "+money(c.potentialSaving)+". Vérifie pri zordi ek frais trajet avan sanz magasin.":"Pour la quantité de référence, l’écart potentiel est de "+money(c.potentialSaving)+". Vérifiez le prix actuel et les frais de déplacement avant de changer de magasin.")
 return {id:"initiative:price:"+norm(c.product),title:kr?"In lot piste pou paye moins cher":"Une autre économie à vérifier",reason:kr?"Mi la repéré sa dann out bann tikés :":"J’ai aussi repéré cette différence dans vos tickets :",body}
}
