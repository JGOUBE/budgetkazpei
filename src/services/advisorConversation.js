import { findPrimaryAidTopicIds, normalizeAidTopicText } from "./aidTopics.js"
import { normalizeAidIdentity } from "./aidesRanking.js"
import { isSelfContainedNewQuestion, looksPlayfulOrFictionalQuestion } from "./advisorQuestionRouter.js"

export const ADVISOR_TURN_TYPES = Object.freeze({
  NEW_TOPIC: "NEW_TOPIC",
  FOLLOW_UP: "FOLLOW_UP",
  REQUEST_ALTERNATIVE: "REQUEST_ALTERNATIVE",
  ASK_DETAILS: "ASK_DETAILS",
  NEXT_STEP: "NEXT_STEP",
  CORRECTION: "CORRECTION",
})

const ALTERNATIVE_MARKERS = [
  "autre aide", "autre chose", "quoi d autre", "rien d autre", "rien d autres",
  "encore une", "encore autre", "et sinon", "sinon", "y en a d autres", "il y a pas une autre", "j ai deja essaye", "j ai deja tente", "ca n a pas marche", "cela n a pas fonctionne", "mi la deja essaye",
]
const DETAIL_MARKERS = [
  "combien", "montant", "quelles conditions", "quelle condition", "eligible", "eligibilite",
  "comment faire", "comment je fais", "comment la demander", "comment le demander",
  "ou faire", "ou demander", "demarches", "documents", "justificatifs",
]
const NEXT_STEP_MARKERS = ["et ensuite", "je fais quoi maintenant", "prochaine etape", "quelle suite", "apres ca"]
const CORRECTION_MARKERS = ["en fait", "je corrige", "ce n est pas", "pas exactement", "je voulais dire"]
const SITUATION_CHANGE = /\b(?:finalement je suis|je suis maintenant|je ne suis plus|j habite maintenant|je vis maintenant|j ai demenage|je viens de demenager|j ai perdu mon emploi|je suis au chomage|je viens de perdre mon emploi|je me suis separe|je me suis separee|mi la demenage)\b/

function includesMarker(text, markers) {
  return markers.some(marker => ` ${text} `.includes(` ${marker} `))
}

function sameTopics(left = [], right = []) {
  if (left.length === 0 || right.length === 0) return false
  return left.some(topic => right.includes(topic))
}

function aidName(aide = {}) {
  return String(aide.nom || aide.aide_nom || aide.nameFr || aide.name || "").trim()
}

function inferAidMentions(answer = "", aides = []) {
  const normalizedAnswer = normalizeAidTopicText(answer)
  if (!normalizedAnswer) return []

  const uniqueAides = new Map()
  for (const aide of Array.isArray(aides) ? aides : []) {
    const name = aidName(aide)
    const identity = normalizeAidIdentity(name)
    if (!name || !identity || uniqueAides.has(identity)) continue
    uniqueAides.set(identity, { id: aide.id, name })
  }

  return [...uniqueAides.values()]
    .map(aide => ({ ...aide, index: normalizedAnswer.indexOf(normalizeAidTopicText(aide.name)) }))
    .filter(aide => aide.index >= 0)
    .sort((a, b) => a.index - b.index)
}

function inferPreviousActiveTopic(history = []) {
  for (const item of history) {
    const stored = item?.conversationContext?.activeTopic
    if (stored?.query) {
      return {
        query: String(stored.query),
        domains: Array.isArray(stored.domains) ? stored.domains : findPrimaryAidTopicIds(stored.query),
      }
    }

    const question = String(item?.question || "").trim()
    // The last turn is the latest context, even when it was general (or a
    // local-budget answer). Never revive a much older aid topic by searching
    // back through unrelated conversations.
    if (question) return { query: question, domains: findPrimaryAidTopicIds(question) }
  }
  return null
}

