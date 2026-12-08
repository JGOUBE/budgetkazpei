import { formatMontant } from "../../utils/format.js"
import { normalizeAssistantLanguage, normalizeForAssistantMatch } from "./assistantLanguage.js"
import { getAssistantCategoryLabel } from "./assistantInsightsService.js"

export const ASSISTANT_INTENTS = Object.freeze({
  BUDGET_REMAINING: "budget_remaining",
  BUDGET_CATEGORY: "budget_category",
  BUDGET_PERIOD_COMPARE: "budget_period_compare",
  BUDGET_GROCERY: "budget_grocery",
  BUDGET_FIXED_EXPENSES: "budget_fixed_expenses",
  BUDGET_SUBSCRIPTIONS: "budget_subscriptions",
  BUDGET_UNUSUAL_EXPENSE: "budget_unusual_expense",
  BUDGET_SAVINGS: "budget_savings",
  BUDGET_SHOPPING_AFFORDABILITY: "budget_shopping_affordability",
  BUDGET_GENERAL: "budget_general",
  CHEAPEST_STORES: "cheapest_stores",
  SAVE_TARGET: "budget_general",
  SPENDING_INCREASE: "budget_period_compare",
  FOOD_BUDGET_INCREASE: "budget_grocery",
  UNKNOWN: "unknown",
})

const BUDGET_INTENTS = new Set(Object.values(ASSISTANT_INTENTS).filter(intent => intent.startsWith("budget_")))

function hasAny(text, values) {
  return values.some(value => text.includes(value))
}

function cleanAnswer(answer) {
  return String(answer || "")
    .replace(/\b(?:NaN|Infinity|undefined)\b/g, "")
    .replace(/\s+/g, " ")
    .trim()
}

function response({ fr, kr, intent, insights, actions = [], source = "local", confidence = 0.98 }) {
  const used = {
    transactionsCount: Number(insights?.dataUsed?.transactionsCount || 0),
    receiptsCount: Number(insights?.dataUsed?.receiptsCount || 0),
    storesCount: Number(insights?.dataUsed?.storesCount || 0),
    productsCount: Number(insights?.dataUsed?.productsCount || 0),
    comparableProductsCount: Number(insights?.dataUsed?.comparableProductsCount || 0),
  }
  return {
    fr: cleanAnswer(fr),
    kr: cleanAnswer(kr),
    intent,
    confidence,
    dataUsed: used,
    transparency: {
      fr: `Calculé à partir de ${used.transactionsCount} transaction(s) enregistrée(s).`,
      kr: `Kalkilé avèk ${used.transactionsCount} tranzaksion anrezistré.`,
    },
    actions: actions.slice(0, 2),
    source,
  }
}

function action(target, labelFr, labelKr) {
  return { type: "open_page", target, label_fr: labelFr, label_kr: labelKr }
}

function contextOf(insights = {}) {
  return insights.budgetAdvisorContext || {}
}

function periodPhrase(context) {
  return context.period?.label ? `du ${context.period.label}` : "sur la période"
}

function percentText(value) {
  const number = Number(value)
  return Number.isFinite(number) ? `${Math.abs(Math.round(number))} %` : ""
}

function asksWhyRemainingIsLow(question = "") {
  const text = normalizeForAssistantMatch(question)
  return (
    hasAny(text, ["pourquoi", "pou kosa", "pourkoi"]) &&
    hasAny(text, ["si peu", "peu", "reste peu", "reste si peu", "ti gin", "reste pa bokou"])
  )
}

function asksSpendingIncrease(question = "") {
  const text = normalizeForAssistantMatch(question)
  return hasAny(text, [
    "augmente",
    "augmentation",
    "hausse",
    "explose",
    "depense plus",
    "depenses plus",
    "plus que",
    "ogmant",
    "depans plis",
  ])
}

function missingResponse(intent, insights, field) {
  const messages = {
    income: {
      fr: "Je peux analyser tes dépenses, mais tes revenus ne sont pas renseignés. Je ne peux donc pas calculer correctement ce qu'il te reste. Ajoute tes revenus mensuels.",
      kr: "Mi pé analiz out dépans, mé out revenus lé pa renseigné. Mi pé pa kalkil correctement sak i reste. Azout out revenus chaque mwa.",
      actions: [action("revenus", "Ajouter mes revenus", "Azout mon revenus")],
    },
    fixed: {
      fr: "Aucune charge fixe n'est enregistrée. Je ne peux pas calculer de marge après charges sans cette information. Ajoute d'abord tes charges fixes.",
      kr: "Nana poin sarz fix anrezistré. Mi pé pa kalkil marge apré sarz sans sa renseignman-la. Azout dabor out sarz fix.",
      actions: [action("abonnements", "Ajouter mes charges fixes", "Azout mon sarz fix")],
    },
    grocery: {
      fr: "Je n'ai pas encore de dépense courses enregistrée sur cette période. Ajoute tes dépenses ou scanne des tickets alimentaires.",
      kr: "Mi nana pankor dépans courses anrezistré su sa période-la. Azout out dépans ou scanne bann tiké manzé.",
      actions: [action("receipts", "Scanner un ticket", "Scanne in tiké")],
    },
    transactions: {
      fr: "Je n'ai pas de dépense enregistrée sur cette période. Je ne peux pas identifier ton principal poste de dépense.",
      kr: "Mi nana pa dépans anrezistré su sa période-la. Mi pé pa identifie out principal poste dépans.",
      actions: [action("depenses", "Ajouter une dépense", "Azout in dépans")],
    },
    previous: {
      fr: "Je vois la période actuelle, mais je n'ai pas de période précédente comparable. Je ne peux donc pas affirmer une hausse ou une baisse.",
      kr: "Mi voi période actuelle, mé mi nana pa période précédente comparable. Mi pé pa affirme in hausse ou in baisse.",
      actions: [action("statistics", "Voir mes statistiques", "War mon bann statistik")],
    },
    shopping: {
      fr: "Je n'ai pas de liste de courses courante ou sauvegardée à analyser. Ouvre Ma liste de courses et ajoute tes produits.",
      kr: "Mi nana pa liste courses actuelle ou sauvegardée pou analiz. Ouvre Ma liste courses ek azout out produits.",
      actions: [action("shoppingList", "Voir ma liste de courses", "War ma liste courses")],
    },
  }
  const message = messages[field] || messages.previous
  return response({ ...message, intent, insights, confidence: 0.99 })
}

export function detectAssistantIntent(question = "") {
  const text = normalizeForAssistantMatch(question)
  if (identifyPersonalBudgetAudit(question)) return ASSISTANT_INTENTS.BUDGET_GENERAL
  const grocery = hasAny(text, ["course", "courses", "aliment", "manze", "panier"])
  const list = hasAny(text, ["liste", "list", "panier"])
  const compare = hasAny(text, ["augmente", "augmentation", "ogmant", "hausse", "baisse", "plus que", "depense plus", "depenses plus", "depans plis", "compare", "evolution"])

  if (list && hasAny(text, ["rentre", "budget", "marge", "permettre", "afford", "assez"])) {
    return ASSISTANT_INTENTS.BUDGET_SHOPPING_AFFORDABILITY
  }
  if (hasAny(text, ["promo", "promotion"]) && hasAny(text, ["econom", "gagn", "saving"])) {
    return ASSISTANT_INTENTS.BUDGET_SAVINGS
  }
  if (hasAny(text, ["me reste", "reste t il", "marge", "reste apres", "i reste"])) return ASSISTANT_INTENTS.BUDGET_REMAINING
  if (hasAny(text, ["abonnement", "subscription"])) return ASSISTANT_INTENTS.BUDGET_SUBSCRIPTIONS
  if (hasAny(text, ["charge fixe", "charges fixes", "sarz fix"])) return ASSISTANT_INTENTS.BUDGET_FIXED_EXPENSES
  if (hasAny(text, ["inhabitu", "anormal", "grosse depense", "gro depans"])) return ASSISTANT_INTENTS.BUDGET_UNUSUAL_EXPENSE
  // The amount and distribution of recorded expenses can be computed locally.
  const categoryBreakdown = hasAny(text, ["pourcentage", "proportion", "repartition", "part de", "part des", "en pourcent"]) &&
    hasAny(text, ["depense", "depans", "courses", "aliment", "manze", "logement", "loyer", "transport", "essence", "sante", "energie", "assurance", "categorie", "poste"])
  if (categoryBreakdown || hasAny(text, [
    "mes principales depenses", "mes plus grosses depenses",
    "mes trois principaux postes", "mes 3 principaux postes",
    "mes trois plus gros postes", "mes 3 plus gros postes",
  ])) return ASSISTANT_INTENTS.BUDGET_CATEGORY
  if (grocery) return ASSISTANT_INTENTS.BUDGET_GROCERY
  if (hasAny(text, ["categorie", "poste"]) || hasAny(text, ["ou est ce que je depense", "ou je depense", "kot mi depans"])) {
    return ASSISTANT_INTENTS.BUDGET_CATEGORY
  }
  if (compare && hasAny(text, ["depense", "depenses", "depans", "mois", "mwa", "periode"])) {
    return ASSISTANT_INTENTS.BUDGET_PERIOD_COMPARE
  }
  if (hasAny(text, ["magasin", "magazin", "enseigne"]) && hasAny(text, ["moins cher", "kout moins cher"])) {
    return ASSISTANT_INTENTS.CHEAPEST_STORES
  }
  if (hasAny(text, ["reduire", "economiser", "economiz", "budget", "depense", "depans"])) {
    return ASSISTANT_INTENTS.BUDGET_GENERAL
  }
  return ASSISTANT_INTENTS.UNKNOWN
}

