export const PLAN_IDS = {
  free: "free",
  premium: "premium",
  premiumPlus: "premium_plus",
}

export const PLAN_ORDER = [PLAN_IDS.free, PLAN_IDS.premium]

// Valeur provisoire : le quota gratuit reste à valider après mesure du coût réel du service Python.
// Trois scans de découverte pendant les trente premiers jours du compte.
// Le serveur vérifie également l'ancienneté et les scans des mois précédents.
export const FREE_OPERATIONAL_SCAN_LIMIT = 3
export const PREMIUM_PLUS_SAFETY_SCAN_LIMIT = 100
export const MONTHLY_QUOTA_REACHED_CODE = "monthly_quota_reached"
export const SCAN_SAFETY_LIMIT_REACHED_CODE = "scan_safety_limit_reached"

export const PLAN_SCAN_POLICY = {
  [PLAN_IDS.free]: {
    publicScanLabel: "3 scans offerts pendant les 30 premiers jours",
    commercialScanLimit: null,
    operationalScanLimit: FREE_OPERATIONAL_SCAN_LIMIT,
    isUnlimitedForUser: false,
    isSafetyLimited: false,
    needsCommercialValidation: false,
  },
  [PLAN_IDS.premium]: {
    publicScanLabel: "Scanner Premium avec protection de sécurité",
    commercialScanLimit: null,
    operationalScanLimit: PREMIUM_PLUS_SAFETY_SCAN_LIMIT,
    isUnlimitedForUser: false,
    isSafetyLimited: true,
    needsCommercialValidation: false,
  },
  [PLAN_IDS.premiumPlus]: {
    publicScanLabel: "Scanner Premium avec protection de sécurité",
    commercialScanLimit: null,
    operationalScanLimit: PREMIUM_PLUS_SAFETY_SCAN_LIMIT,
    isUnlimitedForUser: false,
    isSafetyLimited: true,
    needsCommercialValidation: false,
  },
}

export const PLAN_SCAN_LIMITS = {
  [PLAN_IDS.free]: PLAN_SCAN_POLICY[PLAN_IDS.free].operationalScanLimit,
  [PLAN_IDS.premium]: PLAN_SCAN_POLICY[PLAN_IDS.premium].operationalScanLimit,
  [PLAN_IDS.premiumPlus]: PLAN_SCAN_POLICY[PLAN_IDS.premiumPlus].operationalScanLimit,
}

export const PLAN_PUBLIC_SCAN_LABELS = {
  [PLAN_IDS.free]: PLAN_SCAN_POLICY[PLAN_IDS.free].publicScanLabel,
  [PLAN_IDS.premium]: PLAN_SCAN_POLICY[PLAN_IDS.premium].publicScanLabel,
  [PLAN_IDS.premiumPlus]: PLAN_SCAN_POLICY[PLAN_IDS.premiumPlus].publicScanLabel,
}

export const PREMIUM_PLUS_SAFETY_MESSAGE =
  "Vous avez effectué un nombre inhabituel de scans ce mois-ci. Par sécurité, le scanner est temporairement limité. Contactez-nous si vous avez besoin de continuer."

export const PLAN_PRICES = {
  [PLAN_IDS.free]: "0 €",
  [PLAN_IDS.premium]: "4,99 €/mois",
  [PLAN_IDS.premiumPlus]: "4,99 €/mois",
}

export const PREMIUM_ANNUAL_PRICE = "49,90 €/an"

// Both app and public site use the same verified Stripe payment links.
export const STRIPE_LINKS = Object.freeze({
  premiumMonthly: "https://buy.stripe.com/7sY28qdAJ1FQ6GCddsgMw03",
  premiumAnnual: "https://buy.stripe.com/5kQ7sKgMVfwGe94b5kgMw04",
})

// Stripe uses the verified account email for linking a paid subscription.
// This URL parameter helps prevent typos; it is not proof of payment or identity.
export function buildPremiumPaymentUrl(paymentLink, email) {
  const url = new URL(paymentLink)
  const accountEmail = String(email || "").trim()
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(accountEmail)) {
    url.searchParams.set("locked_prefilled_email", accountEmail)
  }
  return url.toString()
}


export const PLAN_NAMES = {
  [PLAN_IDS.free]: "Gratuit",
  [PLAN_IDS.premium]: "Premium",
  [PLAN_IDS.premiumPlus]: "Premium",
}

export const PLAN_FEATURE_STATUS = {
  included: "included",
  locked: "locked",
  soon: "soon",
  unavailable: "unavailable",
}

