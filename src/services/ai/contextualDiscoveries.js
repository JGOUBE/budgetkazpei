import { ADVISOR_DISCOVERIES } from "./advisorDiscoveries.js"

const normalize = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim()
const catalog = new Map(ADVISOR_DISCOVERIES.map(item => [item.id,item]))
const rules = [
  { id:"drained", match:/\b(?:thon|sardines?|maquereaux?|pois chiches)\b/, scope:/\b(?:thon|sardines?|maquereaux?|conserves?|pois chiches)\b/ },
  { id:"coffee-prepared", match:/\b(?:capsules? (?:de )?cafe|nespresso|dolce gusto|dosettes? (?:de )?cafe)\b/, scope:/\b(?:cafe|capsules?|dosettes?)\b/ },
  { id:"dose", match:/\b(?:lessive|detergent linge)\b/, scope:/\b(?:lessive|lavages?|linge)\b/ },
  { id:"shopping-paper-sheets", match:/\b(?:papier toilette|papier hygienique)\b/, scope:/\b(?:papier toilette|rouleaux?)\b/ },
  { id:"concentrate", match:/\bsirop\b/, scope:/\b(?:sirop|boissons?)\b/ },
  { id:"pack", match:/\b(?:yaourts?|yogourts?)\b/, scope:/\b(?:yaourts?|yogourts?|desserts?)\b/ },
  { id:"shopping-cleaner-refill", match:/\b(?:liquide vaisselle|savon liquide|nettoyant menager)\b/, scope:/\b(?:entretien|menage|savon|vaisselle|recharges?)\b/ },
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
  const products=h.products.filter(p=>Number(p.purchaseVisits)>=2&&Number(p.purchaseDays)>=2&&typeof p.label==="string")
  for(const rule of rules) {
    if(recent.has(rule.id)||(!broad&&!rule.scope.test(q))) continue
    const product=products.find(p=>rule.match.test(normalize(p.label)))
    if(!product) continue
    // Do not add a generic tip if the answer already discusses the same mechanism.
    const tip=catalog.get(rule.id)
    if(!tip) continue
    const markers={drained:/poids egoutte|sans le liquide/, "coffee-prepared":/par tasse|cafe moulu/, dose:/par lavage|par dose/, "shopping-paper-sheets":/nombre de feuilles/, concentrate:/litre prepare|litre de boisson/, pack:/grand pot|petits pots/, "shopping-cleaner-refill":/recharge/, "shopping-bread-frequency":/pain.{0,60}semaine/}
    if(markers[rule.id]?.test(a)) continue
    const kr=["kreol","kr","cr"].includes(language)
    return {id:tip.id,title:kr?tip.titleKr:tip.title,body:kr?tip.bodyKr:tip.body,
      reason:kr?"Dapré bann produits repérés plusieurs zour dann out tikés :":"En lien avec vos achats repérés sur plusieurs jours :"}
  }
  return null
}