export function isBudgetAssistantIntent(intent) {
  return BUDGET_INTENTS.has(intent)
}

function buildGroceryAnswer(question, insights) {
  const context = contextOf(insights)
  const grocery = context.grocery || {}
  if (grocery.currentSpend === null || grocery.currentSpend === undefined) {
    return missingResponse(ASSISTANT_INTENTS.BUDGET_GROCERY, insights, "grocery")
  }
  const asksAllowance = hasAny(normalizeForAssistantMatch(question), ["peux encore", "peut encore", "combien mettre", "konbien mettre", "combien depenser", "konbien depans"])
  if (asksAllowance) {
    const target = context.budgetTargets?.find(row => row.category === "alimentaire")
    const targetRemaining = target ? Math.max(0, target.amount - grocery.currentSpend) : null
    const factsFr = [
      context.currentAvailableMargin !== null ? `ta marge théorique est de ${formatMontant(context.currentAvailableMargin)}` : "",
      targetRemaining !== null ? `il reste ${formatMontant(targetRemaining)} sur ton objectif courses mensuel` : "",
    ].filter(Boolean).join(" et ")
    const factsKr = [
      context.currentAvailableMargin !== null ? `out marge théorique lé ${formatMontant(context.currentAvailableMargin)}` : "",
      targetRemaining !== null ? `i reste ${formatMontant(targetRemaining)} su out objectif courses du mwa` : "",
    ].filter(Boolean).join(" ek ")
    return response({
      fr: `${factsFr ? `${factsFr.charAt(0).toUpperCase()}${factsFr.slice(1)}. ` : ""}Je n'ai pas le calendrier de tes autres dépenses prévues ni l'échéance de tes charges : je ne peux donc pas fixer un montant hebdomadaire fiable sans l'inventer.`,
      kr: `${factsKr ? `${factsKr.charAt(0).toUpperCase()}${factsKr.slice(1)}. ` : ""}Mi nana pa calendrier out lezot dépans prévues ni échéance out sarz : mi pé pa fixe in montant semaine fiable sans invente ali.`,
      intent: ASSISTANT_INTENTS.BUDGET_GROCERY,
      insights,
      actions: [action("shoppingList", "Voir ma liste de courses", "War ma liste courses")],
    })
  }
  if (
    asksSpendingIncrease(question) &&
    grocery.changeAmount !== null &&
    grocery.changeAmount !== undefined &&
    Number(grocery.changeAmount) <= 0
  ) {
    const delta = Math.abs(Number(grocery.changeAmount))
    const frDetail = delta === 0
      ? "Le montant est identique à la période précédente comparable."
      : `C'est ${formatMontant(delta)} de moins que sur la période précédente comparable.`
    const krDetail = delta === 0
      ? "Montant-la lé pareil ke période précédente comparable."
      : `Lé ${formatMontant(delta)} moins ke période précédente comparable.`

    return response({
      fr: `Tes dépenses de courses n'ont pas augmenté ${periodPhrase(context)}. Tu as dépensé ${formatMontant(grocery.currentSpend)}. ${frDetail}`,
      kr: `Out dépans courses la pa augmenté ${periodPhrase(context)}. Ou la dépans ${formatMontant(grocery.currentSpend)}. ${krDetail}`,
      intent: ASSISTANT_INTENTS.BUDGET_GROCERY,
      insights,
      actions: [action("statistics", "Voir mes statistiques", "War mon bann statistik")],
      confidence: 0.99,
    })
  }

  const comparisonFr = grocery.changeAmount === null || grocery.changeAmount === undefined
    ? " Je n'ai pas de période précédente comparable."
    : grocery.changeAmount === 0
      ? " C'est le même montant que sur la période précédente comparable."
      : ` C'est ${formatMontant(Math.abs(grocery.changeAmount))} de ${grocery.changeAmount > 0 ? "plus" : "moins"} que sur la période précédente comparable.`
  const comparisonKr = grocery.changeAmount === null || grocery.changeAmount === undefined
    ? " Mi nana pa période précédente comparable."
    : grocery.changeAmount === 0
      ? " Lé minm montant que période précédente comparable."
      : ` Lé ${formatMontant(Math.abs(grocery.changeAmount))} ${grocery.changeAmount > 0 ? "plis" : "moins"} que période précédente comparable.`
  return response({
    fr: `Tu as dépensé ${formatMontant(grocery.currentSpend)} en courses ${periodPhrase(context)}.${comparisonFr}`,
    kr: `Ou la dépans ${formatMontant(grocery.currentSpend)} pou courses ${periodPhrase(context)}.${comparisonKr}`,
    intent: ASSISTANT_INTENTS.BUDGET_GROCERY,
    insights,
    actions: [action("statistics", "Voir mes statistiques", "War mon bann statistik")],
  })
}

function categoryRequested(question = "") {
  const text = normalizeForAssistantMatch(question)
  const categories = [
    ["alimentaire", ["alimentation", "alimentaire", "courses", "manze"]],
    ["logement", ["logement", "loyer"]],
    ["transport", ["transport", "essence", "carburant"]],
    ["energie", ["energie", "electricite", "edf"]],
    ["telecom", ["telephonie", "telephone", "internet"]],
    ["assurances", ["assurances", "assurance"]],
    ["sante", ["sante", "pharmacie"]],
    ["loisirs", ["loisirs", "loisir"]],
  ]
  return categories.find(([, labels]) => labels.some(label => text.split(" ").includes(label)))?.[0] || null
}

