import { hasExplicitCashEnvelope } from "../../supabase/functions/assistant-aisupabase/engine/routing/budgetScenarios.mjs"
import { findPrimaryAidTopicIds, normalizeAidTopicText } from "./aidTopics.js"

// Heuristics are deliberately conservative: they decide whether to retrieve
// personal budget/aid data, NEVER what factual answer the model should give.
// A general question should remain general, even during an aid conversation.
const SELF_CONTAINED_STARTS = /^(?:pourquoi|comment|combien|quel(?:le|les|s)?|qu(?:e| est ce qu| est ce que)|est ce que|peux tu|pourrais tu|explique|raconte|imagine|invente|ecris|ecrit|aide moi|donne moi|sais tu|qui |ou |quand |c est quoi|parle moi de|parle moi du|kosa|koman|poukoi|konbien|kombyin)\b/
const REFERENTIAL = /\b(?:ca|cela|cette aide|cet organisme|ce dossier|ce courrier|la meme aide|celui ci|celle ci|en beneficier|en profiter|l obtenir|la demander|le demander|ce montant|ses conditions|cette demarche|ce sujet|combien de temps faut il attendre|combien de jours pour recevoir|quel delai|dans combien de temps|et ensuite|et pour|et alors)\b/
const CREATIVE = /\b(?:imagine|invente|raconte une histoire|raconte moi une histoire|fiction|fictif|farfelu|farfelue|extraterrestre|dragon|licorne|magique|super heros|voyage dans le temps|sur la lune|lune en fromage|si les chats|si mon chat|chat president|lune.*fromage|si (?:la |le |les |mon |ma |un |une )?(?:lune|licorne|extraterrestre)|hypothese absurde)\b/
const AID_REQUEST = /\b(?:aides? financieres?|aides? sociales?|aides? pour|des aides|aides\b|une aide|montant de l aide|allocations?|subventions?|droit aux aides|droits sociaux|prestations? sociales?|caf|rsa|apl|fsl|ccas|mdph|prime d activite|cheque energie|pass sport|aide au logement|demande d aide|demander une aide|eligible a une aide|aide alimentaire|colis alimentaire|distribution de repas|banque alimentaire|epiceries? (?:sociales?|solidaires?)|panier solidaire|fami lien|k di le coeur|dal 974|secours catholique|croix rouge|unir oi|associations? d entraide|collectifs? de solidarite|accompagnement social|permanences? sociale|qui peut m aider|qui peut nous aider)\b/
const URGENT_SUPPORT_NEED = /\b(?:plus de quoi manger|pas de quoi manger|rien a manger|plus rien a manger|plus d argent pour manger|mon frigo est vide|mi nana pu manze|mi nana pu de koi manze|mi nana pi manze|je peux plus payer mon loyer|je ne peux plus payer mon loyer|menace d expulsion|menace d etre expulse|sans logement|je dors dehors)\b/
const PERSONAL_BUDGET = /\b(?:mon budget|mes budgets|mes depenses|ma depense|mon loyer|mon abonnement|mes revenus|mon revenu|mes charges|mes abonnements|mes economies|mes achats|ma liste de courses|mon panier|mes courses|mon argent|ma marge|combien j ai depense|combien je depense|ma facture|mes factures|reste t il|me reste|j ai paye|je paie|je depense|me coute|ai je depense|j ai depense|je gagne|euros? par mois|depenses alimentaires)\b/
// Wording for explicit personal breakdowns, including statements without "dépenses".
const PERSONAL_DISTRIBUTION = /\b(?:mes principales depenses|mes plus grosses depenses|mes (?:trois|3) (?:principaux|plus gros) postes|mes postes de depenses|repartition de mon budget|repartition de mes depenses|part de mes depenses|pourcentage de mes depenses)\b/
const NON_FINANCIAL = /\b(?:pollution|soleil|etoiles?|jupiter|saturne|planetes?|galaxie|animaux?|chats?|chiens?|football|course a pied|courses de chevaux|course de velo|basket ball|panier de basket|cuisson|cuisine|recette|plantes?|volcans?|vagues?|marees?|fantomes?|super pouvoirs?|licornes?|dinosaures?|conjugaison|poemes?|rime|humour|blague)\b/