function collectPreviousRecommendations(history = [], aides = [], activeTopic = null) {
  const ids = []
  const names = []
  const seenIds = new Set()
  const seenNames = new Set()

  const addId = value => {
    if (value === null || value === undefined || String(value).trim() === "") return
    const normalized = String(value)
    if (!seenIds.has(normalized)) {
      seenIds.add(normalized)
      ids.push(value)
    }
  }
  const addName = value => {
    const name = String(value || "").trim()
    const normalized = normalizeAidIdentity(name)
    if (name && normalized && !seenNames.has(normalized)) {
      seenNames.add(normalized)
      names.push(name)
    }
  }

  for (const item of history) {
    const itemTopic = item?.conversationContext?.activeTopic
    if (
      activeTopic?.domains?.length > 0 &&
      itemTopic?.domains?.length > 0 &&
      !sameTopics(activeTopic.domains, itemTopic.domains)
    ) break

    const storedContext = item?.conversationContext || {}
    const storedIds = [
      ...(Array.isArray(storedContext.previouslyRecommendedAidIds) ? storedContext.previouslyRecommendedAidIds : []),
      ...(Array.isArray(item?.recommendedAidIds) ? item.recommendedAidIds : []),
    ]
    const storedNames = [
      ...(Array.isArray(storedContext.previouslyRecommendedAidNames) ? storedContext.previouslyRecommendedAidNames : []),
      ...(Array.isArray(item?.recommendedAidNames) ? item.recommendedAidNames : []),
    ]
    storedIds.forEach(addId)
    storedNames.forEach(addName)

    inferAidMentions(item?.answer, aides).forEach(mention => {
      addId(mention.id)
      addName(mention.name)
    })
  }

  return { ids, names }
}

// Explicit ordinal references must resolve against the immediately preceding answer.
function ordinalAidIndex(text = "") {
  if (/^(?:et |mais )?(?:la |le |du |de la )?(?:deuxieme|seconde|second|2e|2eme)(?: aide| organisme| association| option)?\b/.test(text)) return 1
  if (/^(?:et |mais )?(?:la |le |du |de la )?(?:troisieme|3e|3eme)(?: aide| organisme| association| option)?\b/.test(text)) return 2
  if (/^(?:et |mais )?(?:la |le |du |de la )?(?:premiere|premier|1ere|1er)(?: aide| organisme| association| option)?\b/.test(text)) return 0
  return -1
}

function getLastRecommendedAid(history = [], aides = [], question = "") {
  const latest = history[0]
  if (!latest) return { ids: [], names: [] }

  const index = Math.max(0, ordinalAidIndex(normalizeAidTopicText(question)))
  const storedIds = Array.isArray(latest.recommendedAidIds) ? latest.recommendedAidIds : []
  const storedNames = Array.isArray(latest.recommendedAidNames) ? latest.recommendedAidNames : []
  if (storedIds.length > 0 || storedNames.length > 0) {
    return {
      ids: storedIds.length > index ? [storedIds[index]] : [],
      names: storedNames.length > index ? [storedNames[index]] : [],
    }
  }

  const firstMention = inferAidMentions(latest.answer, aides)[index]
  return firstMention
    ? { ids: [firstMention.id], names: [firstMention.name] }
    : { ids: [], names: [] }
}

