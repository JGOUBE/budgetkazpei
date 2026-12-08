import { buildShoppingHabitFamilies } from "../../features/shopping/services/shoppingHabitFamilies.js"
import { shoppingProductGroupingKey } from "../../features/shopping/services/priceHistory.ts"
import { evaluateSavingsProductEligibility } from "../savings/savingsEngine.ts"

const normalize = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
export function isShoppingHabitQuestion(question = "") {
  const t = normalize(question)
  return /\b(?:habitudes? (?:de consommation|d achats?|alimentaires?)|achats? (?:reguliers?|frequents?|repetes?)|produits? (?:reguliers?|frequents?|repetes?|les plus achetes)|articles? (?:reguliers?|frequents?|les plus achetes)|(?:j achete|je rachete|mi achete|mi asete|mi aste) (?:le plus|souvent|regulierement)|(?:achetes?|achete) (?:regulierement|souvent|le plus souvent)|(?:out|mes) bann achats)\b/.test(t)
}

// Personal requests for analysis are distinct from generic nutrition advice
// and from simple navigation to the purchases screen.
export function isPersonalPurchaseAnalysisQuestion(question = "") {
  const t = normalize(question)
  if (/^(?:quels produits de mes achats ont change de prix|quelles economies possibles sur mes achats|kels produits dann mon bann achats la sanze de pri|kels lekonomi possibles su mon bann achats|prepare mon liste courses selon mon bann labitid d achat|poukwa mi depanse (?:plis|moins) pou mon bann courses)$/.test(t)) return true
  if (/\b(?:ou (?:voir|trouver|consulter)|comment (?:acceder|ouvrir|consulter)|ouvrir (?:la rubrique|mes achats))\b/.test(t)) return false
  if (/\b(?:mes courses|mes achats|mes depenses alimentaires|mon budget courses|mon budget alimentaire|mes tickets|mes habitudes d achat|mes habitudes alimentaires)\b/.test(t) &&
      /\b(?:economiser|economies|reduire|gagner|coutent plus cher|coutent moins cher|ont augmente|ont diminue|liste de courses|liste d achats|quoi racheter|quoi acheter|prochaines courses|progres|evolution|depense moins|depense plus|par rapport au mois dernier|compare les depenses)\b/.test(t) &&
      !/\b(?:caf|rsa|ccas|aide alimentaire|plus de quoi manger|pas de quoi manger|fiction|imagine|invente)\b/.test(t)) return true
  return /\b(?:mon alimentation|mes habitudes alimentaires|mon regime alimentaire|ma facon de manger|ce que j achete|ce que je mange|ce que je consomme|dans mes achats|dans mes tickets|selon mes achats|d apres mes achats|a partir de mes achats|mes produits achetes|mes tickets de caisse|out bann achats|sak mi aste|sak mi achete|out manze)\b/.test(t) ||
    /\b(?:analyse|analyser|regarde|examiner|etudier|ameliorer|ameliore|avis|conseil|conseils|penses tu|que penses).{0,65}\b(?:mes achats|mes courses|mes tickets|mes produits|ma consommation)\b/.test(t)
}

