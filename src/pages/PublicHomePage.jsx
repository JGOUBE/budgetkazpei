import { useEffect, useState } from "react"
import {
  ArrowRight,
  ArrowUpRight,
  HandHeart,
  Lightbulb,
  LockKeyhole,
  ListChecks,
  Share2,
  ChartNoAxesCombined,
  Check,
  MessageCircle,
  ShoppingBasket,
  Wallet,
} from "lucide-react"
import LandingFAQ from "../components/landing/LandingFAQ"
import LandingHeader from "../components/landing/LandingHeader"
import LandingLink from "../components/landing/LandingLink"
import { LANDING_LANGUAGES, getLandingContent } from "../components/landing/landingContent"
import "../styles/landing-clean.css"

const CONTACT_EMAIL = "bonjour@budgetkazpei.re"
const LANDING_LANGUAGE_STORAGE_KEY = "budgetkazpei-public-language"

function upsertMeta(selector, attributes) {
  if (typeof document === "undefined") return
  let element = document.head.querySelector(selector)
  if (!element) {
    element = document.createElement("meta")
    document.head.appendChild(element)
  }
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value))
}

function getInitialLanguage() {
  if (typeof window === "undefined") return LANDING_LANGUAGES.fr
  try {
    return window.localStorage.getItem(LANDING_LANGUAGE_STORAGE_KEY) === LANDING_LANGUAGES.kr
      ? LANDING_LANGUAGES.kr
      : LANDING_LANGUAGES.fr
  } catch {
    return LANDING_LANGUAGES.fr
  }
}

function useLandingSeo(content, language) {
  useEffect(() => {
    if (typeof document === "undefined") return
    document.title = content.title
    document.documentElement.lang = language === LANDING_LANGUAGES.kr ? "rcf" : "fr"
    upsertMeta('meta[name="description"]', { name: "description", content: content.description })
    upsertMeta('meta[property="og:title"]', { property: "og:title", content: content.ogTitle })
    upsertMeta('meta[property="og:description"]', { property: "og:description", content: content.ogDescription })
    upsertMeta('meta[property="og:type"]', { property: "og:type", content: "website" })
    upsertMeta('meta[property="og:image"]', { property: "og:image", content: "/icons-creole/logo-budgetkazpei.png" })
  }, [content, language])
}

