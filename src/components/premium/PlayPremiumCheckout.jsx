import { useEffect, useRef, useState } from "react"
import { getPlayOffers, startPlayPurchase, restorePlayPurchases, listenPlayPurchases, verifyPlayPurchases } from "../../services/playBilling"

export default function PlayPremiumCheckout({ isKreol, user }) {
  const [offers, setOffers] = useState([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const lock = useRef(false)
  const copy = (fr, kr) => isKreol ? kr : fr
  useEffect(() => {
    let alive = true
    let listener
    getPlayOffers().then(result => {
      if (alive) setOffers(result.offers || [])
    }).catch(() => {
      if (alive) setMessage(copy("Offres Google Play indisponibles pour le moment.", "Bann lof Google Play lé pa disponib pou l'instant."))
    })
    listenPlayPurchases(async event => {
      if (!alive) return
      try {
        if (event.code === 1) { setMessage(copy("Achat annulé.", "Achat anilé.")); return }
        if (event.code !== 0) throw new Error("BILLING_FAILED")
        const result = await verifyPlayPurchases(event.purchases)
        if (!alive) return
        if (result.some(x => x.active === true)) window.dispatchEvent(new Event("budgetkazpei:subscription-changed"))
        setMessage(result.some(x => x.active === true)
          ? copy("Abonnement vérifié. Vos droits Premium sont actualisés.", "Abonnman vérifié. Out bann drwa Premium lé aktualizé.")
          : copy("Aucun achat actif confirmé. Si le paiement est en attente, réessayez plus tard.", "Okenn achat aktif confirmé. Si peyman lé an atant, réésay pli tar."))
      } catch {
        if (alive) setMessage(copy("Vérification indisponible. Utilisez Restaurer mes achats sans repayer.", "Vérifikasyon indisponib. Restaure out achats san répèyé."))
      } finally {
        lock.current = false
        if (alive) setBusy(false)
      }
    }).then(handle => { if (alive) listener = handle; else handle.remove() }).catch(() => {
      if (alive) setMessage(copy("Service Google Play indisponible.", "Servis Google Play indisponib."))
    })
    return () => { alive = false; listener?.remove() }
  }, [isKreol, user?.id])

  async function act(action, purchase = false) {
    if (lock.current || !user?.id) return
    lock.current = true
    setBusy(true)
    setMessage("")
    try {
      const result = await action()
      if (!purchase) {
        if (result.some(x => x.active === true)) window.dispatchEvent(new Event("budgetkazpei:subscription-changed"))
        setMessage(result.some(x => x.active === true)
          ? copy("Abonnement vérifié. Vos droits Premium sont actualisés.", "Abonnman vérifié. Out bann drwa Premium lé aktualizé.")
          : copy("Aucun abonnement actif confirmé.", "Okenn abonnman aktif confirmé."))
      } else {
        setMessage(copy("Terminez le paiement dans Google Play.", "Termin out peyman dann Google Play."))
        return
      }
    } catch {
      setMessage(copy("Opération indisponible. Si vous avez payé, restaurez vos achats sans repayer.", "Operasyon indisponib. Si ou la payé, restaure out achats san répèyé."))
    }
    lock.current = false
    setBusy(false)
  }
  const buttonStyle = { background: "#CFE6D5", color: "#285C45", border: "1px solid #AAC9B2", borderRadius: 12, padding: 12, minHeight: 48, fontWeight: 850, fontFamily: "inherit" }
  return <section id="premium-checkout" style={{ background: "#E1F1E7", border: "1px solid #B7D1BF", borderRadius: 20, padding: 18, display: "grid", gap: 12 }}>
    <h2 style={{ margin: 0 }}>{copy("Souscrire à Premium", "Pran Premium")}</h2>
    {!user?.id && <p>{copy("Connectez-vous avant de souscrire.", "Konekt aou avan pran abonnman.")}</p>}
    {offers.filter(o => ["mensuel", "annuel"].includes(o.basePlan) && o.phases?.length === 1).map(o =>
      <div key={o.basePlan} style={{ background: "#F5FAF6", borderRadius: 12, padding: 12, display: "grid", gap: 8 }}>
        <strong>{o.basePlan === "mensuel" ? copy("Abonnement mensuel", "Chak mwa") : copy("Abonnement annuel", "Chak ané")}</strong>
        <span>{o.phases[0].price} / {o.basePlan === "mensuel" ? copy("mois", "mwa") : copy("an", "ané")}</span>
        <button type="button" disabled={busy || !user?.id} style={buttonStyle} onClick={() => act(() => startPlayPurchase(o.basePlan), true)}>{copy("Souscrire avec Google Play", "Pran Premium ek Google Play")}</button>
      </div>
    )}
    <button type="button" disabled={busy || !user?.id} style={buttonStyle} onClick={() => act(restorePlayPurchases)}>{copy("Restaurer mes achats", "Restaure mon bann achats")}</button>
    <p style={{ margin: 0 }}>{copy("Renouvellement automatique. Annulation possible dans Google Play.", "Renouvèlman otomatik. Ou pé arèt dann Google Play.")}</p>
    {message && <p role="status">{message}</p>}
    <button type="button" style={buttonStyle} onClick={() => window.location.reload()}>{copy("Actualiser ma formule", "Aktualiz mon formule")}</button>
  </section>
}
