import PlayCheckout from "./PlayCheckout"
import { hasExistingPlaySubscription, isPlayAndroid, openPlayManagement } from "../../services/playBilling"
import { useState } from "react"
import { supabase } from "../../services/supabase"
import {
  BadgeCheck,
  LockKeyhole,
  ChartNoAxesCombined,
  Crown,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react"
import { createColorAliases } from "../../styles/designSystem"
import { PLAN_IDS, PLAN_NAMES, PLAN_PRICES, PLAN_PUBLIC_SCAN_LABELS, PREMIUM_ANNUAL_PRICE, STRIPE_LINKS, buildPremiumPaymentUrl } from "../../config/plans"

const COLORS = createColorAliases()

const PLAN_META = {
  [PLAN_IDS.free]: {
    icon: Star,
    accent: "#365E92",
    border: "#B9CCE4",
    background: "#E1ECF8",
  },
  [PLAN_IDS.premium]: {
    icon: BadgeCheck,
    accent: "#38684A",
    border: "#B7D1BF",
    background: "#E1F1E7",
  },
  [PLAN_IDS.premiumPlus]: {
    icon: Crown,
    accent: COLORS.purple,
    border: "rgba(167,139,250,.30)",
    background: "#EEE8F4",
  },
}

// Exported for the plan regression suite as well as the component below.
// eslint-disable-next-line react-refresh/only-export-components
export const PREMIUM_PAGE_COPY = {
  fr: {
    pageEyebrow: "Offres BudgetKazPéi",
    pageTitle: "Choisissez la formule adaptée à votre rythme.",
    pageText:
      "Préparez vos courses plus rapidement, anticipez vos dépenses et profitez de conseils personnalisés pour votre budget et vos démarches.",
    currentTitle: "Votre formule actuelle",
    currentLoading: "Chargement de votre formule...",
    currentFree: "Mode découverte actif",
    currentActive: "Statut actif",
    currentManage: "Gérer mon offre",
    compareTitle: "Comparer les formules",
    compareText: "Gratuit pour découvrir, ou Premium avec le même accompagnement en paiement mensuel ou annuel.",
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
      "Accompagnement pour les aides et démarches : dossiers, courriers, e-mails, relances, rendez-vous et recours",
    ],
    premiumPlusFeatures: [
      "Tout le Premium",
      PLAN_PUBLIC_SCAN_LABELS[PLAN_IDS.premiumPlus],
      "Accompagnement complet : dossiers, courriers, emails, relances et recours",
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
    scanInfoFree: "Utilisez vos trois scans pour découvrir le scanner, sans engagement.",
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
      "3 scans offerts dann bann 30 promié zour",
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
      "Lakonpagnman pou bann èd ek demars : dosyé, kourrié, e-mail, relans, randévou ek rekour",
    ],
    premiumPlusFeatures: [
      "Tout sak lé dann Premium",
      "Scanner Premium",
      "Konseyé BudgetKazPéi+ — lakonpagnman avansé",
      "Dosyé, kourrié, email, relans, randévou ek rekour",
    ],
    scanCardTitles: {
      [PLAN_IDS.free]: "3 scans offerts dann bann 30 promié zour",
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
    scanInfoFree: "Profit out 3 scans offerts dann bann 30 promié zour, san langazman.",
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
  if (planId === PLAN_IDS.premium) return labels.premiumFeatures
  return labels.premiumPlusFeatures
}

function PlanCard({ planId, currentPlanId, labels, canSubscribe = false }) {
  const meta = PLAN_META[planId]
  const Icon = meta.icon
  const badge = planBadgeLabel(planId, currentPlanId, labels)

  return (
    <article
      style={{
        minHeight: "100%",
        borderRadius: 22,
        border: `1px solid ${meta.border}`,
        background: meta.background,
        padding: 20,
        display: "grid",
        gap: 16,
        alignContent: "start",
        boxShadow: "none",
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
            <div style={{ color: meta.accent, fontSize: 22, fontWeight: 900 }}>{PLAN_NAMES[planId]}</div>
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

      <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
        <div style={{ color: COLORS.text, fontSize: 28, fontWeight: 950 }}>{PLAN_PRICES[planId]}</div>
        {planId === PLAN_IDS.premium && <div style={{fontSize:14,color:COLORS.muted,marginTop:4}}>{labels === PREMIUM_PAGE_COPY.kr ? "ousa 49,90 €/an" : "ou 49,90 €/an · mêmes fonctionnalités"}</div>}
      </div>

      <div style={{ display: "grid", gap: 10 }}>
        {planFeatures(planId, labels).map(feature => (
          <div key={`${planId}-${feature}`} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
            <CheckIcon accent={meta.accent} locked={feature.startsWith("🔒 ")} />
            <span style={{ color: COLORS.text, fontSize: 14, lineHeight: 1.45 }}>{feature.replace(/^🔒 /, "")}</span>
          </div>
        ))}
      </div>
      {planId === PLAN_IDS.premium && canSubscribe && <button className="bkp-offer-discover" type="button" onClick={() => document.getElementById("premium-checkout")?.scrollIntoView({ block: "start" })} style={{ minHeight: 48, borderRadius: 12, padding: "10px 14px", fontWeight: 850, fontFamily: "inherit", cursor: "pointer" }}>{labels === PREMIUM_PAGE_COPY.kr ? "Swazi mon abonnman" : "Choisir mon abonnement Premium"}</button>}
    </article>
  )
}

function PremiumCheckout({ isKreol, email, userId }) {
  const [message, setMessage] = useState("")
  async function checkPlaySubscription(event) {
    event.preventDefault()
    const stripeUrl = event.currentTarget.href
    try {
      if (userId && await hasExistingPlaySubscription(userId)) {
        await openPlayManagement()
        return
      }
      window.location.assign(stripeUrl)
    } catch {
      setMessage(isKreol ? "Nou pé pa vérifyé out abonnman pou l’instant." : "Impossible de vérifier votre abonnement pour le moment.")
    }
  }
  const options = [
    { id: "monthly", label: isKreol ? "Chak mwa" : "Abonnement mensuel", price: PLAN_PRICES[PLAN_IDS.premium], href: STRIPE_LINKS.premiumMonthly, action: isKreol ? "Pran Premium chak mwa" : "Souscrire au mois" },
    { id: "annual", label: isKreol ? "Chak ané" : "Abonnement annuel", price: PREMIUM_ANNUAL_PRICE, href: STRIPE_LINKS.premiumAnnual, action: isKreol ? "Pran Premium chak ané" : "Souscrire à l’année" },
  ]
  return (
    <section id="premium-checkout" aria-labelledby="premium-checkout-title" style={{ background: "#E1F1E7", border: "1px solid #B7D1BF", borderRadius: 20, padding: 18, display: "grid", gap: 12, scrollMarginTop: 100 }}>
      <h2 id="premium-checkout-title" style={{ margin: 0, fontSize: 22 }}>{isKreol ? "Pran Premium" : "Souscrire à Premium"}</h2>
      <p style={{ margin: 0, fontSize: 14 }}>{isKreol ? "Minm fonksyon, chak mwa ou chak ané." : "Les mêmes fonctionnalités, au mois ou à l’année. Choisissez votre abonnement."}</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))", gap: 12 }}>
        {options.map(option => <div key={option.id} style={{ background: "#F5FAF6", border: "1px solid #B7D1BF", borderRadius: 14, padding: 14, display: "grid", gap: 8 }}>
          <span style={{ fontWeight: 750, color: "#38684A" }}>{option.label}</span>
          <strong style={{ fontSize: 22 }}>{option.price}</strong>
          <a className="bkp-premium-payment-link" href={buildPremiumPaymentUrl(option.href, email)} onClick={checkPlaySubscription} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 48, padding: "10px 12px", boxSizing: "border-box", borderRadius: 12, border: "1px solid #AAC9B2", background: "#CFE6D5", color: "#285C45", textAlign: "center", textDecoration: "none", fontWeight: 850 }}><LockKeyhole size={16} aria-hidden="true" />{option.action}</a>
        </div>)}
      </div>
      {message && <p role="alert">{message}</p>}
      <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: "#38684A" }}>{isKreol ? "Peyman sékirizé par Stripe. Ladres e-mail out kont BudgetKazPéi lé ranpli otomatikman. Ou pé arèt renouvèlman." : "Paiement sécurisé par Stripe. Votre adresse e-mail BudgetKazPéi est renseignée automatiquement. Vous pouvez arrêter le renouvellement."}</p>
    </section>
  )
}

