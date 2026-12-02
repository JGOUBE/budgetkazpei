import { useState } from "react"
import { supabase } from "../../services/supabase"
import {
  BadgeCheck,
  ChartNoAxesCombined,
  Crown,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react"
import { createColorAliases } from "../../styles/designSystem"
import { PLAN_IDS, PLAN_NAMES, PLAN_PRICES, PLAN_PUBLIC_SCAN_LABELS } from "../../config/plans"

const COLORS = createColorAliases()
const PREMIUM_URL = "/decouvrir"

const PLAN_META = {
  [PLAN_IDS.free]: {
    icon: Star,
    accent: COLORS.green,
    border: "rgba(34,197,94,.28)",
    background: "linear-gradient(#E1ECF8, #E1ECF8)",
  },
  [PLAN_IDS.premium]: {
    icon: BadgeCheck,
    accent: COLORS.yellow,
    border: "rgba(250,204,21,.30)",
    background: "linear-gradient(#E1F1E7, #E1F1E7)",
  },
  [PLAN_IDS.premiumPlus]: {
    icon: Crown,
    accent: COLORS.purple,
    border: "rgba(167,139,250,.30)",
    background: "linear-gradient(180deg, rgba(167,139,250,.12), rgba(255,255,255,0))",
  },
}

// Exported for the plan regression suite as well as the component below.
// eslint-disable-next-line react-refresh/only-export-components
export const PREMIUM_PAGE_COPY = {
  fr: {
    pageEyebrow: "Offres BudgetKazPéi",
    pageTitle: "Choisissez la formule adaptée à votre rythme.",
    pageText:
      "Une seule offre Premium réunit les conseils budgétaires et l’accompagnement avancé des démarches.",
    currentTitle: "Votre formule actuelle",
    currentLoading: "Chargement de votre formule...",
    currentFree: "Mode découverte actif",
    currentActive: "Statut actif",
    currentManage: "Gérer mon offre",
    compareTitle: "Comparer les formules",
    compareText: "Gratuit pour découvrir, ou Premium avec le même accompagnement en paiement mensuel ou annuel.",
    soonTitle: "Bientôt disponibles",
    soonText: "Ces fonctions restent séparées des avantages déjà utilisables pour éviter toute confusion produit.",
    freeBadge: "Découverte",
    premiumBadge: "Populaire",
    premiumPlusBadge: "Premium",
    currentBadge: "Actuel",
    freeIntro: "Pour suivre simplement votre budget au quotidien, sans publicité.",
    premiumIntro: "Gagnez du temps, maîtrisez vos dépenses et trouvez des pistes concrètes pour faire des économies.",
    premiumPlusIntro: "BudgetKazPéi vous accompagne dans des démarches concrètes.",
    freeFeatures: [
      "Sans publicité",
      "Budget mensuel et catégories",
      "Revenus, dépenses et historique simple",
      PLAN_PUBLIC_SCAN_LABELS[PLAN_IDS.free],
      "Bons plans locaux",
      "🔒 Mon Conseiller IA",
      "🔒 Ma liste de courses intelligente",
      "🔒 Mes économies",
    ],
    premiumFeatures: [
      "Tout le Gratuit",
      PLAN_PUBLIC_SCAN_LABELS[PLAN_IDS.premium],
      "Historique et statistiques avancées",
      "Export PDF et alertes budget",
      "Mon Conseiller IA — budget, aides et conseils personnalisés pour comprendre vos dépenses, vos courses et faire des économies",
      "Ma liste de courses : produits habituels, prix connus, estimation avant le magasin et partage SMS, WhatsApp, e-mail",
      "Mes économies : comparaisons de prix et conseils",
      "Dossiers, courriers, emails, relances, rendez-vous et recours",
    ],
    premiumPlusFeatures: [
      "Tout le Premium",
      PLAN_PUBLIC_SCAN_LABELS[PLAN_IDS.premiumPlus],
      "Accompagnement complet : dossiers, courriers, emails, relances et recours",
    ],
    soonFeatures: [
      "Base de prix locale enrichie progressivement",
      "Reconnaissance de nouveaux produits",
      "Veille personnalisée sur les aides et droits",
    ],
    scanCardTitles: {
      [PLAN_IDS.free]: PLAN_PUBLIC_SCAN_LABELS[PLAN_IDS.free],
      [PLAN_IDS.premium]: PLAN_PUBLIC_SCAN_LABELS[PLAN_IDS.premium],
      [PLAN_IDS.premiumPlus]: PLAN_PUBLIC_SCAN_LABELS[PLAN_IDS.premiumPlus],
    },
    statusCardTitles: {
      [PLAN_IDS.free]: "BudgetKazPéi",
      [PLAN_IDS.premium]: "Premium actif",
      [PLAN_IDS.premiumPlus]: "Premium actif",
    },
    statusCardTexts: {
      [PLAN_IDS.free]: "Découverte simple, sans engagement.",
      [PLAN_IDS.premium]: "Plus d'analyses, plus d'historique.",
      [PLAN_IDS.premiumPlus]: "Accompagnement avancé des démarches.",
    },
    scanInfoTitle: "Contrat scanner",
    scanInfoFree: "Gratuit affiche la vraie allocation gratuite.",
    scanInfoPremium: "Scanner Premium avec protection contre les utilisations inhabituelles.",
    scanInfoPremiumPlus: "Profitez de vos scans inclus, avec une protection contre les utilisations inhabituelles.",
  },
  kr: {
    pageEyebrow: "Bann offres BudgetKazPéi",
    pageTitle: "Swazi lof ki korespond ek out kotidien.",
    pageText:
      "Koumans dan Gratuit, épi pas dan Premium kan ou néna bezoin plis scans, plis analiz ek plis lakonpagnman.",
    currentTitle: "Out formule aktiel",
    currentLoading: "Nou pe charz out formule...",
    currentFree: "Mode dékouvèrt aktif",
    currentActive: "Aktif",
    currentManage: "Gèr mon lof",
    compareTitle: "Konpar bann offres",
    compareText: "Bann kart pli kout, ek an prémyé sak ou kapav servi tout suite.",
    soonTitle: "An préparasyon",
    soonText: "Sa bann fonksyon-la lé séparé avèk bann avantaj déjà disponib pou pa mélanz sak ou kapav servi ek sak lé ankor an préparasyon.",
    freeBadge: "Pou dékouv",
    premiumBadge: "Nou konsey",
    premiumPlusBadge: "Lakonpagnman complet",
    currentBadge: "Aktiel",
    freeIntro: "Pou dékouv BudgetKazPéi ek koumans swiv sak lé esansyèl.",
    premiumIntro: "Gagne du tan, maîtriz out dépans ek trouv bann fason pou fé lékonomi.",
    premiumPlusIntro: "BudgetKazPéi i akonpagn aou dann bann demars konkrè.",
    freeFeatures: [
      "San piblisité",
      "Bidjé esansyèl",
      "Larzan i rantre, dépans ek istorik senp",
      "Aksé pou dékouv scanner-la",
      "Bann Bon Plan lokal",
      "🔒 Mon Konseyé IA",
      "🔒 Mon list courses",
      "🔒 Mon bann lékonomi",
    ],
    premiumFeatures: [
      "Tout sak lé dann Gratuit",
      "Scanner Premium avèk proteksyon",
      "Istorik ek statistik avansé",
      "Èksport PDF ek alèrt bidjé",
      "Mon Konseyé IA : konprann out bidjé, dépans, courses ek èd pou fé lékonomi",
      "Mon list courses : produits habituels, pri koni, bidjé estimé avan magazin, partaz SMS, WhatsApp ek e-mail",
      "Mon bann lékonomi : konpar bann pri",
    ],
    premiumPlusFeatures: [
      "Tout sak lé dann Premium",
      "Scanner Premium",
      "Konseyé BudgetKazPéi+ — lakonpagnman avansé",
      "Dosyé, kourrié, email, relans, randévou ek rekour",
    ],
    soonFeatures: [
      "Konparézon entélizan pou bann promos",
      "Analiz pli poussé su out courses",
      "Veille pèsonalizé su bann èd ek drwa",
    ],
    scanCardTitles: {
      [PLAN_IDS.free]: "Aksé pou dékouv scanner-la",
      [PLAN_IDS.premium]: "Scanner Premium",
      [PLAN_IDS.premiumPlus]: "Scanner Premium",
    },
    statusCardTitles: {
      [PLAN_IDS.free]: "BudgetKazPéi",
      [PLAN_IDS.premium]: "Premium aktif",
      [PLAN_IDS.premiumPlus]: "Premium aktif",
    },
    statusCardTexts: {
      [PLAN_IDS.free]: "Pou dékouv sinp, san langazman.",
      [PLAN_IDS.premium]: "Plis analiz, plis istorik.",
      [PLAN_IDS.premiumPlus]: "Lakonpagnman avansé pou bann demars.",
    },
    scanInfoTitle: "Kontra scanner",
    scanInfoFree: "Gratuit i afis vré kantite gratuit an kler.",
    scanInfoPremium: "Scanner Premium avèk proteksyon kont bann itilizasyon inhabituel.",
    scanInfoPremiumPlus: "Profit out scans, ek in protéksyon si lorizaz i devien pa normal.",
  },
}

function planBadgeLabel(planId, currentPlanId, labels) {
  if (planId === currentPlanId) return labels.currentBadge
  if (planId === PLAN_IDS.premium) return labels.premiumBadge
  if (planId === PLAN_IDS.premiumPlus) return labels.premiumPlusBadge
  return labels.freeBadge
}

function planSummary(planId, labels) {
  if (planId === PLAN_IDS.free) return labels.freeIntro
  if (planId === PLAN_IDS.premium) return labels.premiumIntro
  return labels.premiumPlusIntro
}

function planFeatures(planId, labels) {
  if (planId === PLAN_IDS.free) return labels.freeFeatures
  if (planId === PLAN_IDS.premium) return [
    ...labels.premiumFeatures.filter(item => !/10 scans|quota/i.test(String(item))),
    "Scanner Premium avec protection de sécurité",
    "Accompagnement avancé des aides et démarches",
    "Dossiers, courriers, emails, relances et rendez-vous",
    "Compréhension des refus et préparation des recours",
  ]
  return labels.premiumPlusFeatures
}

function PlanCard({ planId, currentPlanId, labels }) {
  const meta = PLAN_META[planId]
  const Icon = meta.icon
  const badge = planBadgeLabel(planId, currentPlanId, labels)

  return (
    <article
      style={{
        minHeight: "100%",
        borderRadius: 22,
        border: `1px solid ${meta.border}`,
        background: `${meta.background}, ${COLORS.card}`,
        padding: 20,
        display: "grid",
        gap: 16,
        alignContent: "start",
        boxShadow: "0 18px 36px rgba(15,23,42,.08)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
        <div style={{ display: "grid", gap: 10 }}>
          <span
            style={{
              width: 46,
              height: 46,
              borderRadius: 16,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              background: `${meta.accent}18`,
              border: `1px solid ${meta.border}`,
              color: meta.accent,
            }}
          >
            <Icon size={22} strokeWidth={2.2} />
          </span>
          <div>
            <div style={{ color: COLORS.text, fontSize: 22, fontWeight: 900 }}>{PLAN_NAMES[planId]}</div>
            <div style={{ color: COLORS.muted, fontSize: 13, lineHeight: 1.5, marginTop: 6 }}>
              {planSummary(planId, labels)}
            </div>
          </div>
        </div>

        <span
          style={{
            whiteSpace: "nowrap",
            borderRadius: 999,
            padding: "6px 10px",
            fontSize: 11,
            fontWeight: 900,
            color: meta.accent,
            background: `${meta.accent}16`,
            border: `1px solid ${meta.border}`,
          }}
        >
          {badge}
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
        <div style={{ color: COLORS.text, fontSize: 28, fontWeight: 950 }}>{PLAN_PRICES[planId]}</div>
        {planId === PLAN_IDS.premium && <div style={{fontSize:14,color:COLORS.muted,marginTop:4}}>ou 49,90 €/an — mêmes fonctionnalités</div>}
      </div>

      <div style={{ display: "grid", gap: 10 }}>
        {planFeatures(planId, labels).map(feature => (
          <div key={`${planId}-${feature}`} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
            <CheckIcon accent={meta.accent} />
            <span style={{ color: COLORS.text, fontSize: 14, lineHeight: 1.45 }}>{feature}</span>
          </div>
        ))}
      </div>
    </article>
  )
}

function CheckIcon({ accent }) {
  return (
    <span
      style={{
        width: 22,
        height: 22,
        borderRadius: 999,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        background: `${accent}16`,
        color: accent,
        flexShrink: 0,
        marginTop: 1,
      }}
    >
      <ShieldCheck size={14} strokeWidth={2.3} />
    </span>
  )
}

export default function PremiumPage({
  isPremium,
  isPremiumPlus = false,
  currentPlan = PLAN_IDS.free,
  subscriptionLoading = false,
  t,
}) {
  const isKreol = t("nav", "dashboard") === "Tablo débor"
  const labels = isKreol ? PREMIUM_PAGE_COPY.kr : PREMIUM_PAGE_COPY.fr
  const resolvedPlanId = (isPremium || isPremiumPlus || currentPlan === PLAN_IDS.premiumPlus)
    ? PLAN_IDS.premium
    : currentPlan
  const hasPremiumAccess = resolvedPlanId !== PLAN_IDS.free
  const CurrentIcon = PLAN_META[resolvedPlanId]?.icon || Star
  const [billingLoading, setBillingLoading] = useState(false)
  const [billingError, setBillingError] = useState("")

  async function openPremiumOptions() {
    if (!hasPremiumAccess) {
      window.open(PREMIUM_URL, "_blank", "noopener,noreferrer")
      return
    }
    if (billingLoading || subscriptionLoading) return
    setBillingLoading(true)
    setBillingError("")
    try {
      const { data, error } = await supabase.functions.invoke("budgetkazpei-billing-portal", {
        body: {},
      })
      if (error || !data?.success || typeof data.url !== "string" ||
          !data.url.startsWith("https://billing.stripe.com/")) {
        throw new Error(data?.code || "portal_unavailable")
      }
      window.location.assign(data.url)
    } catch {
      setBillingError(isKreol
        ? "Nou pé pa ouv out espace abonnman pou l'instant. Kontakte nout lékip."
        : "Impossible d'ouvrir votre espace de gestion pour le moment. Contactez notre équipe.")
    } finally {
      setBillingLoading(false)
    }
  }

  return (
    <div
      style={{
        width: "100%",
        maxWidth: 1120,
        margin: "0 auto",
        display: "grid",
        gap: 20,
      }}
    >
      <section
        style={{
          borderRadius: 26,
          border: `1px solid ${COLORS.border}`,
          background: `linear-gradient(135deg, ${COLORS.card}, rgba(35,211,214,.08), rgba(167,139,250,.10))`,
          padding: 24,
          display: "grid",
          gap: 18,
          boxShadow: "0 20px 40px rgba(15,23,42,.10)",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 18 }}>
          <div style={{ display: "grid", gap: 10, maxWidth: 680 }}>
            <div style={{ color: COLORS.cyan, fontSize: 13, fontWeight: 900, textTransform: "uppercase", letterSpacing: ".08em" }}>
              {labels.pageEyebrow}
            </div>
            <h1 style={{ margin: 0, color: COLORS.text, fontSize: 34, lineHeight: 1.02, fontWeight: 950, fontFamily: "'DM Serif Display', serif" }}>
              {labels.pageTitle}
            </h1>
            <p style={{ margin: 0, color: COLORS.muted, fontSize: 15, lineHeight: 1.65 }}>
              {labels.pageText}
            </p>
          </div>

          <button
            type="button"
            onClick={openPremiumOptions}
            disabled={subscriptionLoading || billingLoading}
            style={{
              minHeight: 48,
              borderRadius: 16,
              border: "1px solid #A6CFC2",
              background: "#E5F4EE",
              color: "#285D51",
              fontWeight: 950,
              padding: "0 18px",
              cursor: "pointer",
              alignSelf: "start",
              fontFamily: "inherit",
            }}
          >
            {billingLoading
              ? (isKreol ? "Ouverture..." : "Ouverture...")
              : hasPremiumAccess ? labels.currentManage : labels.compareTitle}
          </button>
          {billingError && (
            <p role="alert" style={{ margin: 0, color: COLORS.muted, fontSize: 13 }}>
              {billingError} <a href="mailto:bonjour@budgetkazpei.re" style={{ color: "#286A5D" }}>
                {isKreol ? "Kontakt" : "Nous contacter"}
              </a>
            </p>
          )}
        </div>

        <div
          style={{
            borderRadius: 22,
            border: `1px solid ${PLAN_META[resolvedPlanId].border}`,
            background: `${PLAN_META[resolvedPlanId].background}, ${COLORS.cardLight}`,
            padding: 18,
            display: "grid",
            gap: 14,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 16,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: `${PLAN_META[resolvedPlanId].accent}16`,
                  color: PLAN_META[resolvedPlanId].accent,
                }}
              >
                <CurrentIcon size={22} strokeWidth={2.2} />
              </span>
              <div>
                <div style={{ color: COLORS.muted, fontSize: 12, fontWeight: 800 }}>{labels.currentTitle}</div>
                <div style={{ color: COLORS.text, fontSize: 22, fontWeight: 950, marginTop: 2 }}>
                  {subscriptionLoading ? labels.currentLoading : PLAN_NAMES[resolvedPlanId]}
                </div>
              </div>
            </div>

            <span
              style={{
                borderRadius: 999,
                padding: "7px 11px",
                fontSize: 11,
                fontWeight: 900,
                color: PLAN_META[resolvedPlanId].accent,
                background: `${PLAN_META[resolvedPlanId].accent}14`,
                border: `1px solid ${PLAN_META[resolvedPlanId].border}`,
                alignSelf: "start",
              }}
            >
              {subscriptionLoading ? labels.currentLoading : resolvedPlanId === PLAN_IDS.free ? labels.currentFree : labels.currentActive}
            </span>
          </div>

          {!subscriptionLoading && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))", gap: 12 }}>
              <InfoTile
                icon={ScanLine}
                title={labels.scanCardTitles[resolvedPlanId]}
                text={resolvedPlanId === PLAN_IDS.premiumPlus ? labels.scanInfoPremiumPlus : resolvedPlanId === PLAN_IDS.premium ? labels.scanInfoPremium : labels.scanInfoFree}
              />
              <InfoTile
                icon={ChartNoAxesCombined}
                title={PLAN_PRICES[resolvedPlanId]}
                text={resolvedPlanId === PLAN_IDS.free ? labels.freeIntro : resolvedPlanId === PLAN_IDS.premium ? labels.premiumIntro : labels.premiumPlusIntro}
              />
              <InfoTile
                icon={Sparkles}
                title={labels.statusCardTitles[resolvedPlanId]}
                text={labels.statusCardTexts[resolvedPlanId]}
              />
            </div>
          )}
        </div>
      </section>

      <section style={{ display: "grid", gap: 12 }}>
        <div>
          <div style={{ color: COLORS.cyan, fontSize: 13, fontWeight: 900, textTransform: "uppercase", letterSpacing: ".08em", marginBottom: 6 }}>
            {labels.compareTitle}
          </div>
          <div style={{ color: COLORS.muted, fontSize: 14, lineHeight: 1.55 }}>
            {labels.compareText}
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 16 }}>
          <PlanCard planId={PLAN_IDS.free} currentPlanId={resolvedPlanId} labels={labels} />
          <PlanCard planId={PLAN_IDS.premium} currentPlanId={resolvedPlanId} labels={labels} />
        </div>
      </section>

      <section
        style={{
          borderRadius: 22,
          border: `1px solid ${COLORS.border}`,
          background: COLORS.cardLight,
          padding: 20,
          display: "grid",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span
            style={{
              width: 40,
              height: 40,
              borderRadius: 14,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              background: "rgba(35,211,214,.12)",
              color: COLORS.cyan,
            }}
          >
            <Sparkles size={20} strokeWidth={2.2} />
          </span>
          <div>
            <div style={{ color: COLORS.text, fontSize: 18, fontWeight: 900 }}>{labels.soonTitle}</div>
            <div style={{ color: COLORS.muted, fontSize: 14, lineHeight: 1.5 }}>{labels.soonText}</div>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 12 }}>
          {labels.soonFeatures.map(feature => (
            <div
              key={feature}
              style={{
                borderRadius: 18,
                border: `1px dashed ${COLORS.border}`,
                background: COLORS.card,
                padding: 14,
                display: "flex",
                gap: 10,
                alignItems: "flex-start",
              }}
            >
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 12,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "rgba(167,139,250,.12)",
                  color: COLORS.purple,
                  flexShrink: 0,
                }}
              >
                <Sparkles size={15} strokeWidth={2.2} />
              </span>
              <span style={{ color: COLORS.text, fontSize: 14, lineHeight: 1.45 }}>{feature}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function InfoTile({ icon: Icon, title, text }) {
  return (
    <div
      style={{
        borderRadius: 18,
        border: `1px solid ${COLORS.border}`,
        background: COLORS.card,
        padding: 14,
        display: "grid",
        gap: 8,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Icon size={16} strokeWidth={2.2} color={COLORS.cyan} />
        <span style={{ color: COLORS.text, fontSize: 14, fontWeight: 900 }}>{title}</span>
      </div>
      <div style={{ color: COLORS.muted, fontSize: 13, lineHeight: 1.5 }}>{text}</div>
    </div>
  )
}