export const PUBLIC_PLAN_CARDS = [
  {
    id: PLAN_IDS.free,
    tone: "neutral",
    cta: "Créer mon compte",
    href: "/register",
    intro: "Pour découvrir BudgetKazPéi et commencer à suivre l'essentiel.",
    items: [
      { status: PLAN_FEATURE_STATUS.included, text: "Budget essentiel" },
      { status: PLAN_FEATURE_STATUS.included, text: "Revenus et dépenses" },
      { status: PLAN_FEATURE_STATUS.included, text: "Statistiques simples" },
      { status: PLAN_FEATURE_STATUS.included, text: "Aides essentielles et Bons plans locaux" },
      { status: PLAN_FEATURE_STATUS.included, text: PLAN_SCAN_POLICY[PLAN_IDS.free].publicScanLabel },
      { status: PLAN_FEATURE_STATUS.locked, text: "Mon Conseiller IA" },
      { status: PLAN_FEATURE_STATUS.locked, text: "Ma liste de courses intelligente" },
      { status: PLAN_FEATURE_STATUS.locked, text: "Mes économies" },
      { status: PLAN_FEATURE_STATUS.included, text: "Le saviez-vous ? — 4 conseils par jour" },
      { status: PLAN_FEATURE_STATUS.locked, text: "Le saviez-vous ? — bibliothèque complète" },
    ],
  },
  {
    id: PLAN_IDS.premium,
    tone: "premium",
    cta: "Découvrir Premium",
    href: "/decouvrir",
    featured: true,
    intro: "Gagnez du temps, maîtrisez vos dépenses et trouvez des pistes concrètes pour faire des économies au quotidien.",
    items: [
      { status: PLAN_FEATURE_STATUS.included, text: "Tout le Gratuit" },
      { status: PLAN_FEATURE_STATUS.included, text: PLAN_SCAN_POLICY[PLAN_IDS.premium].publicScanLabel },
      { status: PLAN_FEATURE_STATUS.included, text: "Historique et statistiques avancées" },
      { status: PLAN_FEATURE_STATUS.included, text: "Alertes budget et export PDF" },
      { status: PLAN_FEATURE_STATUS.included, text: "Mon Conseiller IA : réponses personnalisées pour comprendre votre budget, vos dépenses, vos courses et vos aides, et trouver des économies adaptées" },
      { status: PLAN_FEATURE_STATUS.included, text: "Ma liste de courses : produits habituels, prix connus, estimation avant le magasin, partage SMS, WhatsApp et e-mail" },
      { status: PLAN_FEATURE_STATUS.included, text: "Mes économies : comparaisons de prix et conseils adaptés" },
      { status: PLAN_FEATURE_STATUS.included, text: "Le saviez-vous ? — des découvertes utiles pour mieux consommer et économiser" },
      { status: PLAN_FEATURE_STATUS.included, text: "Dossiers, courriers, emails, relances, rendez-vous et recours" },
    ],
  },
]

export function normalizePlan(value) {
  if (!value || typeof value !== "string") return PLAN_IDS.free

  const cleanValue = value.trim().toLowerCase().replace(/[-\s]+/g, "_")
  if (cleanValue.includes("premium_plus") || cleanValue.includes("premium+")) {
    return PLAN_IDS.premiumPlus
  }
  if (cleanValue.includes("premium")) return PLAN_IDS.premium
  return PLAN_IDS.free
}

export function getPlanFlags(planInput, legacyFlags = {}) {
  if (legacyFlags.isPremiumPlus === true || legacyFlags.premiumPlus === true) {
    return { plan: PLAN_IDS.premiumPlus, isPremium: true, isPremiumPlus: true }
  }

  const plan = normalizePlan(planInput)
  const legacyPremium = legacyFlags.isPremium === true || legacyFlags.premium === true
  const resolvedPlan = legacyPremium && plan === PLAN_IDS.free ? PLAN_IDS.premium : plan

  return {
    plan: resolvedPlan,
    isPremium: resolvedPlan === PLAN_IDS.premium || resolvedPlan === PLAN_IDS.premiumPlus,
    // Compatibility flag for features previously reserved for Premium+.
    isPremiumPlus: resolvedPlan === PLAN_IDS.premium || resolvedPlan === PLAN_IDS.premiumPlus,
  }
}

export function getPlanScanPolicy(planInput) {
  return PLAN_SCAN_POLICY[normalizePlan(planInput)]
}

export function getPlanScanLimit(planInput) {
  return getPlanScanPolicy(planInput).operationalScanLimit
}

export function getPlanPublicScanLabel(planInput) {
  return getPlanScanPolicy(planInput).publicScanLabel
}

export function getPlanQuotaExceededCode(planInput) {
  return getPlanScanPolicy(planInput).isSafetyLimited
    ? SCAN_SAFETY_LIMIT_REACHED_CODE
    : MONTHLY_QUOTA_REACHED_CODE
}

export function getPublicPlanCard(planId) {
  const normalized = normalizePlan(planId)
  return PUBLIC_PLAN_CARDS.find(plan => plan.id === (normalized === PLAN_IDS.premiumPlus ? PLAN_IDS.premium : normalized))
}