function CheckIcon({ accent, locked = false }) {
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
      {locked ? <LockKeyhole size={14} strokeWidth={2.3} aria-label="Premium" /> : <ShieldCheck size={14} strokeWidth={2.3} />}
    </span>
  )
}

export default function PremiumPage({
  user,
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
    if (!hasPremiumAccess) return
    if (billingLoading || subscriptionLoading) return
    setBillingLoading(true)
    setBillingError("")
    try {
      if (user?.id && await hasExistingPlaySubscription(user.id)) {
        await openPlayManagement()
        return
      }
      const { data, error } = await supabase.functions.invoke("budgetkazpei-billing-portal", {
        body: {},
      })
      if (error || !data?.success || typeof data.url !== "string" ||
          !data.url.startsWith("https://billing.stripe.com/")) {
        const details = error?.context && typeof error.context.json === "function"
          ? await error.context.json().catch(() => null) : null
        throw new Error(details?.code || data?.code || "portal_unavailable")
      }
      window.location.assign(data.url)
    } catch (error) {
      if (["stripe_customer_not_found", "no_stripe_subscription"].includes(error?.message)) {
        setBillingError(isKreol
          ? "Out accès Premium i res parey. Néna poin abonnman rattaché à nout kont Stripe aktyèl."
          : "Votre accès Premium reste inchangé. Aucun abonnement rattaché à notre compte de paiement actuel ne peut être géré ici.")
      } else {
        setBillingError(isKreol
          ? "Nou pé pa ouv out espace abonnman pou l'instant. Kontakte nout lékip."
          : "Impossible d'ouvrir votre espace de gestion pour le moment. Contactez notre équipe.")
      }
    } finally {
      setBillingLoading(false)
    }
  }

  return (
    <div
      className="bkp-offers-app"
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
          background: "#F4F7F9",
          padding: 24,
          display: "grid",
          gap: 18,
          boxShadow: "none",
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

          {hasPremiumAccess && <button
            type="button"
            className="bkp-offer-discover"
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
              : labels.currentManage}
          </button>}
          {billingError && (
            <p role="alert" style={{ margin: 0, color: COLORS.muted, fontSize: 13 }}>
              {billingError} <a href="mailto:bonjour@budgetkazpei.re" style={{ color: "#286A5D" }}>
                {isKreol ? "Kontakt" : "Nous contacter"}
              </a>
            </p>
          )}
        </div>

        {!subscriptionLoading && (isPlayAndroid
          ? <PlayCheckout isKreol={isKreol} canSubscribe={!hasPremiumAccess} />
          : !hasPremiumAccess && <PremiumCheckout isKreol={isKreol} email={user?.email} userId={user?.id} />)}

        <div
          style={{
            borderRadius: 22,
            border: `1px solid ${PLAN_META[resolvedPlanId].border}`,
            background: PLAN_META[resolvedPlanId].background,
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
                <div style={{ color: PLAN_META[resolvedPlanId].accent, fontSize: 22, fontWeight: 950, marginTop: 2 }}>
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
          <PlanCard planId={PLAN_IDS.premium} currentPlanId={resolvedPlanId} labels={labels} canSubscribe={!subscriptionLoading && !hasPremiumAccess} />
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
