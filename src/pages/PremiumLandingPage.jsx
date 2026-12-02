import { useEffect, useState } from "react"
import { LockKeyhole, Check } from "lucide-react"
import LandingHeader from "../components/landing/LandingHeader"
import LandingLink from "../components/landing/LandingLink"
import {
  LANDING_LANGUAGES,
  getLandingContent,
} from "../components/landing/landingContent"
import {
  PLAN_FEATURE_STATUS,
  PLAN_IDS,
} from "../config/plans"
import "../styles/landing-clean.css"
import "../styles/landing-offers.css"

const CONTACT_EMAIL = "bonjour@budgetkazpei.re"
const LANDING_LANGUAGE_STORAGE_KEY = "budgetkazpei-public-language"

const STRIPE_LINKS = {
  // Only active new-customer payment links. Old Stripe subscriptions keep running.
  premiumMonthly: "https://buy.stripe.com/7sY28qdAJ1FQ6GCddsgMw03",
  premiumAnnual: "https://buy.stripe.com/5kQ7sKgMVfwGe94b5kgMw04",
}

const PREMIUM_CONTENT = {
  fr: {
    seo: {
      title: "BudgetKazPéi — Gratuit et Premium",
      description:
        "Découvrez les fonctions gratuites et l'unique offre Premium à 4,99 € par mois ou 49,90 € par an.",
    },
    navItems: [
      { label: "Offres", href: "#offres" },
      { label: "Quelle formule choisir ?", href: "#comparatif" },
      { label: "FAQ", href: "#faq" },
    ],
    hero: {
      eyebrow: "Découvrir BudgetKazPéi",
      title: "Des outils pour gagner du temps et maîtriser vos dépenses.",
      text:
        "Commencez avec les outils gratuits et découvrez le Conseiller complet, le scanner et l'accompagnement avec Premium.",
      trust: [
        "Annulation du renouvellement possible",
        "Paiement sécurisé",
        "Disponible en français et en créole réunionnais",
      ],
    },
    offers: {
      eyebrow: "Les offres",
      title: "Gratuit et Premium : deux possibilités.",
      intro:
        "Commencez gratuitement ou choisissez Premium, en paiement mensuel ou annuel.",
      recommended: "Recommandé",
      complete: "Accompagnement complet",
      monthly: "Mensuel",
      perMonth: "/mois",
      freeCta: "Commencer gratuitement",
      dashboardCta: "Accéder à mon tableau de bord",
      premiumCta: "Choisir Premium",
      premiumGuestCta: "Créer mon compte pour Premium",
      comingSoonTitle: "En préparation",
      comingSoonText:
        "La base des prix et les conseils continuent de s’enrichir.",
    },
    comparison: {
      eyebrow: "Quelle formule choisir ?",
      title: "Choisissez selon votre usage réel.",
      intro:
        "Vous pouvez commencer gratuitement et changer de formule lorsque vos besoins évoluent.",
      choices: [
        {
          label: "Je veux découvrir l'application",
          plan: "Gratuit",
          text: "Pour gérer un budget simple et tester le scanner.",
        },
        {
          label: "Je veux être conseillé au quotidien",
          plan: "Premium",
          text: "Le Conseiller vous aide à comprendre votre budget, vos dépenses, vos courses et les aides disponibles. Surtout, il repère avec vous des pistes concrètes pour économiser de l’argent au quotidien.",
        },
      ],
    },
    faq: {
      eyebrow: "FAQ",
      title: "Questions fréquentes",
      items: [
        [
          "Que comprend Premium ?",
          "Le Conseiller complet, le scanner et les analyses avancées sont inclus en formule mensuelle ou annuelle.",
        ],
        [
          "Que se passe-t-il lorsque j'atteins ma limite de scans ?",
          "Si votre utilisation nécessite une vérification, contactez notre équipe. Vous pouvez toujours enregistrer une dépense manuellement.",
        ],
        [
          "Le scanner de tickets est-il obligatoire ?",
          "Non. BudgetKazPéi reste utilisable sans scanner. Vous pouvez saisir vos revenus, dépenses et courses manuellement.",
        ],
        [
          "Comment sont protégées les photos de mes tickets ?",
          "Les photos servent temporairement au traitement du ticket. Lorsqu'elles sont enregistrées, elles deviennent inaccessibles au plus tard après 7 jours puis sont supprimées automatiquement, tandis que les données structurées utiles à votre budget restent conservées.",
        ],
        [
          "Puis-je arrêter mon abonnement ?",
          "Oui. Les formules Premium sont sans engagement et peuvent être arrêtées lorsque vous le souhaitez.",
        ],
      ],
    },
    footer: {
      privacy: "Confidentialité",
      legalNotices: "Mentions légales",
      terms: "Conditions",
      deleteAccount: "Suppression du compte",
      contact: "Contact",
      navigationAriaLabel: "Liens de pied de page",
    },
  },
  kr: {
    seo: {
      title: "BudgetKazPéi — Gratis ek Premium",
      description:
        "Dékouv zouti gratis ek in sèl offre Premium 4,99 € par mwa ou 49,90 € par ané.",
    },
    navItems: [
      { label: "Bann offres", href: "#offres" },
      { label: "Kèl offre swazi ?", href: "#comparatif" },
      { label: "FAQ", href: "#faq" },
    ],
    hero: {
      eyebrow: "Dékouv BudgetKazPéi",
      title: "Dékouv, gagn konsey, épi gagn lakonpagnman.",
      text:
        "Koumans avèk bann zouti gratis. Premium i donn aou Konseyé complet, scanner ek lakonpagnman.",
      trust: [
        "Ou pé arèt renouvèlman",
        "Payman sekirizé",
        "Disponib an fransé ek kréol rényoné",
      ],
    },
    offers: {
      eyebrow: "Bann offres",
      title: "Gratis ek Premium : dé posibilités.",
      intro:
        "Koumans gratis ou swazi Premium chak mwa ou chak ané.",
      recommended: "Nou konsey",
      complete: "Lakonpagnman konplé",
      monthly: "Chak mwa",
      perMonth: "/mwa",
      freeCta: "Koumans gratis",
      dashboardCta: "Alé su mon tablo débor",
      premiumCta: "Swazi Premium",
      premiumGuestCta: "Kré mon kont pou Premium",
      comingSoonTitle: "An préparasyon",
      comingSoonText:
        "Baz bann pri ek bann konsey i kontinyé grandi.",
    },
    comparison: {
      eyebrow: "Kèl offre swazi ?",
      title: "Swazi selon koman ou servi BudgetKazPéi.",
      intro:
        "Ou pé koumans gratis é shanz formule kan out bezoin i évolié.",
      choices: [
        {
          label: "Mi vé dékouv laplikasyon",
          plan: "Gratis",
          text: "Pou gèr in bidjé senp ek teste scanner-la.",
        },
        {
          label: "Mi vé gagn konsey dann mon kotidien",
          plan: "Premium",
          text: "Konseyé-la i aide aou konprann out bidjé, out dépans, out courses ek bann èd disponib. Sirtou, li aide aou trouv bann fason pou fé lékonomi chak zour.",
        },
      ],
    },
    faq: {
      eyebrow: "FAQ",
      title: "Kestion souvan pozé",
      items: [
        [
          "Kosa lé dann Premium ?",
          "Konseyé complet, scanner ek bann analiz avansé lé dann Premium chak mwa ou chak ané.",
        ],
        [
          "Kosa i ariv kan mi ariv mon limit scans ?",
          "Si out utilisation i demande in vérification, kontakte nout lekip. Ou pé touzour rant bann dépans amain.",
        ],
        [
          "Scanner tiké-la lé obligatoire ?",
          "Non. BudgetKazPéi i marche san scanner osi. Ou pé rant out larzan, out dépans ek out courses amain.",
        ],
        [
          "Koman bann foto mon tiké lé protézé ?",
          "Bann foto i servi tanporèrman pou traite tiké-la. Kan zot lé anrezistré, ou pé pi war azot apré 7 zour o pli tar, épi zot lé suprimé otomatikman. Bann données itil pou out bidjé i reste sovgardé.",
        ],
        [
          "Mi pé arèt mon abonman ?",
          "Wi. Bann formules Premium lé san langazman é ou pé arèt kan ou vé.",
        ],
      ],
    },
    footer: {
      privacy: "Konfidansyalité",
      legalNotices: "Mansion légal",
      terms: "Kondisyon",
      deleteAccount: "Suprim mon kont",
      contact: "Kontakt",
      navigationAriaLabel: "Lien anba paz",
    },
  },
}

