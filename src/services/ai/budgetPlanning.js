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
// Normalize ordinary French number grouping and punctuation in clarification
// turns, without joining two independent numbers or changing other routes.
function clarificationText(question){
 return norm(question)
  .replace(/(?<![\d.,-])\d{1,3}(?: \d{3})+(?=(?:[,.]\d{1,2})?(?:\s*(?:€|euros?|kwh|par (?:mois|mwa)|mensuels?)\b|\s*€|$))/g,m=>m.replace(/ /g,""))
  .replace(/^(en fait|finalement|non|je corrige)[,:]\s*/,"$1 ")
}

const envelopeAmount=v=>{
 const n=Number(String(v).replace(",","."))
 return Number.isFinite(n)&&n>=0&&n<=1000000?cents(n):null
}
const envelopeDays=v=>{const n=Number(v);return Number.isInteger(n)&&n>=1&&n<=366?n:null}
const validEnvelopeState=s=>s?.version===1&&["amount","days","done"].includes(s.pending)&&
 (s.amountCents===null||(Number.isInteger(s.amountCents)&&s.amountCents>=0&&s.amountCents<=100000000))&&
 (s.days===null||envelopeDays(s.days)!==null)&&
 (s.reserveCents===undefined||(Number.isInteger(s.reserveCents)&&s.reserveCents>=0&&s.amountCents!==null&&s.reserveCents<=s.amountCents))&&
 (s.pending==="amount"?s.amountCents===null:s.pending==="days"?s.amountCents!==null&&s.days===null:s.amountCents!==null&&s.days!==null)
