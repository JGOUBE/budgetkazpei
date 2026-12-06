// Explicit conversational preferences, limited to the current budget thread.
// No permanent profile changes, provider requests or extra database queries.
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim()
const money=n=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(n)
const groups={
  food:"depenses alimentaires|budget alimentaire|budget courses|courses|alimentation|repas|manze|depans alimentaires",
  telecom:"forfaits?(?: mobiles?| telephoniques?)?|telephone|telephonie|internet|fibre|mobile",
  insurance:"assurances?|assurance auto|assurance habitation",
  leisure:"loisirs|abonnements? (?:de )?loisirs|streaming|netflix|spotify",
  transport:"transport|carburant|essence|gasoil|diesel|trajets",
}
const protectionLead="(?:je ne (?:veux|souhaite) pas (?:reduire|diminuer|changer|toucher a|supprimer|sacrifier|revoir)|je (?:veux|prefere|souhaite) (?:garder|preserver|conserver|maintenir)|je tiens a garder|je prefere ne pas (?:reduire|diminuer|changer|toucher a|supprimer)|sans (?:reduire|diminuer|changer|toucher a|supprimer|sacrifier)|mi ve pa (?:redui|dimini|baisse|touche|sanz)|mi ve garde)"
const allowLead="(?:finalement je (?:veux|peux|souhaite) (?:reduire|diminuer|revoir|changer)|je suis pret a reduire|mi pe dimini)"
const article="(?:mes |mon |ma |les |le |la |l |mon bann |out bann |bann )?"
const alternative=/\b(?:autres? (?:solutions?|pistes?|idees?|conseils?)|autre chose|quoi d autre|et sinon|propose moi autre chose|kosa d ot|lezot (?:l idees?|lidees?|solutions?|pistes?))\b/
const budgetRequest=/\b(?:budget|depenses|economies|economiser|bidze|depans|lekonomi|charges fixes|sarz fixes)\b/
const outside=/\b(?:caf|apl|rsa|aah|ccas|aides?|allocations?|courrier|dossier|recours|urgence|plus de quoi manger|pas de quoi manger|sante|diabete|allergie|licorne|dragon|fiction|invente|imagine|volcan|expulsion|violences)\b/
const ack=/^(?:deja fait|c est deja fait|j ai deja fait ca|j ai deja compare|tout est deja optimise|j ai deja optimise tout ca|mi la deja fe sa)(?: et sinon| autre chose)?$/
function preferences(q){
  const blocked=[],allowed=[]
  for(const [key,words] of Object.entries(groups)){
    const noun="(?:"+words+")"
    if(new RegExp("\\b"+protectionLead+" "+article+noun+"\\b").test(q)||
       new RegExp("\\b"+article+noun+" (?:sont|est|le) deja (?:optimises?|optimisees?|au minimum|compares?|comparees?|regles?|reglees?)\\b").test(q)||
       new RegExp("\\b(?:j ai deja (?:compare|optimise|revu)|mi la deja compare) "+article+noun+"\\b").test(q))blocked.push(key)
    if(new RegExp("\\b"+allowLead+" "+article+noun+"\\b").test(q))allowed.push(key)
  }
  // A single explicit preference may protect several named categories joined by et/ni.
  // Stop as soon as the enumeration ends: do not infer a preference from later prose.
  const allGroups=Object.values(groups).join("|")
  const groupName="(?:"+allGroups+")"
  const joiner="(?: et | ni | et ni | ek )"
  const item="(?:(?:a |aux |de |des )?"+article+groupName+")"
  const listPattern=new RegExp("\\b"+protectionLead+" ("+item+"(?:"+joiner+item+")+)\\b","g")
  for(const match of q.matchAll(listPattern)){
    for(const [key,words] of Object.entries(groups)){
      if(new RegExp("\\b(?:"+words+")\\b").test(match[1])&&!blocked.includes(key))blocked.push(key)
    }
  }
  return {blocked,allowed}
}
// A rejection rules out the previous proposals, not every expense in the category.
const rejection=/^(?:non merci|ca ne me convient pas|cela ne me convient pas|ca ne m interesse pas|ce n est pas adapte|ca ne marche pas pour moi|ce n est pas possible pour moi|pas cette solution|je prefere autre chose|trouve moi une (?:autre solution|solution plus simple)|propose moi une solution plus simple|mi ve pa sa)(?: et sinon| autre chose)?$/
const isContinuation=q=>alternative.test(q)||ack.test(q)||rejection.test(q)
function conversationState(q,history){
  const current=preferences(q),prev=Array.isArray(history)?history[0]:null
  const preceding=prev?.source==="local_budget_alternative"&&!outside.test(norm(prev.question))
  const canInherit=preceding&&(isContinuation(q)||current.blocked.length||current.allowed.length)
  const old=canInherit&&prev.alternativeContext
  const fallback=canInherit?preferences(norm(prev.question)).blocked:[]
  const protectedGroups=new Set(old?.protectedGroups||fallback)
  const seen=new Set(old?.seen||[])
  const stages=new Set(old?.stages||[])
  // "Déjà fait" refers to the immediately preceding proposals, not every expense.
  if(canInherit&&ack.test(q))for(const group of old?.lastGroups||[])protectedGroups.add(group)
  // Rejected alternatives are already in seen/stages. Do not mark an entire category as protected without an explicit request.
  for(const key of current.blocked)protectedGroups.add(key)
  for(const key of current.allowed)protectedGroups.delete(key)
  if(current.allowed.length&&!current.blocked.length)return null
  if(!protectedGroups.size||(!isContinuation(q)&&!budgetRequest.test(q)&&!canInherit))return null
  return {protectedGroups,seen,stages,continuation:Boolean(canInherit)}
}
const labels={food:["l’alimentation","bann courses"],telecom:["la téléphonie et internet","téléfoni ek internet"],insurance:["les assurances","bann lasirans"],leisure:["les loisirs","bann loizir"],transport:["le transport","transport"]}
const clean=s=>String(s||"").replace(/[\\*_`<>\r\n]/g," ").trim().slice(0,80)
function classifyCharge(r){
  const n=norm(r.label)
  if(/\b(?:loyer|logement|credit|emprunt|mutuelle|sante|medicament|alimentation|courses|cantine|eau|electricite|energie|gaz)\b/.test(n))return null
  if(r.category==="telecom"||/\b(?:telephone|telephonie|mobile|internet|fibre|sosh|free|orange|sfr|bouygues)\b/.test(n))return "telecom"
  if(r.category==="assurances"||/\b(?:assurance|assurances)\b/.test(n))return "insurance"
  if(r.category==="loisirs"||/\b(?:netflix|spotify|deezer|disney|streaming|abonnement tv)\b/.test(n))return "leisure"
  return null
}
export function buildBudgetAlternativeAnswer({question="",history=[],insights={},language="fr",mode="general",unavailable=false}={}){
  const q=norm(question)
  if(!["general","budget_depenses"].includes(mode)||q.length>250||/\d/.test(q)||outside.test(q)||(String(question).match(/\?/g)||[]).length>1||/\b(?:et aussi|et comment|et combien|puis explique)\b/.test(q))return null
  const state=conversationState(q,history)
  if(!state)return null
  const {protectedGroups,seen,stages,continuation}=state
  const k=["kr","kreol","cr"].includes(language)
  const c=unavailable?{}:insights.budgetAdvisorContext||{}
  const rows=(Array.isArray(c.recurringCharges)?c.recurringCharges:[]).filter(r=>r&&typeof r.amount==="number"&&Number.isFinite(r.amount)&&r.amount>0&&typeof r.label==="string"&&r.label.trim())
  const eligible=rows.map(r=>{
    const kind=classifyCharge(r),monthly=["monthly","mensuel","mensuelle","mois"].includes(norm(r.frequency))
    const key="contract:"+String(r.id||norm(r.label)+":"+norm(r.frequency))
    return kind&&!protectedGroups.has(kind)&&!seen.has(key)?{...r,kind,monthly,key}:null
  }).filter(Boolean).sort((a,b)=>Number(b.monthly)-Number(a.monthly)||(a.monthly&&b.monthly?b.amount-a.amount:0))
  const chosen=[...new Map(eligible.map(r=>[r.key,r])).values()].slice(0,2)
  const amountLabel=r=>money(r.amount)+(r.monthly?(k?" par mwa":" par mois"):(k?" (montant anrezistré)":" (montant enregistré)"))
  const advice={
    telecom:k?"Vérifie forfait ek services ou utilise vraiment, puis compare à service équivalent.":"Vérifie les services réellement utilisés et compare les forfaits à service équivalent.",
    insurance:k?"Compare bann garanties, franchises ek conditions avan sanz contrat. Gard la couverture nécessaire.":"Compare à garanties et franchises équivalentes, en gardant la couverture nécessaire. Vérifie les conditions avant tout changement.",
    leisure:k?"Vérifie si ou utilise ankor sa service-la ek conditions résiliation.":"Vérifie si tu utilises encore ce service et ses conditions de résiliation."
  }
  const protectedNames=[...protectedGroups].filter(x=>labels[x]).map(x=>labels[x][k?1:0]).join(k?" ek ":", ")
  const lines=continuation?[k?"D'accord, nou garde out choix. Nou regarde in lot piste.":"D'accord, je garde tes choix en tête. Cherchons une autre piste."]:protectedGroups.size===1&&protectedGroups.has("food")?(k?["D'accord, nou touche pa out budget manzé. Nou regarde ailleurs."]:["D'accord, on laisse ton budget alimentaire tranquille. Regardons plutôt ce que tu peux ajuster ailleurs."]):[k?"D'accord, nou touche pa "+protectedNames+".":"D'accord, je laisse de côté "+protectedNames+"."]
  let action=null,lastGroups=[]
  if(chosen.length){
    for(const r of chosen){lines.push("**"+clean(r.label)+" : "+amountLabel(r)+".** "+advice[r.kind]);seen.add(r.key);lastGroups.push(r.kind)}
    lines.push(k?"Si ou nana in lot offre, donne a moin pri ek conditions. Nou va compare.":"Si tu as une autre offre, donne-moi son prix et ses conditions. Je pourrai comparer le coût réel, sans inventer d'économie.")
    action={type:"open_page",target:"abonnements",label_fr:"Revoir mes charges fixes",label_kr:"Revoir mon bann sarz fixes"}
  }else{
    const options=(Array.isArray(c.spendingByCategory)?c.spendingByCategory:[]).filter(r=>typeof r.amount==="number"&&Number.isFinite(r.amount)&&r.amount>0&&["transport","loisirs"].includes(r.category))
      .map(r=>({...r,kind:r.category==="loisirs"?"leisure":"transport"}))
      .filter(r=>!protectedGroups.has(r.kind)&&!stages.has("spending:"+r.kind)).sort((a,b)=>b.amount-a.amount)
    const next=options[0]
    if(next){
      stages.add("spending:"+next.kind);lastGroups.push(next.kind)
      const period=clean(c.period?.label||"la période enregistrée")
      lines.push("**"+(next.kind==="transport"?(k?"Transport":"Transport"):(k?"Loizir":"Loisirs"))+" : "+money(next.amount)+" ("+period+").** "+(next.kind==="transport"?(k?"Regarde si ou pé regroupe certains trajets, san gêne travay ni rendez-vous indispensables.":"Regarde si certains déplacements peuvent être regroupés, sans gêner le travail ni les rendez-vous indispensables."):(k?"Regarde sak ou pé reporte, san supprim tout sak i fé plaisir.":"Repère les achats ponctuels que tu accepterais de reporter, sans supprimer tous tes loisirs.")))
      lines.push(k?"Mi pé pa garanti in lékonomi san savoir kosa ou pé vraiment sanz.":"Je ne chiffre pas d'économie tant qu'on ne sait pas quels changements sont réellement possibles.")
      action={type:"open_page",target:"depenses",label_fr:"Revoir mes dépenses",label_kr:"Revoir mon bann dépans"}
    }else if(!stages.has("generic_contracts")&&!continuation){
      stages.add("generic_contracts")
      lines.push(k?"Mi trouve poin contrat clairement ajustable dann relevés disponibles. Mi préfère pa invente in dépans.":"Je ne vois pas de contrat clairement ajustable dans les relevés disponibles. Je préfère ne pas inventer un poste à réduire.")
      const remaining=["telecom","insurance","leisure"].filter(g=>!protectedGroups.has(g))
      if(remaining.length){
        lines.push(k?"Si ou nana, regarde "+remaining.map(g=>labels[g][1]).join(" ek ")+", san baisse bann protections nécessaires.":"Si tu en as, tu peux vérifier "+remaining.map(g=>labels[g][0]).join(", ")+", en conservant les protections nécessaires.")
        lastGroups=remaining;action={type:"open_page",target:"abonnements",label_fr:"Revoir mes charges fixes",label_kr:"Revoir mon bann sarz fixes"}
      }
    }else{
      stages.add("exhausted")
      lines.push(k?"Dann bann relevés disponibles, mi trouve poin lezot poste clair pou baisse san touche sak ou vé garde. Mi préfère pa invente in lékonomi.":"Dans les relevés disponibles, je ne vois pas d'autre poste clairement ajustable sans toucher à ce que tu souhaites préserver. Je préfère te le dire plutôt que de répéter les mêmes conseils.")
      lines.push(k?"Nana in dépans ou voudré revoir, ou in paiement prévu ki gêne aou ?":"Y a-t-il une dépense que tu serais prêt à revoir, ou un paiement à venir qui te préoccupe ?")
    }
  }
  return {answer:lines.join("\n\n"),source:"local_budget_alternative",mode:"budget_depenses",language:k?"kreol":"fr",actions:action?[action]:[],alternativeContext:{protectedGroups:[...protectedGroups],seen:[...seen],stages:[...stages],lastGroups:[...new Set(lastGroups)]}}
}
