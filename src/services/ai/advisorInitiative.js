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
// Only explicit billing frequencies; unknown amounts cannot be annualised.
const monthlyFactor={monthly:1,mensuel:1,mensuelle:1,mois:1,annual:1/12,yearly:1/12,annuel:1/12,annuelle:1/12,quarterly:1/3,trimestriel:1/3,trimestrielle:1/3,weekly:52/12,hebdomadaire:52/12}
const chargeScope=/\b(?:mes charges fixes|mes abonnements|mes factures|mes depenses fixes|mon budget global|mon bann sarz fixes|out bann sarz fixes|mon bann charges|mon bann abonnements|out bann abonnements|mon bann factures|out bann factures)\b/
const chargeSpecific=/\b(?:loyer|electricite|eau|credit|pret|emprunt|assurance|mutuelle|telephone|internet|carburant|netflix|spotify|streaming)\b/
function chargeInitiative({q,a,insights,previous,kr}){
 if(!chargeScope.test(q)||chargeSpecific.test(q)||insights.dataAvailability?.recurringCharges!==true||!Array.isArray(insights.recurringCharges))return null
 const seenRows=new Set(),rows=[]
 for(const raw of insights.recurringCharges){
  if(!raw?.id||seenRows.has(String(raw.id))||raw.active===false||raw.actif===false)continue
  const label=clean(raw.nom||raw.label),n=norm(label),amount=Number(raw.montant??raw.amount),factor=monthlyFactor[norm(raw.frequency||raw.frequence)]
  if(!label||!Number.isFinite(amount)||amount<=0||!factor)continue
  seenRows.add(String(raw.id))
  // Match named services conservatively, not an arbitrary "subscription".
  const stream=n.match(/\b(netflix|disney(?: plus)?|prime video|paramount(?: plus)?|canal plus|apple tv|max streaming|crunchyroll)\b/)
  const music=n.match(/\b(spotify|deezer|apple music|youtube music|tidal|amazon music)\b/)
  if(!stream&&!music)continue
  const service=(stream||music)[0]
  rows.push({label,n,service,group:stream?"video":"music",annual:amount*factor*12})
 }
 for(const group of ["video","music"]){
  const distinct=[...new Map(rows.filter(r=>r.group===group).map(r=>[r.service,r])).values()]
  if(distinct.length<2||distinct.some(r=>a.includes(r.service)))continue
  const annual=distinct.reduce((total,r)=>total+r.annual,0),id="initiative:subscriptions:"+group+":"+distinct.map(r=>r.service).sort().join("|")
  if(annual<60||previous.has(id))continue
  return {id,title:kr?"In point pou vérifie dann out bann abonnements":"Et si vous alterniez vos abonnements ?",reason:kr?"Mi la repéré plusieurs services dann out bann sarz fixes :":"J'ai remarqué que vous payez plusieurs services :",body:distinct.map(r=>r.label).join(" · ")+". "+(kr?"Au pri enregistré, ou dépans "+money(annual)+" su in an si pri i reste pareil. Si ou servi pa tout en minm tan, ou pé alterne bann abonnements si zot conditions i permet, san renonce out programmes préférés.":"Au tarif enregistré, vous y consacrez "+money(annual)+" par an si les tarifs restent identiques. Si vous n'utilisez pas ces services en même temps, vous pourriez alterner les abonnements, lorsque leurs conditions le permettent, plutôt que de renoncer à vos programmes préférés.")}
 }
 return null
}
// Anticipate non-monthly bills without guessing due dates or available cash.
function reserveInitiative({q,a,insights,previous,kr}){
 if(!/\b(?:mes charges fixes|mes factures|mes depenses fixes|mon budget global|mon bann sarz fixes|out bann sarz fixes|mon bann factures|out bann factures)\b/.test(q)||chargeSpecific.test(q)||insights.dataAvailability?.recurringCharges!==true||!Array.isArray(insights.recurringCharges)||/\b(?:provision|provisionner|reserve mensuelle|mettre de cote|enveloppe|de kote)\b/.test(a))return null
 const periods={annual:12,yearly:12,annuel:12,annuelle:12,quarterly:3,trimestriel:3,trimestrielle:3}
 const ids=new Set(),labels=new Set(),rows=[]
 for(const raw of insights.recurringCharges){
  const label=clean(raw?.nom||raw?.label),n=norm(label),id=String(raw?.id||""),months=periods[norm(raw?.frequency||raw?.frequence)],amount=Number(raw?.montant??raw?.amount)
  if(!id||!n||ids.has(id)||labels.has(n)||raw.active===false||raw.actif===false||!months||!Number.isFinite(amount)||amount<=0||amount>1000000||a.includes(n))continue
  ids.add(id);labels.add(n)
  const reserve=Math.ceil(Math.round(amount*100)/months)/100
  rows.push({label,n,amount,months,reserve})
 }
 const chosen=rows.sort((a,b)=>b.reserve-a.reserve).slice(0,3)
 if(!chosen.length)return null
 const total=chosen.reduce((sum,r)=>sum+Math.round(r.reserve*100),0)/100
 const id="initiative:reserve:"+chosen.map(r=>r.n).sort().join("|")
 if(total<10||previous.has(id))return null
 const detail=chosen.map(r=>r.label+" : "+money(r.amount)+(kr?" tou lé "+r.months+" mwa":" tous les "+r.months+" mois")).join(" ; ")
 return {id,title:kr?"Prépar bann gros paieman a lavans":"Pour éviter les grosses factures d'un coup",reason:kr?"Mi la repéré bann sarz ki i tombe pa chaque mwa :":"Certaines de vos charges ne sont pas mensuelles :",body:detail+". "+(kr?"Si ou met environ "+money(total)+" de koté chaque mwa, ou pé réparti factures-la su l'année si montants i reste pareils. Gad kan zot i tombe ek sak ou la déjà mis de koté : si in paiement i approche, i fodra pétèt prévoir plis. Lé pa in lékonomi, inutile mette sa somme-la de koté dé fwa.":"En mettant environ "+money(total)+" de côté chaque mois, vous pourriez lisser ces factures sur l'année si les montants restent les mêmes. Regardez quand elles tombent et ce que vous avez déjà mis de côté : si une échéance approche, il faudra peut-être prévoir davantage. Ce n'est pas une économie, et inutile de réserver cette somme deux fois.")}
}
const stockScope=/\b(?:gaspillage|anti gaspi|stocks?|placards?|frigo|liste de courses|prochaines courses|avant les courses|gaspiyaz|gaspiy|restes|sak i reste)\b/
function stockInitiative({q,a,insights,previous,kr,now}){
 if(!stockScope.test(q)||insights.dataAvailability?.shoppingItems!==true||insights.shoppingHabits?.available!==true)return null
 const h=insights.shoppingHabits,today=validDay(h.end),actual=validDay(now.toISOString())
 if(!today||!actual||Math.abs(Date.parse(actual)-Date.parse(today))>86400000)return null
 const rows=(Array.isArray(h.replenishment)?h.replenishment:[]).filter(p=>{
  const label=norm(p?.label),last=validDay(p?.lastObservedAt),gap=p?.typicalGapDays,age=(Date.parse(today)-Date.parse(last))/86400000
  return label&&last&&Number(p.purchaseDays)>=4&&Number(p.purchaseVisits)>=4&&Number.isFinite(gap)&&gap>=2&&gap<=30&&Number.isFinite(age)&&age>=0&&age<=Math.min(30,gap*.75)&&age===p.daysSinceLast&&!a.includes(label)&&!previous.has("initiative:stock:"+label)&&/\b(?:yaourts?|yogourts?|salade|lait frais|pain frais|baguette|tomates?|carottes?|bananes?|fraises?|mangues?|courgettes?|champignons?|concombres?)\b/.test(label)&&!/\b(?:surgele\w*|conserve\w*|sec|seche\w*|poudre|biscuits?|gateaux?|bonbons?|arome|jouet|shampooing|croquettes|chat|chien)\b/.test(label)
 }).sort((a,b)=>a.daysSinceLast/a.typicalGapDays-b.daysSinceLast/b.typicalGapDays||b.purchaseDays-a.purchaseDays)
 const p=rows[0];if(!p)return null
 const age=p.daysSinceLast,gap=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:1}).format(p.typicalGapDays)
 return {id:"initiative:stock:"+norm(p.label),title:kr?"In ti vérification avan fé courses":"Une vérification avant vos prochaines courses",reason:kr?"Dapré fréquence out bann achats enregistrés :":"J'ai remarqué un détail dans vos tickets :",body:clean(p.label)+" — "+(kr?"Dernier achat repéré : "+validDay(p.lastObservedAt).split("-").reverse().join("/")+". Dapré out tikés, ou i rachète environ tou lé "+gap+" zour. Avan rachte, gad in kou frigo ek bann dates pou évite aste en trop. Mi koné pa sak i reste vraiment la kaz.":"Dernier achat enregistré le "+validDay(p.lastObservedAt).split("-").reverse().join("/")+". Vous en achetez généralement tous les "+gap+" jours d'après vos tickets. Avant d'en reprendre, un petit coup d'œil au frigo et aux dates peut éviter un achat de trop. Je ne sais pas ce qu'il vous reste réellement.")}
}
// Explicit monthly savings amount and goal only. No inference of affordability.
// Compare an explicit discount with an explicit extra cost; never guess fuel prices.
export function buildNetSavingsAnswer({question="",language="fr"}={}){
 const q=String(question).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[’']/g," ").replace(/\s+/g," ").trim().replace(/[.!?]+$/,"")
 if(q.length>230||/\b(?:credit|pret|impot|investir|rendement|par mois|par an|par semaine|chaque|autres frais)\b/.test(q))return null
 const amount="(\\d{1,6}(?:[,.]\\d{1,2})?)\\s*(?:€|euros?)"
 const pattern=new RegExp("^(?:si )?(?:j economise|je gagne|je fais une economie de|mi ekonomiz|mi gagne) "+amount+" (?:mais|et) (?:que )?(?:je depense|je paie|je paye|le trajet coute|le detour coute|la livraison coute|mi depans|mi paye|trajet i kout) "+amount+"(?: (?:en essence|en carburant|de carburant|de frais|pour le trajet|en livraison|de livraison|en transport|pou trajet|en frais de trajet))?(?:[,;]?(?: est ce rentable| ca vaut le coup| combien j economise vraiment| combien mi gagne vraiment| est ce que ca vaut le coup))?$")
 const m=q.match(pattern);if(!m)return null
 const cents=v=>Math.round(Number(v.replace(",","."))*100),saving=cents(m[1]),cost=cents(m[2]),net=saving-cost
 if(saving<=0||cost<0)return null
 const kr=["kr","kreol","cr"].includes(language)
 const answer=net>0?(kr?"Oui, si nana poin lezot frais, ou gagne vraiment "+money(net/100)+". Ou économise "+money(saving/100)+", mé ou dépans "+money(cost/100)+" pou sa. Si i fo fé in détour, regarde si sa vaut out tan osi.":"Il vous reste "+money(net/100)+" d’économie : "+money(saving/100)+" gagnés, moins "+money(cost/100)+" de frais. Si vous devez faire un détour, voyez aussi si cela vaut votre temps. Et s’il y a d’autres frais, pensez à les déduire."):net===0?(kr?"Finalement, ou gagne rien : bann frais i prend tout sak ou té économise.":"Au final, vous n'économisez rien : les frais absorbent toute la remise."):(kr?"Finalement, ou dépans "+money(-net/100)+" de plis. Si ou fé sa zis pou économise, lé pa intéressant.":"Au final, vous dépensez "+money(-net/100)+" de plus. Si votre seul objectif est de faire des économies, cela ne vaut pas le coup.")
 return {answer,source:"local_net_savings",mode:"budget_depenses",language:kr?"kreol":"fr"}
}

export function buildSavingsGoalInitiative({question="",answer="",language="fr"}={}){
 const q=String(question).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[’']/g," ").replace(/\s+/g," ").trim().replace(/[.!?]+$/,"")
 if(excluded.test(norm(q))||/\b(?:credit|pret|placement|rendement|interet|investir|dette|urgence|loyer|facture)\b/.test(norm(q)))return null
 const m=q.match(/^(?:je peux economiser|je mets de cote|je peux mettre de cote|mi pe mette de kote|mi pe met de kote) (\d{1,6}(?:[,.]\d{1,2})?)\s*(?:€|euros?) (?:par mois|par mwa|chaque mois|chaque mwa) (?:pour atteindre|pour avoir|pour economiser|pou arrive a|pou nana) (\d{1,7}(?:[,.]\d{1,2})?)\s*(?:€|euros?)$/)
 if(!m)return null
 const monthly=Math.round(Number(m[1].replace(",","."))*100),goal=Math.round(Number(m[2].replace(",","."))*100)
 if(monthly<=0||goal<=0||monthly>=goal)return null
 const months=Math.ceil(goal/monthly)
 if(months>600)return null
 const kr=["kr","kreol","cr"].includes(language)
 return {answer:kr?"Si ou met "+money(monthly/100)+" de koté chaque mwa, ou pé arrive à "+money(goal/100)+" dann "+months+" mwa, en partant de zéro, san intérêts ni frais. Ou pé gard in réserve séparée pou bann imprévus, ek ajuste montant si out dépans indispensables i monte.":"En mettant "+money(monthly/100)+" de côté chaque mois, vous atteindriez "+money(goal/100)+" en "+months+" mois, en partant de zéro, sans intérêts ni frais. Vous pouvez garder une réserve distincte pour les imprévus et ajuster le montant si vos dépenses indispensables augmentent.",source:"local_savings_goal",mode:"budget_depenses",language:kr?"kreol":"fr"}
}
export function selectAdvisorInitiative({question="",answer="",insights={},history=[],language="fr",mode="general",unavailable=false,now=new Date()}={}){
 const q=norm(question),a=norm(answer),kr=["kr","kreol","cr"].includes(language)
 if(unavailable||!["general","budget_depenses"].includes(mode)||(!scope.test(q)&&!chargeScope.test(q))||(!intent.test(q)&&!stockScope.test(q))||excluded.test(q)||!a||/\b(?:aucune donnee|aucun ticket|pas assez|ne peux pas|indisponible|mi pe pa|mi nana pa)\b/.test(a)||(String(question).match(/\?/g)||[]).length>1)return null
 const recent=Array.isArray(history)?history:[]
 // Do not add a suggestion to consecutive answers, even if a different idea exists.
 if(recent.slice(0,2).some(x=>x?.contextualDiscovery))return null
 const previous=new Set(recent.slice(0,20).map(x=>x?.discoveryId).filter(Boolean))
 const charge=chargeInitiative({q,a,insights,previous,kr})
 if(charge)return charge
 const reserve=reserveInitiative({q,a,insights,previous,kr})
 if(reserve)return reserve
 if(!scope.test(q)||narrow.test(q))return null
 if(stockScope.test(q))return stockInitiative({q,a,insights,previous,kr,now})
 const h=insights.shoppingHabits
 if(h?.available!==true||insights.dataAvailability?.shoppingItems!==true||insights.savings?.hasReliableComparison!==true||!Array.isArray(insights.savings.suggestions))return null
 const today=validDay(h.end),actual=validDay(now.toISOString())
 if(!today||!actual||Math.abs(Date.parse(actual)-Date.parse(today))>86400000)return null
 const cutoff=new Date(Date.parse(today)-30*86400000).toISOString().slice(0,10)
 const products=[...(Array.isArray(h.products)?h.products:[]),...(Array.isArray(h.recentProducts)?h.recentProducts:[])].filter(p=>p?.label&&Number(p.purchaseDays)>=2&&Number(p.purchaseVisits)>=2)
 const candidates=insights.savings.suggestions.filter(c=>{
   const label=norm(c.product),ref=validDay(c.referenceDate),alt=validDay(c.lastObservedAt)
   return c.wording==="historical_observation"&&label&&products.some(p=>norm(p.label)===label)&&!a.includes(label)&&!previous.has("initiative:price:"+label)&&ref&&alt&&ref>=cutoff&&ref<=today&&alt>=cutoff&&alt<=ref&&norm(c.referenceStore)&&norm(c.bestStore)&&norm(c.referenceStore)!==norm(c.bestStore)&&Number(c.comparedStoresCount)>=2&&Number.isFinite(c.referencePrice)&&Number.isFinite(c.alternativePrice)&&c.referencePrice>c.alternativePrice&&c.alternativePrice>0&&Number.isFinite(c.potentialSaving)&&c.potentialSaving>=0.5&&(!c.normalizedComparison||["€/kg","€/L","€/unité"].includes(c.unitLabel))
 }).sort((a,b)=>b.potentialSaving-a.potentialSaving)
 const c=candidates[0];if(!c)return null
 const unit=c.normalizedComparison?c.unitLabel.replace(/^€/,""):""
 const dates=v=>validDay(v).split("-").reverse().join("/")
 const body=clean(c.product)+" : "+money(c.referencePrice)+unit+" ("+clean(c.referenceStore)+", "+dates(c.referenceDate)+") ; "+money(c.alternativePrice)+unit+" ("+clean(c.bestStore)+", "+dates(c.lastObservedAt)+"). "+(kr?"Pou minm quantité que out achat, ou pé gagne "+money(c.potentialSaving)+" de différence. Si ou passe déjà dann magasin-la, sa pé vaut le coup. Vérifie kan minm pri zordi ek frais trajet.":"Pour la même quantité que lors de votre achat, cela pourrait faire "+money(c.potentialSaving)+" de différence. Si vous passez déjà dans ce magasin, ça peut valoir le coup. Vérifiez quand même le prix actuel et les éventuels frais de trajet.")
 return {id:"initiative:price:"+norm(c.product),title:kr?"In lot piste pou paye moins cher":"Une autre économie à vérifier",reason:kr?"Mi la repéré sa dann out bann tikés :":"J’ai aussi repéré cette différence dans vos tickets :",body}
}