export function classifyAdvisorTurn(question = "", previousActiveTopic = null) {
  const text = normalizeAidTopicText(question)
  const currentDomains = findPrimaryAidTopicIds(text)
  const previousDomains = previousActiveTopic?.domains || []
  if (!previousActiveTopic || !text) return ADVISOR_TURN_TYPES.NEW_TOPIC

  // A financial thread may contain aid vocabulary (budget, fuel, rent)
  // without being an aid request. Preserve its parameters independently.
  const priorText=normalizeAidTopicText(previousActiveTopic.query)
  const financialPrevious=/\b(?:budget|bidze|depenses|depans|frais|economis\w*|economies|reduire|lekonomi|credit|pret|emprunt|epargne|prix|cout|facture|loyer|courses|achats|carburant|cafe|lessive)\b/.test(priorText)
  const aidIntent=/\b(?:aides?|zed|caf|rsa|apl|aah|ccas|fsl|allocation|eligible|eligibilite|dossier|recours|demarches|association|organisme|droits)\b/
  const explicitNewTopic=/\b(?:nouveau sujet|autre question|changeons de sujet|sans rapport|rien a voir)\b/.test(text)
  if(financialPrevious&&!aidIntent.test(priorText)&&!aidIntent.test(text)&&!explicitNewTopic&&!looksPlayfulOrFictionalQuestion(question)){
    if(/^(?:en fait|finalement|je corrige|je voulais dire|non|pas exactement)\b/.test(text)&&/\b(?:\d+|euros?|mois|mwa|ans?|semaines?|semenn|litres?|kilometres?|pour cent|revenus?|mensualites?|charges?|prix|quantites?)\b/.test(text))return ADVISOR_TURN_TYPES.CORRECTION
    if(/^(?:et |mais )?(?:avec|sur|pour|a raison de|si (?:je|nous|on))\b/.test(text)&&/\b\d+\b/.test(text)&&/\b(?:euros?|mois|mwa|ans?|semaines?|semenn|litres?|kilometres?|pour cent|fois|mensualites?|par jour|par zour)\b/.test(text)&&text.split(" ").length<=18)return ADVISOR_TURN_TYPES.FOLLOW_UP
  }
  if(explicitNewTopic)return ADVISOR_TURN_TYPES.NEW_TOPIC
  // Explicit corrections of aid eligibility retain their aid context.
  if ((includesMarker(text, CORRECTION_MARKERS) || SITUATION_CHANGE.test(text)) && previousDomains.length > 0) {
    return ADVISOR_TURN_TYPES.CORRECTION
  }

  if (previousDomains.length > 0 && ordinalAidIndex(text) >= 0) return ADVISOR_TURN_TYPES.ASK_DETAILS

  if (previousDomains.length > 0 && /^(?:j ai deja (?:essaye|tente)|ca n a pas marche|cela n a pas fonctionne|mi la deja essaye)\b/.test(text)) return ADVISOR_TURN_TYPES.REQUEST_ALTERNATIVE

  // This guard MUST precede loose "combien/comment/autre" matching. A question
  // about planets after discussing the CAF is not a request for an aid amount.
  if (looksPlayfulOrFictionalQuestion(question) ||
      (currentDomains.length > 0 && !sameTopics(currentDomains,previousDomains)) ||
      isSelfContainedNewQuestion(question)) {
    return ADVISOR_TURN_TYPES.NEW_TOPIC
  }

  // Aid-specific followups inherit an aid topic. Generic conversations also
  // allow natural continuations, but must not be treated as aid requests.
  if (includesMarker(text, ALTERNATIVE_MARKERS)) {
    return previousDomains.length > 0
      ? ADVISOR_TURN_TYPES.REQUEST_ALTERNATIVE
      : ADVISOR_TURN_TYPES.FOLLOW_UP
  }
  if (includesMarker(text, NEXT_STEP_MARKERS)) {
    return previousDomains.length > 0
      ? ADVISOR_TURN_TYPES.NEXT_STEP
      : ADVISOR_TURN_TYPES.FOLLOW_UP
  }
  if (includesMarker(text, DETAIL_MARKERS)) {
    return previousDomains.length > 0
      ? ADVISOR_TURN_TYPES.ASK_DETAILS
      : ADVISOR_TURN_TYPES.FOLLOW_UP
  }

  if (currentDomains.length === 0 || /^(et|mais|alors|aussi|pour)\b/.test(text) ||
      sameTopics(currentDomains,previousDomains)) {
    return ADVISOR_TURN_TYPES.FOLLOW_UP
  }
  return ADVISOR_TURN_TYPES.NEW_TOPIC
}