function buildCategoryAnswer(question, insights) {
  const context = contextOf(insights)
  const rows = context.spendingByCategory || []
  const top = rows[0]
  if (!top) return missingResponse(ASSISTANT_INTENTS.BUDGET_CATEGORY, insights, "transactions")
  const text = normalizeForAssistantMatch(question)
  const shares = hasAny(text, ["pourcentage", "proportion", "repartition", "part de", "part des", "en pourcent"])
  const target = shares ? categoryRequested(question) : null
  const actions = [action("depenses", "Voir mes dépenses", "War mon bann dépans")]
  if (target) {
    const row = rows.find(item => item.category === target)
    const fr = getAssistantCategoryLabel(target, "fr")
    const kr = getAssistantCategoryLabel(target, "kr")
    if (!row) return response({
      fr: "Aucune dépense classée dans " + fr + " " + periodPhrase(context) + " dans les transactions enregistrées. Cela ne signifie pas qu'il n'y a eu aucun achat.",
      kr: "Nana poin dépans classé dann " + kr + " " + periodPhrase(context) + " parmi bann tranzaksion anrezistré.",
      intent: ASSISTANT_INTENTS.BUDGET_CATEGORY, insights, actions,
    })
    const share = row.share === null || row.share === undefined ? "" : " (" + Math.round(row.share) + " % des dépenses variables enregistrées)"
    return response({
      fr: "Pour " + fr + ", " + formatMontant(row.amount) + " " + periodPhrase(context) + share + ". Les charges fixes suivies séparément ne sont pas ajoutées dans ce pourcentage.",
      kr: "Pou " + kr + ", " + formatMontant(row.amount) + " " + periodPhrase(context) + share + ". Bann sarz fixes suivies séparément lé pa ajouté dann pourcentage-la.",
      intent: ASSISTANT_INTENTS.BUDGET_CATEGORY, insights, actions,
    })
  }
  const details = shares || hasAny(text, ["trois", "3", "principaux", "principales", "grosses", "gros", "detail", "ventilation"])
  if (details) {
    const three = rows.slice(0, 3)
    const parts = language => three.map(row =>
      getAssistantCategoryLabel(row.category, language) + " : " + formatMontant(row.amount) +
      (row.share === null || row.share === undefined ? "" : " (" + Math.round(row.share) + " %)")
    ).join(" ; ")
    return response({
      fr: "Les " + three.length + " principaux postes de dépenses variables enregistrées " + periodPhrase(context) + " : " + parts("fr") + ". Ces parts ne comprennent pas les charges fixes suivies séparément.",
      kr: "Bann " + three.length + " pli gro postes dépans variables anrezistré " + periodPhrase(context) + " : " + parts("kr") + ". Bann sarz fixes suivies séparément lé pa ajouté.",
      intent: ASSISTANT_INTENTS.BUDGET_CATEGORY, insights, actions,
    })
  }
  const share = top.share === null ? "" : ", soit " + Math.round(top.share) + " % de tes dépenses variables enregistrées"
  const shareKr = top.share === null ? "" : ", soit " + Math.round(top.share) + " % out dépans variables anrezistré"
  return response({
    fr: "Le poste le plus élevé est " + getAssistantCategoryLabel(top.category, "fr") + " avec " + formatMontant(top.amount) + " " + periodPhrase(context) + share + ".",
    kr: "Poste le plus haut lé " + getAssistantCategoryLabel(top.category, "kr") + " avèk " + formatMontant(top.amount) + " " + periodPhrase(context) + shareKr + ".",
    intent: ASSISTANT_INTENTS.BUDGET_CATEGORY, insights, actions,
  })
}

function buildFixedAnswer(insights, subscriptionsOnly = false) {
  const context = contextOf(insights)
  if (context.expenses?.fixed === null || context.expenses?.fixed === undefined) {
    return missingResponse(subscriptionsOnly ? ASSISTANT_INTENTS.BUDGET_SUBSCRIPTIONS : ASSISTANT_INTENTS.BUDGET_FIXED_EXPENSES, insights, "fixed")
  }
  const top = context.recurringCharges?.[0]
  const topMonthly = top?.monthlyAmount ?? (top?.frequency==="monthly"?top.amount:null)
  const topFr = top && Number.isFinite(topMonthly) ? ` La charge la plus élevée en équivalent mensuel est « ${top.label} » : ${formatMontant(topMonthly)} par mois.` : ""
  const topKr = top && Number.isFinite(topMonthly) ? ` Sarz le plus haut en équivalent mensuel lé « ${top.label} » : ${formatMontant(topMonthly)} par mwa.` : ""
  return response({
    fr: `Tes charges fixes enregistrées représentent ${formatMontant(context.expenses.fixed)} par mois en moyenne.${topFr}`,
    kr: `Out sarz fix anrezistré i représente ${formatMontant(context.expenses.fixed)} par mwa en moyenne.${topKr}`,
    intent: subscriptionsOnly ? ASSISTANT_INTENTS.BUDGET_SUBSCRIPTIONS : ASSISTANT_INTENTS.BUDGET_FIXED_EXPENSES,
    insights,
    actions: [action("abonnements", "Voir mes charges fixes", "War mon sarz fix")],
  })
}

function buildRemainingAnswer(question, insights) {
  const context = contextOf(insights)
  if (!context.income?.available) return missingResponse(ASSISTANT_INTENTS.BUDGET_REMAINING, insights, "income")
  if (context.expenses?.fixed === null || context.expenses?.fixed === undefined) return missingResponse(ASSISTANT_INTENTS.BUDGET_REMAINING, insights, "fixed")
  if(context.expenses?.possibleDuplicateCharge===true){
    return response({fr:"Une charge fixe semble aussi figurer dans tes transactions, avec le même libellé et le même montant. Je risque de la compter deux fois si je calcule ton reste à vivre maintenant. Vérifie si cette opération correspond au paiement de la charge déjà enregistrée. Je ne supprime ni ne corrige automatiquement tes données.",kr:"In sarz fixe i semble osi dann out tranzaksions, ek même nom ek même montant. Mi risque compte ali deux fwa si mi kalkile larzan i reste. Vérifie si sa lé paiement sarz déjà anrezistrée. Mi change rien automatiquement.",intent:ASSISTANT_INTENTS.BUDGET_REMAINING,insights,actions:[action("depenses","Voir mes dépenses","War mon bann dépans")]})
  }
  // A declared monthly income is a planning input, not cash received.
  if(context.income.basis==="declared"){
    const amount=formatMontant(context.income.declaredMonthly)
    const fr=Number.isFinite(context.currentAvailableMargin)?" En utilisant ce revenu prévu, les charges et dépenses enregistrées donnent une marge théorique de "+formatMontant(context.currentAvailableMargin)+".":""
    const kr=Number.isFinite(context.currentAvailableMargin)?" Ek sa revenu prévu-la, sarz ek dépans anrezistré i donne in marge théorique de "+formatMontant(context.currentAvailableMargin)+".":""
    return response({
      fr:"Ton profil indique "+amount+" de revenus mensuels prévus, mais je ne vois pas de revenu positif enregistré pour cette période."+fr+" Ce n’est pas l’argent dont tu disposes réellement. Quel montant te reste-t-il aujourd’hui, après les paiements indispensables encore à venir ?",
      kr:"Out profil i indique "+amount+" revenus mensuels prévus, mé mi vois pa revenu positif anrezistré pou sa période-la."+kr+" Sa lé pa larzan ou nana vraiment. Kombyin i reste aou zordi, apré bann paiements indispensables i reste ?",
      intent:ASSISTANT_INTENTS.BUDGET_REMAINING,insights,actions:[action("solde","Voir le détail du solde","War détail solde")]
    })
  }
  if(context.period?.type && context.period.type!=="current_month_to_date"){
    return response({fr:"Pour cette période passée ou personnalisée, je peux faire le bilan des transactions enregistrées, mais pas déduire ton reste à vivre actuel à partir des charges fixes d’aujourd’hui.",kr:"Pou sa période-la, mi pé fé bilan bann tranzaksion anrezistré, mé mi pé pa déduire larzan i reste aou zordi ek sarz fixes zordi.",intent:ASSISTANT_INTENTS.BUDGET_REMAINING,insights,actions:[action("depenses","Voir mes dépenses","War mon bann dépans")]})
  }
  const why = hasAny(normalizeForAssistantMatch(question), ["pourquoi", "pou kosa", "si peu", "ti gin"])

  if (
    asksWhyRemainingIsLow(question) &&
    context.currentAvailableMargin !== null &&
    context.currentAvailableMargin !== undefined &&
    Number(context.currentAvailableMargin) >= 0
  ) {
    return response({
      fr: `D'après les dépenses enregistrées dans BudgetKazPéi, je ne peux pas confirmer qu'il te reste peu ce mois-ci. Après tes charges fixes, il restait ${formatMontant(context.remainingAfterFixedExpenses)}. Tes dépenses variables enregistrées atteignent ${formatMontant(context.expenses?.variable || 0)}, ce qui laisse une marge estimée à ${formatMontant(context.currentAvailableMargin)}. Les données montrent ces montants, mais ne suffisent pas à attribuer une cause. Si ton solde réel est plus bas, compare les opérations enregistrées avec tes relevés avant de conclure.`,
      kr: `Dapré bann dépans anrezistré dann BudgetKazPéi, mi pé pa confirme ke i reste aou peu sa mwa-la. Apré out sarz fix, té reste ${formatMontant(context.remainingAfterFixedExpenses)}. Out dépans variables anrezistré i monte ${formatMontant(context.expenses?.variable || 0)}, sak i laisse in marge estimé ${formatMontant(context.currentAvailableMargin)}. Bann donné i montre montants-la, mé sa suffit pa pou trouve in cause. Si out solde réel lé pli bas, compare bann opérations anrezistré avèk out relevés avan tire in conclusion.`,
      intent: ASSISTANT_INTENTS.BUDGET_REMAINING,
      insights,
      actions: [action("depenses", "Voir mes dépenses", "War mon bann dépans")],
      confidence: 0.99,
    })
  }

  if (!why || context.currentAvailableMargin === null) {
    const marginFr = context.currentAvailableMargin === null
      ? " Je n'ai pas assez de dépenses variables enregistrées pour calculer la marge actuelle."
      : ` Après les dépenses variables déjà enregistrées, ta marge actuelle est de ${formatMontant(context.currentAvailableMargin)}.`
    const marginKr = context.currentAvailableMargin === null
      ? " Mi nana pa assez dépans variables anrezistré pou kalkil marge actuelle."
      : ` Apré dépans variables déjà anrezistré, out marge actuelle lé ${formatMontant(context.currentAvailableMargin)}.`
    return response({
      fr: `Après ${formatMontant(context.expenses.fixed)} de charges fixes, il te reste ${formatMontant(context.remainingAfterFixedExpenses)} sur ${formatMontant(context.income.total)} de revenus enregistrés.${marginFr}`,
      kr: `Apré ${formatMontant(context.expenses.fixed)} sarz fix, i reste aou ${formatMontant(context.remainingAfterFixedExpenses)} su ${formatMontant(context.income.total)} revenus anrezistré.${marginKr}`,
      intent: ASSISTANT_INTENTS.BUDGET_REMAINING,
      insights,
      actions: [action("solde", "Voir le détail du solde", "War détail solde")],
    })
  }

  const top = context.spendingByCategory?.slice(0, 2) || []
  const factorsFr = top.map(row => `${getAssistantCategoryLabel(row.category, "fr")} : ${formatMontant(row.amount)}`).join(" ; ")
  const factorsKr = top.map(row => `${getAssistantCategoryLabel(row.category, "kr")} : ${formatMontant(row.amount)}`).join(" ; ")
  return response({
    fr: `Après tes charges fixes, il restait ${formatMontant(context.remainingAfterFixedExpenses)}. Tes dépenses variables enregistrées atteignent ${formatMontant(context.expenses.variable)}, surtout ${factorsFr || "sans catégorie dominante identifiable"}. Ta marge actuelle est donc de ${formatMontant(context.currentAvailableMargin)}. Les données montrent ces montants, mais ne suffisent pas à attribuer une cause. Priorité : vérifie le premier poste avant une nouvelle dépense.`,
    kr: `Apré out sarz fix, té reste ${formatMontant(context.remainingAfterFixedExpenses)}. Out dépans variables anrezistré i monte ${formatMontant(context.expenses.variable)}, surtout ${factorsKr || "sans catégorie dominante identifiable"}. Out marge actuelle lé donc ${formatMontant(context.currentAvailableMargin)}. Bann donné i montre montants-la, mé zot suffit pa pou donne in cause. Priorité : vérifie premier poste avan in nouvo dépans.`,
    intent: ASSISTANT_INTENTS.BUDGET_REMAINING,
    insights,
    actions: [action("depenses", "Voir mes dépenses", "War mon bann dépans")],
  })
}