export function buildShoppingHabitSummary(items = [], { available = true, receipts = [], now = new Date() } = {}) {
  const cutoff = new Date(now); cutoff.setDate(cutoff.getDate() - 90)
  const start = cutoff.toISOString().slice(0, 10), end = new Date(now).toISOString().slice(0, 10)
  const byReceipt = new Map(receipts.map(r => [String(r.id), r.purchase_date]))
  const groups = new Map(), visits = new Set(), seen = new Set(), familyRows = []
  if (available) for (const item of items) {
    if (item?.needs_review || !evaluateSavingsProductEligibility(item).eligible) continue
    const key = shoppingProductGroupingKey(item)
    const receipt = item.receipt_id ? String(item.receipt_id) : ""
    const date = String(byReceipt.get(receipt) || item.purchase_date || item.created_at || "").slice(0, 10)
    if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < start || date > end) continue
    if (item.id && seen.has(String(item.id))) continue
    if (item.id) seen.add(String(item.id))
    const visit = receipt ? "receipt:" + receipt : "date:" + date
    const label = String(item.product_name || item.normalized_name || "").trim().slice(0, 100)
    if (!label) continue
    const row = groups.get(key) || { label, visits: new Set(), days: new Set() }
    row.visits.add(visit); row.days.add(date); visits.add(visit)
    groups.set(key, row)
    familyRows.push({...item, receipt_id: visit, created_at: date})
  }
  // Purchase intervals describe recorded shopping only, never actual stock or waste.
  const replenishment=[...groups.values()].flatMap(r=>{
    const days=[...r.days].sort()
    if(days.length<4||r.visits.size<4)return []
    const gaps=days.slice(1).map((d,i)=>(Date.parse(d)-Date.parse(days[i]))/86400000)
    if(gaps.some(g=>!Number.isInteger(g)||g<=0))return []
    const sorted=[...gaps].sort((a,b)=>a-b),mid=Math.floor(sorted.length/2)
    const median=sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2
    if(median<2||median>30)return []
    const regular=gaps.filter(g=>g>=median*.5&&g<=median*1.5).length/gaps.length
    if(regular<.75)return []
    const last=days[days.length-1],age=(Date.parse(end)-Date.parse(last))/86400000
    if(!Number.isFinite(age)||age<0||age>30)return []
    return [{label:r.label,purchaseDays:days.length,purchaseVisits:r.visits.size,typicalGapDays:median,lastObservedAt:last,daysSinceLast:age}]
  }).sort((a,b)=>b.purchaseDays-a.purchaseDays||a.label.localeCompare(b.label)).slice(0,20)
  return { available, start, end, observedVisits: visits.size,replenishment,
    families: buildShoppingHabitFamilies(familyRows).filter(f => f.receiptCount >= 2).map(f => ({label:f.label, purchaseVisits:f.receiptCount, variants:f.variants.slice(0,3).map(v=>v.label.slice(0,100))})).slice(0,8),
    recentProducts: [...groups.values()].map(r=>({label:r.label,purchaseVisits:r.visits.size,purchaseDays:r.days.size})).sort((a,b)=>b.purchaseVisits-a.purchaseVisits||a.label.localeCompare(b.label)).slice(0,25),
    products: [...groups.values()].filter(r => r.visits.size >= 2 && r.days.size >= 2)
      .map(r => ({ label: r.label, purchaseVisits: r.visits.size, purchaseDays: r.days.size }))
      .sort((a,b) => b.purchaseVisits - a.purchaseVisits || a.label.localeCompare(b.label)).slice(0, 10) }
}