export function buildAdvisorConversationContext({ question = "", recentHistory = [], aides = [] } = {}) {
  const history = Array.isArray(recentHistory) ? recentHistory : []
  const previousActiveTopic = inferPreviousActiveTopic(history)
  const turnType = classifyAdvisorTurn(question, previousActiveTopic)
  const currentDomains = findPrimaryAidTopicIds(question)
  const startsNewTopic = turnType === ADVISOR_TURN_TYPES.NEW_TOPIC
  const activeTopic = startsNewTopic || !previousActiveTopic
    ? { query: String(question || "").trim(), domains: currentDomains }
    : {
        query: previousActiveTopic.query,
        domains: previousActiveTopic.domains,
      }

  if (turnType === ADVISOR_TURN_TYPES.CORRECTION) {
    const prior=normalizeAidTopicText(previousActiveTopic.query)
    const financial=/\b(?:budget|bidze|depenses|depans|frais|economis\w*|economies|reduire|lekonomi|credit|pret|emprunt|epargne|prix|cout|facture|loyer|courses|achats|carburant|cafe|lessive)\b/.test(prior)
    const aid=/\b(?:aides?|zed|caf|rsa|apl|aah|ccas|fsl|allocation|eligible|eligibilite|dossier|recours|demarches|association|organisme|droits)\b/
    if (financial && !aid.test(prior) && !aid.test(normalizeAidTopicText(question))) {
      activeTopic.query = (previousActiveTopic.query + " — correction utilisateur : " + String(question || "").trim()).slice(-600)
    } else if (SITUATION_CHANGE.test(normalizeAidTopicText(question))) {
      activeTopic.query = `${previousActiveTopic.query} — mise à jour utilisateur : ${question}`.slice(-600)
    } else if (currentDomains.length > 0) {
      activeTopic.query = String(question || "").trim()
      activeTopic.domains = currentDomains
    } else if (!previousActiveTopic.domains?.length) {
      activeTopic.query = (previousActiveTopic.query + " — correction utilisateur : " + String(question || "").trim()).slice(-600)
    }
  }

  const previous = startsNewTopic
    ? { ids: [], names: [] }
    : collectPreviousRecommendations(history, aides, activeTopic)
  const lastRecommended = getLastRecommendedAid(history, aides, question)
  const rankingQuery = startsNewTopic
    ? String(question || "").trim()
    : `${activeTopic.query} ${question}`.trim()

  return {
    turnType,
    activeTopic,
    rankingQuery,
    previouslyRecommendedAidIds: previous.ids,
    previouslyRecommendedAidNames: previous.names,
    targetAidIds: [ADVISOR_TURN_TYPES.ASK_DETAILS, ADVISOR_TURN_TYPES.NEXT_STEP].includes(turnType)
      ? lastRecommended.ids
      : [],
    targetAidNames: [ADVISOR_TURN_TYPES.ASK_DETAILS, ADVISOR_TURN_TYPES.NEXT_STEP].includes(turnType)
      ? lastRecommended.names
      : [],
  }
}

export function getAdvisorRankingOptions(conversationContext = {}) {
  const isAlternative = conversationContext.turnType === ADVISOR_TURN_TYPES.REQUEST_ALTERNATIVE
  return {
    excludeIds: isAlternative ? conversationContext.previouslyRecommendedAidIds : [],
    excludeNames: isAlternative ? conversationContext.previouslyRecommendedAidNames : [],
    preferredAidIds: conversationContext.targetAidIds || [],
    preferredAidNames: conversationContext.targetAidNames || [],
  }
}


// A Premium advisor must honor its own yes/no invitations. This local
// continuation intentionally uses recorded budget data rather than another AI
// inference; it never labels transport totals as fuel-only purchases.
const ADVISOR_YES = /^(?:oui|oui je veux bien|oui volontiers|oui pourquoi pas|oui fais le|oui regarde|oui allons y|d accord|ok|okay|vas y|allons y|je veux bien|volontiers|avec plaisir|wi)$/
const ADVISOR_BUDGET_TOPICS = [
  { category: "transport", pattern: /\b(?:carburant|carburan|mazout|essence|essans|gazole|diesel|plein d essence)\b/ },
  { category: "alimentaire", pattern: /\b(?:courses|alimentaire|alimentation)\b/ },
  { category: "logement", pattern: /\b(?:loyer|logement)\b/ },
  { category: "energie", pattern: /\b(?:electricite|energie|factures? d energie)\b/ },
  { category: "assurances", pattern: /\b(?:assurances?|abonnements?|charges fixes)\b/ },
]
const ADVISOR_BUDGET_OFFER = /\b(?:souhaitez vous examiner vos depenses|voulez vous examiner votre budget|voulez vous faire le point|souhaitez vous faire le point|voulez vous examiner ces depenses|ou ve regarde out depans|ou ve faire le point|ou ve regarde out bidze)\b/

function advisorEuro(amount) {
  const value = Number(amount)
  if (!Number.isFinite(value)) return null
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(value)
}

function advisorOpenExpenses() {
  return [{ type: "open_page", target: "depenses", label_fr: "Voir mes dépenses", label_kr: "War mon bann dépans" }]
}