const COPY = {
  fr: {
    heroEyebrow: "Une application pensée pour La Réunion",
    heroTitleLead: "Vos courses. Votre budget.",
    heroTitleFocus: "Moins de surprises.",
    heroLead: "Préparez vos courses en quelques clics, estimez votre panier avant de partir, trouvez des aides et des bons plans péi. Avec Premium, votre Conseiller IA vous accompagne au quotidien.",
    islandTitle: "An kréol osi.",
    islandText: "Nout Konseyé i réponn aou an kréol rényoné.",
    heroPrimary: "Commencer gratuitement",
    heroSecondary: "Découvrir les avantages",
    quick: [{ label: "Budget", href: "#fonctionnalites" }, { label: "Courses intelligentes", href: "#courses-intelligentes" }, { label: "Aides", href: "#fonctionnalites" }, { label: "Conseiller", href: "#conseiller" }, { label: "Bons plans", href: "#bons-plans" }],
    featureEyebrow: "Les outils du quotidien",
    featureTitle: "Votre quotidien péi, au même endroit.",
    featureLead: "Suivez votre budget, scannez vos tickets et découvrez les aides près de chez vous. Mon Conseiller est disponible avec Premium.",
    features: [
      { title: "Courses intelligentes", lead: "Scannez vos tickets et retrouvez vos habitudes d’achat. Votre historique devient de plus en plus utile.", Icon: ShoppingBasket, tone: "blue", featured: true, anchor: "courses-intelligentes", link: "Découvrir mes courses" },
      { title: "Mon Conseiller", lead: "Une IA qui connaît les informations de votre budget et vos achats enregistrés. Posez vos questions en français ou en créole.", Icon: MessageCircle, tone: "sage", featured: true, anchor: "conseiller-apercu", link: "Voir un exemple" },
      { title: "Mon budget", lead: "Revenus, dépenses et reste disponible.", Icon: Wallet, tone: "mint" },
      { title: "Mes aides", lead: "Repérez les aides qui pourraient vous concerner et les démarches à entreprendre à La Réunion.", Icon: HandHeart, tone: "lavender" },
    ],
    advisorEyebrow: "Mon Conseiller · Premium",
    advisorTitle: "Une IA connectée à votre budget.",
    advisorLead: "Vos tickets, vos dépenses et vos objectifs donnent du contexte à ses réponses. Il vous aide à comprendre ce qui change et à décider quoi faire, sans tout lui réexpliquer.",
    advisorExampleLabel: "Votre question",
    advisorAnswerLabel: "Comment il vous aide",
    advisorNote: "Exemple de réponse. Le Conseiller s’appuie sur les informations disponibles dans votre compte.",
    advisorQuestion: "Mes courses ont augmenté de 120 €. Quels produits expliquent cette hausse et comment retrouver mon budget habituel ?",
    advisorSteps: [{ label: "Je compare vos tickets", text: "Je distingue les hausses de prix unitaires, les quantités et les achats plus fréquents sur deux périodes comparables." }, { label: "Je cible vos achats récurrents", text: "Je repère les produits qui pèsent le plus et ceux à comparer en priorité, selon les prix disponibles." }, { label: "Je construis une stratégie", text: "Pour viser 50 € de moins par mois : je chiffre les réductions possibles et distingue les économies estimées des économies réellement constatées." }],
    dealsEyebrow: "Près de vous",
    dealsTitle: "La Réunion, aussi dans vos bons plans.",
    dealsLead: "Restaurants, artisans, services, idées de sorties et activités près de chez vous, pour toute la famille.",
    dealsLink: "Découvrir les bons plans",
    dealsLocation: "Recherche par commune ou sur toute l'île",
    proEyebrow: "Pour les professionnels",
    proTitle: "Faites découvrir votre activité.",
    proLead: "Un espace de présentation simple arrive bientôt.",
    proOffer: "12 mois de visibilité offerts au lancement",
    proDisclosure: "Sans engagement, sans paiement et sans obligation de partenariat. Offre de lancement soumise à validation, dans la limite des places disponibles.",
    proLater: "Espace « Je propose » en préparation",
    proFields: ["Une photo", "Une présentation", "Un lien"],
    endEyebrow: "BudgetKazPeï",
    endTitle: "Essayez BudgetKazPeï.",
    endText: "Budget, aides et bons plans pour commencer gratuitement. Avec Premium, profitez aussi de Mon Conseiller IA, Ma liste de courses et Mes économies.",
    endLink: "Découvrir les offres",
    navPro: "Je propose",
  },
  kr: {
    heroEyebrow: "In aplikasyon pansé pou La Rényon",
    heroTitleLead: "Out courses. Out bidjé.",
    heroTitleFocus: "Mwin de sirpriz.",
    heroLead: "Prépar out courses vit, estim lo pri avan alé aste, trouv bann èd ek Bon Plan péi. Ek Premium, out Konseyé IA i akonpagn aou.",
    islandTitle: "An kréol osi.",
    islandText: "Nout Konseyé i réponn aou an kréol rényoné.",
    heroPrimary: "Koumans gratis",
    heroSecondary: "Koman sa i mars ?",
    quick: [{ label: "Bidjé", href: "#fonctionnalites" }, { label: "Courses intelligentes", href: "#courses-intelligentes" }, { label: "Bann èd", href: "#fonctionnalites" }, { label: "Konseyé", href: "#conseiller" }, { label: "Bon Plan", href: "#bons-plans" }],
    featureEyebrow: "Sak i fé la diferans",
    featureTitle: "Gagn lo tan. Kontrol out dépans.",
    featureLead: "Swiv out bidjé, scan out tiké ek rode bann èd. Mon Konseyé lé dann Premium.",
    features: [
      { title: "Courses intelligentes", lead: "Scan out bann tiké ek retrouve out labitid d'achat.", Icon: ShoppingBasket, tone: "blue", featured: true, anchor: "courses-intelligentes", link: "Dékouv mon courses" },
      { title: "Mon Konseyé", lead: "In IA i servi out bidjé ek out bann achats anrezistré. Poz out kestyon an fransé ou an kréol.", Icon: MessageCircle, tone: "sage", featured: true, anchor: "conseiller-apercu", link: "War in legzanp" },
      { title: "Mon bidjé", lead: "Larzan i rantre, dépans ek sak i reste.", Icon: Wallet, tone: "mint" },
      { title: "Mon bann èd", lead: "Repèr bann èd ki pé konsèrn aou ek bann démars La Rényon.", Icon: HandHeart, tone: "lavender" },
    ],
    advisorEyebrow: "Mon Konseyé · Premium",
    advisorTitle: "In IA konekté ek out bidjé.",
    advisorLead: "Out tiké, out dépans ek out bann objectif i aide lo Konseyé konpran out sitiasyon, san ou réesplik tout.",
    advisorExampleLabel: "Out kestyon",
    advisorAnswerLabel: "Son rézonman",
    advisorNote: "In legzanp, pa in vré analiz. Résilta selon bann donné disponib.",
    advisorQuestion: "Mon bann courses la ogmanté de 120 €, mé mi achète presk parey. Poukwa ?",
    advisorSteps: [{ label: "Mi konpar", text: "Pri, kantité ek frékans bann achats." }, { label: "Mi repèr", text: "Bann produi ki explik plis l’écar." }, { label: "Mi propoz", text: "Bann piste si bann donné lé sifizan." }],
    dealsEyebrow: "Près koté ou",
    dealsTitle: "Bann Bon Plan dann La Rényon.",
    dealsLead: "Restoran, artizan, servis, lidé sorti ek aktivité pou toute la famiy.",
    dealsLink: "Dékouv bann Bon Plan",
    dealsLocation: "Rode par kominn ou bien dann toute lil",
    proEyebrow: "Pou bann profésionèl",
    proTitle: "Fé dékouv out laktivité.",
    proLead: "In lespas sinp pou présant out laktivité i ariv biento.",
    proOffer: "12 mwa visibilité ofèr pou lansman",
    proDisclosure: "San angazman, san péman ek san obligasyon partnarya. Lof lansman lé soumèt a validasyon, dann limit bann plas disponib.",
    proLater: "Léspas « Mi propoz » lé an préparasyon",
    proFields: ["In foto", "In présantasyon", "In lien"],
    endEyebrow: "BudgetKazPeï",
    endTitle: "Essay BudgetKazPeï.",
    endText: "Swiv out bidjé, bann èd ek Bon Plan gratis. Ek Premium, gagne Konseyé IA, list courses ek bann lékonomi.",
    endLink: "Dékouv bann lof",
    navPro: "Mi propoz",
  },
}

