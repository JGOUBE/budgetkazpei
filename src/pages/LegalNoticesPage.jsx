import LegalPageLayout, { LegalSection } from "../components/legal/LegalPageLayout"

const CONTACT_EMAIL = "bonjour@budgetkazpei.re"

export default function LegalNoticesPage() {
  return (
    <LegalPageLayout
      currentPath="/mentions-legales"
      title="Mentions légales"
      updatedAt="2 décembre 2026"
      intro="Retrouvez les informations sur l’éditeur de BudgetKazPéi et les services qui permettent son fonctionnement."
    >
      <LegalSection title="1. Éditeur et contact">
        <p>BudgetKazPéi est édité par <strong>Jacques GOUBE</strong>, entrepreneur individuel exerçant sous le nom commercial <strong>JGdigital</strong>.</p>
        <p>Immatriculation : 109 524 249 R.C.S. Quimper — SIREN 109 524 249.</p>
        <p>Adresse de l’établissement : 95 Route de Quimper, 29170 Saint-Évarzec, France.</p>
        <p>Directeur de la publication : Jacques GOUBE.</p>
        <p>Contact : <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
      </LegalSection>

      <LegalSection title="2. Hébergement et services techniques">
        <p>Le site et l’application web sont hébergés et diffusés par <strong>Cloudflare Pages (Cloudflare, Inc.)</strong>, 101 Townsend Street, San Francisco, CA 94107, États-Unis. Contact : <a href="https://www.cloudflare.com/about-overview/">cloudflare.com</a>.</p>
        <p>La base de données principale, l’authentification et le stockage Supabase sont associés à un projet situé dans la région européenne eu-west-1 (Irlande). Google Cloud fournit l’infrastructure du scanner de tickets. Cloudflare utilise un réseau mondial de diffusion. Les autres traitements sont décrits dans la <a href="/privacy">Politique de confidentialité</a>.</p>
      </LegalSection>

      <LegalSection title="3. Propriété intellectuelle">
        <p>L’identité BudgetKazPéi, ses éléments graphiques, textes, interfaces, logiciels et bases structurées sont protégés par les règles de propriété intellectuelle applicables. Toute réutilisation dépassant les exceptions légales ou l’usage normal du service nécessite une autorisation préalable.</p>
      </LegalSection>

      <LegalSection title="4. Informations, aides et responsabilité">
        <p>BudgetKazPéi fournit des outils d’organisation et des informations indicatives. Les résultats du scanner, calculs, estimations, pistes d’aides et réponses du Conseiller doivent être vérifiés lorsque la décision produit des effets financiers, administratifs ou personnels.</p>
        <p>Les organismes officiels, professionnels compétents et documents contractuels restent la référence. Cette précision ne supprime pas les responsabilités et garanties imposées par la loi.</p>
      </LegalSection>

      <LegalSection title="5. Prix, promotions et disponibilité">
        <p>Les prix observés, promotions, bons plans et disponibilités peuvent évoluer entre leur collecte, leur affichage et l’achat. BudgetKazPéi fait son possible pour proposer des informations utiles et à jour ; le prix et les conditions réellement pratiqués par l’enseigne au moment de l’achat restent la référence.</p>
      </LegalSection>

      <LegalSection title="6. Données personnelles et conditions">
        <p>Pour comprendre le traitement des données, consulter la <a href="/privacy">Politique de confidentialité</a>. Les règles d’utilisation figurent dans les <a href="/terms">Conditions générales d’utilisation</a>. La procédure actuelle de fermeture est décrite sur la page <a href="/suppression-compte">Suppression du compte</a>.</p>
      </LegalSection>
    </LegalPageLayout>
  )
}