// Associations and solidarity services are real advisor topics even when
// no financial keyword is used. A generic question ABOUT associations is not
// automatically a personal request for aid.
const LOCAL_SUPPORT_TOPIC = /\b(?:epiceries? (?:sociales?|solidaires?)|associations?|collectifs?|entraide|solidarite|restos du coeur|banque alimentaire|secours populaire|croix rouge|distribution alimentaire|colis alimentaires?|travailleur social|assistante sociale|point conseil budget|accompagnement social|maison des solidarites)\b/
const LOCAL_SUPPORT_NEED = /\b(?:je cherche|je voudrais|j ai besoin|besoin d|besoin de|qui peut m aider|ou (?:trouver|aller|m adresser)|vers qui|comment (?:obtenir|contacter|trouver)|a qui (?:parler|demander)|koman (?:trouve|gagn)|kot (?:mi|moin)|mi cherche|mi besoin|ou trouve)\b/
const FOOD_EMERGENCY = /\b(?:plus de quoi manger|pas de quoi manger|rien a manger|plus rien a manger|pas assez a manger|plus d argent pour manger|j ai faim et|mon frigo est vide)\b/
// A request for groceries or food assistance is never a request to compare
// previously recorded shopping statistics, even when it says "mes courses".
const FOOD_HARDSHIP = /\b(?:je (?:n? ?ai|suis)|j ai|on a|nous avons|mi|moin).{0,50}\b(?:pas|plus|du mal|difficile|galere|assez|pou paie).{0,65}\b(?:manger|nourrir|acheter|payer|courses?|repas|nourriture)\b|\b(?:plus assez|pas assez|pas de quoi|plus de quoi|du mal a payer|difficultes? a payer|galere a payer).{0,70}\b(?:manger|nourrir|acheter a manger|mes courses|les courses|repas|nourriture|alimentaire)\b/
const IMPOSSIBLE_TO_BUY_FOOD = /\b(?:je (?:ne )?(?:peux|arrive|parviens|reussis) (?:plus|pas)|je n ai (?:plus|pas) les moyens de).{0,60}\b(?:payer|acheter).{0,32}\b(?:courses?|repas|nourriture|aliments?)\b/
const KREOL_FOOD_HARDSHIP = /\b(?:mi|moin|nou).{0,35}\b(?:pu|pi|pa|gagne pu|arrive pu).{0,45}\b(?:manze|mange|nourriture|achete|acheter|course|repas)\b/
const SUPPORT_REQUEST_WORDS = /\b(?:quelles? associations?|quels? collectifs?|qui peut nous aider|peuvent m aider|peut m aider|pour m aider|pour nous aider|a qui dois je m adresser|qui contacter|ou je peux aller|besoin de soutien)\b/
const DIRECT_SUPPORT = /\b(?:je suis victime|je subis des violences|je vis des violences|victime de violences|violences conjugales|violences intrafamiliales|mon conjoint me frappe|on me harcele|je suis harcele|besoin de soutien scolaire|besoin d aide aux devoirs|je cherche du soutien scolaire|je recherche du soutien scolaire|mon enfant a des difficultes scolaires|mon enfant a besoin d aide aux devoirs)\b/

export function isLocalSupportRequest(question = "") {
  const text = normalizeAidTopicText(question)
  return FOOD_EMERGENCY.test(text) || FOOD_HARDSHIP.test(text) || IMPOSSIBLE_TO_BUY_FOOD.test(text) || KREOL_FOOD_HARDSHIP.test(text) || DIRECT_SUPPORT.test(text) ||
    (LOCAL_SUPPORT_TOPIC.test(text) && (LOCAL_SUPPORT_NEED.test(text) || SUPPORT_REQUEST_WORDS.test(text)))
}

export function looksPlayfulOrFictionalQuestion(question = "") {
  return CREATIVE.test(normalizeAidTopicText(question))
}