export function resolveAdvisorBudgetConfirmation({
  question = "", recentHistory = [], insights = {}, language = "fr", contextUnavailable = false,
} = {}) {
  const normalized = normalizeAidTopicText(question)
  if (!ADVISOR_YES.test(normalized)) return null
  const previous = Array.isArray(recentHistory) ? recentHistory[0] : null
  if (!previous || !previous.answer || !previous.question) return null
  const priorQuestion = normalizeAidTopicText(previous.question)
  const priorAnswer = normalizeAidTopicText(previous.answer)
  const authenticOffer = previous.source === "local_budget_observation" ||
    (ADVISOR_BUDGET_OFFER.test(priorAnswer) &&
      /\b(?:carburant|carburan|mazout|essence|essans|gazole|diesel|courses|loyer|logement|factures?|electricite|energie|assurance|abonnement)\b/.test(priorQuestion))
  if (!authenticOffer || !ADVISOR_BUDGET_OFFER.test(priorAnswer)) return null

  const topic = ADVISOR_BUDGET_TOPICS.find(item => item.pattern.test(priorQuestion))
  if (!topic) return null
  const fr = language !== "kreol" && language !== "kr" && language !== "cr"
  const budget = insights?.budgetAdvisorContext || {}
  const entries = Array.isArray(budget.spendingByCategory) ? budget.spendingByCategory : []
  const recorded = entries.find(entry => entry.category === topic.category)
  const transactionsAvailable = !contextUnavailable && insights?.dataAvailability?.transactions !== false
  const lastPeriod = String(budget.period?.label || "").trim()
  const period = lastPeriod ? (fr ? "sur la période « " : "su période « ") + lastPeriod + " »" : (fr ? "sur la période analysée" : "su période analysée")
  const details = topic.category === "transport"
    ? "Ce total regroupe les dépenses classées en transport : il ne permet pas d'isoler le carburant si celui-ci n'est pas identifié séparément."
    : "Il s'agit uniquement des dépenses variables classées dans cette catégorie ; les charges fixes peuvent être suivies séparément."
  const detailsKr = topic.category === "transport"
    ? "Total-la i regroupe bann dépans transport. Mi pé pa sépare carburant si li lé pa identifié séparément."
    : "Lé seulement bann dépans variables classées dann catégorie-la. Bann sarz fixes pé être suivies séparément."

  let answer
  if (!transactionsAvailable) {
    answer = fr
      ? "Je ne peux pas vérifier vos dépenses enregistrées pour le moment. Ouvrez « Mes dépenses » pour contrôler vos achats, puis réessayez."
      : "Mi pé pa vérifier out dépenses anrezistré pou l'instant. Ouv « Mes dépenses » pou vérifier, apré réessay."
  } else if (!recorded || !Number.isFinite(Number(recorded.amount)) || Number(recorded.amount) <= 0) {
    answer = fr
      ? "Je ne trouve pas encore de dépenses classées dans cette catégorie " + period + ". Pour pouvoir comparer vos frais, commencez par enregistrer ou classer les achats correspondants dans « Mes dépenses »."
      : "Mi trouve pas ankor bann dépans classées dann catégorie-la " + period + ". Ajoute ou classe bann achats dann « Mes dépenses » pou compare."
  } else {
    const amount = advisorEuro(recorded.amount)
    const prior = Number(recorded.previousAmount)
    const hasPrior = recorded.previousAmount !== null && recorded.previousAmount !== undefined && Number.isFinite(prior)
    const diff = hasPrior ? Number(recorded.amount) - prior : null
    const comparison = diff === null
      ? "Je n'ai pas de montant précédent fiable pour comparer."
      : diff === 0
        ? "Le montant est identique à la période précédente comparable."
        : "Cela représente " + advisorEuro(Math.abs(diff)) + " de " + (diff > 0 ? "plus" : "moins") + " que sur la période précédente comparable."
    const label = topic.category === "transport" ? "transport" :
      topic.category === "alimentaire" ? "courses alimentaires" :
      topic.category === "logement" ? "logement" :
      topic.category === "energie" ? "énergie" : "assurances et abonnements"
    answer = fr
      ? "D'après vos dépenses enregistrées " + period + ", le poste « " + label + " » représente " +
        amount + ". " + comparison + " " + details +
        " Pour aller plus loin, vérifiez le classement des achats concernés dans « Mes dépenses »."
      : "Dapré out dépans anrezistré " + period + ", poste « " + label + " » i représente " +
        amount + ". " + detailsKr + " Pou continuer, vérifie classement out achats dann « Mes dépenses »."
  }
  return {
    answer,
    source: "local_budget_followup",
    mode: "budget_depenses",
    actions: advisorOpenExpenses(),
    intent: "budget_followup",
    language: fr ? "fr" : "kreol",
  }
}


