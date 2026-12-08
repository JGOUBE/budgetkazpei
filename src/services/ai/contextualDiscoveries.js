import { ADVISOR_DISCOVERIES } from "./advisorDiscoveries.js"

const normalize = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/œ/g,"oe").replace(/æ/g,"ae").replace(/[^a-z0-9]+/g," ").trim()
const catalog = new Map(ADVISOR_DISCOVERIES.map(item => [item.id,item]))
const rules = [
  { id:"milk-liter", match:/\b(?:lait (?:uht|demi ecreme|entier|ecreme|frais)|(?:brique|bouteille|pack) de lait|lait)\b/, scope:/\b(?:lait|briques? de lait)\b/ },
  { id:"drained", match:/\b(?:thon|sardines?|maquereaux?|pois chiches en conserve)\b/, scope:/\b(?:thon|sardines?|maquereaux?|conserves?|pois chiches)\b/ },
  { id:"coffee-prepared", match:/\b(?:capsules? (?:de )?cafe|nespresso|dolce gusto|dosettes? (?:de )?cafe)\b/, scope:/\b(?:cafe|capsules?|dosettes?)\b/ },
  { id:"dose", match:/\b(?:lessive|detergent linge)\b/, scope:/\b(?:lessive|lavages?|linge)\b/ },
  { id:"shopping-paper-sheets", match:/\b(?:papier toilette|papier hygienique)\b/, scope:/\b(?:papier toilette|rouleaux?)\b/ },
  { id:"concentrate", match:/\bsirop\b/, scope:/\b(?:sirop|boissons?)\b/ },
  { id:"pack", match:/\b(?:yaourts?|yogourts?)\b/, scope:/\b(?:yaourts?|yogourts?|desserts?)\b/ },
  { id:"shopping-cleaner-refill", match:/\b(?:liquide vaisselle|savon liquide|nettoyant menager)\b/, scope:/\b(?:entretien|menage|savon|vaisselle|recharges?)\b/ },
  { id:"yield", match:/\b(?:poulet entier|cuisses? de poulet|pilon(?:s)? de poulet|cotes? de porc|cotelettes?|travers de porc)\b/, scope:/\b(?:viande|poulet|porc|os|cuisses?|pilons?)\b/ },
  { id:"frozen-yield", match:/\b(?:carottes?|courgettes?|choux fleurs?|brocolis?|haricots verts?|poireaux?)\b/, scope:/\b(?:legumes?|carottes?|courgettes?|brocolis?|haricots verts?|poireaux?)\b/ },
  { id:"lentils", match:/\b(?:lentilles|haricots rouges|haricots blancs|pois chiches)\b/, scope:/\b(?:lentilles|haricots|pois chiches|grains)\b/ },
  { id:"shopping-drink-small-bottles", match:/\b(?:jus de fruits?|jus d orange|soda|cola|limonade|boisson gazeuse)\b/, scope:/\b(?:jus|sodas?|cola|limonade|boissons?)\b/ },
  { id:"shopping-snack-unit", match:/\b(?:biscuits?|gateaux?|madeleines?|barres? cerealieres?)\b/, scope:/\b(?:gouter|biscuits?|gateaux?|madeleines?|barres?)\b/ },
  { id:"shopping-fruit-piece-kilo", match:/\b(?:mangues?|ananas|papayes?|avocats?)\b/, scope:/\b(?:fruits?|mangues?|ananas|papayes?|avocats?)\b/ },
  { id:"condiment-servings", match:/\b(?:moutarde|mayonnaise|ketchup)\b/, scope:/\b(?:condiments?|sauces?|moutarde|mayonnaise|ketchup)\b/ },
  { id:"cooking-oil-use", match:/\bhuile (?:de |d )?(?:tournesol|olive|colza|arachide)\b/, scope:/\b(?:huile|huiles|cuisson)\b/ },
  { id:"price-per-egg", match:/\b(?:oeufs?|œufs?)\b/, scope:/\b(?:oeufs?|œufs?|omelette)\b/ },
  { id:"waste-herbs-quantity", match:/\b(?:persil|coriandre|basilic|ciboulette)\b/, scope:/\b(?:herbes|persil|coriandre|basilic|ciboulette|aromates)\b/ },
  { id:"fruit-ripeness-plan", match:/\bbananes?\b/, scope:/\b(?:bananes?|fruits?)\b/ },
  { id:"shopping-trashbag-size", match:/\b(?:sacs? poubelles?|sacs? a dechets)\b/, scope:/\b(?:poubelles?|dechets|sacs?)\b/ },
  { id:"shopping-bread-frequency", match:/\b(?:pain|baguette)\b/, scope:/\b(?:pain|baguette)\b/ },
]
const savings = /\b(?:economis\w*|economies?|ekonomiz\w*|lekonomi\w*|reduire|reduk\w*|moins cher|depenser moins|gagne larzan|baisse\w*|astuces?|conseils?|bonnes affaires)\b/
const generalShopping = /\b(?:mes courses|mes achats|mon budget alimentaire|mon budget courses|mes tickets|out bann achats|mon bann achats|mon courses|mon bann courses|mes depenses alimentaires)\b/
const excluded = /\b(?:sans changer|ne veux pas|ne veut pas|pas de|sans cuisson|sans cuisiner|allerg\w*|intoler\w*|regime|diabete|urgence|aide alimentaire|caf|rsa|ccas|fiction|invente|imagine|hypothetique|pas envie|pa envie|mi ve pa|mi veu pa|pa besoin)\b/
// Recurring expenses are used only when their availability and labels are confirmed.
const chargeRules = [
 {id:"duplicate-benefits",scope:/\b(?:assurances?|garanties?|mutuelle)\b/,match:/\b(?:assurance|assurances|mutuelle|protection juridique|assistance)\b/,min:2,skip:/doublon|deux fois|protections similaires/},
 {id:"monthly-fee",scope:/\b(?:assurances?|cotisations?)\b/,match:/\b(?:assurance|assurances|mutuelle)\b/,skip:/paiement annuel|payer a l annee|par an|douze mois|douz mwa|su in an/},
 {id:"bank-package",scope:/\b(?:banque|bancaires?|carte bancaire)\b/,match:/\b(?:forfait bancaire|frais bancaires|cotisation carte|carte bancaire)\b/,skip:/services utilises|forfait bancaire|(?:banques?|bank) en ligne|carte.{0,35}(?:gratuit|sans cotisation|san cotisation)/},
 {id:"subscription-device-installments",scope:/\b(?:telephone|mobile|forfait|telephonie)\b/,match:/\b(?:telephone|mobile|sosh|orange|sfr|free mobile|bouygues|zeop)\b/,skip:/paiement du telephone|fin du financement/},
 {id:"subscription-free-tier",scope:/\b(?:abonnements?|applications?|logiciels?)\b/,match:/\b(?:application|logiciel|abonnement numerique|stockage cloud)\b/,skip:/formule gratuite|version gratuite/},
 {id:"streaming-rotation",scope:/\b(?:abonnements?|streaming|netflix|disney|prime video)\b/,match:/\b(?:netflix|disney|prime video|paramount|max streaming|canal plus|streaming)\b/,min:2,skip:/altern(?:er|e|ez)|rotation|un seul abonnement|(?:abonnements?|abonne).{0,80}(?:uniquement|zis).{0,30}(?:mois|mwa)/},
 {id:"subscription-gym-pause",scope:/\b(?:sport|salle de sport|abonnements?)\b/,match:/\b(?:salle de sport|fitness|basic fit|keep cool)\b/,skip:/suspension|mettre en pause/},
 {id:"offpeak",scope:/\b(?:electricite|kouran|edf|factures? d electricite)\b/,match:/\b(?:edf|electricite|kouran)\b/,skip:/heures creuses|heures pleines/},
 {id:"water-fixed-part",scope:/\b(?:eau|delo|factures? d eau)\b/,match:/\b(?:eau|delo|cise|run eo|runeo|veolia eau)\b/,skip:/part fixe|prix de l abonnement/},
 {id:"rental-charge-detail",scope:/\b(?:loyer|logement|charges locatives)\b/,match:/\b(?:loyer|charges locatives|location logement)\b/,skip:/charges comprises|charges incluses/},
 {id:"insurance-mileage",scope:/\b(?:voiture|loto|automobile|assurance auto)\b/,match:/\b(?:assurance auto|assurance voiture|assurance automobile)\b/,skip:/kilometrage|kilometres par an/},
 {id:"credit-refinance",scope:/\b(?:credits?|prets?|emprunts?)\b/,match:/\b(?:credit|pret|emprunt)\b/,min:2,skip:/regroup|rachat/},
 {id:"credit-existing",scope:/\b(?:credits?|prets?|emprunts?|paiements en plusieurs fois)\b/,match:/\b(?:credit|pret|emprunt|paiement fractionne|paiement en plusieurs fois)\b/,min:2,skip:/dates? de fin|dernier paiement/},
]
function chargeDiscovery({q,a,insights,recent,language}) {
 if(insights.dataAvailability?.recurringCharges!==true||!Array.isArray(insights.recurringCharges))return null
 const rows=insights.recurringCharges.filter(x=>x&&Number(x.montant??x.amount)>0).map(x=>({label:normalize(x.nom||x.label||""),id:String(x.id??"") })).filter(x=>x.label)
 const unique=[...new Map(rows.map(x=>[x.id||x.label,x])).values()]
 const broad=/\b(?:mes charges fixes|mes factures|mes depenses fixes|mon budget global|out bann charges|mon bann charges)\b/.test(q)&&!chargeRules.some(r=>r.scope.test(q))
 for(const rule of chargeRules){
  if(recent.has(rule.id)||(!broad&&!rule.scope.test(q))||rule.skip.test(a))continue
  if(unique.filter(x=>rule.match.test(x.label)).length<(rule.min||1))continue
  const tip=catalog.get(rule.id);if(!tip)continue
  const kr=["kreol","kr","cr"].includes(language)
  return {id:tip.id,title:kr?tip.titleKr:tip.title,body:kr?tip.bodyKr:tip.body,reason:kr?"In lide en lien ek out bann charges enregistrées :":"Une piste en lien avec vos charges enregistrées :"}
 }
 return null
}
const recentAnswerText = history => (Array.isArray(history) ? history : []).slice(0,3).map(turn=>normalize(turn?.answer)).filter(Boolean).join(" \n ")
const genericAnswer = /\b(?:pas assez|aucune donnee|aucun ticket|aucun achat|impossible de|ne peux pas|indisponible|pas encore assez|mi pe pa|mi nana pa)\b/