export function isSelfContainedNewQuestion(question = "") {
  const text = normalizeAidTopicText(question)
  if (!text) return false
  if (looksPlayfulOrFictionalQuestion(question)) return true
  if (/\b(?:nouveau sujet|autre question|changeons de sujet|sans rapport|rien a voir|parlons de)\b/.test(text)) return true
  if (REFERENTIAL.test(text)) return false
  // Brief complete requests can name an independent topic in just four words:
  // "Parle-moi du soleil", "C'est quoi un volcan ?", "Kosa i lé volcan ?".
  if (/^(?:parle moi (?:de|du|des)|c est quoi|kosa i le|kosa le|koman marche)\s+(?:(?:le|la|les|un|une|in|du|de)\s+)?[a-z]{4,}\b/.test(text)) {
    return true
  }
  if (!SELF_CONTAINED_STARTS.test(text)) {
    // Many fully explicit statements are not interrogatives: "Je voudrais
    // une recette de gâteau", "Explique-moi le fonctionnement d'un volcan".
    return /^(?:je (?:voudrais|veux|souhaite|cherche)|parle moi de|fais moi|montre moi)\b/.test(text)
      && text.split(" ").length >= 5
  }
  const tokens = text.split(" ")
  if (tokens.length < 5) return false
  // "Combien pour l'APL ?" is still an aid follow-up, whereas "Combien de
  // lunes a Jupiter ?" is a complete question.
  return true
}


// Contextual requests must not be reduced to the same budget summary.
// Explicit restrictions, rejected suggestions and requests for justification
// need the full question and the preceding exchange; specialized calculators
// and verified-source follow-ups may still answer deterministically.
export function requiresContextualAdvisorReasoning(question="",history=[]){
 const q=normalizeAidTopicText(question)
 if(!q||looksPlayfulOrFictionalQuestion(question))return false
 const prev=Array.isArray(history)?history[0]:null
 const financial=PERSONAL_BUDGET.test(normalizeAidTopicText(prev?.question||""))||
  /^(?:local_budget|local_recurring_purchase|local_shopping|local_purchase|local_financial|local_cash|local_reunion)/.test(String(prev?.source||""))||
  /^(?:budget_depenses|trouver_aide)$/.test(String(prev?.mode||""))
 const explicit=/\b(?:sans (?:changer (?:de magasin|de marque|mes habitudes alimentaires)|reduire (?:les quantites|la qualite|mes repas)|toucher a|faire plusieurs magasins|trajet supplementaire|investir|cuisiner)|je (?:ne )?(?:veux|souhaite) pas (?:changer|reduire|supprimer|toucher|cuisiner)|je prefere (?:garder|conserver)|je fais deja attention a tout|economies auxquelles je n aurais pas pense)\b/.test(q)
 const target=/\b(?:economis\w*|economies?|budget|depenses|courses|achats|payer moins|reduire)\b/.test(q)
 if(explicit&&(financial||target))return true
 // A judgement or a plan is not a request for a statistic. Route the full
 // question to the reasoning engine even if a budget keyword matches locally.
 const novel=/\b(?:auxquelles? je n aurais (?:probablement |jamais |peut etre )?pas pense|moins evident\w*|inattendu\w*|insoupconne\w*|je fais deja attention|que peux tu (?:reellement |vraiment )?m apporter de plus)\b/.test(q)
 const judgement=/\b(?:raisonnable|realiste|realisable|excessif|adapt[eé]|rentable|gagnant|faisable)\b/.test(q)&&/\b(?:foyer|profil|budget alimentaire|mon budget|mes courses|plusieurs magasins|plusieurs enseignes|sans changer|reprends? un travail|reprise d emploi)\b/.test(q)
 const tradeoff=/\b(?:sans (?:changer|perdre|sacrifier|toucher|reduire)|tout en (?:gardant|conservant))\b/.test(q)&&/\b(?:optimis\w*|economis\w*|economies?|realisable|budget|charges|abonnements)\b/.test(q)&&!/\bsans changer mon mode de vie\b/.test(q)
 const horizon=/\b(?:anticiper|prevoir|planifier)\b/.test(q)&&/\b(?:depenses?|factures?|charges?|budget|mois|imprevus)\b/.test(q)
 const transition=/\b(?:reprends? (?:un travail|un emploi|une activite)|reprise d emploi|retrouve un emploi)\b/.test(q)&&/\b(?:aides?|allocations?|revenus?|salaire|gagnant|caf|rsa|chomage)\b/.test(q)
 if((novel&&(target||financial))||judgement||tradeoff||horizon||transition)return true
 if(!financial)return false
 return /^(?:je fais deja tout|je fais deja ca|je connais deja|je le sais deja|j ai deja tout|j ai deja optimise|ce sont des conseils trop evidents|c est trop evident|c est trop generique|ce n est pas adapte|tu n as pas tenu compte|tu te repetes|tu me repetes|je t ai deja dit|trouve moi (?:autre chose|quelque chose de moins evident)|propose moi autre chose|peux tu me demontrer|demontre moi|explique moi ton calcul|sur quoi te bases tu|d ou tiens tu|es tu certain|es tu sur|pourquoi ce conseil|et sur une annee|et par an)\b/.test(q)
}