function getInitialLanguage() {
  if (typeof window === "undefined") return LANDING_LANGUAGES.fr

  try {
    const storedLanguage = window.localStorage.getItem(LANDING_LANGUAGE_STORAGE_KEY)
    return storedLanguage === LANDING_LANGUAGES.kr
      ? LANDING_LANGUAGES.kr
      : LANDING_LANGUAGES.fr
  } catch {
    return LANDING_LANGUAGES.fr
  }
}

function usePremiumSeo(content, language) {
  useEffect(() => {
    if (typeof document === "undefined") return

    document.title = content.title
    document.documentElement.lang = language === LANDING_LANGUAGES.kr ? "rcf" : "fr"

    let description = document.head.querySelector('meta[name="description"]')
    if (!description) {
      description = document.createElement("meta")
      description.setAttribute("name", "description")
      document.head.appendChild(description)
    }
    description.setAttribute("content", content.description)
  }, [content, language])
}

function PlanCard({ plan, content, isAuthenticated, billingPeriod, onBillingPeriodChange, isFrench }) {
  const isFree = plan.id === PLAN_IDS.free
  const annual = !isFree && billingPeriod === "annual"
  const badge = isFree ? null : content.recommended
  const ctaLabel = isFree
    ? (isAuthenticated ? content.dashboardCta : content.freeCta)
    : !isAuthenticated
      ? content.premiumGuestCta
      : annual
        ? (isFrench ? "Choisir Premium annuel" : "Swazi Premium ané")
        : content.premiumCta
  const href = isFree
    ? (isAuthenticated ? "/app" : "/register")
    : !isAuthenticated ? "/register"
      : annual ? STRIPE_LINKS.premiumAnnual : STRIPE_LINKS.premiumMonthly
  const displayPrice = isFree ? "0 €" : annual ? "49,90 €" : "4,99 €"

  return (
    <article
      className={`pricing-card pricing-card--${plan.tone} premium-pricing-card ${plan.featured ? "pricing-card--featured premium-pricing-card--featured" : ""}`}
      aria-label={`${plan.name} — ${plan.price}`}
    >
      {badge && <span className="premium-pricing-card__badge">{badge}</span>}

      <div className="premium-plan__heading">
        <p className="pricing-card__label">{plan.name}</p>
        {!isFree && (
          <div
            className="premium-plan__billing-selector"
            role="group"
            aria-label={isFrench ? "Période de facturation Premium" : "Période peyman Premium"}
          >
            {[
              { id: "monthly", label: isFrench ? "Mensuel" : "Chak mwa" },
              { id: "annual", label: isFrench ? "Annuel" : "Chak ané" },
            ].map(term => (
              <button
                key={term.id}
                type="button"
                aria-pressed={billingPeriod === term.id}
                className="premium-plan__billing-button"
                onClick={() => onBillingPeriodChange(term.id)}
              >
                {term.label}
              </button>
            ))}
          </div>
        )}
        <div className="premium-plan__price-row">
          <strong className="premium-plan__price">{displayPrice}</strong>
          {!isFree && <span>{annual ? (isFrench ? "/an" : "/ané") : content.perMonth}</span>}
        </div>
        {!isFree && <p className="premium-plan__billing">{annual
          ? (isFrench ? "Économisez 9,98 € par an, mêmes fonctionnalités." : "Ekonomiz 9,98 € par ané, minm fonksyon.")
          : (isFrench ? "Résiliable à tout moment ; tarif mensuel." : "Ou pé aret kan ou vé ; pri chak mwa.")}</p>}
        <p className="premium-plan__intro">{plan.intro}</p>
      </div>

      <ul className="premium-plan__features">
        {plan.items.map(item => (
          <li key={item.text} className={item.status === PLAN_FEATURE_STATUS.locked ? "is-locked" : ""}>
            <span
              className={item.status === PLAN_FEATURE_STATUS.locked ? "premium-plan__lock" : "premium-plan__check"}
              aria-hidden="true"
            >
              {item.status === PLAN_FEATURE_STATUS.locked ? <LockKeyhole size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
            </span>
            <span>{item.text}</span>
          </li>
        ))}
      </ul>

      {isFree || !isAuthenticated ? (
        <LandingLink
          href={href}
          className={`landing-link-button ${plan.featured ? "landing-link-button--primary" : "landing-link-button--ghost"} premium-plan__action`}
        >
          {ctaLabel}
        </LandingLink>
      ) : (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="landing-link-button landing-link-button--primary premium-plan__action"
        >
          {ctaLabel}
        </a>
      )}
    </article>
  )
}

export default function PremiumLandingPage({ isAuthenticated = false }) {
  const [language, setLanguage] = useState(getInitialLanguage)
  const [billingPeriod, setBillingPeriod] = useState("monthly")
  const sharedContent = getLandingContent(language)
  const rawContent = PREMIUM_CONTENT[language]
  const fr = language !== LANDING_LANGUAGES.kr
  const content = {
    ...rawContent,
    seo: {
      ...rawContent.seo,
      title: fr ? "BudgetKazPéi — Gratuit et Premium" : "BudgetKazPéi — Gratis ek Premium",
      description: fr
        ? "Une offre gratuite et une seule offre Premium à 4,99 € par mois avec accompagnement complet."
        : "In lof gratis ek in sel lof Premium 4,99 € par mwa, avèk lakonpagnman complet.",
    },
    hero: {
      ...rawContent.hero,
      text: fr
        ? "Commencez gratuitement. Avec Premium, gagnez du temps, préparez votre budget courses avant de partir et découvrez des moyens concrets de faire des économies grâce à votre Conseiller IA."
        : "Koumans gratis. Ek Premium, gagne du tan, prépar out bidjé courses avan alé magazin ek trouv bann fason pou fé lékonomi ek Mon Konseyé IA.",
    },
    offers: {
      ...rawContent.offers,
      title: fr ? "Gratuit ou Premium, tout simplement." : "Gratis ou Premium, tout senp.",
      intro: fr ? "Une seule offre payante, sans niveaux supplémentaires." : "In sel lof payant, san lezot nivo.",
    },
    comparison: {
      ...rawContent.comparison,
      intro: fr
        ? "Choisissez l'essentiel gratuit ou l'accompagnement complet avec Premium."
        : "Choisi Gratis pou l'esansyèl ou Premium pou lakonpagnman complet.",
      choices: rawContent.comparison.choices,
    },
    faq: {
      ...rawContent.faq,
      items: fr ? [
        ["Quelle est la différence entre Gratuit et Premium ?", "Gratuit vous permet de suivre votre budget, vos revenus et vos dépenses, de consulter les aides et les bons plans locaux. Premium va plus loin : son objectif est de vous aider à dépenser moins et à gagner du temps. Le Conseiller analyse votre situation, vos achats et vos dépenses pour vous proposer des économies adaptées. La liste de courses vous aide à maîtriser votre budget avant même d’aller au magasin, et Mes économies vous aide à repérer les meilleures opportunités."],
        ["Comment fonctionne la liste de courses Premium ?", "Gagnez du temps : retrouvez vos produits habituels et ajoutez-les rapidement grâce aux suggestions. Les prix disponibles sont déjà renseignés et le total estimé vous donne une idée de votre budget avant même de partir faire vos courses. Vous manquez de temps ? Envoyez votre liste à un proche par SMS, WhatsApp, e-mail ou via les options de partage de votre appareil. Les prix peuvent varier en magasin."],
        ["Comment fonctionnent les scans gratuits ?", "Trois scans sont offerts au total durant les 30 premiers jours suivant l'inscription. Après cette période, le scanner reste accessible avec Premium."],
        ["Que se passe-t-il en cas d'utilisation inhabituelle ?", "Une protection interne peut temporairement interrompre les nouveaux scans ou analyses IA et vous inviter à contacter l'équipe. Vos données restent accessibles."],
        ["Puis-je résilier mon abonnement ?", "Oui, vous pouvez arrêter le renouvellement de Premium. L'abonnement annuel reste accessible jusqu'à la fin de sa période payée."],
      ] : [
        ["Kosa lé diferans ant Gratis ek Premium ?", "Gratis i permet aou swiv out bidjé, out larzan ek out dépans, war bann èd ek bon plan lokal. Premium i aide aou fé lékonomi ek gagne du tan : Konseyé-la i gad out situasion, out achats ek out dépans pou propose bann fason pou dépansé mwin. Ek out list courses, ou pé prépar out bidjé avan alé magazin."],
        ["Koman mon list courses Premium i mars ?", "Gagne du tan : retrouv bann produits ou achète souvan ek azout azot vit. Bann pri koni lé déza ranpli. Ou néna in lidé lo total avan alé fé out courses. Ou néna pa lo tan ? Anvoy out list in proche par SMS, WhatsApp, e-mail ou lezot fason partaz out téléfon. Bann pri pé sanze an magazin."],
        ["Koman bann scans gratis i mars ?", "Troi scans ofèr dann bann 30 prémyé zour apré l'inskripsyon. Apré, scanner lé dann Premium."],
        ["Kosa i ariv si i néna in utilisation inhabituel ?", "In protéksyon an aryer-plan pé aret bann nouvo scans ou analyses IA ek demand aou kontakte l'équipe. Out données i reste disponib."],
        ["Mi pé aret mon abonnement ?", "Wi, ou pé aret renouvèlman Premium. L'abonnement ané i reste disponib ziska fin période peyé."],
      ],
    },
  }

  usePremiumSeo(content.seo, language)

  useEffect(() => {
    if (typeof window === "undefined") return

    try {
      window.localStorage.setItem(LANDING_LANGUAGE_STORAGE_KEY, language)
    } catch {
      // La page reste utilisable si le stockage local est indisponible.
    }
  }, [language])

  function toggleLanguage() {
    setLanguage(currentLanguage =>
      currentLanguage === LANDING_LANGUAGES.fr
        ? LANDING_LANGUAGES.kr
        : LANDING_LANGUAGES.fr,
    )
  }

  return (
    <main
      className="landing-page bk-landing bk-offers-page premium-public-page"
      id="contenu"
      lang={language === LANDING_LANGUAGES.kr ? "rcf" : "fr"}
      data-language={language}
    >
      <LandingHeader
        isAuthenticated={isAuthenticated}
        language={language}
        onToggleLanguage={toggleLanguage}
        content={sharedContent.header}
        navItems={content.navItems}
      />

      <section className="premium-page__hero" aria-labelledby="premium-title">
        <div className="landing-shell premium-page__hero-inner">
          <p className="bk-eyebrow">{content.hero.eyebrow}</p>
          <h1 id="premium-title">{content.hero.title}</h1>
          <p className="premium-page__hero-text">{content.hero.text}</p>

          <div className="premium-page__trust" aria-label={content.hero.eyebrow}>
            {content.hero.trust.map(item => (
              <span key={item}>✓ {item}</span>
            ))}
          </div>
        </div>
      </section>

      <section
        className="bk-section premium-page__offers"
        id="offres"
        aria-labelledby="premium-offers-title"
      >
        <div className="landing-shell">
          <div className="bk-section-heading">
            <p className="bk-eyebrow">{content.offers.eyebrow}</p>
            <h2 id="premium-offers-title">{content.offers.title}</h2>
            <p>{content.offers.intro}</p>
          </div>

          <div className="pricing-grid premium-pricing-grid">
            {sharedContent.pricing.plans.map(plan => (
              <PlanCard
                key={plan.id}
                plan={plan}
                content={content.offers}
                isAuthenticated={isAuthenticated}
                billingPeriod={billingPeriod}
                onBillingPeriodChange={setBillingPeriod}
                isFrench={fr}
              />
            ))}
          </div>

          <aside className="premium-page__coming-soon">
            <strong>{content.offers.comingSoonTitle}</strong>
            <p>{content.offers.comingSoonText}</p>
          </aside>
        </div>
      </section>

      <section
        className="bk-section landing-section--soft"
        id="comparatif"
        aria-labelledby="premium-comparison-title"
      >
        <div className="landing-shell">
          <div className="bk-section-heading">
            <p className="bk-eyebrow">{content.comparison.eyebrow}</p>
            <h2 id="premium-comparison-title">{content.comparison.title}</h2>
            <p>{content.comparison.intro}</p>
          </div>

          <div className="premium-choice-grid">
            {content.comparison.choices.map((choice, index) => (
              <article key={choice.label}>
                <span>{index + 1}</span>
                <p>{choice.label}</p>
                <h3>{choice.plan}</h3>
                <strong>{choice.text}</strong>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        className="bk-section premium-page__faq-section"
        id="faq"
        aria-labelledby="premium-faq-title"
      >
        <div className="landing-shell landing-shell--narrow">
          <div className="bk-section-heading">
            <p className="bk-eyebrow">{content.faq.eyebrow}</p>
            <h2 id="premium-faq-title">{content.faq.title}</h2>
          </div>

          <div className="premium-faq">
            {content.faq.items.map(([question, answer], index) => (
              <details key={question} className="premium-faq__item" open={index === 0}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer className="bk-footer">
        <div className="landing-shell landing-footer__inner">
          <span>© {new Date().getFullYear()} BudgetKazPéi</span>

          <nav aria-label={content.footer.navigationAriaLabel}>
            <LandingLink href="/privacy">{content.footer.privacy}</LandingLink>
            <LandingLink href="/mentions-legales">{content.footer.legalNotices}</LandingLink>
            <LandingLink href="/terms">{content.footer.terms}</LandingLink>
            <LandingLink href="/suppression-compte">
              {content.footer.deleteAccount}
            </LandingLink>
            <a href={`mailto:${CONTACT_EMAIL}`}>{content.footer.contact}</a>
          </nav>
        </div>
      </footer>
    </main>
  )
}