export function buildLocalShoppingHabitAnswer({ question = "", insights = {}, language = "fr", unavailable = false } = {}) {
  const t = normalize(question)
  const wantsRecurringSavings = isShoppingHabitQuestion(question) && /\b(?:economis\w*|economies?|moins cher|reduire|ekonomiz\w*|lekonomi\w*)\b/.test(t) && !/\b(?:sans|sauf|ne veux pas|pas de|exclu\w*|mois dernier|cette semaine|cette annee|depuis|combien|caf|rsa|aide alimentaire|allerg\w*|regime|diabete|fiction|imagine|invente)\b/.test(t) && (String(question).match(/\?/g)||[]).length<=1
  if(wantsRecurringSavings && !/\b(?:et aussi|puis|et pourquoi|et comment|et quels autres)\b/.test(t)){
    const kr=["kreol","kr","cr"].includes(language)
    const h=insights.shoppingHabits
    const observed=h?.available===true && !unavailable && insights.dataAvailability?.shoppingItems!==false
    const list=observed?[...(h.products||[]),...(h.recentProducts||[])]:[]
    const valid=list.filter(p=>typeof p?.label==="string"&&Number(p.purchaseDays)>=2&&Number(p.purchaseVisits)>=2)
    // Do not let a weaker duplicate overwrite stronger recorded evidence.
    const unique=[...new Map([...valid].sort((a,b)=>a.purchaseDays-b.purchaseDays||a.purchaseVisits-b.purchaseVisits).map(p=>[normalize(p.label),p])).values()].sort((a,b)=>b.purchaseDays-a.purchaseDays||b.purchaseVisits-a.purchaseVisits)
    const rules=[
      [/^(?:(?:pack|brique|bouteille|lot) (?:de )?)?lait\b|\blait (?:uht|demi ecreme|entier|ecreme|frais)\b/, /\b(?:infantile|bebe|maternel|poudre|concentre|coco|amande|soja|avoine|chocolat|dessert|corps|biscuits?|gateaux?|pain|brioche|creme|yaourts?)\b/, "Comparez le prix au litre des laits équivalents. Si vous jetez régulièrement du lait après ouverture, un plus petit format peut revenir moins cher malgré son prix au litre.", "Compare pri litre bann laits pareils. Si ou i zèt souvent lait apré ouverture, in ti format pé revient moins cher minm si son pri litre lé pli haut."],
      [/\b(?:lessive|detergent linge)\b/, /\b(?:lave vaisselle|jouet)\b/, "Comparez le prix par lavage avec la dose adaptée à votre linge et à la dureté de l'eau : une capsule ou un bouchon ne correspond pas toujours à un lavage.", "Compare pri par lavage ek dose adaptée out linge ek dureté delo : in capsule ou in bouchon i correspond pa toujours à in lavage."],
      [/\b(?:cafe|nespresso|dolce gusto)\b/, /\b(?:glace|dessert|gateau|bonbon|arome|filtre)\b/, "Comparez le coût par tasse. Si vous possédez déjà une cafetière à filtre ou à piston, le café moulu peut revenir moins cher que les capsules, sans boire moins de café.", "Compare coût par tasse. Si ou nana déjà cafetière filtre ou piston, café moulu pé revient moins cher que capsules, san boire moins café."],
      [/^(?:riz|pates|spaghetti|macaroni|farine|lentilles)\b/, /\b(?:cuit|cuits|prepare|cuisines|plat|salade)\b/, "Comparez le prix au kilo : un sac de 5 kg peut être plus cher au kilo que plusieurs petits paquets. Gardez seulement la quantité que vous pouvez conserver au sec.", "Compare pri kilo : in sac 5 kg pé être pli cher au kilo que plusieurs ti pakets. Garde zis quantité ou pé conserve au sec."],
      [/\b(?:yaourts?|yogourts?)\b/, /\b(?:jouet|shampooing)\b/, "Si vous aimez les yaourts nature, ajoutez vous-même un fruit mûr. Si vous possédez déjà une yaourtière, comparez aussi le coût du lait et des ferments avec celui de vos pots habituels.", "Si ou i aime yaourts nature, azoute ou-même in fruit mûr. Si ou nana déjà yaourtière, compare coût lait ek ferments ek sak out pots habituels."],
      [/\bhuile (?:de |d )?(?:tournesol|olive|colza|arachide)\b/, /\b(?:moteur|essentielle|massage|cheveux|peau|corps|savon)\b/, "Gardez une huile de caractère pour les assaisonnements et comparez les huiles moins chères adaptées à la cuisson, si leur goût vous convient.", "Garde dilwil ek beaucoup goût pou assaisonnements ek compare dilwils moins chères adaptées cuisson si zot goût i convient aou."],
      [/\b(?:sodas?|colas?|limonades?|boissons? gazeuses?)\b/, /\b(?:arome|bonbon|jouet|sirop|sans sucre|zero|light|energisante)\b/, "Si vous appréciez les boissons aromatisées, comparez le coût au litre d'un sirop dilué dans l'eau plate ou gazeuse. Vous choisissez la quantité de sirop et l'eau reste la boisson du quotidien.", "Si ou i aime boissons aromatisées, compare coût litre sirop mélangé ek delo plate ou gazeuse. Ou choisi quantité sirop ek delo i reste boisson chaque zour."],
      [/\b(?:biscuits?|madeleines?|pancakes?|gateaux?)\b/, /\b(?:chien|chat|animal|croquettes|jouet|farine|preparation|au lait|sans gluten|sans sucre|proteine)\b/, "Si cela vous convient, un gâteau au yaourt ou des pancakes maison demandent quelques minutes de préparation avant cuisson. Vous pouvez congeler des portions pour plusieurs goûters.", "Si sa i convient aou, gâteau yaourt ou pancakes fé la kaz i demande quelques minutes préparation avan cuisson. Ou pé congèle portions pou plusieurs goûters."],
      [/\b(?:papier toilette|papier hygienique)\b/, /\b(?:jouet)\b/, "Comparez le prix pour 100 feuilles, à dimensions et épaisseur comparables.", "Compare pri pou 100 feuilles dimensions ek épaisseur pareilles."],
      [/^(?:oeufs?|œufs?)\b/, /\b(?:chocolat|bonbon)\b/, "Comparez des œufs de même calibre et mode d'élevage : le premier chiffre imprimé sur l'œuf renseigne sur son mode d'élevage.", "Compare zeufs minm calibre ek mode élevage : premier chiffre écrit su zeuf i renseigne su mode élevage."],
      [/\b(?:thon|sardines?|maquereaux?)\b.*\b(?:conserve|boite|nature|au naturel|a l huile|egoutte)\b/, /\b(?:frais|surgele)\b/, "Comparez le prix au kilo égoutté si vous ne consommez pas le liquide.", "Compare pri kilo égoutté si ou manz pa liquide."]
    ]
    const chosen=[]
    for(const rule of rules){const p=unique.find(p=>rule[0].test(normalize(p.label))&&!rule[1].test(normalize(p.label)));if(p)chosen.push({p,advice:rule[kr?3:2]})}
    chosen.sort((a,b)=>b.p.purchaseDays-a.p.purchaseDays)
    if(!chosen.length)return null
    const selected=chosen.slice(0,5)
    const safeLabel=value=>String(value||"").replace(/[\\*_`<>\r\n]/g," ").trim().slice(0,100)
    const money=value=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(value)
    const day=value=>typeof value==="string"&&/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value)?value.slice(0,10):""
    const latest=day(h.end), latestMs=Date.parse(latest+"T00:00:00Z")
    const earliest=Number.isFinite(latestMs)?new Date(latestMs-30*86400000).toISOString().slice(0,10):""
    const dated=observed&&earliest&&insights.savings?.hasReliableComparison===true&&Array.isArray(insights.savings.suggestions)?insights.savings.suggestions:[]
    const comparisonFor=p=>dated.filter(c=>{
      const ref=day(c.referenceDate),alt=day(c.lastObservedAt)
      return c.wording==="historical_observation"&&normalize(c.product)===normalize(p.label)&&ref>=earliest&&ref<=latest&&alt>=earliest&&alt<=latest&&alt<=ref&&Number(c.comparedStoresCount)>=2&&safeLabel(c.referenceStore)&&safeLabel(c.bestStore)&&normalize(c.referenceStore)!==normalize(c.bestStore)&&Number.isFinite(c.referencePrice)&&Number.isFinite(c.alternativePrice)&&c.referencePrice>c.alternativePrice&&c.alternativePrice>0&&Number.isFinite(c.potentialSaving)&&c.potentialSaving>0&&(!c.normalizedComparison||["€/kg","€/L","€/unité"].includes(c.unitLabel))
    }).sort((a,b)=>String(b.referenceDate).localeCompare(String(a.referenceDate)))[0]
    let comparisons=0
    const lines=selected.map(({p,advice})=>{
      const c=comparisonFor(p)
      let detail=""
      if(c){
        comparisons++
        const unit=c.normalizedComparison?c.unitLabel.slice(1):""
        const ref=day(c.referenceDate).split("-").reverse().join("/")
        const alt=day(c.lastObservedAt).split("-").reverse().join("/")
        detail=" "+(kr?"Pri observés dann out historique : ":"Prix observés dans votre historique : ")+money(c.referencePrice)+unit+" ("+safeLabel(c.referenceStore)+", "+ref+") ; "+money(c.alternativePrice)+unit+" ("+safeLabel(c.bestStore)+", "+alt+"). "+(c.normalizedComparison?(kr?"Écart su pri unitaire : ":"Écart sur le prix unitaire : "):(kr?"Différence pou même format : ":"Écart potentiel pour le même format : "))+money(c.normalizedComparison?c.referencePrice-c.alternativePrice:c.potentialSaving)+unit+"."
      }
      return "- **"+safeLabel(p.label)+"** — "+p.purchaseDays+(kr?" zour achat observés. ":" jours d'achat observés. ")+advice+detail
    })
    const caveat=comparisons?(kr?"Sé bann anciens pri, zot pé avoir sanzé. Avan sanz magasin, gad si trajet i vaut le coup. Pou calcule out lékonomi su in mwa, i fodré koné quantité ou aste vraiment.":"Ces prix ne sont pas garantis aujourd'hui. Avant de changer de magasin, vérifiez aussi si le déplacement vaut le coup. Pour estimer vos économies sur un mois, il faudrait connaître les quantités que vous achetez réellement."):(kr?"Out tikés i donne déjà in lide. Pou koné combien ou pé économise vraiment, i fodré bann pri récents nou pé compare.":"On peut repérer des pistes grâce à vos tickets, mais pas encore chiffrer ce que vous gagneriez sans prix unitaires comparables récents.")
    return {answer:(kr?"Kan mi gad out bann achats su 90 derniers zour, voilà bann produits oussa mi commenceré rod lékonomi :":"En regardant vos achats des 90 derniers jours, voici les produits sur lesquels je commencerais à chercher des économies :")+"\n\n"+lines.join("\n")+"\n\n"+caveat,source:"local_recurring_purchase_savings"}
  }
  if (isPersonalPurchaseAnalysisQuestion(question) || !isShoppingHabitQuestion(question) || (String(question).match(/\?/g) || []).length > 1 || /\b(?:et|puis|aussi|pourquoi|comment|combien|economiser|economies|compare|comparaison|mois dernier|cette semaine|cette annee|depuis|en janvier|en fevrier|en mars|en avril|en mai|en juin|en juillet|en aout|en septembre|en octobre|en novembre|en decembre)\b/.test(t)) return null
  const h = insights.shoppingHabits
  const kr = ["kreol","kr","cr"].includes(language)
  if (unavailable || !h?.available) return { answer: kr ? "Mi pé pa vérifie out bann achats pou l'instant." : "Je ne peux pas vérifier vos achats enregistrés pour le moment.", source:"local_shopping_habits" }
  if (!h.products.length && !h.families?.length) return { answer: kr ? "Mi nana pa ankor assez tiké pou repère bann produits ou achète souvent." : "Je n'ai pas encore assez d'achats enregistrés sur des jours différents pour dégager vos habitudes. Elles deviendront plus visibles à mesure que vous ajouterez des tickets.", source:"local_shopping_habits" }
  const lines = h.products.slice(0,5).map((p,i) => (i+1)+". **"+p.label+"** — "+p.purchaseVisits+(kr?" achats observés":" passages d'achat observés"))
  const families = (h.families || []).slice(0,4).map(f=> "**"+f.label+"** — "+f.purchaseVisits+(kr?" achats observés":" passages observés"))
  const familyText = families.length ? "\n\n"+(kr?"Bann familles produits :":"Familles de produits récurrents :")+"\n"+families.join("\n") : ""
  return { answer: (kr ? "Dapré out bann tiké anrezistrés su 90 derniers jours :" : "Voici ce qui revient le plus souvent dans vos tickets des 90 derniers jours :") + "\n\n"+lines.join("\n")+familyText+"\n\n"+(kr?"Sa lé bann achats observés, pa quantité consommée.":"Ce sont les produits qui reviennent le plus souvent sur vos tickets, pas forcément ceux que vous consommez le plus."),source:"local_shopping_habits" }
}
