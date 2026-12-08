// Deterministic planning. No provider requests, no new database reads.
// The app tracks monthly fixed charges separately from recorded transactions.
// A theoretical envelope is never a bank balance or confirmed available cash.
const cents=n=>Math.round(n*100)
const euro=n=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(n/100)
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[’']/g," ").replace(/(?<=[a-z])-(?=[a-z])/g," ").replace(/[^\da-z,.\s€-]/g," ").replace(/\s+/g," ").trim().replace(/[.?!]+$/,"")
const valid=n=>typeof n==="number"&&Number.isFinite(n)
const moneyToken="(\\d{1,7}(?:[,.]\\d{1,2})?)\\s*(?:€|euros?)"
const amount=s=>{const n=Number(String(s).replace(",","."));return n>0&&n<=1000000?cents(n):null}
export function buildMonthlyPlanningContext(insights={}){
  const c=insights.budgetAdvisorContext||{},r=insights.ranges?.current
  if(c.period?.type!=="current_month_to_date"||!r?.inclusiveEndDate||insights.dataAvailability?.transactions!==true||insights.dataAvailability?.recurringCharges!==true)return null
  const [y,m,d]=r.inclusiveEndDate.split("-").map(Number)
  if(!Number.isInteger(y)||!Number.isInteger(m)||!Number.isInteger(d)||m<1||m>12||d<1||d>31)return null
  const monthDays=new Date(Date.UTC(y,m,0)).getUTCDate()
  if(d>monthDays)return null
  const income=c.income?.total,fixed=c.expenses?.fixed,variable=c.expenses?.variable
  if(![income,fixed,variable].every(valid)||income<=0||fixed<0||variable<0)return null
  // The configured income is a plan, not money known to have been received.
  if(!valid(insights.currentMonth?.incomes)||insights.currentMonth.incomes<=0)return null
  if(cents(income)!==cents(insights.currentMonth.incomes))return null
  const possibleOverlap=(insights.recurringCharges||[]).some(charge=>{
    const name=norm(charge.nom||charge.label),value=Number(charge.montant??charge.amount)
    return name&&Number.isFinite(value)&&value>0&&(insights.currentTransactions||[]).some(t=>Number(t.amount)<0&&Math.abs(cents(Number(t.amount))+cents(value))<=1&&norm(t.label||t.nom)===name)
  })
  if(possibleOverlap)return null
  const margin=cents(income)-cents(fixed)-cents(variable)
  const days=new Set((insights.currentTransactions||[]).filter(t=>Number(t.amount)<0).map(t=>String(t.date||t.created_at||"").slice(0,10)).filter(s=>/^\d{4}-\d{2}-\d{2}$/.test(s)))
  const observedDaily=d>=14&&days.size>=5?cents(variable)/d:null
  return {income:cents(income),fixed:cents(fixed),variable:cents(variable),margin,daysRemaining:monthDays-d,elapsedDays:d,observedExpenseDays:days.size,observedDaily,incomeBasis:valid(insights.currentMonth?.incomes)&&insights.currentMonth.incomes>0?"recorded":"configured"}
}
export function identifyBudgetPlanningQuestion(question=""){
  if(String(question).length>220||(String(question).match(/\?/g)||[]).length>1)return null
  const t=norm(question)
  if(/^(?:comment tenir jusqu a la fin du mois|comment finir le mois sans depasser mon budget|combien puis je depenser par jour jusqu a la fin du mois|combien je peux depenser par jour jusqu a la fin du mois|combien par jour jusqu a la fin du mois|koman tenir ziska la fin du mwa|koman mi pe tini ziska la fin du mwa|kombyin mi pe depanse par zour ziska la fin du mwa|konbien mi pe depanse par zour ziska la fin du mwa)$/.test(t))return {kind:"daily"}
  if(/^(?:si je continue comme ca combien me restera t il a la fin du mois|si je continue comme ca combien me restera il a la fin du mois|ou en serai je a la fin du mois si je continue comme ca|quel serait mon budget a la fin du mois a ce rythme|si mi continue komsa kombyin i reste a moin la fin du mwa)$/.test(t))return {kind:"pace"}
  let m=t.match(new RegExp("^(?:si je depense|si j ajoute une depense de|si mi depanse) "+moneyToken+"(?: de plus)? (?:ce mois ci|avant la fin du mois|sa mwa la)$"))
  if(m){const n=amount(m[1]);return n===null?null:{kind:"extra",amount:n}}
  m=t.match(new RegExp("^(?:je veux|je souhaite|je voudrais|mi ve) (?:mettre|garder|gard) "+moneyToken+" (?:de cote|en reserve) (?:ce mois ci|avant la fin du mois|sa mwa la)$"))
  if(m){const n=amount(m[1]);return n===null?null:{kind:"reserve",amount:n}}
  m=t.match(new RegExp("^(?:il me reste|j ai|mi nana) "+moneyToken+" (?:pour|pou) (\\d{1,3}) (?:jours?|zours?)$"))
  if(m){const n=amount(m[1]),days=Number(m[2]);return n!==null&&days>=1&&days<=366?{kind:"explicit",amount:n,days}:null}
  return null
}
export function buildLocalBudgetPlanningAnswer({question="",insights={},language="fr",unavailable=false}={}){
  const a=identifyBudgetPlanningQuestion(question)
  if(!a)return null
  const kr=["kreol","kr","cr"].includes(language),answer=(fr,k)=>({answer:kr?k:fr,source:"local_budget_planning",kind:a.kind})
  const rate=(n,d)=>euro(Math.floor(Math.max(0,n)/d))
  if(a.kind==="explicit")return answer("Ça fait "+rate(a.amount,a.days)+" par jour au maximum pour tenir "+a.days+" jours, avec vos "+euro(a.amount)+". Si vous avez encore une facture ou une dépense indispensable à payer, retirez-la d'abord de cette somme.","Sa fé "+rate(a.amount,a.days)+" par zour o maximum pou tini "+a.days+" zour, ek out "+euro(a.amount)+". Si ou nana ankor in facture ou in dépans indispensable pou payé, retire sa dabor.")
  const p=unavailable?null:buildMonthlyPlanningContext(insights)
  if(!p&&insights.currentMonth?.incomes<=0&&valid(insights.budgetAdvisorContext?.income?.total)&&insights.budgetAdvisorContext.income.total>0&&!unavailable)return answer("Je vois vos revenus prévus, mais pas encore de revenu reçu ce mois-ci. Pour ne pas compter sur de l'argent que vous n'avez peut-être pas encore reçu, dites-moi simplement combien il vous reste aujourd'hui et pour combien de jours.","Mi vois out revenus prévus, mé pa ankor revenu reçu sa mwa-la. Pou pa compte su larzan ou nana pétèt pa ankor gagné, di a moin kombyin i reste aou zordi ek pou kombyin zour.")
  if(!p)return answer("Il me manque quelques chiffres pour faire le point sur votre mois. Le plus simple : dites-moi combien il vous reste après les factures à payer et pour combien de jours.","I mank a moin quelques chiffres pou fé le point su out mwa. Le pli simple : di a moin kombyin i reste aou apré bann factures pou payé, ek pou kombyin zour.")
  const basis=p.incomeBasis==="recorded"?"revenus enregistrés":"revenus renseignés"
  const basisKr=p.incomeBasis==="recorded"?"revenus anrezistré":"revenus renseigné"
  const opening="D'après vos chiffres, il vous resterait "+euro(p.margin)+" sur le mois : "+euro(p.income)+" de "+basis+", moins "+euro(p.fixed)+" de charges fixes et "+euro(p.variable)+" de dépenses enregistrées."
  const openingKr="Dapré out bann chiffres, i resté aou environ "+euro(p.margin)+" pou sa mwa-la : "+euro(p.income)+" de "+basisKr+", moins "+euro(p.fixed)+" de sarz fixes ek "+euro(p.variable)+" de dépans anrezistré."
  const caveat=" Ce n’est pas votre solde bancaire. Pensez aux paiements encore à venir ou non enregistrés, sans compter deux fois une même facture."
  const caveatKr=" Sa lé pa out solde bancaire. Pense bann paiements i reste ou la pa enregistré, san compte dé fwa minm facture."
  const left=a.kind==="extra"||a.kind==="reserve"?p.margin-a.amount:p.margin
  const scenario=a.kind==="extra"?" Si vous ajoutez "+euro(a.amount)+" de dépenses, la marge simulée devient "+euro(left)+".":a.kind==="reserve"?" Si vous réservez "+euro(a.amount)+", il reste théoriquement "+euro(left)+" pour les autres dépenses.":""
  const scenarioKr=a.kind==="extra"?" Si ou azout "+euro(a.amount)+" de dépans, la marge simulée i devien "+euro(left)+".":a.kind==="reserve"?" Si ou mèt "+euro(a.amount)+" de koté, i reste théoriquement "+euro(left)+" pou lezot dépans.":""
  if(a.kind==="pace"){
    if(p.observedDaily===null)return answer(opening+" Je n’ai pas encore assez de jours de dépenses enregistrées pour simuler un rythme de fin de mois."+caveat,openingKr+" Mi nana poin ankor assez zour de dépans anrezistré pou simile la fin du mwa."+caveatKr)
    const more=Math.round(p.observedDaily*p.daysRemaining),end=p.margin-more
    return answer(opening+" Si les dépenses variables enregistrées continuaient au même rythme moyen, soit environ "+euro(Math.round(p.observedDaily))+" par jour, la marge simulée à la fin du mois serait de "+euro(end)+". C’est un scénario, pas une prévision."+caveat,openingKr+" Si bann dépans variables i continue minm rythme, environ "+euro(Math.round(p.observedDaily))+" par zour, marge simulée fin du mwa sé "+euro(end)+". Sé in scénario, pa in prévision."+caveatKr)
  }
  if(left<0)return answer(opening+scenario+" Il manque théoriquement "+euro(-left)+". Avant de réduire les dépenses indispensables, vérifiez les charges et revenus, puis regardez les aides ou les paiements à échelonner."+caveat,openingKr+scenarioKr+" I mank théoriquement "+euro(-left)+". Avan baisse bann dépans indispensables, vérifie out sarz ek revenus, puis regarde bann zéd ou possibilités pou étale paieman."+caveatKr)
  const daily=p.daysRemaining>0?" Pour les "+p.daysRemaining+" jours à partir de demain, cela représente au maximum "+rate(left,p.daysRemaining)+" par jour avant les autres dépenses prévues.":" Il ne reste plus de jour après aujourd’hui dans ce mois."
  const dailyKr=p.daysRemaining>0?" Pou bann "+p.daysRemaining+" zour à partir de demin, sa fé o maximum "+rate(left,p.daysRemaining)+" par zour avan lezot dépans prévues.":" Apré zordi nana pi zour dann sa mwa-la."
  if(a.kind==="daily"&&p.daysRemaining>0){
    return answer("Pour tenir jusqu'à la fin du mois, vous pourriez prévoir environ "+rate(left,p.daysRemaining)+" par jour sur les "+p.daysRemaining+" jours restants.\n\n"+opening+caveat,"Pou tini ziska la fin du mwa, ou pé prévoir environ "+rate(left,p.daysRemaining)+" par zour su bann "+p.daysRemaining+" zour i reste.\n\n"+openingKr+caveatKr)
  }
  return answer(opening+scenario+daily+caveat,openingKr+scenarioKr+dailyKr+caveatKr)
}


// Short, explicit continuation of a cash-envelope discussion. The state belongs
// only to the immediately preceding turn and never modifies the saved profile.
const envelopeAmount=v=>{
 const n=Number(String(v).replace(",","."))
 return Number.isFinite(n)&&n>=0&&n<=1000000?cents(n):null
}
const envelopeDays=v=>{const n=Number(v);return Number.isInteger(n)&&n>=1&&n<=366?n:null}
const validEnvelopeState=s=>s?.version===1&&["amount","days","done"].includes(s.pending)&&
 (s.amountCents===null||(Number.isInteger(s.amountCents)&&s.amountCents>=0&&s.amountCents<=100000000))&&
 (s.days===null||envelopeDays(s.days)!==null)&&
 (s.pending==="amount"?s.amountCents===null:s.pending==="days"?s.amountCents!==null&&s.days===null:s.amountCents!==null&&s.days!==null)
function renderEnvelopeState(s,kr){
 const result=answer=>({answer,source:"local_cash_envelope_conversation",mode:"budget_depenses",language:kr?"kreol":"fr",planningContext:s})
 if(s.pending==="amount")return result(kr?"Pou kalkile san konte larzan ou nana pa, kombyin euros i reste aou apré bann factures i reste pou payé ?":"Pour calculer sans compter sur de l'argent que vous n'avez pas, combien d'euros vous reste-t-il après avoir réservé les factures et dépenses indispensables encore à payer ?")
 if(s.pending==="days")return result(kr?"Dakor, ou nana "+euro(s.amountCents)+". Pou kombyin zour i fo tini ek sa somme-la ?":"D'accord, vous disposez de "+euro(s.amountCents)+". Pour combien de jours cette somme doit-elle vous suffire ?")
 if(s.amountCents===0)return result(kr?"Ek zéro euro disponible pou "+s.days+" zour, nana poin enveloppe pou réparti. Si ou nana besoin manzé ou payé in dépans indispensable, nou pé regard bann aides adaptées à out situation.":"Avec 0 € disponibles pour "+s.days+" jours, il n'y a pas d'enveloppe à répartir. Si vous devez encore vous nourrir ou couvrir une dépense indispensable, nous pouvons examiner les aides adaptées à votre situation.")
 const daily=euro(Math.floor(s.amountCents/s.days))
 return result(kr?"Ek "+euro(s.amountCents)+" pou "+s.days+" zour, ou pé dépans o maximum "+daily+" par zour. Sé d'après somme ou la di, pa out solde bancaire vérifié. Si nana ankor bann factures pou déduire, retire zot avan recalkile.":"Avec "+euro(s.amountCents)+" pour "+s.days+" jours, votre enveloppe maximale est de "+daily+" par jour. Ce calcul repose sur le montant que vous avez indiqué, pas sur un solde bancaire vérifié. Si des factures ou dépenses indispensables restent à déduire, retirez-les d’abord de cette somme, puis recalculez.")
}
export function buildCashEnvelopeConversation({question="",history=[],insights={},language="fr",mode="general",unavailable=false,now=new Date()}={}){
 if(!["general","budget_depenses"].includes(mode)||String(question).length>180||(String(question).match(/\?/g)||[]).length>1)return null
 const q=norm(question),kr=["kr","kreol","cr"].includes(language)
 if(!q||/\b(?:imagine|invente|fiction|nouveau sujet|autre question|sans rapport)\b/.test(q))return null
 const latest=Array.isArray(history)?history[0]:null
 const stamp=Date.parse(latest?.createdAt||"")
 const age=now.getTime()-stamp
 const prior=latest?.source==="local_cash_envelope_conversation"&&validEnvelopeState(latest.planningContext)&&Number.isFinite(age)&&age>=0&&age<86400000?latest.planningContext:null
 const value="(\\d{1,7}(?:[,.]\\d{1,2})?)"
 const day="(\\d{1,3})"
 const money="(?:\\s*(?:€|euros?))"
 const prefix="(?:(?:en fait|finalement|non|je corrige)\\s+)?"
 let match
 // An explicit complete envelope is self-contained and wins over old state.
 match=q.match(new RegExp("^(?:il me reste|j ai|mi nana|je dispose de) "+value+money+" (?:pour|pou) "+day+" (?:jours?|zours?)$"))
 if(match){
  const n=envelopeAmount(match[1]),d=envelopeDays(match[2])
  if(n!==null&&d!==null)return renderEnvelopeState({version:1,pending:"done",amountCents:n,days:d},kr)
  return null
 }
 if(prior){
  if(/^(?:je ne sais pas|aucune idee|je ne veux pas repondre|je prefere ne pas le dire|mi koné pa|mi kone pa|mi ve pa di|laisse tomber|annule|stop)$/.test(q)&&prior.pending!=="done"){
   return {answer:kr?"Dakor. Mi préfère pa invente in montant ou in durée. Nou pé reprend kan ou nana info-la.":"D'accord. Je préfère ne pas inventer de montant ou de durée. Nous pourrons reprendre quand vous aurez l'information.",source:"local_cash_envelope_cancelled",mode:"budget_depenses",language:kr?"kreol":"fr"}
  }
  const corrected=/^(?:en fait|finalement|non|je corrige)\b/.test(q)
  if(prior.pending==="amount"||corrected){
   match=q.match(new RegExp("^"+prefix+"(?:(?:il me reste|j ai|mi nana|je dispose de) )?"+value+(prior.pending==="amount"?money+"?":money)+"$"))
   if(match){
    const n=envelopeAmount(match[1])
    if(n===null)return null
    return renderEnvelopeState({...prior,amountCents:n,pending:prior.days===null?"days":"done"},kr)
   }
  }
  if(prior.pending==="days"||corrected){
   match=q.match(new RegExp("^"+prefix+"(?:(?:pour|pou|encore) )?"+day+(prior.pending==="days"?"(?: (?:jours?|zours?))?":" (?:jours?|zours?)")+"$"))
   if(match){
    const d=envelopeDays(match[1])
    if(d===null)return null
    return renderEnvelopeState({...prior,days:d,pending:prior.amountCents===null?"amount":"done"},kr)
   }
  }
 }
 // Start only on the exact daily-budget intent, and only if a reliable
 // existing calculation is not possible. Other planning intents are untouched.
 if(identifyBudgetPlanningQuestion(question)?.kind!=="daily")return null
 if(!unavailable&&buildMonthlyPlanningContext(insights))return null
 return renderEnvelopeState({version:1,pending:"amount",amountCents:null,days:null},kr)
}