function buildPeriodComparisonAnswer(insights) {
  const context = contextOf(insights)
  const comparison = context.periodComparison || {}
  if (!comparison.comparable || comparison.expenseChange === null) {
    return missingResponse(ASSISTANT_INTENTS.BUDGET_PERIOD_COMPARE, insights, "previous")
  }
  const current = context.expenses?.variable
  const difference = comparison.expenseChange
  const directionFr = difference === 0 ? "identiques" : difference > 0 ? "en hausse" : "en baisse"
  const directionKr = difference === 0 ? "parey" : difference > 0 ? "an hausse" : "an baisse"
  const detailFr = difference === 0 ? "" : ` de ${formatMontant(Math.abs(difference))}${comparison.expenseChangePercent === null ? "" : ` (${percentText(comparison.expenseChangePercent)})`}`
  const detailKr = difference === 0 ? "" : ` de ${formatMontant(Math.abs(difference))}${comparison.expenseChangePercent === null ? "" : ` (${percentText(comparison.expenseChangePercent)})`}`
  const topIncrease = context.spendingByCategory?.filter(row => Number(row.changeAmount) > 0).sort((left, right) => right.changeAmount - left.changeAmount)[0]
  const increaseFr = topIncrease ? ` La plus forte hausse visible est ${getAssistantCategoryLabel(topIncrease.category, "fr")} : +${formatMontant(topIncrease.changeAmount)}.` : ""
  const increaseKr = topIncrease ? ` Hausse le plus forte visible lé ${getAssistantCategoryLabel(topIncrease.category, "kr")} : +${formatMontant(topIncrease.changeAmount)}.` : ""
  return response({
    fr: `Tes dépenses variables sont ${directionFr}${detailFr} : ${formatMontant(current)} ${periodPhrase(context)}, contre ${formatMontant(comparison.previousExpenses)} sur la période précédente de même durée.${increaseFr}`,
    kr: `Out dépans variables lé ${directionKr}${detailKr} : ${formatMontant(current)} ${periodPhrase(context)}, contre ${formatMontant(comparison.previousExpenses)} su période précédente minm durée.${increaseKr}`,
    intent: ASSISTANT_INTENTS.BUDGET_PERIOD_COMPARE,
    insights,
    actions: [action("statistics", "Voir mes statistiques", "War mon bann statistik")],
  })
}

function buildSavingsAnswer(insights) {
  const grocery = contextOf(insights).grocery || {}
  if (grocery.shoppingListItemsCount === null || grocery.shoppingListItemsCount === undefined) {
    return missingResponse(ASSISTANT_INTENTS.BUDGET_SAVINGS, insights, "shopping")
  }
  if (Number(grocery.reliableSavingsTotal || 0) > 0) {
    return response({
      fr: `BudgetKazPéi a repéré ${formatMontant(grocery.reliableSavingsTotal)} d'économies personnelles suffisamment fiables sur ta liste. Le panier passe d'une estimation historique de ${formatMontant(grocery.historicalBasketEstimate)} à environ ${formatMontant(grocery.optimizedBasketEstimate)}.`,
      kr: `BudgetKazPéi la trouve ${formatMontant(grocery.reliableSavingsTotal)} lékonomi pèsonèl suffisamment fiable su out liste. Panier i passe in estimasyon historique ${formatMontant(grocery.historicalBasketEstimate)} à environ ${formatMontant(grocery.optimizedBasketEstimate)}.`,
      intent: ASSISTANT_INTENTS.BUDGET_SAVINGS,
      insights,
      actions: [action("savings", "Voir mes économies", "War mon bann lékonomi")],
    })
  }
  const promoNote = Number(grocery.reliablePromotionCount || 0) > 0
    ? " Des promotions sont repérées, mais sans prix historique personnel comparable je ne peux pas annoncer d'économie."
    : " Aucune économie personnelle fiable n'est calculable avec les données actuelles."
  const promoNoteKr = Number(grocery.reliablePromotionCount || 0) > 0
    ? " Na bann promo repéré, mé sans prix historique pèsonèl comparable mi pé pa annonce lékonomi."
    : " Nana poin lékonomi pèsonèl fiable kalkilab avek bann donné actuelles."
  return response({
    fr: `Économie fiable calculée sur ta liste : ${formatMontant(0)}.${promoNote}`,
    kr: `Lékonomi fiable kalkilé su out liste : ${formatMontant(0)}.${promoNoteKr}`,
    intent: ASSISTANT_INTENTS.BUDGET_SAVINGS,
    insights,
    actions: [action("savings", "Voir mes économies", "War mon bann lékonomi")],
  })
}

