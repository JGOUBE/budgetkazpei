// Personal requests are handled with actual recorded facts, not generic
// model advice. Conservative routing: mixed or ambiguous questions remain open.
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[’']/g," ").replace(/€/g," euro ").replace(/[^a-z0-9,.]+/g," ").replace(/\s+/g," ").trim().replace(/[.]+$/,"")
const valid=n=>typeof n==="number"&&Number.isFinite(n)
const cents=n=>Math.round(n*100)
const money=c=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(c/100)
const excluded=/\b(?:caf|rsa|apl|ccas|aides?|allocation|courrier|recours|diabete|allergie|urgence|pas de quoi manger|plus de quoi manger|licorne|fiction|imagine|invente|gagne un million)\b/
const complex=/\b(?:et aussi|et pourquoi|et comment|et combien|puis explique|en plus de|au lieu de|le mois prochain|mwa prochain)\b/
const capPattern=/^(?:je (?:ne )?(?:veux|souhaite|voudrais) (?:pas |ne pas )?(?:depenser|depasse[r]?|mettre) (?:pas |plus de |plus que |au maximum |maximum |moins de )*|mon (?:budget|plafond) (?:alimentaire|courses) (?:est de|est fixe a)|mi ve pa depans plis ke|mi ve pa depanse plis ke|mi ve depans maximum) ?(\d{1,6}(?:[,.]\d{1,2})?) (?:euros?) (?:par (?:mois|mwa) (?:en |pou |pour |de )?(?:alimentaire|alimentation|courses|manze|bann courses)|(?:en |pou |pour |de )?(?:alimentaire|alimentation|courses|manze|bann courses) par (?:mois|mwa)|par (?:mois|mwa))$/
export function identifyPersonalBudgetAdvice(question=""){
 const q=norm(question)
 if(!q||q.length>280||excluded.test(q)||complex.test(q)||(String(question).match(/\?/g)||[]).length>1)return null
 const m=q.match(capPattern)
 // Do not turn "je veux dépenser 500 € par mois" into a food ceiling.
 if(m&&/\b(?:alimentaire|alimentation|courses|manze)\b/.test(q)&&/\b(?:pas|pa|maximum|plafond|budget|moins de)\b/.test(q)){
   const n=Number(m[1].replace(",","."))
   if(n>0&&n<=1000000)return {kind:"food_cap",cap:cents(n)}
 }
 if(/\b(?:mois dernier|mwa dernier)\b/.test(q)&&/\b(?:gere mieux mon argent|gere mieux mon budget|gestion de mon budget|mes habitudes d achat se sont ameliorees|mes depenses se sont ameliorees|mi zer mieux mon larzan|mi zer mieux mon bidze)\b/.test(q)&&!/\d/.test(q))return {kind:"progress"}
 if(/\b(?:je n arrive pas a economiser|j arrive pas a economiser|je ne parviens pas a economiser|je ne reussis pas a economiser|je n arrive pas a mettre de cote|mi gagne pa met de kote|mi gagne pa ekonomize)\b/.test(q)&&!/\d/.test(q))return {kind:"savings_diagnosis"}
 if(/\b(?:prochaines courses|prochains achats|prochaine liste de courses|prochaines bann courses|prochain bann courses)\b/.test(q)&&/\b(?:habitudes|mes achats|mes tickets|mon bann achats|sak mi aste)\b/.test(q)&&/\b(?:strategie|plan|prepare|organise|conseil|koman|prepar)\b/.test(q)&&!/\d/.test(q))return {kind:"shopping_strategy"}
 return null
}
function result(kind,answer,actions=[]){return {kind,answer,actions,source:"local_personal_budget_advice",mode:"budget_depenses"}}
const action=(target,fr,kr)=>({type:"open_page",target,label_fr:fr,label_kr:kr})
export function buildPersonalBudgetAdvice({question="",insights={},language="fr",unavailable=false,mode="general"}={}){
 const request=identifyPersonalBudgetAdvice(question)
 if(!request||!["general","budget_depenses"].includes(mode))return null
 const k=["kr","kreol","cr"].includes(language),say=(fr,kr)=>k?kr:fr
 const c=unavailable?{}:insights.budgetAdvisorContext||{},period=c.period?.label||say("ce mois-ci","sa mwa-la")
 const stats=[action("statistics","Voir mes statistiques","War mon bann statistik")]
 const shopping=[action("shoppingListOnly","Préparer ma liste de courses","Prepar mon liste courses"),action("shoppingSavingsOnly","Comparer mes achats","Compare mon bann achats")]
 if(request.kind==="food_cap"){
   const cap=request.cap,spent=c.grocery?.currentSpend
   const targetIntro=say("On part sur un plafond de **"+money(cap)+" par mois pour l’alimentation.**","Nou part su in plafond **"+money(cap)+" par mwa pou manzé.**")
   if(c.period?.type!=="current_month_to_date"||!valid(spent)||spent<0||insights.dataAvailability?.transactions!==true)return result(request.kind,targetIntro+"\n\n"+say("Je ne peux pas encore vérifier combien tu as dépensé ce mois-ci. Pour les prochaines courses, divise ton enveloppe en fonction du nombre de jours à couvrir et garde une marge pour les imprévus.","Mi pé pa ankor vérifie kombyin ou la depansé sa mwa-la. Partaz out enveloppe selon bann zour i reste ek gard in réserve."),shopping)
   const left=cap-cents(spent),lines=[targetIntro,say("Tes dépenses alimentaires enregistrées ("+period+") : **"+money(cents(spent))+"**.","Out dépans manzé anrezistré ("+period+") : **"+money(cents(spent))+"**.")]
   lines.push(left>=0?say("Il te reste **"+money(left)+"** dans cette enveloppe, avant les achats non enregistrés.","I reste aou **"+money(left)+"** dann enveloppe-la, avan bann achats pa anrezistré."):say("Tu dépasses le plafond de **"+money(-left)+"** sur les achats enregistrés. Ne réduis pas les repas indispensables pour compenser.","Ou la depass plafond-la de **"+money(-left)+"**. Dimini pa bann repas indispensables pou compansé."))
   const iso=c.period.end||"",m=iso.match(/^(\d{4})-(\d{2})-(\d{2})$/)
   if(m){const y=Number(m[1]),mo=Number(m[2]),day=Number(m[3]);const end=new Date(Date.UTC(y,mo,0)).getUTCDate();if(mo>=1&&mo<=12&&day>=1&&day<=end){const days=end-day;if(days>0&&left>=0)lines.push(say("Pour les "+days+" jours après aujourd’hui, cela représente "+money(Math.floor(left/days))+" par jour au maximum, si rien d'autre n'est acheté aujourd'hui.","Pou "+days+" zour apré zordi, sa fé "+money(Math.floor(left/days))+" par zour o maximum, si nana poin lezot achats zordi."));if(days===0)lines.push(say("C’est le dernier jour du mois. Pour le mois prochain, repars de ce plafond, sans considérer le reste de ce mois comme une somme déjà économisée.","Zordi sé dernier zour du mwa. Pou mwa prochain, repran plafond-la, san compte reste-la kom lékonomi déjà fé."))}}
   lines.push(say("Prépare une liste à partir des stocks et des produits que tu rachètes. Compare à quantité et qualité équivalentes avant de choisir. Je n'ai pas modifié tes objectifs enregistrés.","Prépar in liste selon sak nana la kaz ek sak ou rachète. Compare minm quantité ek qualité. Mi la pa modifie out objectifs anrezistré."))
   return result(request.kind,lines.join("\n\n"),shopping)
 }
 if(request.kind==="progress"){
   const p=c.periodComparison||{},cur=c.expenses?.variable,prev=p.previousExpenses
   if(!p.comparable||!valid(cur)||!valid(prev)||insights.dataAvailability?.transactions!==true)return result(request.kind,say("Je ne peux pas comparer objectivement les deux périodes : il manque des dépenses enregistrées sur l’une d’elles. Une baisse apparente ne prouve pas que tu as mieux géré ton argent. Vérifie d’abord que les deux mois sont renseignés de façon comparable.","Mi pé pa compare bann dé périodes objectivement : i mank bann dépans anrezistré. Vérifie dé mwa-la avan tire in conclusion."),stats)
   const delta=cents(cur)-cents(prev),prior=p.previousPeriod?.label||say("période précédente comparable","période précédente comparable")
   const lines=[say("Voici ce que montrent tes dépenses variables enregistrées, sans juger ta gestion personnelle.","Voilà sak out dépans variables anrezistré i montre, san ziz aou.")]
   lines.push("**"+period+" : "+money(cents(cur))+"**\n"+prior+" : "+money(cents(prev))+". "+(delta===0?say("Pas d’écart enregistré.","Poin écart anrezistré."):say("Écart : "+(delta>0?"+":"−")+money(Math.abs(delta))+".","Écart : "+(delta>0?"+":"−")+money(Math.abs(delta))+".")))
   const top=(c.spendingByCategory||[]).filter(r=>valid(r.changeAmount)&&r.changeAmount>0).sort((a,b)=>b.changeAmount-a.changeAmount)[0]
   if(top){const names={alimentaire:["alimentation","manzé"],transport:["transport","transport"],loisirs:["loisirs","loizir"],logement:["logement","logement"],energie:["énergie","kouran"],telecom:["téléphonie","téléfoni"],assurances:["assurances","lasirans"],sante:["santé","lasanté"]};const label=names[top.category]?.[k?1:0];if(label)lines.push(say("La hausse la plus visible concerne "+label+" (+"+money(cents(top.changeAmount))+"). Je vérifierais d’abord si elle correspond à davantage d’achats enregistrés ou à de vraies dépenses supplémentaires.","Hausse pli visible : "+label+" (+"+money(cents(top.changeAmount))+"). Vérifie si sé plis achats anrezistré ou plis dépans réelles."))}
   lines.push(say("Je ne peux pas conclure que tu gères mieux ou moins bien : les revenus, les charges, les achats non saisis et l’épargne réellement constituée peuvent changer. Vérifie la couverture des deux périodes avant de décider.","Mi pé pa conclure ou i zer mieux ou moins bien : revenus, sarz, achats pa saisi ek épargne réelle i pé sanz. Vérifie dé périodes-la."))
   return result(request.kind,lines.join("\n\n"),stats)
 }
 if(request.kind==="savings_diagnosis"){
   const margin=c.currentAvailableMargin,variable=c.expenses?.variable,fixed=c.expenses?.fixed,income=c.income?.total
   const lines=[say("Tu peux très bien faire attention à tes achats et ne pas réussir à mettre de côté. Je regarderais d'abord où passe l'écart entre ton budget et l'argent réellement disponible.","Ou pé fé attention out achats ek kanminm pa réussi met de koté. Mi regarderé dabor l'écart ant out bidzé ek larzan réellement disponible.")]
   if([margin,variable,fixed,income].every(valid)&&insights.dataAvailability?.transactions===true&&insights.dataAvailability?.recurringCharges===true){
     lines.push(say("D’après les montants enregistrés ("+period+") : "+money(cents(income))+" de revenus pris en compte, "+money(cents(fixed))+" de charges fixes et "+money(cents(variable))+" de dépenses variables. La marge théorique est de **"+money(cents(margin))+"**.","Dapré bann montants anrezistré ("+period+") : "+money(cents(income))+" de revenus, "+money(cents(fixed))+" de sarz fixes ek "+money(cents(variable))+" de dépans variables. Marge théorique **"+money(cents(margin))+"**."))
     lines.push(margin>0?say("Si tu n'arrives pourtant pas à épargner, la première piste est de rapprocher cette marge de tes relevés : paiements encore à venir, dépenses oubliées, remboursements ou revenus prévus mais pas encore reçus. Ce sont des hypothèses à vérifier, pas des causes établies.","Si ou gagne pa met de koté, compare marge-la ek out relevés : paiements à venir, dépans oubliées ou revenus prévues mé pa ankor reçu. Sé bann hypothèses pou vérifie."):say("La marge enregistrée ne permet pas de dégager une épargne théorique positive. Je vérifierais d’abord les revenus réellement reçus et les charges, avant d’envisager une réduction des dépenses indispensables.","Marge anrezistré i permet pa met larzan de koté. Vérifie revenus réellement reçu ek sarz avan dimini bann besoins indispensables."))
   }else lines.push(say("Il me manque des données suffisamment fiables pour chiffrer cet écart. Vérifie les revenus, les charges fixes et les dépenses du mois, sans compter deux fois un même paiement.","I mank a moin bann données fiables pou kalkil l'écart. Vérifie revenus, sarz fixes ek dépans, san compte dé fwa minm paiement."))
   lines.push(say("Combien te reste-t-il réellement une fois les paiements indispensables à venir mis de côté ? Avec ce chiffre, je pourrai distinguer un problème de suivi d'un budget réellement trop serré.","Kombyin i reste aou vraiment apré bann paiements indispensables à venir ? Ek sa chiffre-la mi pourra fé différence ant in suivi incomplet ek in bidzé trop serré."))
   return result(request.kind,lines.join("\n\n"),[action("solde","Voir le détail du solde","War détail lo solde")])
 }
 const h=c.shoppingHabits
 const products=h?.available&&!h.truncated?(h.products||[]).filter(p=>p.label&&p.purchaseDays>=2).slice(0,5):[]
 if(!products.length)return result(request.kind,say("Je ne vois pas encore assez de produits récurrents identifiés dans tes tickets pour préparer une liste vraiment personnalisée. Je peux t’aider à commencer par vérifier les stocks puis compléter ta liste, sans inventer tes habitudes.","Mi trouve pa ankor assez produits réguliers dann out bann tiké pou prépar in liste personnalisée. Vérifie sak nana la kaz avan complète out liste."),shopping)
 const lines=[say("Pour tes prochaines courses, je partirais de ce que tes tickets montrent réellement sur les 90 derniers jours.","Pou out prochaines courses, mi pars su sak out bann tiké i montre su 90 derniers zour.")]
 lines.push(say("**À vérifier dans tes placards avant de racheter :**","**Vérifie sak nana la kaz avan racheté :**")+"\n"+products.map(p=>"– "+String(p.label).slice(0,90)+" ("+p.purchaseDays+say(" jours d’achat observés"," zour d'achat observé")+")").join("\n"))
 lines.push(say("Ce sont des achats récurrents, pas des besoins confirmés ni des quantités à reprendre automatiquement. Note ce qu’il te manque seulement.","Sé bann achats réguliers, pa besoins confirmés. Note seulement sak i mank."))
 const comps=(insights.storeComparisons?.examples||[]).filter(p=>p.product&&valid(p.potentialSaving)&&p.potentialSaving>0).slice(0,2)
 if(comps.length)lines.push(say("**À comparer en priorité :** ","**Compare en priorité :** ")+comps.map(p=>String(p.product).slice(0,90)).join(", ")+say(". Les prix comparés sont historiques : vérifie les prix actuels, le format et la qualité.",". Bann pri lé historiques : vérifie pri actuel, format ek qualité."))
 else lines.push(say("Compare les prix unitaires de ces références à qualité et format équivalents. Je n'ai pas de comparaison suffisamment fiable ici pour annoncer une économie.","Compare pri à l'unité, minm qualité ek format. Mi nana poin comparaison assez fiable ici pou annonce in lékonomi."))
 return result(request.kind,lines.join("\n\n"),shopping)
}