function TextLink({ href, children }) {
  return <LandingLink href={href} className="bk-text-link">{children}<ArrowUpRight size={17} aria-hidden="true" /></LandingLink>
}

export default function PublicHomePage({ isAuthenticated = false }) {
  const [language, setLanguage] = useState(getInitialLanguage)
  const isKreol = language === LANDING_LANGUAGES.kr
  const content = getLandingContent(language)
  const copy = COPY[language]
  const appHref = isAuthenticated ? "/app" : "/register"

  useLandingSeo(content.seo, language)

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      window.localStorage.setItem(LANDING_LANGUAGE_STORAGE_KEY, language)
    } catch {
      // La landing reste utilisable sans stockage local.
    }
  }, [language])

  return (
    <main className="landing-page bk-landing" id="contenu" data-language={language} lang={isKreol ? "rcf" : "fr"}>
      <LandingHeader
        isAuthenticated={isAuthenticated}
        language={language}
        onToggleLanguage={() => setLanguage(current => current === LANDING_LANGUAGES.fr ? LANDING_LANGUAGES.kr : LANDING_LANGUAGES.fr)}
        content={content.header}
        navItems={[...content.navItems, { label: copy.navPro, href: "#je-propose" }]}
      />

      <section className="bk-hero" aria-labelledby="landing-title">
        <div className="landing-shell bk-hero__inner">
          <p className="bk-eyebrow">{copy.heroEyebrow}</p>
          <h1 id="landing-title">
            <span className="bk-hero__title-lead">{copy.heroTitleLead}</span>
            <span className="bk-hero__title-focus">{copy.heroTitleFocus}</span>
          </h1>
          <div className="bk-hero__support">
            <div className="bk-hero__support-main">
              <p className="bk-hero__lead">{copy.heroLead}</p>
              <div className="bk-hero__actions">
                <LandingLink href={appHref} className="landing-link-button landing-link-button--primary">
                  {isAuthenticated ? content.hero.primaryAuthenticated : copy.heroPrimary}
                  <ArrowRight size={17} aria-hidden="true" />
                </LandingLink>
                <a className="landing-link-button landing-link-button--ghost" href="#avantages-premium">{copy.heroSecondary}</a>
              </div>
            </div>
            <aside className="bk-island-signature" aria-label="BudgetKazPeï en créole réunionnais" lang="rcf">
              <img src="/landing-flag-reunion.svg" alt="Drapeau réunionnais" width="56" height="35" loading="eager" />
              <div><strong>{copy.islandTitle}</strong><span>{copy.islandText}</span></div>
            </aside>
          </div>
        </div>
      </section>

      <nav className="bk-quicknav" aria-label={content.summaryAriaLabel}>
        <div className="landing-shell bk-quicknav__inner">
          {copy.quick.map(({ label, href }, index) => (
            <a key={index} href={href} className={"bk-quicknav__item bk-quicknav__item--" + index}>{label}</a>
          ))}
        </div>
      </nav>

      <section className="bk-section bk-premium-showcase" id="avantages-premium" aria-labelledby="bk-premium-title">
        <div className="landing-shell">
          <div className="bk-section-heading">
            <p className="bk-eyebrow"><LockKeyhole size={17} aria-hidden="true" /> Premium</p>
            <h2 id="bk-premium-title">{isKreol ? "Out courses, san sirpriz." : "Faites votre liste de courses en quelques clics."}</h2>
            <p>{isKreol ? "Prépar out list avek bann produits ou aste souvan. Gad lo pri estimé avan alé magazin." : "Retrouvez vos produits habituels, ajoutez-les en un clic et découvrez le montant estimé de vos courses avant même de partir."}</p>
          </div>
          <div className="bk-premium-showcase__grid">
            <div className="bk-list-demo" aria-label={isKreol ? "Legzanp list courses" : "Exemple de liste de courses"}>
              <div className="bk-list-demo__top"><strong>{isKreol ? "Mon list courses" : "Ma liste de courses"}</strong><span>Premium</span></div>
              <p className="bk-list-demo__hint">{isKreol ? "Legzanp • bann produits ou aste souvan" : "Exemple • selon vos habitudes d’achat"}</p>
              {[["Riz 1 kg", "2,90 €"], ["Lait UHT 1 L", "1,45 €"], ["Gouda 300 g", "3,60 €"]].map(([name,price]) => <div className="bk-list-demo__row" key={name}><Check size={18} aria-hidden="true" /><span>{name}</span><strong>{price}</strong></div>)}
              <div className="bk-list-demo__suggest"><span>{isKreol ? "Ou i aste souvan : yaourts" : "Vous achetez souvent : yaourts"}</span><div><span>+ {isKreol ? "Azouté" : "Ajouter"}</span><span>{isKreol ? "Suivan" : "Suivant"} →</span></div></div>
              <div className="bk-list-demo__total"><span>{isKreol ? "Total estimé" : "Total estimé"}</span><strong>7,95 €</strong></div>
              <div className="bk-list-demo__share"><Share2 size={18} aria-hidden="true" /> SMS · WhatsApp</div>
              <small>{isKreol ? "Pri pou legzanp. Bann pri réèl i dépann bann donné disponib." : "Exemple illustratif. Les prix réels dépendent des données disponibles."}</small>
            </div>
            <div className="bk-premium-benefits">
              {(isKreol ? [
                [ListChecks, "Mon list courses", "Bann suggestions selon out labitid. Azout ou passe au suivan. Bann pri i ranpli selon out tiké ek bann pri disponib. Partaz par SMS, WhatsApp ek lezot aplikasyon."],
                [MessageCircle, "Mon Konseyé IA", "Poz out kestyon : bidjé, courses, èd, démars. Li i servi bann ransèyman ou la anrezistré, san réesplik tout."],
                [ChartNoAxesCombined, "Mon bann lékonomi", "Konpar bann pri disponib ek repèr koté ou pé fé lékonomi selon out bann achats."],
                [Lightbulb, "Ou té koné ?", "Bann découvertes utiles pou mié consommer ek fé lékonomi. Quatre découvertes gratis chaque zour, tout la rubrique ek Premium."]
              ] : [
                [ListChecks, "Ma liste de courses intelligente", "Suggestions selon vos habitudes, prix renseignés dès qu’ils sont connus, budget estimé qui s’affine avec vos tickets. Envoyez votre liste par SMS ou WhatsApp à un proche qui fait les courses pour vous."],
                [MessageCircle, "Mon Conseiller IA", "Des réponses personnalisées à vos questions sur vos dépenses, vos courses, vos aides et vos démarches. Il tient compte de vos informations déjà enregistrées, sans vous faire tout répéter."],
                [ChartNoAxesCombined, "Mes économies", "Repérez les possibilités d’économiser sur vos achats habituels grâce aux comparaisons de prix disponibles. Gardez le choix, sans promesse de gain."],
                [Lightbulb, "Le saviez-vous ?", "Des découvertes utiles pour mieux consommer, déjouer les fausses bonnes affaires et faire des économies. Quatre découvertes gratuites chaque jour, toute la bibliothèque avec Premium."]
              ]).map(([Icon,title,description]) => <article key={title}><Icon size={25} aria-hidden="true" /><div><h3>{title} <LockKeyhole size={15} aria-label="Premium" /></h3><p>{description}</p></div></article>)}
              <LandingLink href="/decouvrir" className="landing-link-button landing-link-button--primary">{isKreol ? "Dékouv Premium" : "Découvrir tous les avantages Premium"}<ArrowRight size={17} aria-hidden="true" /></LandingLink>
              <small>{isKreol ? "4,99 € par mwa ou 49,90 € par ané" : "4,99 € par mois ou 49,90 € par an"}</small>
            </div>
          </div>
        </div>
      </section>

      <section className="bk-section bk-features" id="fonctionnalites" aria-labelledby="bk-features-title">
        <div className="landing-shell">
          <div className="bk-section-heading">
            <p className="bk-eyebrow">{copy.featureEyebrow}</p>
            <h2 id="bk-features-title">{copy.featureTitle}</h2>
            <p>{copy.featureLead}</p>
          </div>
          <div className="bk-feature-grid">
            {copy.features.map(({ title, lead, Icon, tone, featured, anchor, link }) => (
              <article id={anchor} className={"bk-feature bk-feature--" + tone + (featured ? " bk-feature--featured" : "")} key={title}>
                <span className="bk-feature__icon"><Icon size={featured ? 26 : 22} strokeWidth={1.8} aria-hidden="true" /></span>
                <h3>{title}</h3>
                <p>{lead}</p>
                {featured && <a href={tone === "sage" ? "#conseiller" : appHref} className="bk-feature__link">{link}<ArrowUpRight size={17} aria-hidden="true" /></a>}
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bk-section bk-advisor" id="conseiller" aria-labelledby="bk-advisor-title">
        <div className="landing-shell bk-two-column">
          <div className="bk-section-heading">
            <p className="bk-eyebrow">{copy.advisorEyebrow}</p>
            <h2 id="bk-advisor-title">{copy.advisorTitle}</h2>
            <p>{copy.advisorLead}</p>
            <TextLink href="/decouvrir">{isKreol ? "Dékouv Premium" : "Découvrir Mon Conseiller Premium"}</TextLink>
          </div>
          <div className="bk-advisor__example">
            <p className="bk-example-label">{copy.advisorExampleLabel}</p>
            <p className="bk-advisor__question">{copy.advisorQuestion}</p>
            <div className="bk-advisor__answer">
              <p className="bk-example-label">{copy.advisorAnswerLabel}</p>
              <ol className="bk-advisor__steps">
                {copy.advisorSteps.map(step => (
                  <li key={step.label}><strong>{step.label}</strong><span>{step.text}</span></li>
                ))}
              </ol>
            </div>
            <small>{copy.advisorNote}</small>
          </div>
        </div>
      </section>

      <section className="bk-section bk-local" id="bons-plans" aria-labelledby="bk-deals-title">
        <div className="landing-shell bk-local__grid">
          <div className="bk-local__deals">
            <p className="bk-eyebrow">{copy.dealsEyebrow}</p>
            <h2 id="bk-deals-title">{copy.dealsTitle}</h2>
            <p>{copy.dealsLead}</p>
            <TextLink href={appHref}>{copy.dealsLink}</TextLink>
          </div>
          <div className="bk-local__pro" id="je-propose">
            <p className="bk-eyebrow">{copy.proEyebrow}</p>
            <h3>{copy.proTitle}</h3>
            <p>{copy.proLead}</p>
            <strong>{copy.proOffer}</strong>
            <small>{copy.proDisclosure} {copy.proLater}.</small>
          </div>
        </div>
      </section>

      <section className="bk-section bk-closing" aria-labelledby="bk-closing-title">
        <div className="landing-shell bk-closing__inner">
          <div>
            <p className="bk-eyebrow">{copy.endEyebrow}</p>
            <h2 id="bk-closing-title">{copy.endTitle}</h2>
            <p>{copy.endText}</p>
          </div>
          <div className="bk-closing__actions">
            <LandingLink href={appHref} className="landing-link-button landing-link-button--primary">
              {isAuthenticated ? content.hero.primaryAuthenticated : copy.heroPrimary}
              <ArrowRight size={17} aria-hidden="true" />
            </LandingLink>
            <TextLink href="/decouvrir">{copy.endLink}</TextLink>
          </div>
        </div>
      </section>

      <section className="bk-section" aria-labelledby="faq-title"><LandingFAQ content={content.faq} /></section>

      <footer className="bk-footer">
        <div className="landing-shell bk-footer__inner">
          <span>© {new Date().getFullYear()} BudgetKazPeï</span>
          <nav aria-label={content.footer.navigationAriaLabel}>
            <LandingLink href="/privacy">{content.footer.privacy}</LandingLink>
            <LandingLink href="/mentions-legales">{content.footer.legalNotices}</LandingLink>
            <LandingLink href="/terms">{content.footer.terms}</LandingLink>
            <LandingLink href="/suppression-compte">{content.footer.deleteAccount}</LandingLink>
            <a href={"mailto:" + CONTACT_EMAIL}>{content.footer.contact}</a>
          </nav>
        </div>
      </footer>
    </main>
  )
}