function buildAffordabilityAnswer(insights) {
  const context = contextOf(insights)
  const grocery = context.grocery || {}
  if(context.expenses?.possibleDuplicateCharge===true||context.income?.basis==="declared"){
    return response({fr:"Je peux estimer le coût de ta liste, mais pas confirmer qu’elle rentre dans l’argent réellement disponible : "+(context.expenses?.possibleDuplicateCharge?"une charge pourrait être comptée deux fois.":"les revenus du profil ne sont pas des encaissements vérifiés.")+" Combien te reste-t-il après les paiements indispensables ?",kr:"Mi pé estime pri liste, mé mi pé pa confirme larzan réellement disponible. Kombyin i reste aou apré bann paiements indispensables ?",intent:ASSISTANT_INTENTS.BUDGET_SHOPPING_AFFORDABILITY,insights,actions:[action("shoppingList","Voir ma liste de courses","War ma liste courses")]})
  }
  if (grocery.shoppingListItemsCount === null || grocery.shoppingListItemsCount === undefined) {
    return missingResponse(ASSISTANT_INTENTS.BUDGET_SHOPPING_AFFORDABILITY, insights, "shopping")
  }
  if (!context.income?.available) return missingResponse(ASSISTANT_INTENTS.BUDGET_SHOPPING_AFFORDABILITY, insights, "income")
  if (context.expenses?.fixed === null) return missingResponse(ASSISTANT_INTENTS.BUDGET_SHOPPING_AFFORDABILITY, insights, "fixed")
  if (context.currentAvailableMargin === null || grocery.optimizedBasketEstimate === null) {
    return missingResponse(ASSISTANT_INTENTS.BUDGET_SHOPPING_AFFORDABILITY, insights, "shopping")
  }
  if (Number(grocery.missingPriceCount || 0) > 0) {
    return response({fr: `Les produits chiffrés de ta liste représentent environ ${formatMontant(grocery.optimizedBasketEstimate)}, mais ${grocery.missingPriceCount} produit(s) n’ont pas de prix. Je ne peux donc pas confirmer que le panier complet rentre dans ta marge théorique.`, kr: `Bann produits avèk pri su out liste i fé environ ${formatMontant(grocery.optimizedBasketEstimate)}, mé ${grocery.missingPriceCount} produit(s) nana poin pri. Mi pé pa confirme panier entier i rentre dann out marge théorique.`, intent: ASSISTANT_INTENTS.BUDGET_SHOPPING_AFFORDABILITY, insights, actions: [action("shoppingList", "Voir ma liste de courses", "War ma liste courses")]})
  }
  const fits = grocery.optimizedBasketEstimate <= context.currentAvailableMargin
  const after = context.currentAvailableMargin - grocery.optimizedBasketEstimate
  return response({
    fr: `Ta liste est estimée à ${formatMontant(grocery.optimizedBasketEstimate)} et ta marge actuelle à ${formatMontant(context.currentAvailableMargin)}. Elle ${fits ? `rentre dans cette marge, avec ${formatMontant(after)} restant` : `dépasse cette marge de ${formatMontant(Math.abs(after))}`}. Je n'ai toutefois pas assez d'informations sur tes autres dépenses prévues pour te conseiller d'utiliser tout le solde.`,
    kr: `Out liste lé estimé ${formatMontant(grocery.optimizedBasketEstimate)} ek out marge actuelle ${formatMontant(context.currentAvailableMargin)}. Li ${fits ? `i rentre dann marge-la, avèk ${formatMontant(after)} i reste` : `i dépasse marge-la de ${formatMontant(Math.abs(after))}`}. Mé mi nana pa assez renseignman su out lezot dépans prévues pou conseille aou utilise tout solde-la.`,
    intent: ASSISTANT_INTENTS.BUDGET_SHOPPING_AFFORDABILITY,
    insights,
    actions: [action("shoppingList", "Voir ma liste de courses", "War ma liste courses")],
  })
}

function buildUnusualAnswer(insights) {
  const rows = contextOf(insights).unusualExpenses || []
  if (rows.length === 0) {
    return response({
      fr: "Aucune dépense inhabituelle n'est repérée avec les données disponibles sur cette période. Cela ne signifie pas qu'il n'y en a aucune, seulement qu'aucune ne dépasse les seuils prudents de comparaison.",
      kr: "Nana poin dépans inhabituelle repéré avèk bann donné disponible su sa période-la. Sa veut pa dire nana poin ditou, seulement aucune i dépasse seuil comparaison prudent.",
      intent: ASSISTANT_INTENTS.BUDGET_UNUSUAL_EXPENSE,
      insights,
      actions: [action("depenses", "Voir mes dépenses", "War mon bann dépans")],
    })
  }
  const first = rows[0]
  const fr = first.type === "large_transaction"
    ? `Une dépense inhabituelle est repérée : « ${first.label} » à ${formatMontant(first.amount)}. Elle est plus élevée que les dépenses habituelles enregistrées dans cette catégorie.`
    : `Une hausse inhabituelle est repérée sur ${getAssistantCategoryLabel(first.category, "fr")} : +${formatMontant(first.changeAmount)} par rapport à la période comparable.`
  const kr = first.type === "large_transaction"
    ? `In dépans inhabituelle lé repéré : « ${first.label} » à ${formatMontant(first.amount)}. Li lé plus haute que bann dépans habituelles anrezistré dann sa catégorie-la.`
    : `In hausse inhabituelle lé repéré su ${getAssistantCategoryLabel(first.category, "kr")} : +${formatMontant(first.changeAmount)} par rapport période comparable.`
  return response({ fr, kr, intent: ASSISTANT_INTENTS.BUDGET_UNUSUAL_EXPENSE, insights, actions: [action("depenses", "Voir mes dépenses", "War mon bann dépans")] })
}