// Deliberately conservative: only explicit savings requests, repeated verified
// purchases, and a curated topic match. No inference about consumption or savings.
export function selectContextualDiscovery({question="",answer="",insights={},history=[],language="fr",mode="general",unavailable=false}={}) {
  const q=normalize(question), a=normalize(answer)
  const discussed = a + " \n " + recentAnswerText(history)
  if (unavailable || !["general","budget_depenses"].includes(mode) || !savings.test(q) || excluded.test(q) || !a || genericAnswer.test(a)) return null
  const recent=new Set((Array.isArray(history)?history:[]).slice(0,20).flatMap(item=>[item?.discoveryId,item?.contextualDiscovery?.id]).filter(Boolean))
  const chargeTip=chargeDiscovery({q,a:discussed,insights,recent,language})
  if(chargeTip)return chargeTip
  if (/\b(?:credit|pret|dette|assurance|loyer)\b/.test(q)) return null
  const h=insights.shoppingHabits
  if (h?.available!==true || insights.dataAvailability?.shoppingItems===false || !Array.isArray(h.products)) return null
  const broad=generalShopping.test(q)&&!rules.some(rule=>rule.scope.test(q))
  if (!broad && !rules.some(rule=>rule.scope.test(q))) return null
  const products=[...h.products,...(Array.isArray(h.recentProducts)?h.recentProducts:[])].filter(p=>Number(p.purchaseVisits)>=2&&Number(p.purchaseDays)>=2&&typeof p.label==="string")
  const matches=(rule,p)=>{
    const label=normalize(p.label)
    if(!rule.match.test(label)||/\b(?:jouet|shampooing|parfum|croquettes|chat|chien|animal|litiere|bonbon|arome artificiel)\b/.test(label))return false
    if(rule.id==="milk-liter")return /^(?:(?:pack|brique|bouteille|lot) (?:de )?)?lait\b|\blait (?:uht|demi ecreme|entier|ecreme|frais)\b/.test(label)&&!/\b(?:infantile|bebe|maternel|croissance|poudre|concentre|coco|amande|soja|avoine|chocolat|chocolate|dessert|corps|demaquillant|toilette|fermente|ribot|chevre|brebis|biscuits?|gateaux?|pain|brioche|creme|confiture|bonbons?|yaourts?)\b/.test(label)
    if(rule.id==="concentrate")return !/\b(?:medicament|toux|pharmacie|paracetamol|sirop d erable|sirop d agave|sirop de glucose)\b/.test(label)
    if(rule.id==="drained")return /\b(?:conserves?|boites?|egoutte|au naturel|a l huile|thon nature)\b/.test(label)&&!/\b(?:frais|surgeles?|filets? frais)\b/.test(label)
    return true
  }
  for(const rule of [...rules].sort((a,b)=>{const frequency=r=>Math.max(0,...products.filter(p=>matches(r,p)).map(p=>Number(p.purchaseDays)));return frequency(b)-frequency(a)})) {
    if(recent.has(rule.id)||(!broad&&!rule.scope.test(q))) continue
    const product=products.find(p=>matches(rule,p))
    if(!product) continue
    // Do not add a generic tip if the answer already discusses the same mechanism.
    const tip=catalog.get(rule.id)
    if(!tip) continue
    const markers={"milk-liter":/prix au litre|par litre|prix du lait|(?:petite?|ti) (?:format|brique)|demi litre|50 cl|lait.{0,45}(?:jete|zete|gaspill)/,drained:/poids egoutte|sans le liquide/, "coffee-prepared":/par tasse|cafe moulu|cafe.{0,40}(?:filtre|piston)/, dose:/par lavage|par dose|durete (?:de l eau|delo)|(?:deux|de) capsules/, "shopping-paper-sheets":/nombre de feuilles/, concentrate:/litre prepare|litre de boisson|sirop.{0,60}(?:eau|delo)|(?:eau|delo).{0,60}sirop/, pack:/yaourtiere|yaourts? maison|ferments? lactiques?/, "shopping-cleaner-refill":/recharge/, "shopping-bread-frequency":/(?:pain|baguette).{0,60}congel|congel.{0,60}(?:pain|baguette)/}
    const extraMarkers={yield:/sans os|avec os|partie comestible/, "frozen-yield":/surgeles?|epluchage/, lentils:/lentilles seches|poids cuit/, "shopping-drink-small-bottles":/prix au litre|grandes? bouteilles?/, "shopping-snack-unit":/par portion|par gouter|boite.{0,25}gouter|sachets? individuels?|emballages? individuels?/, "shopping-fruit-piece-kilo":/au kilo|poids du fruit/, "condiment-servings":/par utilisation|par repas|vinaigrette.{0,40}(?:maison|kaz)|(?:vinaigre|huile).{0,70}moutarde/, "cooking-oil-use":/huile.{0,60}(?:assaisonnement|cuisson)|(?:assaisonnement|cuisson).{0,60}huile/, "price-per-egg":/calibre|taille des oeufs/, "waste-herbs-quantity":/botte|herbes restantes|congel.{0,60}(?:herbes|persil|coriandre)|(?:herbes|persil|coriandre).{0,60}congel/, "fruit-ripeness-plan":/maturite|moins mur|(?:bananes?|fruits?).{0,60}(?:vertes?|mures?)/, "shopping-trashbag-size":/taille des sacs|volume de la poubelle|sacs?.{0,35}(?:specifiques?|speciaux|courants?)/}
    if(markers[rule.id]?.test(discussed)||extraMarkers[rule.id]?.test(discussed)) continue
    const kr=["kreol","kr","cr"].includes(language)
    return {id:tip.id,title:kr?tip.titleKr:tip.title,body:kr?tip.bodyKr:tip.body,
      reason:kr?"Dapré bann produits repérés plusieurs zour dann out tikés :":"En lien avec vos achats repérés sur plusieurs jours :"}
  }
  return null
}