function renderEnvelopeState(s,kr){
 const result=answer=>({answer,source:"local_cash_envelope_conversation",mode:"budget_depenses",language:kr?"kreol":"fr",planningContext:s})
 if(s.pending==="amount")return result(kr?"Pou kalkile san konte larzan ou nana pa, kombyin euros i reste aou apré bann factures i reste pou payé ?":"Pour calculer sans compter sur de l'argent que vous n'avez pas, combien d'euros vous reste-t-il après avoir réservé les factures et dépenses indispensables encore à payer ?")
 if(s.pending==="days")return result(kr?"Dakor, ou nana "+euro(s.amountCents)+". Pou kombyin zour i fo tini ek sa somme-la ?":"D'accord, vous disposez de "+euro(s.amountCents)+". Pour combien de jours cette somme doit-elle vous suffire ?")
 if(s.amountCents===0)return result(kr?"Ek zéro euro disponible pou "+s.days+" zour, nana poin enveloppe pou réparti. Si ou nana besoin manzé ou payé in dépans indispensable, nou pé regard bann aides adaptées à out situation.":"Avec 0 € disponibles pour "+s.days+" jours, il n'y a pas d'enveloppe à répartir. Si vous devez encore vous nourrir ou couvrir une dépense indispensable, nous pouvons examiner les aides adaptées à votre situation.")
 const reserve=s.reserveCents||0
 const daily=euro(Math.floor((s.amountCents-reserve)/s.days))
 if(reserve>0)return result(kr?"Si ou garde "+euro(reserve)+" de koté, i reste "+euro(s.amountCents-reserve)+" pou "+s.days+" zour, soit "+daily+" par zour. Sé d’après bann montants ou la indiqué.":"En réservant "+euro(reserve)+", il reste "+euro(s.amountCents-reserve)+" pour "+s.days+" jours, soit **"+daily+" par jour** au maximum. Cette réserve est incluse dans les "+euro(s.amountCents)+" de départ, pas une dépense supplémentaire.")
 return result(kr?"Ek "+euro(s.amountCents)+" pou "+s.days+" zour, ou pé dépans o maximum "+daily+" par zour. Sé d'après somme ou la di, pa out solde bancaire vérifié. Si nana ankor bann factures pou déduire, retire zot avan recalkile.":"Avec "+euro(s.amountCents)+" pour "+s.days+" jours, votre enveloppe maximale est de "+daily+" par jour. Ce calcul repose sur le montant que vous avez indiqué, pas sur un solde bancaire vérifié. Si des factures ou dépenses indispensables restent à déduire, retirez-les d’abord de cette somme, puis recalculez.")
}
export function buildCashEnvelopeConversation({question="",history=[],insights={},language="fr",mode="general",unavailable=false,now=new Date()}={}){
 if(!["general","budget_depenses"].includes(mode)||String(question).length>180||(String(question).match(/\?/g)||[]).length>1)return null
 const q=clarificationText(question),kr=["kr","kreol","cr"].includes(language)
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
  if(prior.pending==="done"){
   const reserve=q.match(new RegExp("^(?:(?:et )?si |(?:je veux|je voudrais|finalement) )?(?:je )?(?:garde|garder|mets|mettre|reserve|reserver) "+value+money+" (?:de cote|en reserve)(?: pour (?:une urgence|les urgences|un imprevu|les imprevus))?$"))
   if(reserve){const amount=envelopeAmount(reserve[1]);if(amount!==null&&amount<=prior.amountCents)return renderEnvelopeState({...prior,reserveCents:amount},kr);return null}
  }
  const corrected=/^(?:en fait|finalement|non|je corrige)\b/.test(q)
  if(prior.pending==="amount"||corrected){
   match=q.match(new RegExp("^"+prefix+"(?:(?:il me reste|j ai|mi nana|je dispose de) )?(?:(?:seulement|juste) )?"+value+(prior.pending==="amount"?money+"?":money)+"$"))
   if(match){
    const n=envelopeAmount(match[1])
    if(n===null||(prior.reserveCents||0)>n)return null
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


// Explicit monthly-price comparisons and savings goals. No assumed tariffs,
// return on investment, borrowing, eligibility, or ability to save.
const comparisonKeys={subscription:["old","new","fees"],insurance:["old","new","fees"],saving:["goal","saved","monthly"],energy:["oldKwh","oldDays","newKwh","newDays"]}
const validComparisonState=s=>s?.version===1&&Object.hasOwn(comparisonKeys,s.kind)&&
 comparisonKeys[s.kind].every(k=>s[k]===null||(Number.isInteger(s[k])&&s[k]>=0&&s[k]<=100000000))&&
 (s.kind!=="saving"||s.goal===null||s.goal>0)&&
 (s.kind!=="subscription"||((s.promoMonths===undefined&&s.afterPrice===undefined)||(Number.isInteger(s.promoMonths)&&s.promoMonths>=1&&s.promoMonths<=12&&Number.isInteger(s.afterPrice)&&s.afterPrice>=0&&s.afterPrice<=100000000&&s.new!==null)))&&
 (s.kind!=="energy"||["oldDays","newDays"].every(k=>s[k]===null||(s[k]%100===0&&s[k]>=100&&s[k]<=36600)))&&
 (s.pending===(comparisonKeys[s.kind].find(k=>s[k]===null)||"done"))
function renderComparison(s,kr){
 const result=answer=>({answer,source:"local_financial_clarification",mode:"budget_depenses",language:kr?"kreol":"fr",comparisonContext:s})
 const asked={
  old:["Combien payez-vous actuellement par mois, toutes taxes comprises ?","Kombyin ou i paye par mwa actuellement, tout taxes comprises ?"],
  new:["Quel serait le prix mensuel de la nouvelle offre, hors promotion temporaire ?","Kosa sé pri mensuel nouvelle offre, hors promo temporaire ?"],
  fees:["Quels seraient les frais ponctuels au total (résiliation, activation, matériel ou livraison) ? Indiquez 0 € si aucun.","Kombyin bann frais in sèl fwa au total (résiliation, activation, matériel ou livraison) ? Di 0 € si nana poin."],
  goal:["Quel montant souhaitez-vous mettre de côté au total ?","Kombyin ou vé mette de koté au total ?"],
  saved:["Combien avez-vous déjà mis de côté pour cet objectif ? Indiquez 0 € si vous partez de zéro.","Kombyin ou la déjà mis de koté pou sa objectif-la ? Di 0 € si ou commence à zéro."],
  monthly:["Combien pouvez-vous mettre de côté chaque mois, après les dépenses indispensables ?","Kombyin ou pé mette de koté chaque mwa, apré bann dépans indispensables ?"],
  oldKwh:["Combien de kWh avez-vous consommés sur la première facture EDF (consommation totale, pas le montant en euros) ?","Kombyin kWh ou la consommé su première facture EDF, pa montant euros ?"],
  oldDays:["Combien de jours couvre cette première facture ?","Kombyin zour première facture i couvre ?"],
  newKwh:["Combien de kWh avez-vous consommés sur la deuxième facture ?","Kombyin kWh ou la consommé su deuxième facture ?"],
  newDays:["Combien de jours couvre cette deuxième facture ?","Kombyin zour deuxième facture i couvre ?"]
 }
 if(s.pending!=="done"){
  if(s.kind==="insurance"){
   const insuranceQuestions={old:["Quelle est votre cotisation actuelle par mois, taxes et frais récurrents compris ?","Kombyin cotisation actuelle par mwa, ek taxes ek frais réguliers ?"],new:["Quelle est la cotisation mensuelle du nouveau contrat, taxes et frais récurrents compris ?","Kombyin cotisation mensuelle nouveau contrat, ek taxes ek frais réguliers ?"],fees:["Quels sont les éventuels frais ponctuels de changement ? Indiquez 0 € si aucun.","Kombyin bann frais in sèl fwa pou sanz contrat ? Di 0 € si nana poin."]}
   return result(insuranceQuestions[s.pending][kr?1:0])
  }
  return result(asked[s.pending][kr?1:0])
 }
 if(s.kind==="energy"){
  const a=s.oldKwh/s.oldDays,b=s.newKwh/s.newDays,fmt=v=>v.toLocaleString("fr-FR",{maximumFractionDigits:2});
  const diff=b-a,pct=a>0?(diff/a*100):null;
  const change=pct===null?"":(kr?" Variation : ":" Variation : ")+(pct>0?"+":"")+fmt(pct)+" %.";
  return result((kr?"Première facture : ":"Première facture : ")+fmt(a)+" kWh/"+(kr?"zour":"jour")+". "+(kr?"Deuxième facture : ":"Deuxième facture : ")+fmt(b)+" kWh/"+(kr?"zour":"jour")+"."+change+" "+(kr?"Compare périodes similaires, météo ek appareils utilisés. Sa i mesure consommation, pa in économie en euros. Vérifie tarifs, abonnement ek relevés réels dann EDF DOM & Corse.":"Comparez aussi la météo, les équipements utilisés et le caractère réel ou estimé du relevé. Il s’agit d’une variation de consommation, pas d’une économie en euros. Vérifiez le tarif et l’abonnement dans EDF DOM & Corse.")+"\n\n[EDF Réunion – suivi conso](https://reunion.edf.fr/particulier/decouvrir-nos-tarifs-prestations/l-application-edf-dom-corse)")
 }
 if(s.kind==="subscription"&&s.promoMonths!==undefined){
  const firstYear=s.new*s.promoMonths+s.afterPrice*(12-s.promoMonths)+s.fees
  const net=s.old*12-firstYear
  const resultLine=net>0?(kr?"Lékonomi nette première année : ":"Économie nette la première année : ")+euro(net):net<0?(kr?"Surcoût première année : ":"Surcoût la première année : ")+euro(-net):(kr?"Aucune lékonomi nette première année.":"Aucune économie nette la première année.")
  return result((kr?"Premiers ":"Pendant les ")+s.promoMonths+(kr?" mwa : ":" premiers mois : ")+euro(s.new)+(kr?" par mwa, puis ":" par mois, puis ")+euro(s.afterPrice)+(kr?" par mwa. ":" par mois. ")+resultLine+". "+(kr?"Frais changement compris, à services équivalents. Vérifie durée promo ek engagement.":"Frais de changement inclus. À prestations équivalentes, vérifiez la durée de la promotion et l’engagement ; l’économie des années suivantes peut être différente."))
 }
 if(s.kind==="subscription"||s.kind==="insurance"){
  const monthly=s.old-s.new,net=monthly*12-s.fees
  const difference=monthly>0?(kr?"Baisse mensuelle : ":"Baisse mensuelle : ")+euro(monthly)+". ":monthly<0?(kr?"Surcoût mensuel : ":"Surcoût mensuel : ")+euro(-monthly)+". ":""
  const first=(net>0?(kr?"Lékonomi nette première année : ":"Économie nette la première année : ")+euro(net):net<0?(kr?"Surcoût première année : ":"Surcoût la première année : ")+euro(-net):(kr?"Aucune lékonomi nette première année":"Aucune économie nette la première année"))+". "
  const payback=monthly>0&&s.fees>0?(kr?"Bann frais lé compensés après ":"Les frais sont compensés après ")+Math.ceil(s.fees/monthly)+(kr?" mwa. ":" mois. "):""
  if(s.kind==="insurance")return result(difference+(kr?"Écart net cotisations ek frais première année : ":"Écart net de cotisations et frais la première année : ")+euro(Math.abs(net))+(net>0?(kr?" en moins. ":" en moins. "):net<0?(kr?" en plus. ":" en plus. "):". ")+payback+(kr?"Sa sé différence de cotisation, pas gain garanti. Compare garanties, franchises, exclusions, plafonds, vent ek inondations si concerné. Résilie pa avan nouvelle couverture effective.":"Il s’agit d’un écart de cotisation, pas d’un gain garanti. Comparez garanties, franchises, exclusions, plafonds et risques cycloniques si concernés. Ne résiliez pas avant la prise d’effet de la nouvelle couverture.")+"\n\n[Économie.gouv.fr – contrats d’assurance](https://www.economie.gouv.fr/particuliers/gerer-mon-argent/emprunter-et-sassurer/assurance-ce-quil-faut-savoir-lorsque-vous-souscrivez-un-contrat)")
  return result(difference+first+payback+(kr?"Calcul ek bann pri ou la donné : suppose mêmes services ek prix stables su douze mwa. Vérifie durée engagement ek conditions avan change.":"Calcul basé sur les montants indiqués, à services équivalents et tarifs stables pendant douze mois. Vérifiez l'engagement et les conditions du contrat avant de changer."))
 }
 const remaining=Math.max(0,s.goal-s.saved)
 if(remaining===0)return result(kr?"Out objectif lé déjà atteint d'après somme ou la indiqué.":"Votre objectif est déjà atteint d'après les montants indiqués.")
 if(s.monthly===0)return result(kr?"I reste "+euro(remaining)+" à mette de koté. Ek zéro euro par mwa, mi pé pa kalkile in délai.":"Il reste "+euro(remaining)+" à épargner. Avec 0 € par mois, aucun délai ne peut être calculé.")
 const months=Math.ceil(remaining/s.monthly)
 return result((kr?"I reste ":"Il reste ")+euro(remaining)+(kr?" à mette de koté. Ek ":" à épargner. En mettant ")+euro(s.monthly)+(kr?" par mwa, objectif atteint dann ":" par mois, vous atteindriez votre objectif en ")+months+(kr?" mwa, sans intérêts ni frais, si ou pé garde sa rythme-la.":" mois, sans intérêts ni frais, si vous pouvez maintenir ce rythme."))
}
export function buildFinancialClarification({question="",history=[],language="fr",mode="general",now=new Date()}={}){
 if(!["general","budget_depenses"].includes(mode)||String(question).length>180||(String(question).match(/\?/g)||[]).length>1)return null
 const q=clarificationText(question),kr=["kr","kreol","cr"].includes(language)
 if(!q||/\b(?:imagine|invente|fiction|nouveau sujet|autre question|sans rapport|credit|pret|placement|rendement|investissement)\b/.test(q))return null
 const latest=Array.isArray(history)?history[0]:null
 const age=now.getTime()-Date.parse(latest?.createdAt||"")
 const prior=latest?.source==="local_financial_clarification"&&validComparisonState(latest.comparisonContext)&&Number.isFinite(age)&&age>=0&&age<86400000?latest.comparisonContext:null
 const v="(\\d{1,7}(?:[,.]\\d{1,2})?)",unit="(?:\\s*(?:€|euros?))",month="(?: par (?:mois|mwa)| mensuels?)?"
 const update=(s,key,n)=>{
  if(n===null||(key==="goal"&&n===0)||(["oldDays","newDays"].includes(key)&&(n%100!==0||n<100||n>36600)))return null
  const next={...s,[key]:n}
  next.pending=comparisonKeys[next.kind].find(k=>next[k]===null)||"done"
  return renderComparison(next,kr)
 }
 // Explicitly named starts only. Do not hijack a general provider question.
 const startsSubscription=/^(?:est ce que ca vaut le coup de changer (?:d abonnement|de forfait|de box)|est ce rentable de changer (?:d abonnement|de forfait|de box)|(?:je veux|je voudrais|peux tu|pouvez vous) comparer (?:mes|deux|ces|mon|les) (?:abonnements?|forfaits?|offres internet)|comment savoir si (?:je dois|ca vaut le coup de) changer (?:d abonnement|de forfait|de box)|mi ve compare de forfaits)$/
 const startsSaving=/^(?:aide moi a atteindre mon objectif d epargne|je veux definir un objectif d epargne|je veux calculer mon objectif d epargne|comment atteindre mon objectif d epargne|aide moi a epargner pour un projet|mi ve kalkile mon objectif epargne)$/
 const startsInsurance=/^(?:je veux comparer (?:deux|mes) assurances?|je voudrais comparer (?:deux|mes) assurances?|je veux comparer (?:deux|mes) contrats d assurance|est ce (?:rentable|que ca vaut le coup) de changer d assurance|mi ve compare de assurances)$/
 const startsEnergy=/^(?:je veux comparer (?:mes|deux) factures (?:edf|d electricite)|compare (?:mes|deux) factures edf|comment comparer mes factures edf|mi ve compare mon bann factures edf)$/
 if(startsInsurance.test(q))return renderComparison({version:1,kind:"insurance",pending:"old",old:null,new:null,fees:null},kr)
 if(startsEnergy.test(q))return renderComparison({version:1,kind:"energy",pending:"oldKwh",oldKwh:null,oldDays:null,newKwh:null,newDays:null},kr)
 if(startsSubscription.test(q))return renderComparison({version:1,kind:"subscription",pending:"old",old:null,new:null,fees:null},kr)
 if(startsSaving.test(q))return renderComparison({version:1,kind:"saving",pending:"goal",goal:null,saved:null,monthly:null},kr)
 if(!prior)return null
 if(prior.pending!=="done"&&/^(?:je ne sais pas|aucune idee|je prefere ne pas le dire|je ne veux pas repondre|mi kone pa|mi ve pa di|laisse tomber|annule|stop)$/.test(q))return {answer:kr?"Dakor. Nou pé reprend kan ou nana info-la, san invente montant.":"D'accord. Nous pourrons reprendre lorsque vous aurez cette information, sans inventer de montant.",source:"local_financial_clarification_cancelled",mode:"budget_depenses",language:kr?"kreol":"fr"}
 if(prior.kind==="subscription"&&prior.new!==null){
  const promo=q.match(new RegExp("^(?:(?:en fait|finalement|non|je corrige) )?(?:le |la )?(?:nouveau forfait|nouvel abonnement|nouvelle offre|nouveau prix|tarif|prix|le prix)(?: coute| passe a| sera de| est de| devient| a)? "+v+unit+" apres (\\d{1,2}|un|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze) mois$"))
  if(promo){const words=["un","deux","trois","quatre","cinq","six","sept","huit","neuf","dix","onze","douze"],months=Number(promo[2])||words.indexOf(promo[2])+1,price=envelopeAmount(promo[1]);if(months>=1&&months<=12&&price!==null)return renderComparison({...prior,promoMonths:months,afterPrice:price},kr);return null}
 }
 if(prior.kind==="saving"){
  const monthlyCorrection=q.match(new RegExp("^(?:en fait|finalement|non|je corrige) (?:(?:je peux mettre|je mets de cote|je peux epargner|mi pe mette) )"+v+unit+"? par (?:mois|mwa)$"))
  if(monthlyCorrection)return update(prior,"monthly",envelopeAmount(monthlyCorrection[1]))
 }
 // Corrections specify the field; bare numbers are accepted only in the
 // immediate question for that field, never after a completed calculation.
 const corrections=(prior.kind==="subscription"||prior.kind==="insurance")?[
  ["old","(?:ancien prix|prix actuel|abonnement actuel|ancien forfait)"],
  ["new","(?:nouveau prix|nouvel abonnement|nouveau forfait|nouvelle offre)"],
  ["fees","(?:frais|frais de changement|frais de resiliation)"]
 ]:prior.kind==="energy"?[["oldKwh","(?:premiere consommation|ancienne consommation)"],["oldDays","(?:premiere duree|ancienne duree)"],["newKwh","(?:deuxieme consommation|nouvelle consommation)"],["newDays","(?:deuxieme duree|nouvelle duree)"]]:[["goal","(?:objectif|montant cible)"],["saved","(?:epargne actuelle|deja epargne|deja mis de cote)"],["monthly","(?:versement mensuel|epargne mensuelle|montant mensuel)"]]
 for(const [key,term] of corrections){
  const suffix=key.endsWith("Kwh")?"\\s*kwh":key.endsWith("Days")?" (?:jours?|zours?)":unit+(key==="old"||key==="new"||key==="monthly"?month:"")
  const m=q.match(new RegExp("^(?:(?:en fait|finalement|non|je corrige) )?(?:le |la |les )?"+term+"(?: est de| sont de| coute| a| c est| de)? "+v+suffix+"$"))
  if(m)return update(prior,key,envelopeAmount(m[1]))
 }
 if(prior.pending==="done")return null
 const key=prior.pending
 if(prior.kind==="energy"){
  const m=q.match(new RegExp("^"+v+(key.endsWith("Kwh")?"(?:\\s*kwh)?":"(?: (?:jours?|zours?))?")+"$"))
  return m?update(prior,key,envelopeAmount(m[1])):null
 }
 if(key==="fees"&&/^(?:aucun|aucuns frais|pas de frais|zero|rien|gratuit)$/.test(q))return update(prior,key,0)
 if(key==="saved"&&/^(?:rien|zero|je pars de zero)$/.test(q))return update(prior,key,0)
 const lead=key==="old"?"(?:(?:je paie|je paye|mi paye) )?":key==="new"?"(?:(?:elle coute|il coute|le nouveau coute|la nouvelle coute|le nouveau forfait coute|la nouvelle offre coute|le nouvel abonnement coute) )?":key==="saved"?"(?:(?:j ai deja|j ai mis de cote|mi nana) )?":key==="monthly"?"(?:(?:je peux mettre|je mets de cote|mi pe mette) )?":""
 const m=q.match(new RegExp("^"+lead+v+unit+"?"+(key==="old"||key==="new"||key==="monthly"?month:"")+"$"))
 return m?update(prior,key,envelopeAmount(m[1])):null
}