// Separate spending diagnosis from savings and priorities. No arbitrary
// savings percentage; a high recorded amount is not proof of overspending.
const auditNorm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim()
export function identifyPersonalBudgetAudit(question=""){
 const q=auditNorm(question)
 if(!q||q.length>240||/\b(?:imagine|fiction|invente|caf|rsa|aides?|urgence|expulsion|plus de quoi manger|credit|pret|placement|investissement|sauf|ne veux pas|sans toucher|sans reduire|et aussi|et combien|et comment)\b/.test(q))return null
 if(/\b(?:depenses?|postes?)\b/.test(q)&&/\b(?:excessiv\w*|trop eleve\w*|abusiv\w*|anormalement eleve\w*|trop cher\w*)\b/.test(q)&&/\b(?:mon budget|mes depenses|mes postes|mon bidze)\b/.test(q))return "diagnosis"
 if(/\b(?:si tu etais a ma place|si vous etiez a ma place|a ma place)\b/.test(q)&&/\b(?:changer\w*|priorit\w*|premier\w*|commencer\w*|faire)\b/.test(q))return "priorities"
 if(/\b(?:mon budget|mes depenses|mon bidze)\b/.test(q)&&/\b(?:analyse\w*|optimis\w*|economis\w*|reduire|faire des economies)\b/.test(q)&&!/\b(?:alimentaire|courses|loyer|electricite|edf|carburant|assurance|eau|internet|mobile|telephone|vacances|loisirs)\b/.test(q))return "savings"
 return null
}
// Use actual dated comparisons even when the user has no shopping list.
// A historical saving is for the same quantity, not a recurring annual gain.
function auditPurchaseEvidence(insights,history,referenceDate){
 if(insights.dataAvailability?.shoppingItems!==true||insights.savings?.hasReliableComparison!==true)return null
 const now=referenceDate.getTime(),day=86400000
 const dated=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(v)&&Number.isFinite(Date.parse(v))&&now-Date.parse(v)>=-day&&now-Date.parse(v)<=60*day
 const clean=v=>String(v||"").replace(/[<>*_\r\n]/g," ").trim().slice(0,100)
 const previous=(history||[]).slice(0,3).map(x=>auditNorm(x?.answer||"")).join(" ")
 const candidates=(insights.savings.suggestions||[]).filter(r=>r?.wording==="historical_observation"&&r.productKey&&r.product&&r.referenceStore&&r.bestStore&&auditNorm(r.referenceStore)!==auditNorm(r.bestStore)&&r.comparedStoresCount>=2&&r.observationsCount>=2&&dated(r.referenceDate)&&dated(r.lastObservedAt)&&Date.parse(r.lastObservedAt)<=Date.parse(r.referenceDate)&&typeof r.potentialSaving==="number"&&r.potentialSaving>=0.1&&r.potentialSaving<=1000&&Number.isFinite(r.referencePrice)&&Number.isFinite(r.alternativePrice)&&r.referencePrice>r.alternativePrice&&r.alternativePrice>0&&(!r.normalizedComparison?Math.abs(r.referencePrice-r.alternativePrice-r.potentialSaving)<0.02:["€/kg","€/L","€/unité"].includes(r.unitLabel))&&!previous.includes(auditNorm(r.product)))
 const r=candidates.sort((a,b)=>b.potentialSaving-a.potentialSaving)[0]
 if(!r)return null
 const fmt=d=>String(d).slice(0,10).split("-").reverse().join("/")
 const unit=r.normalizedComparison?r.unitLabel.slice(1):""
 const difference=r.normalizedComparison?r.referencePrice-r.alternativePrice:r.potentialSaving
 const gap=formatMontant(difference)+unit
 const format=v=>formatMontant(v)+unit
 const fr="**"+clean(r.product)+" : "+gap+(unit?" d’écart sur le prix unitaire.**":" d’écart pour le même format.**")+" Dans tes tickets : "+format(r.referencePrice)+" chez "+clean(r.referenceStore)+" ("+fmt(r.referenceDate)+"), contre "+format(r.alternativePrice)+" chez "+clean(r.bestStore)+" ("+fmt(r.lastObservedAt)+"). Si ce prix est encore valable et que tu passes déjà dans ce magasin, c’est une piste concrète ; ne fais pas un trajet exprès sans vérifier le gain."
 const kr="**"+clean(r.product)+" : "+gap+(unit?" d’écart su pri unitaire.**":" d’écart pou même format.**")+" Dapré out tikés : "+format(r.referencePrice)+" chez "+clean(r.referenceStore)+" ("+fmt(r.referenceDate)+"), contre "+format(r.alternativePrice)+" chez "+clean(r.bestStore)+" ("+fmt(r.lastObservedAt)+"). Vérifie si pri lé ankor valable ; fé pa trajet exprès san vérifie gain."
 return {fr,kr}
}