export function shouldUseLocalBudgetAnswer({question = "",mode = "general",intent = "unknown",history = []} = {}) {
  if (requiresContextualAdvisorReasoning(question,history)) return false
  if (hasExplicitCashEnvelope(question)) return false
  if (intent === "unknown") return false
  if (looksPlayfulOrFictionalQuestion(question)) return false
  const text = normalizeAidTopicText(question)
  if (isLocalSupportRequest(question)) return false
  const personal = PERSONAL_BUDGET.test(text) || PERSONAL_DISTRIBUTION.test(text)
  // Strongly non-financial wording should never trigger a budget answer just
  // because it contains generic words like réduire, cours(es) or abonnement.
  // A date or a generic word like "courses" is not proof of a personal
  // budget request. A self-contained question about science or sport wins
  // over a stale budget tab, unless it explicitly asks about recorded costs.
  if (NON_FINANCIAL.test(text) && !/\b(?:mon budget|mes depenses|mes revenus|mes achats|combien j ai depense|je paie)\b/.test(text)) return false
  if (personal) return true
  const specificallyFinancial = /\b(?:argent|budget|cout|prix|depens|economis|factur|achats?|cher|paye|payer|abonnement|loyer|credit|revenu|salaire)\b/.test(text)
  return mode === "budget_depenses" && specificallyFinancial
}

export function shouldLookupAdvisorAids({
  question = "",mode = "general",conversationContext = {},recentHistory = [],handoffContext = null,
} = {}) {
  if (looksPlayfulOrFictionalQuestion(question)) return false
  const text = normalizeAidTopicText(question)
  const explicitAid = AID_REQUEST.test(text) || URGENT_SUPPORT_NEED.test(text) || isLocalSupportRequest(question)
  if (mode === "scan_profil") return true
  // A new, self-contained question takes priority over a previous aid tab or
  // handoff. Otherwise "Aide-moi à comprendre la relativité" can retrieve
  // CAF facts simply because the user was looking at Aides before.
  if (isSelfContainedNewQuestion(question) && !explicitAid) return false
  if (mode === "trouver_aide" && (!isSelfContainedNewQuestion(question) || explicitAid)) return true
  if (explicitAid) return true
  if (handoffContext && Object.keys(handoffContext).length > 0) return true
  const previousRecommended = (Array.isArray(recentHistory)?recentHistory:[]).some(item =>
    (item?.recommendedAidIds?.length||0)>0 || (item?.recommendedAidNames?.length||0)>0)
  const types = new Set(["REQUEST_ALTERNATIVE","ASK_DETAILS","NEXT_STEP","FOLLOW_UP","CORRECTION"])
  const activeTopics = conversationContext?.activeTopic?.domains || []
  if (previousRecommended && activeTopics.length>0 &&
      types.has(conversationContext?.turnType) &&
      !isSelfContainedNewQuestion(question)) return true
  return false
}

export function advisorQuestionKind(question = "",conversationContext = {}) {
  if (looksPlayfulOrFictionalQuestion(question)) return "playful"
  if (conversationContext.turnType === "FOLLOW_UP" && !isSelfContainedNewQuestion(question)) return "follow_up"
  if (shouldLookupAdvisorAids({question,conversationContext})) return "aids"
  return "general"
}

export function resolveAdvisorModeForQuestion({
  mode = "general",question = "",intent = "unknown",
} = {}) {
  // A user is allowed to change subjects without pressing a "general" tab.
  // This never changes advanced premium mode authorization.
  if (!isSelfContainedNewQuestion(question)) return mode
  if (mode === "budget_depenses" &&
      !shouldUseLocalBudgetAnswer({ question,mode,intent })) return "general"
  if (mode === "trouver_aide" &&
      (looksPlayfulOrFictionalQuestion(question) || !(AID_REQUEST.test(normalizeAidTopicText(question)) || isLocalSupportRequest(question)))) return "general"
  return mode
}
