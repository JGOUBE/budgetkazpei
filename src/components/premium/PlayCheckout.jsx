import { useEffect, useState } from "react"
import { getPlayOffers, openPlayManagement, restorePlayPurchases, subscribeOnPlay } from "../../services/playBilling"

export default function PlayCheckout({ canSubscribe, isKreol }) {
  const [offers, setOffers] = useState([])
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState("")

  useEffect(() => {
    if (!canSubscribe) return
    let current = true
    getPlayOffers().then(({ offers }) => {
      if (current) setOffers(offers)
    }).catch(() => {
      if (current) setMessage(isKreol ? "Bann lof Google Play lé indisponib." : "Les offres Google Play sont indisponibles pour le moment.")
    })
    return () => { current = false }
  }, [canSubscribe, isKreol])

  async function run(plan) {
    if (loading) return
    setLoading(true)
    setMessage("")
    try {
      const result = await (plan ? subscribeOnPlay(plan) : restorePlayPurchases())
      if (result.canceled) return
      setMessage(result.active
        ? (isKreol ? "Premium lé aktif." : "Votre accès Premium est actif.")
        : result.pending
          ? (isKreol ? "Peyman an atant." : "Votre paiement est en attente de confirmation.")
          : (isKreol ? "Nou la pa trouv abonnman aktif." : "Aucun abonnement actif trouvé sur ce compte Google Play."))
    } catch (error) {
      const copy = {
        checkout_in_progress: ["Un paiement est déjà en cours. Si vous avez payé, restaurez vos achats.", "In peyman lé déza an kour. Si ou la peyé, rèstor out bann aza."],
        existing_subscription: ["Un abonnement est déjà associé à ce compte BudgetKazPéi.", "In abonnman lé déza ratasé à out kont BudgetKazPéi."],
        purchase_account_mismatch: ["Cet achat est associé à un autre compte BudgetKazPéi.", "Sat ou la asté lé ratasé à in not kont BudgetKazPéi."],
      }
      const fallback = ["Google Play n’a pas pu vérifier votre achat. Réessayez avec « Restaurer mes achats ».", "Google Play la pa pu vérifyé out peyman. Éséy « Rèstor mon bann aza »."]
      setMessage((copy[error.message] || fallback)[isKreol ? 1 : 0])
    } finally {
      setLoading(false)
    }
  }

  return (
    <section id="premium-checkout" aria-label="Google Play" style={{ background: "#E1F1E7", borderRadius: 20, padding: 18, display: "grid", gap: 12, scrollMarginTop: 100 }}>
      {canSubscribe && <>
        <h2 style={{ margin: 0 }}>{isKreol ? "Pran Premium" : "Souscrire à Premium"}</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          {offers.map(offer => (
            <button type="button" className="bkp-offer-discover" key={offer.id} disabled={loading} onClick={() => run(offer.id)}>
              {offer.price} {offer.id === "annual" ? (isKreol ? "par ané" : "par an") : (isKreol ? "par mwa" : "par mois")}
            </button>
          ))}
        </div>
        <p style={{ margin: 0 }}>{isKreol ? "Google Play i gèr peyman é renouvèlman otomatik." : "Google Play gère le paiement et le renouvellement automatique. Vous pouvez arrêter le renouvellement depuis Google Play."}</p>
      </>}
      <button type="button" className="bkp-offer-discover" disabled={loading} onClick={() => run()}>
        {isKreol ? "Rèstor mon bann aza" : "Restaurer mes achats"}
      </button>
      {canSubscribe && <button type="button" className="bkp-offer-discover" disabled={loading} onClick={() =>
        openPlayManagement().catch(() => setMessage(isKreol ? "Google Play lé indisponib." : "Impossible d’ouvrir les abonnements Google Play."))
      }>
        {isKreol ? "Gèr mon abonnman Google Play" : "Gérer mes abonnements Google Play"}
      </button>}
      {message && <p role="status" style={{ margin: 0 }}>{message}</p>}
    </section>
  )
}