function buildBudgetPriorityAnswer(insights,question="",history=[],now=new Date()){
 const c=contextOf(insights),valid=n=>typeof n==="number"&&Number.isFinite(n)
 const rows=insights.dataAvailability?.transactions===false?[]:(Array.isArray(c.spendingByCategory)?c.spendingByCategory:[]).filter(r=>valid(r.amount)&&r.amount>0).sort((a,b)=>b.amount-a.amount)
 const charges=insights.dataAvailability?.recurringCharges===false?[]:(Array.isArray(c.recurringCharges)?c.recurringCharges:[]).filter(r=>valid(r.amount)&&r.amount>0&&r.label)
 const period=c.period?.label||"la période enregistrée",kind=identifyPersonalBudgetAudit(question)||"savings"
 const fr=[],kr=[],actions=[]
 let auditContext=null
 const add=(a,b)=>{fr.push(a);kr.push(b)}
 const finish=()=>({...response({fr:fr.join(" "),kr:kr.join(" "),intent:ASSISTANT_INTENTS.BUDGET_GENERAL,insights,actions}),fr:fr.join("\n\n"),kr:kr.join("\n\n"),...(auditContext?{auditContext}:{})})
 if(!rows.length&&!charges.length){
  add("Je n’ai pas assez de dépenses enregistrées pour désigner un poste à réduire sans inventer. Quelle charge mensuelle souhaites-tu examiner en premier ?","Mi nana pa assez dépans anrezistré pou di kosa baisse san invente. Kèl sarz mensuelle ou ve regarde en premier ?")
  return finish()
 }
 const money=formatMontant,label=r=>getAssistantCategoryLabel(r.category,"fr"),labelKr=r=>getAssistantCategoryLabel(r.category,"kr")
 const target=insights.dataAvailability?.explicitBudgetTargets===true&&c.period?.type==="current_month_to_date"?rows.map(r=>{
  const t=(c.budgetTargets||[]).find(x=>x.category===r.category&&valid(x.amount)&&x.amount>0)
  return t&&r.amount>t.amount?{...r,over:r.amount-t.amount,target:t.amount}:null
 }).filter(Boolean).sort((a,b)=>b.over-a.over)[0]:null
 const increased=c.periodComparison?.comparable===true?rows.filter(r=>valid(r.previousAmount)&&r.previousAmount>0&&r.amount-r.previousAmount>=20&&r.amount>=r.previousAmount*1.25).sort((a,b)=>(b.amount-b.previousAmount)-(a.amount-a.previousAmount))[0]:null
 const essential=charges.find(r=>r.category==="logement"||/\b(?:loyer|credit immobilier|loye)\b/.test(auditNorm(r.label)))
 const adjustable=charges.filter(r=>["monthly","mensuel","mensuelle","mois"].includes(auditNorm(r.frequency))&&(/\b(?:telephone|telephonie|mobile|internet|fibre|sosh|netflix|spotify|deezer|streaming|disney)\b/.test(auditNorm(r.label))||/^(?:telecom|telephonie|telephone)$/.test(auditNorm(r.category)))&&!/\b(?:loyer|logement|credit|assurance|mutuelle|energie|eau)\b/.test(auditNorm(r.label))).sort((a,b)=>b.amount-a.amount)
 const telephone=charges.filter(r=>/^(?:telecom|telephonie|telephone)$/.test(auditNorm(r.category))||/\b(?:telephone|telephonie|forfait mobile|abonnement free|sosh|mobile)\b/.test(auditNorm(r.label))).filter(r=>["monthly","mensuel","mensuelle","mois"].includes(auditNorm(r.frequency)))
 const phoneTotal=telephone.reduce((sum,r)=>sum+Math.round(r.amount*100),0)/100
 const phoneNames=telephone.slice(0,8).map(r=>r.label+" ("+money(r.amount)+")").join(", ")
 const phoneGroup=telephone.length>1?{fr:"**"+telephone.length+" charges de téléphonie enregistrées : "+money(phoneTotal)+"/mois, soit "+money(phoneTotal*12)+"/an.** "+phoneNames+(telephone.length>8?"…":"")+". Vérifie le rôle de chaque ligne (personne, numéro ou usage distinct) et les services inclus avant toute comparaison. Ce cumul n’est pas une économie acquise.",kr:"**"+telephone.length+" sarz téléphonie anrezistrées : "+money(phoneTotal)+"/mwa, soit "+money(phoneTotal*12)+"/an.** "+phoneNames+(telephone.length>8?"…":"")+". Vérifie usage ek services de chaque ligne avan compare. Sa lé pa lékonomi acquise."}:null
 const food=rows.find(r=>r.category==="alimentaire")
 const purchaseEvidence=auditPurchaseEvidence(insights,history,now)
 const basket=c.grocery||{},saving=valid(basket.reliableSavingsTotal)&&basket.reliableSavingsTotal>0&&valid(basket.historicalBasketEstimate)&&basket.historicalBasketEstimate>0&&basket.reliableSavingsTotal<=basket.historicalBasketEstimate&&valid(basket.optimizedBasketEstimate)&&Math.abs(basket.historicalBasketEstimate-basket.optimizedBasketEstimate-basket.reliableSavingsTotal)<0.02&&Number(basket.missingPriceCount||0)===0&&insights.dataAvailability?.shoppingItems!==false?basket.reliableSavingsTotal:null
 if(kind==="diagnosis"){
  if(target)add("**Dépassement constaté : "+label(target)+".** "+money(target.amount)+" enregistrés pour un objectif de "+money(target.target)+", soit "+money(target.over)+" de dépassement.","**Objectif dépassé : "+labelKr(target)+".** "+money(target.over)+" de plus que budget prévu.")
  else if(increased)add("**Hausse à examiner : "+label(increased)+".** "+money(increased.amount)+" contre "+money(increased.previousAmount)+" sur la période comparable, soit "+money(increased.amount-increased.previousAmount)+" de plus. Une hausse n'est pas forcément un excès : vérifie les achats ponctuels.","**Hausse à regarder : "+labelKr(increased)+".** "+money(increased.amount-increased.previousAmount)+" de plus su période comparable. In hausse lé pa forcément in excès.")
  else add("Je ne peux pas qualifier une dépense d’excessive sans objectif dépassé ni hausse comparable suffisamment marquée. Un montant élevé peut correspondre à un besoin normal du foyer.","Mi pé pa di in dépans lé excessive san objectif dépassé ou hausse comparable. In montant élevé pé être in besoin normal.")
  if(rows.length)add("Les postes variables les plus élevés ("+period+") : "+rows.slice(0,3).map(r=>label(r)+" : "+money(r.amount)).join(" ; ")+". Ce classement ne prouve pas qu'ils sont trop élevés.","Bann postes variables pli hauts ("+period+") : "+rows.slice(0,3).map(r=>labelKr(r)+" : "+money(r.amount)).join(" ; ")+". Sa lé pa preuve dépans excessives.")
  if(essential)add("Côté logement, "+money(essential.amount)+" est le montant de la charge enregistrée, pas nécessairement le loyer brut ni le reste à charge après aides.","Côté logement, "+money(essential.amount)+" sé montant sarz anrezistrée, pa forcément loyer brut ni reste après zéd.")
  actions.push(action("depenses","Examiner mes dépenses","War mon bann dépans"))
  return finish()
 }
 if(kind==="priorities"){
  add("**Ce que je changerais en priorité, d'après tes données :**","**Sak mi changeré en priorité dapré out données :**")
  if(phoneGroup){add("**1. Comparer les lignes ensemble.** "+phoneGroup.fr,"**1. Compare bann lignes ensemble.** "+phoneGroup.kr);actions.push(action("abonnements","Revoir mes charges fixes","War mon bann sarz fixes"))}
  else if(adjustable.length){const r=adjustable[0];add("**1. Vérifier "+r.label+".** "+money(r.amount*12)+" par an au tarif enregistré. Regarde si les services réellement utilisés justifient ce prix, puis compare le coût net d'une offre équivalente.","**1. Vérifie "+r.label+".** "+money(r.amount*12)+" par an au tarif anrezistré. Compare même service ek frais changement.");actions.push(action("abonnements","Revoir mes charges fixes","War mon bann sarz fixes"))}
  else add("**1. Vérifier les charges récurrentes avant de les réduire.** Je ne vois pas d'abonnement facultatif clairement identifiable dans les données disponibles.","**1. Vérifie bann sarz régulières.** Mi vois pa abonnement facultatif clairement identifié.")
  if(target||increased){const r=target||increased;add("**2. Examiner "+label(r)+".** "+money(target?r.over:r.amount-r.previousAmount)+" au-dessus "+(target?"de l'objectif fixé.":"de la période comparable.")+" Identifie d'abord les achats exceptionnels.","**2. Regarde "+labelKr(r)+".** "+money(target?r.over:r.amount-r.previousAmount)+" de plus. Identifie bann achats exceptionnels.")}
  else if(saving!==null)add("**2. Vérifier le panier actuel.** L'écart estimé sur la liste est de "+money(saving)+", avant éventuel coût de déplacement.","**2. Vérifie panier actuel.** Écart estimé "+money(saving)+", avan frais déplacement.")
  else if(purchaseEvidence)add("**2. Exploiter un écart déjà observé.** "+purchaseEvidence.fr,"**2. Servi in écart déjà observé.** "+purchaseEvidence.kr)
 else if(food)add("**2. Examiner les achats alimentaires répétés.** "+money(food.amount)+" enregistrés ("+period+"). Je chercherais des écarts sur le même produit ou une alternative réellement équivalente, pas entre produits différents.","**2. Regarde bann achats manzé répétés.** "+money(food.amount)+" ("+period+"). Compare même produit ou équivalent réel.")
  else add("**2. Repérer un achat répété ou une facture ajustable.** Les données ne permettent pas encore de chiffrer une économie.","**2. Repère in achat répété ou facture ajustable.** Mi pé pa ankor chiffre in lékonomi.")
  add("**3. Séparer les paiements à venir de l'argent disponible.** Avant de fixer une épargne, vérifie les factures restant à payer ; ne confonds pas marge théorique et solde bancaire.","**3. Sépare bann paiements à venir ek larzan disponible.** Vérifie bann factures i reste avan mèt de koté.")
  if(food||saving!==null)actions.push(action("shoppingSavingsOnly","Comparer mes achats","Compare mon bann achats"))
  return finish()
 }
 // General savings audit: evidence first, not a fictional 5% target.
 if(!rows.length)add("Je n’ai pas encore assez de dépenses classées pour identifier les postes variables à optimiser.","Mi nana pa ankor assez dépans classées pou repère bann postes variables à optimisé.")
 if(saving!==null){add("**Écart estimé sur ta liste de courses : "+money(saving)+".** Le panier passerait de "+money(basket.historicalBasketEstimate)+" à "+money(basket.optimizedBasketEstimate)+", si les prix observés restent disponibles. Déduis un éventuel déplacement supplémentaire.","**Écart estimé su liste courses : "+money(saving)+".** Vérifie bann pri et retire frais déplacement.");actions.push(action("shoppingSavingsOnly","Comparer mes achats","Compare mon bann achats"))}
 else if(purchaseEvidence){add(purchaseEvidence.fr,purchaseEvidence.kr);actions.push(action("shoppingSavingsOnly","Comparer mes achats","Compare mon bann achats"))}
 else if(food){add("**Courses : "+money(food.amount)+" enregistrés ("+period+").** Je ne dispose pas ici d'un écart de prix suffisamment fiable pour chiffrer une économie. Compare les prix unitaires de chaque produit avec lui-même, au kilo, au litre ou à l’unité selon sa nature, plutôt que deux aliments différents. Les prix historiques peuvent avoir changé.","**Courses : "+money(food.amount)+" anrezistré ("+period+").** Mi nana pa écart de pri fiable pou chiffre lékonomi. Compare chaque produit ek li-même, au kilo, litre ou unité.");actions.push(action("shoppingSavingsOnly","Comparer mes achats","Compare mon bann achats"))}
 if(phoneGroup){add(phoneGroup.fr,phoneGroup.kr);actions.push(action("abonnements","Revoir mes charges fixes","War mon bann sarz fixes"))}
 else if(adjustable.length){const r=adjustable[0];add("**"+r.label+" : "+money(r.amount*12)+" par an** au tarif enregistré ("+money(r.amount)+" par mois). Pour savoir si tu peux payer moins sans changer tes habitudes, il faut comparer un service équivalent, frais compris.","**"+r.label+" : "+money(r.amount*12)+" par an** au tarif anrezistré ("+money(r.amount)+" par mwa). Compare même service ek frais.");actions.push(action("abonnements","Revoir mes charges fixes","War mon bann sarz fixes"))}
 if(essential)add("**"+essential.label+" :** "+money(essential.amount)+" est la charge enregistrée. Je ne la traite pas comme un loyer brut ou un reste à charge vérifié, ni comme une économie possible.","**"+essential.label+" :** "+money(essential.amount)+" sé sarz anrezistrée. Mi suppose pa loyer brut ni reste après zéd.")
 if(valid(c.currentAvailableMargin)&&c.currentAvailableMargin<0)add("**Vigilance :** la marge théorique est négative de "+money(-c.currentAvailableMargin)+". Vérifie les revenus et échéances avant tout arbitrage ; ce n’est pas un solde bancaire.","**Vigilance :** marge théorique négative de "+money(-c.currentAvailableMargin)+". Vérifie revenus ek échéances.")
 if(saving===null&&!purchaseEvidence&&phoneGroup){add("Les lignes correspondent-elles à des personnes différentes ou à plusieurs usages d’une même personne ? Je ne suppose pas qu’une ligne est superflue.","Bann lignes lé pou dimounes différents ou plusieurs usages même dimoune ? Mi suppose pa in ligne lé inutile.")}
 else if(saving===null&&!purchaseEvidence&&adjustable.length){const r=adjustable[0],name=String(r.label).replace(/[<>*_\r\n]/g," ").trim().slice(0,80)
  auditContext={version:1,pending:"contract_details",label:name,monthlyAmount:r.amount,category:r.category||""}
  // Keep the useful question first: the AI request truncates long history.
  fr.unshift("**Pour avancer concrètement :** que comprend la charge « "+name+" » à "+money(r.amount)+" par mois (service et options incluses) ? On pourra comparer à prestations équivalentes.")
  kr.unshift("**Pou avance :** kosa sarz « "+name+" » à "+money(r.amount)+" par mwa i comprend ? Nou pé compare même service.")
 }
 else if(saving===null&&!purchaseEvidence&&!adjustable.length)add("Je préfère ne pas annoncer un pourcentage d’économie au hasard. Quelle dépense souhaites-tu examiner en premier ?","Mi préfère pa invente pourcentage lékonomi. Kèl dépans ou ve regarde en premier ?")
 if(!actions.length)actions.push(action("depenses","Voir mes dépenses","War mon bann dépans"))
 return finish()
}