// Practical budget follow-ups should remain contextual when the customer asks
// for ideas after an observation, even if a previous (incorrect) off-topic
// fallback interrupted the conversation. Keep these replies deterministic and
// free of OpenAI calls; genuinely personalized questions still use the model.
const ADVISOR_BUDGET_ADVICE_REQUEST =
  /\b(?:solutions?|solisions?|conseils?|konseys?|astuces?|idees?|lidees?|lide|pistes?|proposes?|proposer|propoz|propoze|recommande(?:s|z|r)?|faire quoi|faire comment|comment (?:je|on|nous|puis je|peux je) (?:faire|reduire|economiser)|par quoi commencer|autre chose|quoi d autre|et sinon|sinon quoi|alternatives?)\b/
const ADVISOR_BUDGET_ADVICE_EXCLUSIONS =
  /\b(?:personnalise|personnalisee|personnaliser|precis|precise|estimation|estimer|calculer|simulation|ma situation|mon cas|selon mes|selon mon|compte tenu|mon profil|mes contraintes|mes revenus|ma famille|rsa|apl|caf|eligib|recours|demande administrative|chomage|salaire|contrat|recette|gateau|cuisine|meteo|film|chanson|planete|licorne|dragon|poeme|blague)\b/

const ADVISOR_NO_DATA_ADVICE = {
  transport: {
    fr: "Pour le carburant, je commencerais par les trajets que vous faites le plus souvent. Un détour de plusieurs kilomètres pour gagner quelques centimes à la pompe n'est pas forcément rentable. Et si vous prenez la voiture tous les jours pour le travail, un covoiturage même une fois par semaine peut faire une différence. Vous roulez plutôt sur de petits trajets ou sur de longues distances ?",
    kr: "Pou carburant, mi commenceré ek bann trajés ou fé pli souvent. Fé in grand détour pou gagne kèk centimes à la pompe lé pa forcément rentable. Si ou pran loto chaque zour pou travay, covoiturage minm in fwa par semenn pé fé différence. Ou fé plutôt ti trajés ou longues distances ?",
    alternativeFr: "Il y a aussi la pression des pneus : s'ils sont sous-gonflés, ils se déforment davantage et la voiture doit fournir plus d'effort pour avancer. Vérifiez-les à froid selon les indications du constructeur. Et si vous avez des barres de toit ou un coffre de toit que vous n'utilisez plus, les retirer peut aussi réduire la consommation.",
    alternativeKr: "Nana osi pression bann pneus : si zot lé sous-gonflés, zot i déforme plis ek loto i fé plis effort pou avance. Vérifie zot à froid selon indications constructeur. Si ou nana barres ou coffre de toit ou servi pi, retire zot pé baisse consommation osi.",
  },
  alimentaire: {
    fr: "Je commencerais par les petits achats qui reviennent toutes les semaines. Des goûters maison, comme un gâteau au yaourt ou des pancakes, peuvent remplacer une partie des biscuits industriels sans passer beaucoup de temps en cuisine. Si vous gagnez 3 € par semaine, cela fait 156 € sur un an. C'est un exemple : le prix des ingrédients et la cuisson comptent aussi.",
    kr: "Mi commenceré ek bann ti achats i revien chaque semenn. Goûters fé la kaz, gâteau yaourt ou pancakes, pé remplace in partie biscuits industriels san passe beaucoup tan cuisine. Si ou gagne 3 € par semenn, sa fé 156 € su in an. Sé in exemple : pri ingrédients ek cuisson i compte osi.",
    alternativeFr: "Regardez aussi les produits que vous ne terminez jamais. Un grand pot de sauce ou une grande bouteille de lait peut sembler moins cher au litre, mais si une partie finit à la poubelle, un petit format peut être plus économique. C'est la quantité réellement utilisée qui compte.",
    alternativeKr: "Gad osi bann produits ou fini pa zamé. Gro pot sauce ou grande bouteille lait pé semble moins cher au litre, mé si in partie i fini poubelle, ti format pé être pli économique. Sé quantité ou servi vraiment ki compte.",
  },
  logement: {
    fr: "Si vous cherchez à réduire vos dépenses de logement, regardez le coût total plutôt que le loyer seul. Un logement à 650 € charges comprises peut revenir moins cher qu'un logement à 600 € auquel s'ajoutent 90 € d'eau et d'électricité. Si vous envisagez de déménager, pensez aussi au trajet jusqu'au travail.",
    kr: "Si ou rod baisse dépenses kaz, gad coût total plutôt loyer tout seul. In kaz à 650 € charges comprises pé revient moins cher qu'in kaz à 600 € ek 90 € delo ek kouran en plus. Si ou pense déménage, pense osi trajet pou al travay.",
    alternativeFr: "Si vous restez dans votre logement, regardez ce que vos charges comprennent déjà. Par exemple, si internet est inclus, un abonnement séparé n'est peut-être pas nécessaire. Demandez aussi le détail des charges lorsque le montant augmente : il est plus facile de trouver une solution en sachant ce qui a changé.",
    alternativeKr: "Si ou reste dann out kaz, gad sak out charges i comprend déjà. Par exemple, si internet lé inclus, ou nana pétèt pa besoin in abonnement en plus. Demande osi détail charges si montant i monte : lé pli facile trouve in solution kan ou koné sak la sanzé.",
  },
  energie: {
    fr: "Votre facture d'électricité augmente ? Regardez d'abord les kWh consommés et la durée facturée, pas seulement les euros. Si les kWh restent stables pour une période comparable, une hausse de tarif peut expliquer une partie de la différence. Si votre consommation augmente, cherchez ce qui a changé dans vos habitudes ou vos équipements.",
    kr: "Out facture kouran i monte ? Gad dabor kWh ou la consommé ek durée facturée, pa zis euros. Si kWh i reste pareil pou in période comparable, hausse tarif pé explique in partie différence. Si consommation i monte, rod sak la sanzé dann out habitudes ou appareils.",
    alternativeFr: "À La Réunion, si vous utilisez la climatisation, essayez de protéger les fenêtres du soleil avant que la pièce chauffe. Vérifiez aussi les filtres selon la notice : lorsqu'ils sont encrassés, l'air circule moins bien. Cela vaut souvent davantage la peine que de se concentrer sur de tout petits appareils.",
    alternativeKr: "La Rényon, si ou servi clim, essaye protège fenêtres contre soleil avan pièce i chauffe. Vérifie osi filtres selon notice : kan zot lé sales, l'air i circule moins bien. Sa vaut souvent plis le coup que concentre aou su bann tout ti appareils.",
  },
  assurances: {
    fr: "Avant de chercher un contrat moins cher, regardez ce que vous payez vraiment sur une année. Si un contrat coûte 8 € de plus chaque mois pour des garanties équivalentes, cela représente 96 € par an. Comparez aussi les franchises et les exclusions : une cotisation moins chère n'est pas forcément une meilleure offre.",
    kr: "Avan rod in contrat moins cher, gad sak ou paye su in an. Si in contrat i coûte 8 € de plis chaque mwa pou garanties pareilles, sa fé 96 € par an. Compare osi franchises ek exclusions : cotisation moins chère lé pa forcément meilleure offre.",
    alternativeFr: "Vous avez peut-être déjà une garantie d'assistance ou de protection juridique dans un autre contrat. Demandez à vos assureurs ce qui est couvert, dans quelles circonstances et avec quelles limites. Si deux garanties couvrent réellement le même besoin, vous pourrez envisager de supprimer celle qui fait double emploi, selon les conditions du contrat.",
    alternativeKr: "Ou nana pétèt déjà assistance ou protection juridique dann in lot contrat. Demande out assureurs sak lé couvert, dann ki circonstances ek ki limites. Si dé garanties i couvre vraiment minm besoin, ou pé envisage supprime sak i fé double emploi, selon conditions contrat.",
  },
}
const ADVISOR_GENERIC_NO_DATA_ADVICE = {
  fr: "Même sans historique, vous pouvez déjà noter vos charges fixes, identifier un achat régulier à comparer et regarder les prix à quantité équivalente. Quelques dépenses classées permettront ensuite une analyse plus personnelle, sans inventer de chiffres.",
  kr: "Minm san historique, note out charges fixes, compare in achat régulier et bann prix pou minm quantité. Kèk dépenses classées aidera nou.",
  alternativeFr: "Une autre approche consiste à choisir une seule catégorie de dépenses cette semaine, comparer deux possibilités réellement disponibles, puis noter ce qui change. Cela évite de prendre une décision sur des montants supposés.",
  alternativeKr: "Autre approche : choisi in catégorie de dépenses cette semaine, compare dé possibilités réelles, ek note sak i change.",
}

