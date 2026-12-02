import { LockKeyhole, ArrowRight } from "lucide-react"

export default function ShoppingPremiumGate({ language = "fr", loading = false, feature, onDiscover }) {
  const kr = ["cr", "kr", "kreol"].includes(String(language).toLowerCase())
  const list = feature === "list"
  const title = list ? (kr ? "Mon list courses" : "Ma liste de courses") : (kr ? "Mon bann lékonomi" : "Mes économies")
  const points = list
    ? (kr ? ["Bann suggestions selon out labitid", "Estim lo pri avan alé aste", "Partaz par SMS, WhatsApp ek lezot aplikasyon"] : ["Suggestions selon vos habitudes d’achat", "Prix connus et budget estimé avant de partir", "Partage rapide par SMS, WhatsApp, e-mail et autres applications"])
    : (kr ? ["Konpar bann pri disponib", "Repèr koté ou pé fé lékonomi"] : ["Comparez les prix disponibles", "Repérez les économies possibles selon vos achats"])
  if (loading) return <p role="status">{kr ? "Vérifikasion out formule…" : "Vérification de votre formule…"}</p>
  return <section className="bkp-shopping-premium-gate" aria-labelledby="shopping-premium-title" style={{ maxWidth: 620, margin: "16px auto", padding: 22, background: "#E1F1E7", border: "1px solid #B7D1BF", borderRadius: 18, color: "#263B36" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#42674F", fontWeight: 800 }}><LockKeyhole size={19} aria-hidden="true" /> Premium</div>
    <h1 id="shopping-premium-title" style={{ fontSize: "1.5rem", margin: "12px 0" }}>{title}</h1>
    <p>{kr ? "Dékouv sak ou pé fé ek Premium." : list ? "Préparez vos courses en quelques instants et estimez vos dépenses avant même d’aller au magasin, avec Premium." : "Découvrez les économies possibles avec Premium."}</p>
    <ul style={{ paddingLeft: 21, lineHeight: 1.65 }}>{points.map(point => <li key={point}>{point}</li>)}</ul>
    <button className="bkp-offer-discover" type="button" onClick={onDiscover} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", minHeight: 48, border: "1px solid #BCD1C3", borderRadius: 12, background: "#DDEDE3", color: "#285C45", fontWeight: 800 }}>{kr ? "Dékouv Premium" : "Découvrir Premium"} <ArrowRight size={17} aria-hidden="true" /></button>
  </section>
}