function buildGeneralBudgetAnswer(insights,question,history,now) {
  const prioritized=buildBudgetPriorityAnswer(insights,question,history,now)
  if(prioritized)return prioritized
  const context = contextOf(insights)
  const topCategory = context.spendingByCategory?.[0]
  const topCharge = context.recurringCharges?.[0]
  if (!topCategory && !topCharge) return missingResponse(ASSISTANT_INTENTS.BUDGET_GENERAL, insights, "transactions")

  const categoryFr = topCategory
    ? `Le poste de dépenses classées le plus élevé ${periodPhrase(context)} est ${getAssistantCategoryLabel(topCategory.category, "fr")} (${formatMontant(topCategory.amount)}).`
    : "Je n'ai pas encore assez de dépenses classées pour établir un classement fiable."
  const categoryKr = topCategory
    ? `Poste dépans classé le pli haut ${periodPhrase(context)} lé ${getAssistantCategoryLabel(topCategory.category, "kr")} (${formatMontant(topCategory.amount)}).`
    : "Mi nana pa ankor assez dépans classées pou fé in classement fiable."

  const chargeFr = topCharge
    ? ` Ta charge récurrente la plus élevée enregistrée est « ${topCharge.label} » (${formatMontant(topCharge.amount)}). Vérifie si elle est toujours adaptée, sans supposer qu'elle peut être supprimée.`
    : ""
  const chargeKr = topCharge
    ? ` Out sarz récurrente le pli haut anrezistrée lé « ${topCharge.label} » (${formatMontant(topCharge.amount)}). Vérifie si li lé ankor adapté, sans imagine ou pé supprim ali.`
    : ""

  const practicalFr = topCategory?.category === "alimentaire"
    ? " Pour commencer à économiser, compare les prix unitaires de tes produits achetés régulièrement dans Mes économies. Les prix historiques peuvent avoir changé."
    : topCategory?.category === "transport"
      ? " Pour avancer, regarde d'abord quelles dépenses de transport sont répétées et lesquelles peuvent éventuellement être regroupées."
      : topCategory
        ? " Pour avancer, examine les achats répétitifs de ce poste avant de chercher des économies."
        : ""
  const practicalKr = topCategory?.category === "alimentaire"
    ? " Pou économiz, compare bann pri à l'unité out produits réguliers dann Mes économies. Bann anciens pri i pé avoir changé."
    : topCategory?.category === "transport"
      ? " Pou avancé, regarde bann dépans transport ki revient souvent ek sak ou pé regroupe."
      : topCategory
        ? " Pou avancé, regarde bann achats réguliers dann sa poste-la avan cherche bann lékonomi."
        : ""

  return response({
    fr: `${categoryFr}${chargeFr}${practicalFr}`,
    kr: `${categoryKr}${chargeKr}${practicalKr}`,
    intent: ASSISTANT_INTENTS.BUDGET_GENERAL,
    insights,
    actions: [action("depenses", "Voir mes dépenses", "War mon bann dépans")],
  })
}

function buildCheapestStoresAnswer(insights) {
  const stores = insights.stores || []
  if (stores.length < 2 || !insights.storeComparisons?.hasReliableComparison) {
    return response({
      fr: "Je n'ai pas encore assez de tickets avec des produits comparables pour classer tes magasins de façon fiable.",
      kr: "Mi nana pankor assez tiké ek produits comparable pou klase out magasins de fason fiable.",
      intent: ASSISTANT_INTENTS.CHEAPEST_STORES,
      insights,
      actions: [action("receipts", "Ajouter des tickets", "Azout bann tiké")],
    })
  }
  const best = insights.storeComparisons.ranking[0]
  return response({
    fr: `Sur ${insights.storeComparisons.comparableProductsCount} produits comparables, ${best.store} ressort le moins cher sur ${best.wins} produit(s). C'est une observation de tes tickets, pas une règle générale sur l'enseigne.`,
    kr: `Su ${insights.storeComparisons.comparableProductsCount} produits comparable, ${best.store} i ressort moins cher su ${best.wins} produit(s). Lé in observation out tiké, pa in règle générale su l'enseigne.`,
    intent: ASSISTANT_INTENTS.CHEAPEST_STORES,
    insights,
    actions: [action("shopping", "Voir mes courses", "War mon courses")],
  })
}

export function buildUnknownAssistantFallback({ insights } = {}) {
  return response({
    fr: "Je n'ai pas assez de contexte déterministe pour répondre sans analyse complémentaire.",
    kr: "Mi nana pa assez contexte déterministe pou réponn sans analiz complémentaire.",
    intent: ASSISTANT_INTENTS.UNKNOWN,
    insights,
    source: "fallback",
    confidence: 0.4,
  })
}

export function answerAssistantQuestion({ question = "", insights = {}, history = [], now = new Date() } = {}) {
  const intent = detectAssistantIntent(question)
  if (intent === ASSISTANT_INTENTS.BUDGET_GROCERY) return buildGroceryAnswer(question, insights)
  if (intent === ASSISTANT_INTENTS.BUDGET_CATEGORY) return buildCategoryAnswer(question, insights)
  if (intent === ASSISTANT_INTENTS.BUDGET_FIXED_EXPENSES) return buildFixedAnswer(insights)
  if (intent === ASSISTANT_INTENTS.BUDGET_SUBSCRIPTIONS) return buildFixedAnswer(insights, true)
  if (intent === ASSISTANT_INTENTS.BUDGET_REMAINING) return buildRemainingAnswer(question, insights)
  if (intent === ASSISTANT_INTENTS.BUDGET_PERIOD_COMPARE) return buildPeriodComparisonAnswer(insights)
  if (intent === ASSISTANT_INTENTS.BUDGET_SAVINGS) return buildSavingsAnswer(insights)
  if (intent === ASSISTANT_INTENTS.BUDGET_SHOPPING_AFFORDABILITY) return buildAffordabilityAnswer(insights)
  if (intent === ASSISTANT_INTENTS.BUDGET_UNUSUAL_EXPENSE) return buildUnusualAnswer(insights)
  if (intent === ASSISTANT_INTENTS.BUDGET_GENERAL) return buildGeneralBudgetAnswer(insights,question,history,now)
  if (intent === ASSISTANT_INTENTS.CHEAPEST_STORES) return buildCheapestStoresAnswer(insights)
  return buildUnknownAssistantFallback({ insights })
}

export function selectAssistantAnswerText(answer, language = "fr") {
  const lang = normalizeAssistantLanguage(language)
  return lang === "kr" ? answer?.kr || answer?.fr || "" : answer?.fr || answer?.kr || ""
}

export function selectAssistantActionLabel(actionRow = {}, language = "fr") {
  return normalizeAssistantLanguage(language) === "kr"
    ? actionRow.label_kr || actionRow.label_fr || ""
    : actionRow.label_fr || actionRow.label_kr || ""
}
