import { ADVISOR_DISCOVERIES } from "./advisorDiscoveries.js"

const normalize = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim()
const catalog = new Map(ADVISOR_DISCOVERIES.map(item => [item.id,item]))
const rules = [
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
const excluded = /\b(?:sans changer|ne veux pas|ne veut pas|pas de|sans cuisson|sans cuisiner|allerg\w*|intoler\w*|regime|diabete|urgence|aide alimentaire|caf|rsa|ccas|credit|pret|dette|assurance|loyer|fiction|invente|imagine|hypothetique|pas envie|pa envie|mi ve pa|mi veu pa|pa besoin)\b/
const genericAnswer = /\b(?:pas assez|aucune donnee|aucun ticket|aucun achat|impossible de|ne peux pas|indisponible|pas encore assez|mi pe pa|mi nana pa)\b/

// Deliberately conservative: only explicit savings requests, repeated verified
// purchases, and a curated topic match. No inference about consumption or savings.
export function selectContextualDiscovery({question="",answer="",insights={},history=[],language="fr",mode="general",unavailable=false}={}) {
  const q=normalize(question), a=normalize(answer)
  if (unavailable || !["general","budget_depenses"].includes(mode) || !savings.test(q) || excluded.test(q) || !a || genericAnswer.test(a)) return null
  const h=insights.shoppingHabits
  if (h?.available!==true || insights.dataAvailability?.shoppingItems===false || !Array.isArray(h.products)) return null
  const recent=new Set(history.slice(0,20).map(item=>item?.discoveryId).filter(Boolean))
  const broad=generalShopping.test(q)&&!rules.some(rule=>rule.scope.test(q))
  if (!broad && !rules.some(rule=>rule.scope.test(q))) return null
  const products=h.products.filter(p=>Number(p.purchaseVisits)>=2&&Number(p.purchaseDays)>=2&&typeof p.label==="string")
  for(const rule of rules) {
    if(recent.has(rule.id)||(!broad&&!rule.scope.test(q))) continue
    const product=products.find(p=>rule.match.test(normalize(p.label)) && !/\b(?:jouet|shampooing|parfum|croquettes|chat|chien|animal|litiere|bonbon|arome artificiel)\b/.test(normalize(p.label)))
    if(!product) continue
    // Do not add a generic tip if the answer already discusses the same mechanism.
    const tip=catalog.get(rule.id)
    if(!tip) continue
    const markers={drained:/poids egoutte|sans le liquide/, "coffee-prepared":/par tasse|cafe moulu/, dose:/par lavage|par dose/, "shopping-paper-sheets":/nombre de feuilles/, concentrate:/litre prepare|litre de boisson/, pack:/grand pot|petits pots/, "shopping-cleaner-refill":/recharge/, "shopping-bread-frequency":/pain.{0,60}semaine/}
    const extraMarkers={yield:/sans os|avec os|partie comestible/, "frozen-yield":/surgeles?|epluchage/, lentils:/lentilles seches|poids cuit/, "shopping-drink-small-bottles":/prix au litre|grandes? bouteilles?/, "shopping-snack-unit":/par portion|par gouter/, "shopping-fruit-piece-kilo":/au kilo|poids du fruit/, "condiment-servings":/par utilisation|par repas/, "cooking-oil-use":/mesur\w* l huile|quantite d huile/, "price-per-egg":/calibre|taille des oeufs/, "waste-herbs-quantity":/botte|herbes restantes/, "fruit-ripeness-plan":/maturite|moins mur/, "shopping-trashbag-size":/taille des sacs|volume de la poubelle/}
    if(markers[rule.id]?.test(a)||extraMarkers[rule.id]?.test(a)) continue
    const kr=["kreol","kr","cr"].includes(language)
    return {id:tip.id,title:kr?tip.titleKr:tip.title,body:kr?tip.bodyKr:tip.body,
      reason:kr?"Dapré bann produits repérés plusieurs zour dann out tikés :":"En lien avec vos achats repérés sur plusieurs jours :"}
  }
  return null
}