export function resolveAdvisorBudgetNoDataAdvice({
  question = "", recentHistory = [], language = "fr",
} = {}) {
  const text = normalizeAidTopicText(question)
  if (!text || text.length > 160 || text.split(" ").length > 31 ||
      !ADVISOR_BUDGET_ADVICE_REQUEST.test(text) ||
      /\d/.test(text) || ADVISOR_BUDGET_ADVICE_EXCLUSIONS.test(text) ||
      /\b(?:sans|sauf|ne veux pas|ne souhaite pas|je prefere garder|pas envie|impossible|mi ve pa|mi veu pa|pa kapab|allerg\w*|intoler\w*|diabete|regime|et aussi|et combien|et comment|prix du jour|aujourd hui)\b/.test(text) ||
      looksPlayfulOrFictionalQuestion(question)) return null

  // The client shows newest turns first. We accept the latest real financial
  // observation or prior advice, with at most two intervening local fallbacks.
  // Don't resurrect an older budget topic after an actual subject change.
  const history = Array.isArray(recentHistory) ? recentHistory.slice(0, 5) : []
  const noRecordedSpending = /\b(?:je ne trouve pas encore de depenses|pas encore de depenses classees|mi trouv(?:e)? pa(?:s)? ankor bann depans|aucune depense enregistree)\b/
  // An actual verified spending analysis must not be replaced by a generic
  // "no data" script just because an older fuel observation is in the history.
  if (history.some(item => item?.source === "local_budget_followup" &&
      !noRecordedSpending.test(normalizeAidTopicText(item?.answer || "")))) return null
  const validBudgetSource = new Set([
    "local_budget_observation", "local_budget_followup", "local_budget_advice",
  ])
  const anchorIndex = history.findIndex((item, index) =>
    index <= 3 && validBudgetSource.has(String(item?.source || "")) &&
    history.slice(0, index).every(prior =>
      prior?.source === "local_offtopic" || prior?.source === "local_budget_advice" ||
      prior?.source === "local_budget_followup",
    ),
  )
  if (anchorIndex < 0) return null

  // Keep the most recent explicit topic; never merge older unrelated spending threads.
  const currentTopic = ADVISOR_BUDGET_TOPICS.find(item => item.pattern.test(text))
  const anchor = history[anchorIndex]
  const storedTopic = ADVISOR_BUDGET_TOPICS.find(item => item.category === anchor?.budgetAdviceContext?.category)
  const topic = storedTopic || history.slice(anchorIndex)
    .map(item => ADVISOR_BUDGET_TOPICS.find(candidate => candidate.pattern.test(normalizeAidTopicText(item?.question || ""))))
    .find(Boolean)
  if (currentTopic && topic && currentTopic.category !== topic.category) return null
  if (!topic) return null
  const priorAdvice = history.slice(0, anchorIndex + 1)
    .some(item => item?.source === "local_budget_advice")
  const explicitAlternative = /\b(?:autre chose|quoi d autre|et sinon|sinon quoi|alternatives?|autres? (?:solutions?|pistes?|idees?)|lezot (?:lidees?|lide|solisions?|solutions?|pistes?))\b/.test(text)
  const alternative = priorAdvice || explicitAlternative
  const answers = ADVISOR_NO_DATA_ADVICE[topic.category] || ADVISOR_GENERIC_NO_DATA_ADVICE
  const kr = ["kreol", "kr", "cr"].includes(language)
  const stage = alternative ? "alternative" : "initial"
  // No looping through the same two generic scripts, even if the server has a legacy fallback.
  const alreadyDelivered = anchor?.budgetAdviceContext?.category === topic.category &&
    ["alternative","exhausted"].includes(anchor.budgetAdviceContext.stage)
  if (alreadyDelivered) return {
    answer: kr ? "Mi nana pa in lot piste assez adaptée san koné un peu plis out situation. Kosa i coûte aou le plis dann sa dépans-la ?" : "Pour aller plus loin, qu'est-ce qui pèse le plus dans cette dépense chez vous ?",
    budgetAdviceContext: { category: topic.category, stage: "exhausted" },
    source: "local_budget_advice", mode: "budget_depenses", intent: "budget_followup",
    actions: [], language: kr ? "kreol" : "fr",
  }
  return {
    budgetAdviceContext: { category: topic.category, stage },
    answer: alternative
      ? (kr ? answers.alternativeKr : answers.alternativeFr)
      : (kr ? answers.kr : answers.fr),
    source: "local_budget_advice",
    mode: "budget_depenses",
    intent: "budget_followup",
    actions: advisorOpenExpenses(),
    language: kr ? "kreol" : "fr",
  }
}
