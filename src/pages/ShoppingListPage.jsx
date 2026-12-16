import { useEffect, useMemo, useRef, useState } from "react"
import { ChevronRight, Copy, ExternalLink, Mail, MessageCircle, Minus, Pencil, Plus, Send, Share2, ShoppingCart, Tag, Trash2 } from "lucide-react"
import { listShoppingItems } from "../features/shopping/services/shoppingEngine"
import { supabase } from "../services/supabase"
import { createAppSectionTarget } from "../services/appSectionNavigation"
import { loadActiveRetailPromotions, resolveRetailPromotionDestination } from "../services/retail/retailPromotionService"
import {
  loadPublishedRetailObservedPriceOffers,
  loadPublishedRetailObservedPrices,
} from "../services/retail/retailObservedPriceService"
import {
  buildShoppingListItemFromSuggestion,
  buildShoppingListShareText,
  estimateShoppingList,
  getShoppingAutocompleteSuggestions,
  getFrequentShoppingProducts,
  getSmartPromotionPriceReference,
  isRetailPromotionUsableForSmartShopping,
} from "../services/shoppingList/shoppingListEngine"
import {
  buildShoppingPromotionDiagnostics,
  buildShoppingBasketSnapshotItems,
  enrichShoppingBasketWithPromotions,
  resolveActiveRetailPromotionIdentity,
} from "../services/shoppingList/shoppingPromotionEnrichment"
import {
  listShoppingListSnapshots,
  markShoppingListSnapshotDeleted,
  saveShoppingListSnapshot,
  updateShoppingListSnapshot,
} from "../services/shoppingList/shoppingListSnapshots"
import { MANUAL_SAVE_METHOD, createShoppingSnapshotAutosave, readPendingShoppingSnapshot, writePendingShoppingSnapshot } from "../services/shoppingList/shoppingListSnapshotModel"
import { buildMultiRetailBasketOptimization } from "../services/shoppingList/shoppingBasketOptimizer"
import { formatSharedPriceRetailer } from "../services/shoppingList/sharedPricePresentation"
import { loadSharedShoppingCatalog, loadSharedShoppingPrices, searchSharedShoppingAliases } from "../services/shoppingList/sharedCatalogLoader"
import { getDatedShoppingListPrice } from "../services/shoppingList/shoppingDatedPriceDisplay"
import { filterShoppingIntentSuggestions, getShoppingCatalogSuggestionScore, hasUsefulShoppingQuery, normalizeShoppingSearchText, rankShoppingSuggestionGroups } from "../services/shoppingList/shoppingQueryRelevance"
import { loadShoppingListDraft, saveShoppingListDraft } from "../services/shoppingList/shoppingListDraft"
import {
  findExactShoppingListDuplicate,
  getShoppingListQuantity,
} from "../services/shoppingList/shoppingListItemModel"
import { formatMontant } from "../utils/format"
import { createColorAliases } from "../styles/designSystem"
import { languages } from "../i18n"

const COLORS = createColorAliases({ danger: () => COLORS.red })
const card = extra => ({ background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 22, padding: 18, boxShadow: COLORS.shadow, ...extra })

function daysUntil(dateValue) {
  const time = new Date(dateValue).getTime()
  if (!time) return 0
  return Math.max(0, Math.ceil((time - Date.now()) / 86400000))
}

function formatSmartPrice(value, unitLabel = "") {
  const formatted = formatMontant(value)
  if (unitLabel === "€/kg") return formatted.replace(/\s*€$/, " €/kg")
  if (unitLabel === "€/l") return formatted.replace(/\s*€$/, " €/l")
  return formatted
}

const COPY = {
  fr: {
    snapshotTitle: "Liste de courses",
    smartLabel: "Liste intelligente",
    title: "Ma liste de courses",
    learningTitle: "Votre liste s’adaptera à vos habitudes.",
    learningText: "Quelques tickets alimentaires scannés vont nous aider à retrouver les produits que vous achetez habituellement.",
    moreDataTitle: "Vos habitudes prennent forme.",
    moreDataText: "Au fil de vos tickets, BudgetKazPeï affine ses suggestions et retrouve davantage de vos prix habituels.",
    estimate: "Estimation",
    basketRange: (min, max) => `Ce panier coûte généralement ${min} à ${max}.`,
    priceInfo: "Les prix de vos tickets passent en priorité. BudgetKazPeï peut aussi utiliser des prix récemment vérifiés en magasin.",
    mixedBasketInfo: "Estimation basée sur vos derniers prix connus et les promos fiables actuellement repérées.",
    mixedPriceInfo: "Les produits sans prix habituel ni promo fiable restent à estimer.",
    learningCardTitle: "Vos Courses intelligentes s'améliorent avec le temps",
    learningCardText: "Plus vous scannez de tickets alimentaires, plus votre liste s’adapte à vos habitudes et plus l’estimation de vos prochaines courses s’affine.",
    scan: "Scanner",
    addPlaceholder: "Ajouter : pain, lait, beurre...",
    add: "Ajouter",
    share: "Partager",
    habitualSuggestions: "Mes produits habituels",
    currentPromotionSuggestions: "Promos actuelles",
    observedPriceSuggestions: "Prix observés",
    lastKnownPrice: amount => `Dernier prix connu : ${amount}`,
    observedLinePrice: retailer => retailer ? `Prix observé chez ${retailer}` : "Prix observé retail",
    promotionSuggestion: "Promo actuelle",
    noProduct: "Aucun produit trouvé. Appuyez sur Ajouter pour créer ce produit.",
    empty: "Ajoute un produit pour commencer.",
    priceMissing: "prix à estimer",
    historicalBudget: "Budget habituel estimé",
    reliablePromotions: "Promos fiables repérées",
    optimizedBudget: "Budget optimisé estimé",
    optimizedInfo: "Calculé uniquement avec les offres dont le produit et le format correspondent de façon fiable.",
    multiRetailTitle: "Panier optimisé multi-enseignes",
    multiRetailCoverage: (covered, total) => `${covered}/${total} produit(s) avec une offre retail fiable`,
    multiRetailSaving: amount => `Écart potentiel : ${amount}`,
    multiRetailNoSaving: "Les meilleurs prix repérés sont déjà intégrés à votre estimation.",
    multiRetailSplit: "Ce total peut répartir les achats entre plusieurs enseignes.",
    multiRetailFallback: count => `${count} produit(s) restent basés sur votre estimation actuelle faute d'offre retail plus avantageuse.`,
    retailerItems: count => `${count} article(s)`,
    currentPromotion: "Promo actuelle repérée",
    usualPriceLearning: "Prix habituel à apprendre",
    nearbyOffer: "Offre proche trouvée",
    verifyOffer: "Vérifiez le produit et le format avant d'en tenir compte.",
    potentialSaving: amount => `Économie potentielle : ${amount}`,
    seeDeal: "Voir le bon plan",
    seeOffer: "Voir l’offre",
    seeCatalog: "Voir le catalogue",
    savedLists: "Mes listes sauvegardées",
    savedListsText: "Les listes partagées ou copiées restent disponibles 7 jours.",
    noSavedLists: "Aucune liste sauvegardée pour le moment.",
    expiresIn: days => `expire dans ${days} jour(s)`,
    products: count => `${count} produit(s)`,
    missingPrices: count => `${count} prix à estimer`,
    incompleteEstimate: count => `${count} produit(s) sans prix : ce montant n'est pas le coût complet du panier.`,
    knownSubtotal: "Sous-total connu",
    multiRetailKnownSubtotal: "Sous-total connu optimisé",
    compareDetails: "Voir la répartition par enseigne",
    showMoreSuggestions: count => `Voir ${count} résultat(s) de plus`,
    showFewerSuggestions: "Réduire les résultats",
    removeItem: name => `Supprimer ${name}`,
    decreaseQuantity: name => `Réduire la quantité de ${name}`,
    increaseQuantity: name => `Augmenter la quantité de ${name}`,
    quantity: count => `Quantité ${count}`,
    duplicateTitle: name => `${name} est déjà dans la liste.`,
    duplicateText: "Voulez-vous augmenter sa quantité ?",
    increaseDuplicate: "Augmenter la quantité",
    cancelDuplicate: "Annuler",
    view: "Voir",
    delete: "Supprimer",
    deleting: "Suppression…",
    deleteConfirm: "Supprimer cette liste sauvegardée ?",
    deleted: "Liste supprimée.",
    deleteError: "Impossible de supprimer cette liste.",
    shareTitle: "Partager la liste",
    copy: "Copier",
    close: "Fermer",
    addBeforeShare: "Ajoutez au moins un produit avant de partager la liste.",
    unknownPricesConfirm: count => `${count} produit(s) n'ont pas encore de prix connu. Partager quand même ?`,
    sharedNative: "Liste partagée et sauvegardée pendant 7 jours.",
    copied: "Liste copiée et sauvegardée pendant 7 jours.",
    emailReady: "Email préparé. La liste est sauvegardée pendant 7 jours.",
    smsReady: "SMS préparé. La liste est sauvegardée pendant 7 jours.",
    whatsappReady: "WhatsApp ouvert. La liste est sauvegardée pendant 7 jours.",
  },
  kreol: {
    snapshotTitle: "Lis courses",
    smartLabel: "Lis intelligente",
    title: "Ma lis courses",
    learningTitle: "Out list va adapte à out labitid.",
    learningText: "Dé-trwa tikés manzé scannés va aide anou retrouve bann produits ou aste d'habitude.",
    moreDataTitle: "Nou i commence mié koné out labitid.",
    moreDataText: "Au fil out tikés, BudgetKazPeï i affine bann suggestions ek retrouve plis out pri habituels.",
    estimate: "Estimasyon",
    basketRange: (min, max) => `Sa panié-la i kout généralement ${min} à ${max}.`,
    priceInfo: "Bann pri out tikés i passe dabor. BudgetKazPeï pé osi servi bann pri vérifiés récemment dann magasin.",
    mixedBasketInfo: "Estimasyon i sèvi out derniers prix connus ek bann promo fiables nou la trouvé.",
    mixedPriceInfo: "Bann produits san prix habituel ni promo fiable i reste pou estimer.",
    learningCardTitle: "Out Courses intelligentes i améliore ek le temps",
    learningCardText: "Plis ou scanne bann tikés manzé, plis out list i adapte à out labitid ek estimation out prochaines courses i affine.",
    scan: "Scanner",
    addPlaceholder: "Azout : pain, lait, beurre...",
    add: "Azouté",
    share: "Partaze",
    habitualSuggestions: "Mes produits habituels",
    currentPromotionSuggestions: "Bann promo actuelles",
    observedPriceSuggestions: "Bann prix observés",
    lastKnownPrice: amount => `Dernier prix connu : ${amount}`,
    observedLinePrice: retailer => retailer ? `Prix observé kot ${retailer}` : "Prix observé retail",
    promotionSuggestion: "Promo actuelle",
    noProduct: "Nana poin produit trouvé. Appuie su Azouté pou créer produit-la.",
    empty: "Azout in produit pou komansé.",
    priceMissing: "prix pou estimer",
    historicalBudget: "Bidjé habituel estimé",
    reliablePromotions: "Bann promo fiables trouvées",
    optimizedBudget: "Bidjé courses optimisé estimé",
    optimizedInfo: "Kalkilé sèlman ek bann offres kot produit ek format lé reconnèt de fason fiable.",
    multiRetailTitle: "Panié optimisé plusieurs enseignes",
    multiRetailCoverage: (covered, total) => `${covered}/${total} produit(s) ek in offre retail fiable`,
    multiRetailSaving: amount => `Écart possible : ${amount}`,
    multiRetailNoSaving: "Bann meilleurs prix trouvés lé déjà dan out estimasyon.",
    multiRetailSplit: "Sa total-la pé réparti bann achats entre plusieurs enseignes.",
    multiRetailFallback: count => `${count} produit(s) i reste su out estimasyon actuelle faute d'offre retail pli intéressante.`,
    retailerItems: count => `${count} article(s)`,
    currentPromotion: "Promo actuelle trouvée",
    usualPriceLearning: "Prix habituel pou aprann",
    nearbyOffer: "In offre proche lé trouvée",
    verifyOffer: "Vérifie produit-la ek son format avan pran li en compte.",
    potentialSaving: amount => `Lékonomi possible : ${amount}`,
    seeDeal: "Voir le bon plan",
    seeOffer: "Voir l’offre",
    seeCatalog: "Voir le catalogue",
    savedLists: "Mes lis sauvegardées",
    savedListsText: "Bann lis partagées ou copiées i reste disponible 7 jours.",
    noSavedLists: "Nana poin lis sauvegardée pou linstan.",
    expiresIn: days => `expire dan ${days} jour(s)`,
    products: count => `${count} produit(s)`,
    missingPrices: count => `${count} prix pou estimer`,
    incompleteEstimate: count => `${count} produit(s) san prix : montant-la lé pa coût complet panié-la.`,
    knownSubtotal: "Sous-total connu",
    multiRetailKnownSubtotal: "Sous-total connu optimisé",
    compareDetails: "Gad répartition par enseigne",
    showMoreSuggestions: count => `Gad ${count} résultat(s) an plis`,
    showFewerSuggestions: "Rédui bann résultats",
    removeItem: name => `Supprim ${name}`,
    decreaseQuantity: name => `Diminu quantité ${name}`,
    increaseQuantity: name => `Ogmant quantité ${name}`,
    quantity: count => `Quantité ${count}`,
    duplicateTitle: name => `${name} lé déjà dan la lis.`,
    duplicateText: "Ou vé ogmant son quantité ?",
    increaseDuplicate: "Ogmant quantité",
    cancelDuplicate: "Anilé",
    view: "Voir",
    delete: "Supprimé",
    deleting: "Suppression…",
    deleteConfirm: "Supprim sa lis sauvegardée-la ?",
    deleted: "Lis-la lé supprimée.",
    deleteError: "Nou la pa réussi supprim sa lis-la.",
    shareTitle: "Partaz la lis",
    copy: "Copie",
    close: "Fèrmé",
    addBeforeShare: "Azout au moins in produit avan partaz la lis.",
    unknownPricesConfirm: count => `${count} produit(s) na poin prix connu encore. Partaz kan même ?`,
    sharedNative: "Lis partagée ek sauvegardée pendant 7 jours.",
    copied: "Lis copiée ek sauvegardée pendant 7 jours.",
    emailReady: "Email préparé. La lis lé sauvegardée pendant 7 jours.",
    smsReady: "SMS préparé. La lis lé sauvegardée pendant 7 jours.",
    whatsappReady: "WhatsApp ouvert. La lis lé sauvegardée pendant 7 jours.",
  },
}

function isKreolLanguage(language) {
  return ["cr", "kreol", "kr"].includes(String(language || "").toLowerCase())
}

function snapshotTitle(txt) {
  return `${txt.snapshotTitle} - ${new Date().toLocaleDateString("fr-FR")}`
}

function AutocompleteSuggestion({ suggestion, txt, onSelect }) {
  const promotion = suggestion.activePromotion || suggestion.promotion
  const lastPrice = Number(suggestion.lastPrice || 0)
  const promoPrice = Number(suggestion.promoPrice || 0)
  const observedPrice = Number(suggestion.observedPrice || 0)
  const packagePrice = Number(suggestion.packPrice || 0)
  const retailer = String(promotion?.retailerName || suggestion.retailerName || "").trim()
  const observedDate = suggestion.observedAt && !Number.isNaN(new Date(suggestion.observedAt).getTime())
    ? new Date(suggestion.observedAt).toLocaleDateString("fr-FR")
    : null
  const price = promoPrice > 0
    ? formatSmartPrice(promoPrice, suggestion.promoPriceUnitLabel)
    : suggestion.source === "history" && lastPrice > 0
      ? formatSmartPrice(lastPrice, suggestion.priceUnitLabel)
      : packagePrice > 0
        ? formatMontant(packagePrice)
        : observedPrice > 0
          ? formatSmartPrice(observedPrice, suggestion.observedPriceUnitLabel)
          : null
  const unitPrice = !promotion && observedPrice > 0 && packagePrice > 0
    ? formatSmartPrice(observedPrice, suggestion.observedPriceUnitLabel)
    : null
  const details = [
    retailer,
    observedDate ? `Prix relevé le ${observedDate}` : "",
  ].filter(Boolean).join(" · ")

  return (
    <button
      data-shopping-suggestion-source={suggestion.source}
      className="bkp-shopping-suggestion-row"
      type="button"
      onClick={onSelect}
      aria-label={`Ajouter ${suggestion.label}${price ? `, ${price}` : ""}`}
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) auto",
        alignItems: "center",
        gap: 10,
        width: "100%",
        minHeight: 52,
        padding: "9px 12px",
        border: "none",
        borderBottom: `1px solid ${COLORS.borderSubtle}`,
        borderRadius: 0,
        background: "transparent",
        color: COLORS.text,
        textAlign: "left",
        cursor: "pointer",
        boxShadow: "none",
      }}
    >
      <span style={{ display: "grid", gap: 3, minWidth: 0 }}>
        <span style={{ fontSize: 13, fontWeight: 750, overflowWrap: "anywhere", lineHeight: 1.3 }}>{suggestion.label}</span>
        {details && <span style={{ color: COLORS.muted, fontSize: 12, lineHeight: 1.4 }}>{details}</span>}
        {promotion && <span style={{ color: COLORS.green, fontSize: 11 }}>{txt.promotionSuggestion}</span>}
      </span>
      <span style={{ display: "grid", gap: 3, justifyItems: "end", maxWidth: 110, textAlign: "right" }}>
        <span style={{ fontWeight: price ? 800 : 600, fontSize: price ? 13 : 11, color: price ? COLORS.green : COLORS.muted, whiteSpace: "nowrap" }}>
          {price || "À relever"}
        </span>
        {unitPrice && <span style={{ color: COLORS.muted, fontSize: 12, overflowWrap: "anywhere" }}>{unitPrice}</span>}
      </span>
    </button>
  )
}

export default function ShoppingListPage({ user, isMobile = false, onOpenReceipts, onNavigate, language = "fr", standalone = false }) {
  const locale = isKreolLanguage(language) ? "cr" : "fr"
  const txt = useMemo(
    () => ({ ...(locale === "cr" ? COPY.kreol : COPY.fr), ...languages[locale].shoppingList }),
    [locale],
  )
  const [shoppingItems, setShoppingItems] = useState([])
  const [sharedCatalog, setSharedCatalog] = useState([])
  const [aliasLookup, setAliasLookup] = useState({ query: "", rows: [] })
  const [sharedUnitPrices, setSharedUnitPrices] = useState([])
  const [retailPromotions, setRetailPromotions] = useState([])
  const [retailObservedPrices, setRetailObservedPrices] = useState([])
  const [retailObservedOffers, setRetailObservedOffers] = useState([])
  const [items, setItems] = useState(() => loadShoppingListDraft({ userId: user?.id }))
  const [query, setQuery] = useState("")
  const [skippedFrequentProductKeys, setSkippedFrequentProductKeys] = useState(() => new Set())
  useEffect(() => {
    setSkippedFrequentProductKeys(new Set())
  }, [user?.id])
  const searchInputRef = useRef(null)
  const [searchFocused, setSearchFocused] = useState(false)
  const [snapshots, setSnapshots] = useState([])
  const [editingSnapshot, setEditingSnapshot] = useState(null)
  const [editingSnapshotOriginal, setEditingSnapshotOriginal] = useState("")
  const [autoSaveState, setAutoSaveState] = useState("saved")
  const autoSaveRef = useRef(null)
  const lastQueuedSignatureRef = useRef("")
  const preEditItemsRef = useRef(null)
  const savedListsRef = useRef(null)
  const [hiddenSnapshotIds, setHiddenSnapshotIds] = useState(() => new Set())
  const [shareModal, setShareModal] = useState(null)
  const [previewSnapshot, setPreviewSnapshot] = useState(null)
  const [notice, setNotice] = useState(null)
  const [showAllSuggestions, setShowAllSuggestions] = useState(false)
  const [duplicateCandidate, setDuplicateCandidate] = useState(null)
  const [snapshotsReady, setSnapshotsReady] = useState(false)
  const [draftError, setDraftError] = useState(false)
  const [deletingSnapshotIds, setDeletingSnapshotIds] = useState(() => new Set())
  const snapshotRequestVersionRef = useRef(0)
  const deletedSnapshotIdsRef = useRef(new Set())

  useEffect(() => {
    if (!editingSnapshot) saveShoppingListDraft({ userId: user?.id, items })
  }, [items, user?.id, editingSnapshot])
  const deleteInFlightRef = useRef(new Set())

  useEffect(() => {
    let ignore = false
    listShoppingItems({ userId: user?.id, includeProductIdentity: true })
      .then(rows => !ignore && setShoppingItems(rows || []))
      .catch(error => {
        if (import.meta.env.DEV) console.warn("[Shopping promotions] historical load failed", error?.code || "unknown")
        if (!ignore) setShoppingItems([])
      })
    return () => { ignore = true }
  }, [user?.id])

  useEffect(() => {
    let ignore = false
    loadSharedShoppingCatalog({ client: supabase })
      .then(data => { if (!ignore) setSharedCatalog(data || []) })
      .catch(() => { if (!ignore) setSharedCatalog([]) })
    return () => { ignore = true }
  }, [])


  // Look up searchable catalog synonyms without downloading private OCR labels.
  useEffect(() => {
    let cancelled = false
    if (!hasUsefulShoppingQuery(query)) {
      setAliasLookup({ query: "", rows: [] })
      return () => { cancelled = true }
    }
    const timer = setTimeout(() => {
      searchSharedShoppingAliases({ client: supabase, query })
        .then(rows => { if (!cancelled) setAliasLookup({ query, rows }) })
        .catch(() => { if (!cancelled) setAliasLookup({ query, rows: [] }) })
    }, 180)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [query])

  useEffect(() => {
    let ignore = false
    loadSharedShoppingPrices({ client: supabase })
      .then(data => { if (!ignore) setSharedUnitPrices(data || []) })
      .catch(() => { if (!ignore) setSharedUnitPrices([]) })
    return () => { ignore = true }
  }, [])

  useEffect(() => {
    let ignore = false
    loadActiveRetailPromotions({ client: supabase })
      .then(rows => !ignore && setRetailPromotions(rows || []))
      .catch(error => {
        if (import.meta.env.DEV) console.warn("[Shopping promotions] active promotions load failed", error?.code || "unknown")
        if (!ignore) setRetailPromotions([])
      })
    return () => { ignore = true }
  }, [])

  useEffect(() => {
    let ignore = false
    loadPublishedRetailObservedPrices({ client: supabase })
      .then(rows => !ignore && setRetailObservedPrices(rows || []))
      .catch(error => {
        if (import.meta.env.DEV) console.warn("[Shopping retail] observed prices load failed", error?.code || "unknown")
        if (!ignore) setRetailObservedPrices([])
      })
    return () => { ignore = true }
  }, [])

  useEffect(() => {
    let ignore = false
    loadPublishedRetailObservedPriceOffers({ client: supabase })
      .then(rows => !ignore && setRetailObservedOffers(rows || []))
      .catch(error => {
        if (import.meta.env.DEV) console.warn("[Shopping retail] multi-retailer prices load failed", error?.code || "unknown")
        if (!ignore) setRetailObservedOffers([])
      })
    return () => { ignore = true }
  }, [])

  useEffect(() => {
    let ignore = false
    setSnapshotsReady(false)
    deletedSnapshotIdsRef.current.clear()
    const requestVersion = ++snapshotRequestVersionRef.current
    listShoppingListSnapshots({ userId: user?.id })
      .then(rows => {
        if (!ignore && requestVersion === snapshotRequestVersionRef.current) {
          setSnapshots((rows || []).filter(row => !deletedSnapshotIdsRef.current.has(row.id)))
          setSnapshotsReady(true)
        }
      })
      .catch(() => {
        if (!ignore && requestVersion === snapshotRequestVersionRef.current) { setSnapshots([]); setSnapshotsReady(true) }
      })
    return () => {
      ignore = true
      if (requestVersion === snapshotRequestVersionRef.current) snapshotRequestVersionRef.current += 1
    }
  }, [user?.id])

  const historicalEstimate = useMemo(() => {
    const result = estimateShoppingList(items, shoppingItems, retailObservedPrices)
    // The shopping-list budget uses the actual package price, never the €/kg or €/L
    // comparison price. Match the full package identity (not a generic "lait").
    const key = value => String(value || "").replace(/œ/g, "oe").replace(/Œ/g, "Oe").normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "")
    // Older verified prices are useful to display with their date, but they
    // must not silently become current basket estimates.
    const publishedPrices = new Map()
    const freshnessCutoff = Date.now() - 90 * 24 * 60 * 60 * 1000
    // Prices are sorted newest first by loadSharedShoppingPrices. Preserve the
    // latest verified observation for display regardless of age.
    for (const price of sharedUnitPrices) {
      if (price.product_id && Number(price.price) > 0 && !publishedPrices.has(price.product_id)) {
        publishedPrices.set(price.product_id, price)
      }
    }
    const byName = new Map(sharedCatalog.map(product => [key(product.display_name), product.id]))
    const catalogById = new Map(sharedCatalog.map(product => [product.id, product]))
    const rows = result.items.map(item => {
      if (Number(item.estimatedLineCost) > 0) return item
      // A user-selected published price belongs to the exact selected product.
      // Retain it as a dated reference even when older than 90 days.
      const selectedPrice = Number(item.selected_pack_price || 0)
      const selectedAt = item.selected_price_observed_at
      const selectedDate = selectedAt ? new Date(selectedAt).getTime() : NaN
      const selectedReference = selectedPrice > 0 && Number.isFinite(selectedDate) && selectedDate <= Date.now()
      const isSelectedRecent = selectedReference && selectedDate >= freshnessCutoff
      if (selectedReference && !isSelectedRecent) {
        return {
          ...item,
          datedReferencePrice: Number((selectedPrice * getShoppingListQuantity(item)).toFixed(2)),
          datedReferenceAt: selectedAt,
          datedReferenceRetailer: item.selected_price_retailer || "",
        }
      }
      if (isSelectedRecent) {
        const linePrice = Number((selectedPrice * getShoppingListQuantity(item)).toFixed(2))
        return {
          ...item,
          estimatedUnitPrice: selectedPrice,
          estimatedLineCost: linePrice,
          estimatedPrice: linePrice,
          retailObservedUnitPrice: selectedPrice,
          retailObservedPrice: linePrice,
          retailObservedAt: selectedAt,
          retailObservedRetailerName: item.selected_price_retailer || "",
          priceSource: "retail_observed",
          estimatedPriceSource: "retail_observed",
          priceLabel: `Prix relevé le ${new Date(selectedAt).toLocaleDateString("fr-FR")}`,
          priceUnitLabel: "",
        }
      }
      // Saved lists and drafts created before prices were carried over still
      // need to display the dated catalogue reference for the exact product.
      const exactNameId = byName.get(key(item.name))
      const storedId = item.shopping_product_id || item.shoppingProductId
      const storedProduct = storedId && catalogById.get(storedId)
      const productId = exactNameId ||
        (storedProduct && key(storedProduct.display_name) === key(item.name) ? storedId : null)
      const price = productId ? publishedPrices.get(productId) : null
      if (!price) return item
      const observedAt = new Date(price.observed_at).getTime()
      if (!Number.isFinite(observedAt) || observedAt > Date.now()) return item
      if (observedAt < freshnessCutoff) {
        return {
          ...item,
          datedReferencePrice: Number((Number(price.price) * getShoppingListQuantity(item)).toFixed(2)),
          datedReferenceAt: price.observed_at,
          datedReferenceRetailer: formatSharedPriceRetailer(price),
        }
      }
      const packagePrice = Number(price.price)
      const count = getShoppingListQuantity(item)
      const linePrice = Number((packagePrice * count).toFixed(2))
      return {
        ...item,
        estimatedUnitPrice: packagePrice,
        estimatedLineCost: linePrice,
        estimatedPrice: linePrice,
        retailObservedUnitPrice: packagePrice,
        retailObservedPrice: linePrice,
        retailObservedAt: price.observed_at,
        retailObservedRetailerName: formatSharedPriceRetailer(price),
        priceSource: "retail_observed",
        estimatedPriceSource: "retail_observed",
        priceLabel: price.observed_at ? `Prix relevé le ${new Date(price.observed_at).toLocaleDateString("fr-FR")}` : "Prix observé",
        priceUnitLabel: "",
        comparisonUnitPrice: Number(price.unit_price) || null,
        comparisonUnitLabel: price.unit_label || "",
      }
    })
    const total = rows.reduce((sum, row) => sum + (Number(row.estimatedLineCost) || 0), 0)
    return {
      ...result, items: rows, total, min: total * 0.92, max: total * 1.08,
      missingPriceCount: rows.filter(row => !(Number(row.estimatedLineCost) > 0)).length,
    }
  }, [items, shoppingItems, retailObservedPrices, sharedCatalog, sharedUnitPrices])
  const smartRetailPromotions = useMemo(
    () => retailPromotions
      .filter(isRetailPromotionUsableForSmartShopping)
      .map(promotion => {
        const reference = getSmartPromotionPriceReference(promotion)
        return {
          ...promotion,
          rawPromoPrice: promotion.promoPrice,
          promoPrice: reference?.value ?? promotion.promoPrice,
          smartPriceValue: reference?.value ?? null,
          smartPriceUnitLabel: reference?.unitLabel || "",
        }
      }),
    [retailPromotions],
  )
  const estimate = useMemo(
    () => enrichShoppingBasketWithPromotions({ estimate: historicalEstimate, promotions: smartRetailPromotions }),
    [historicalEstimate, smartRetailPromotions],
  )
  const allSuggestions = useMemo(() => {
    const result = hasUsefulShoppingQuery(query)
      ? getShoppingAutocompleteSuggestions(query, shoppingItems, retailPromotions, retailObservedPrices)
      : { historical: [], observed: [], retail: [] }
    const normalize = value => String(value || "").replace(/œ/g, "oe").replace(/Œ/g, "Oe").normalize("NFD").replace(/[^\x00-\x7F]/g, char => ({ "é":"e", "è":"e", "ê":"e", "à":"a", "ù":"u", "ç":"c", "ô":"o", "î":"i" }[char] || char)).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
    const prices = new Map()
    for (const price of sharedUnitPrices) {
      if (price.product_id && !prices.has(price.product_id)) prices.set(price.product_id, price)
    }
    const catalogByName = new Map(sharedCatalog.map(product => [normalize(product.display_name), product]))
    return {
      ...result,
      historical: filterShoppingIntentSuggestions(result.historical, query).map(suggestion => {
        const catalogProduct = catalogByName.get(normalize(suggestion.label))
        const price = catalogProduct && prices.get(catalogProduct.id)
        if (!price || !(Number(price.price) > 0)) return suggestion
        // Keep personal history first, but enrich a matching product with the
        // published pack price instead of hiding that price in the catalog.
        return {
          ...suggestion,
          shoppingProductId: catalogProduct.id,
          packPrice: price.price,
          observedPrice: price.unit_label === "€/kg" || price.unit_label === "€/l" ? price.unit_price : null,
          observedPriceUnitLabel: price.unit_label === "€/kg" || price.unit_label === "€/l" ? price.unit_label : "",
          observedAt: price.observed_at,
          retailerName: formatSharedPriceRetailer(price),
        }
      }),
      observed: filterShoppingIntentSuggestions(result.observed, query),
      retail: filterShoppingIntentSuggestions(result.retail, query),
    }
  }, [query, shoppingItems, retailPromotions, retailObservedPrices, sharedCatalog, sharedUnitPrices])
  const catalogSuggestions = useMemo(() => {
    const normalize = value => String(value || "").replace(/œ/g, "oe").replace(/Œ/g, "Oe").normalize("NFD").replace(/[^\x00-\x7F]/g, char => ({ "é":"e", "è":"e", "ê":"e", "à":"a", "ù":"u", "ç":"c", "ô":"o", "î":"i" }[char] || char)).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
    const terms = normalizeShoppingSearchText(query).split(" ").filter(Boolean)
    if (!hasUsefulShoppingQuery(query) || !terms.length) return []
    const aliasScores = new Map(aliasLookup.query === query
      ? (aliasLookup.rows || []).map(row => [row.product_id, Number(row.match_score) || 0])
      : [])
    const history = new Set(allSuggestions.historical.map(row => normalize(row.label)))
    const priorLists = [...items, ...snapshots.flatMap(snapshot => Array.isArray(snapshot.items) ? snapshot.items : [])]
    const listed = new Set(priorLists.map(row => normalize(row.name || row.product_name || row.label)))
    const latestPrices = new Map()
    for (const price of sharedUnitPrices) {
      if (price.product_id && !latestPrices.has(price.product_id)) latestPrices.set(price.product_id, price)
    }
    return filterShoppingIntentSuggestions(sharedCatalog, query)
      .filter(row => {
        const name = normalize(row.display_name)
        const searchableName = normalizeShoppingSearchText(row.display_name)
        return !history.has(name) && (terms.every(term => searchableName.includes(term)) || aliasScores.has(row.id))
      })
      .map(row => {
        const label = row.display_name
        const norm = normalize(label)
        const used = listed.has(norm)
        const sharedPrice = latestPrices.get(row.id)
        const aliasMatchScore = aliasScores.get(row.id) || 0
        return { key: "catalog:" + row.id, source: "catalog", label, normalizedName: row.normalized_name,
          shoppingProductId: row.id, brand: row.brand, packageFormat: row.size_label,
          observedPrice: ["€/kg", "€/l"].includes(sharedPrice?.unit_label) ? sharedPrice?.unit_price : null,
          observedPriceUnitLabel: ["€/kg", "€/l"].includes(sharedPrice?.unit_label) ? sharedPrice?.unit_label : "",
          packPrice: sharedPrice?.price ?? null,
          observedAt: sharedPrice?.observed_at || null,
          retailerName: sharedPrice ? formatSharedPriceRetailer(sharedPrice) : "",
          category: row.category, subcategory: row.subcategory, aliasMatchScore,
          rank: (used ? 100 : 0) + Math.max(getShoppingCatalogSuggestionScore(label, query), aliasMatchScore) + (Number(sharedPrice?.price) > 0 ? 25 : 0) }
      })
      .sort((left, right) => right.rank - left.rank || left.label.localeCompare(right.label, "fr"))
      .filter((row, index, rows) => rows.findIndex(other => normalize(other.label) === normalize(row.label)) === index)
      .slice(0, 12)
  }, [query, sharedCatalog, sharedUnitPrices, allSuggestions.historical, items, snapshots, aliasLookup])
  // Suggestions from tickets, catalogue and retail may describe the same article.
  // Keep the first (priority: personal history, observed prices, promotions, catalogue)
  // without combining distinct brands, formats or product names.
  const uniqueSuggestions = useMemo(() => {
    const normalize = value => String(value || "").replace(/œ/g, "oe").replace(/Œ/g, "Oe").normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
    const seen = new Set()
    const output = {}
    for (const [group, rows] of Object.entries({ historical: allSuggestions.historical, observed: allSuggestions.observed, retail: allSuggestions.retail, catalog: catalogSuggestions })) {
      output[group] = rows.filter(row => {
        const key = normalize(row.label)
        if (!key || seen.has(key)) return false
        seen.add(key)
        return true
      })
    }
    return output
  }, [allSuggestions, catalogSuggestions])
  const suggestionCount = Object.values(uniqueSuggestions).reduce((total, rows) => total + rows.length, 0)
  // Select the four most relevant products across all sources; the origin
  // (history, observed prices or shared catalogue) is only a tie-breaker.
  const suggestions = useMemo(
    () => rankShoppingSuggestionGroups(uniqueSuggestions, query, { showAll: showAllSuggestions, limit: 4 }),
    [uniqueSuggestions, query, showAllSuggestions],
  )
  const frequentProducts = useMemo(
    () => getFrequentShoppingProducts(items, shoppingItems, smartRetailPromotions, resolveActiveRetailPromotionIdentity),
    [items, shoppingItems, smartRetailPromotions],
  )
  const frequentSuggestion = frequentProducts.find(product => !product.inList && !skippedFrequentProductKeys.has(product.normalizedName)) || null
  const foodReceiptCount = useMemo(() => new Set((shoppingItems || []).map(item => item.receipt_id).filter(Boolean)).size, [shoppingItems])
  const learningReady = foodReceiptCount >= 3
  const multiRetailOptimization = useMemo(
    () => buildMultiRetailBasketOptimization({
      items: estimate.items,
      observedPrices: retailObservedOffers,
      promotions: smartRetailPromotions,
    }),
    [estimate.items, retailObservedOffers, smartRetailPromotions],
  )

  const currentListTitle = editingSnapshot?.title || snapshotTitle(txt)
  const shareText = useMemo(() => buildShoppingListShareText({ title: currentListTitle, estimate }), [estimate, currentListTitle])
  const hasQueryWithoutResult = query.trim().length > 0 &&
    suggestions.historical.length === 0 &&
    suggestions.observed.length === 0 &&
    suggestions.retail.length === 0 &&
    suggestions.catalog.length === 0
  const visibleSnapshots = snapshots.filter(snapshot => !hiddenSnapshotIds.has(snapshot.id) && snapshot.id !== editingSnapshot?.id)
  const editSignature = JSON.stringify(items)
  const editDirty = Boolean(editingSnapshot) && editSignature !== editingSnapshotOriginal

  useEffect(() => {
    if (!editingSnapshot || !autoSaveRef.current || lastQueuedSignatureRef.current === editSignature) return
    lastQueuedSignatureRef.current = editSignature
    autoSaveRef.current.enqueue({
      userId: user?.id, id: editingSnapshot.id,
      items: buildShoppingBasketSnapshotItems(estimate.items),
      draftItems: items,
      totalEstimated: estimate.total,
      missingPriceCount: estimate.missingPriceCount,
      totalItems: estimate.totalItems,
    }, editSignature)
  }, [editingSnapshot, editSignature, items, estimate, user?.id])

  useEffect(() => {
    const retry = () => { if (autoSaveRef.current?.hasPending()) autoSaveRef.current.retry() }
    window.addEventListener("online", retry)
    return () => window.removeEventListener("online", retry)
  }, [])

  useEffect(() => {
    if (!import.meta.env.DEV) return
    console.debug("[Shopping promotions]", buildShoppingPromotionDiagnostics({
      items: estimate.items,
      promotions: retailPromotions,
    }))
  }, [estimate, retailPromotions])

  function openPromotion(promotion) {
    if (!promotion) return
    const destination = resolveRetailPromotionDestination(promotion)
    if (destination.kind === "external_catalog" || destination.kind === "external_offer") {
      window.open(destination.url, "_blank", "noopener,noreferrer")
      return
    }
    if (!onNavigate) return
    // Mes bons plans is reserved for local venues and services. A price
    // without an official external link stays in Courses intelligentes.
    onNavigate(createAppSectionTarget("shopping", { shoppingTab: "savings" }))
  }

  function addItem(value) {
    const selectedItem = value && typeof value === "object"
      ? buildShoppingListItemFromSuggestion(value)
      : { name: String(value || query).trim() }
    if (!selectedItem.name) return
    const identifiedItem = resolveActiveRetailPromotionIdentity(selectedItem, smartRetailPromotions)
    const itemToAdd = { ...identifiedItem, list_quantity: 1 }
    const duplicate = findExactShoppingListDuplicate(items, itemToAdd)
    if (duplicate) {
      setDuplicateCandidate({ existingId: duplicate.id, name: duplicate.name })
      setQuery("")
      return
    }
    setItems(prev => [...prev, {
      ...itemToAdd,
      id: `${Date.now()}-${Math.random()}`,
      checked: false,
    }])
    setDuplicateCandidate(null)
    setQuery("")
  }

  function changeItemQuantity(id, delta) {
    setItems(prev => prev.map(item => item.id === id
      ? { ...item, list_quantity: Math.max(1, getShoppingListQuantity(item) + delta) }
      : item))
  }

  function acceptDuplicateQuantity() {
    if (!duplicateCandidate?.existingId) return
    changeItemQuantity(duplicateCandidate.existingId, 1)
    setDuplicateCandidate(null)
  }

  function removeItem(id) {
    setItems(prev => prev.filter(item => item.id !== id))
    setDuplicateCandidate(prev => prev?.existingId === id ? null : prev)
  }

  async function refreshSnapshots() {
    const requestVersion = ++snapshotRequestVersionRef.current
    try {
      const rows = await listShoppingListSnapshots({ userId: user?.id })
      if (requestVersion !== snapshotRequestVersionRef.current) return false
      setSnapshots((rows || []).filter(row => !deletedSnapshotIdsRef.current.has(row.id)))
      return true
    } catch (error) {
      if (import.meta.env.DEV) console.warn("[Shopping snapshots] refresh failed", error?.code || "unknown")
      return false
    }
  }

  function draftIdentity() {
    const key = "budgetkazpei:shopping-draft-id:" + user?.id
    let id
    try { id = window.localStorage.getItem(key) } catch {}
    if (!id) {
      id = globalThis.crypto.randomUUID()
      try { window.localStorage.setItem(key, id) } catch {}
    }
    return { id, key }
  }

  function openSnapshotEditor(snapshot, { fresh = false, draftKey = null, initialItems = null } = {}) {
    if (editingSnapshot || !Array.isArray(snapshot?.items)) return
    const restored = snapshot.items.map((item, index) => ({
      ...item,
      id: item.id || `saved-${snapshot.id}-${index}`,
      name: item.name || item.product_name || item.label || "",
      list_quantity: getShoppingListQuantity(item),
      checked: Boolean(item.checked),
    }))
    preEditItemsRef.current = fresh || initialItems ? [] : items
    const owner = user?.id
    const pending = readPendingShoppingSnapshot({ userId: owner, id: snapshot.id })
    const original = fresh ? "" : JSON.stringify(restored)
    let created = !fresh
    lastQueuedSignatureRef.current = original
    const queue = createShoppingSnapshotAutosave({
      persist: async payload => {
        if (created) return updateShoppingListSnapshot(payload)
        const saved = await saveShoppingListSnapshot({ ...payload, title: snapshot.title, shareMethod: MANUAL_SAVE_METHOD })
        if (saved) created = true
        return saved
      },
      onState: state => { if (autoSaveRef.current === queue) setAutoSaveState(state) },
      onPending: job => {
        writePendingShoppingSnapshot({ userId: owner, id: snapshot.id, items: job ? job.payload.draftItems : null })
        if (draftKey) {
          if (job) saveShoppingListDraft({ userId: owner, items: job.payload.draftItems })
          else {
            saveShoppingListDraft({ userId: owner, items: [] })
            try { window.localStorage.removeItem(draftKey) } catch {}
          }
        }
      },
      onSaved: (saved, signature) => {
        if (autoSaveRef.current !== queue) return
        setEditingSnapshotOriginal(signature)
        snapshotRequestVersionRef.current += 1
        setSnapshots(prev => [saved, ...prev.filter(row => row.id !== saved.id)])
      },
    })
    autoSaveRef.current = queue
    setAutoSaveState(fresh ? "saving" : "saved")
    setDraftError(false)
    if (!fresh && !initialItems) setSkippedFrequentProductKeys(new Set())
    setItems(pending || initialItems || restored)
    setEditingSnapshot(snapshot)
    setEditingSnapshotOriginal(original)
    if (!fresh && !initialItems) {
      setQuery("")
      setPreviewSnapshot(null)
      setNotice(null)
      window.scrollTo({ top: 0, behavior: "smooth" })
    }
  }

  function editSavedSnapshot(snapshot) {
    openSnapshotEditor(snapshot)
  }

  // A new list becomes an editable server snapshot as soon as its first item is added.
  // Keep the draft and stable UUID until the latest queued version is acknowledged.
  useEffect(() => {
    if (!user?.id || !snapshotsReady || editingSnapshot || !items.length || autoSaveRef.current) return
    try {
      const identity = draftIdentity()
      const sameIds = row => row.items?.length === items.length
        && items.every(item => item.id && row.items.some(saved => saved.id === item.id))
      const existing = snapshots.find(row => row.id === identity.id) || snapshots.find(sameIds)
      openSnapshotEditor(existing || { id: identity.id, title: snapshotTitle(txt), items: [] }, {
        fresh: !existing, draftKey: identity.key, initialItems: items,
      })
    } catch { setDraftError(true) }
  }, [items, editingSnapshot, snapshotsReady, snapshots, user?.id, txt])

  function finishSnapshotEdit({ restoreDraft = true } = {}) {
    if (restoreDraft && preEditItemsRef.current) setItems(preEditItemsRef.current)
    preEditItemsRef.current = null
    setSkippedFrequentProductKeys(new Set())
    setEditingSnapshot(null)
    setEditingSnapshotOriginal("")
    autoSaveRef.current = null
    lastQueuedSignatureRef.current = ""
    setAutoSaveState("saved")
    setDuplicateCandidate(null)
    setQuery("")
    window.requestAnimationFrame(() => {
      savedListsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    })
  }

  function requestFinishSnapshotEdit() {
    if (!editingSnapshot || editDirty || autoSaveRef.current?.hasPending() || autoSaveState !== "saved") return
    finishSnapshotEdit()
  }

  async function startShare() {
    if (estimate.items.length === 0) {
      setNotice({ message: txt.addBeforeShare, kind: "error" })
      return
    }

    if (estimate.missingPriceCount > 0) {
      const ok = window.confirm(txt.unknownPricesConfirm(estimate.missingPriceCount))
      if (!ok) return
    }

    if (navigator.share) {
      try {
        await navigator.share({ title: currentListTitle, text: shareText })
        setNotice({ message: txt.sharedNative, kind: "success" })
        return
      } catch (error) {
        if (error?.name === "AbortError") return
      }
    }

    setShareModal({
      text: shareText,
      title: currentListTitle,
      snapshot: editingSnapshot,
      items: buildShoppingBasketSnapshotItems(estimate.items),
      totalEstimated: estimate.total,
      missingPriceCount: estimate.missingPriceCount,
      totalItems: estimate.totalItems,
    })
  }

  async function shareWith(method, text = shareModal?.text || shareText) {
    const encoded = encodeURIComponent(text)

    if (method === "copy") {
      await navigator.clipboard?.writeText(text)
      setNotice({ message: txt.copied, kind: "success" })
    }

    if (method === "email") {
      window.location.href = `mailto:?subject=${encodeURIComponent(shareModal?.title || currentListTitle)}&body=${encoded}`
      setNotice({ message: txt.emailReady, kind: "success" })
    }

    if (method === "sms") {
      window.location.href = `sms:?&body=${encoded}`
      setNotice({ message: txt.smsReady, kind: "success" })
    }

    if (method === "whatsapp") {
      window.open(`https://wa.me/?text=${encoded}`, "_blank", "noopener,noreferrer")
      setNotice({ message: txt.whatsappReady, kind: "success" })
    }

    // Sharing never creates a second copy of the automatically saved list.
    setShareModal(null)
  }

  async function deleteSnapshot(id) {
    if (!id || editingSnapshot?.id === id || deleteInFlightRef.current.has(id)) return
    if (!window.confirm(txt.deleteConfirm)) return

    const previousSnapshot = snapshots.find(row => row.id === id) || null

    deleteInFlightRef.current.add(id)
    setDeletingSnapshotIds(prev => new Set(prev).add(id))

    // UI tombstone: once deletion is confirmed, no stale async response can
    // render this row again during the current session.
    setHiddenSnapshotIds(prev => {
      const next = new Set(prev)
      next.add(id)
      return next
    })
    setSnapshots(prev => prev.filter(row => row.id !== id))

    try {
      await markShoppingListSnapshotDeleted({ userId: user?.id, id })
      writePendingShoppingSnapshot({ userId: user?.id, id, items: null })
      deletedSnapshotIdsRef.current.add(id)
      setPreviewSnapshot(prev => prev?.id === id ? null : prev)

      try {
        const rows = await listShoppingListSnapshots({ userId: user?.id })
        if ((rows || []).some(row => row.id === id)) {
          const error = new Error("snapshot_delete_not_persisted")
          error.code = "snapshot_delete_not_persisted"
          throw error
        }
        setSnapshots((rows || []).filter(row => row.id !== id))
      } catch (verificationError) {
        if (verificationError?.code === "snapshot_delete_not_persisted") {
          throw verificationError
        }
        if (import.meta.env.DEV) {
          console.warn("[Shopping snapshots] post-delete refresh unavailable", verificationError?.code || verificationError?.message || "unknown")
        }
      }

      setNotice({ message: txt.deleted, kind: "success" })
    } catch (error) {
      setHiddenSnapshotIds(prev => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })

      try {
        const rows = await listShoppingListSnapshots({ userId: user?.id })
        setSnapshots(rows || [])
      } catch {
        if (previousSnapshot) {
          setSnapshots(prev => [
            previousSnapshot,
            ...prev.filter(row => row.id !== previousSnapshot.id),
          ])
        }
      }

      if (import.meta.env.DEV) {
        console.warn("[Shopping snapshots] deletion failed", error?.code || error?.message || "unknown")
      }
      setNotice({ message: txt.deleteError, kind: "error" })
    } finally {
      deleteInFlightRef.current.delete(id)
      setDeletingSnapshotIds(prev => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }
  }

  function shareSavedSnapshot(snapshot) {
    const text = buildShoppingListShareText({
      title: snapshot.title,
      estimate: {
        items: snapshot.items,
        total: snapshot.totalEstimated,
        missingPriceCount: snapshot.missingPriceCount,
        reliableSavingsTotal: snapshot.items.reduce((total, item) => total + Number(item.reliableSaving || 0), 0),
        optimizedBasketEstimate: Math.max(0, snapshot.totalEstimated - snapshot.items.reduce((total, item) => total + Number(item.reliableSaving || 0), 0)),
      },
    })
    setShareModal({
      text,
      items: snapshot.items,
      totalEstimated: snapshot.totalEstimated,
      missingPriceCount: snapshot.missingPriceCount,
      totalItems: snapshot.totalItems,
      title: snapshot.title,
      snapshot,
    })
  }

  // Keep visual order, DOM order and keyboard focus order identical when
  // sections change priority with the query.
  const suggestionGroupNodes = {
    historical: suggestions.historical.length > 0 && (
          <div key="history" data-shopping-suggestion-group="history" style={{ marginTop: 12 }}>
            <div style={{ color: COLORS.muted, fontSize: 11, fontWeight: 950, letterSpacing: ".08em", textTransform: "uppercase", marginBottom: 6 }}>{txt.habitualSuggestions}</div>
            <div className="bkp-shopping-suggestion-list" style={{ display: "grid", gap: 0, border: `1px solid ${COLORS.borderSubtle}`, borderRadius: 10, overflow: "hidden", background: COLORS.card }}>
              {suggestions.historical.map(suggestion => <AutocompleteSuggestion key={suggestion.key} suggestion={suggestion} txt={txt} onSelect={() => addItem(suggestion)} />)}
            </div>
          </div>
    ),
    observed: suggestions.observed.length > 0 && (
          <div key="observed" data-shopping-suggestion-group="observed" style={{ marginTop: 12 }}>
            <div style={{ color: COLORS.muted, fontSize: 11, fontWeight: 950, letterSpacing: ".08em", textTransform: "uppercase", marginBottom: 6 }}>{txt.observedPriceSuggestions}</div>
            <div className="bkp-shopping-suggestion-list" style={{ display: "grid", gap: 0, border: `1px solid ${COLORS.borderSubtle}`, borderRadius: 10, overflow: "hidden", background: COLORS.card }}>
              {suggestions.observed.map(suggestion => <AutocompleteSuggestion key={suggestion.key} suggestion={suggestion} txt={txt} onSelect={() => addItem(suggestion)} />)}
            </div>
          </div>
    ),
    retail: suggestions.retail.length > 0 && (
          <div key="retail" data-shopping-suggestion-group="retail" style={{ marginTop: 12 }}>
            <div style={{ color: COLORS.muted, fontSize: 11, fontWeight: 950, letterSpacing: ".08em", textTransform: "uppercase", marginBottom: 6 }}>{txt.currentPromotionSuggestions}</div>
            <div className="bkp-shopping-suggestion-list" style={{ display: "grid", gap: 0, border: `1px solid ${COLORS.borderSubtle}`, borderRadius: 10, overflow: "hidden", background: COLORS.card }}>
              {suggestions.retail.map(suggestion => <AutocompleteSuggestion key={suggestion.key} suggestion={suggestion} txt={txt} onSelect={() => addItem(suggestion)} />)}
            </div>
          </div>
    ),
    catalog: suggestions.catalog.length > 0 && (
          <div key="catalog" data-shopping-suggestion-group="catalog" style={{ marginTop: 12 }}>
            <div style={{ color: COLORS.muted, fontSize: 11, fontWeight: 950, letterSpacing: ".08em", textTransform: "uppercase", marginBottom: 6 }}>
              {locale === "cr" ? "Produits catalogue" : "Catalogue partagé"}
            </div>
            <div className="bkp-shopping-suggestion-list" style={{ display: "grid", gap: 0, border: `1px solid ${COLORS.borderSubtle}`, borderRadius: 10, overflow: "hidden", background: COLORS.card }}>
              {suggestions.catalog.map(suggestion => <AutocompleteSuggestion key={suggestion.key} suggestion={suggestion} txt={txt} onSelect={() => addItem(suggestion)} />)}
            </div>
          </div>
    ),
  }

  if (previewSnapshot) return (
    <InStoreShopping key={`${user?.id}:${previewSnapshot.id}`} previewSnapshot={previewSnapshot} userId={user?.id}
      locale={locale} txt={txt} sharedCatalog={sharedCatalog} sharedUnitPrices={sharedUnitPrices}
      onClose={() => {
        setPreviewSnapshot(null)
        if (!editingSnapshot) window.requestAnimationFrame(() => savedListsRef.current?.scrollIntoView({ block: "start" }))
      }} />
  )

  return (
    <div className={standalone ? "bkp-shopping-list-standalone" : undefined} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {standalone && (
        <header className="bkp-shopping-list-standalone-head" style={{ order: -1, padding: isMobile ? "0 3px" : "0 4px" }}>
          <p style={{ color: "#4A642F", fontSize: 13, fontWeight: 800, letterSpacing: ".07em", margin: "0 0 6px", textTransform: "uppercase" }}>
            {locale === "cr" ? "Mon liste courses" : "Ma liste de courses"}
          </p>
          <h1 style={{ color: COLORS.text, fontSize: isMobile ? 29 : 34, fontWeight: 800, lineHeight: 1.22, letterSpacing: "-.025em", margin: "0 0 6px" }}>
            {locale === "cr" ? "Fé mon liste courses" : "Faire ma liste de courses"}
          </h1>
          <p style={{ color: COLORS.muted, fontSize: 15, lineHeight: 1.5, margin: 0 }}>
            {locale === "cr" ? "Azout out produits, out liste i anrezistre tousèl." : "Ajoutez vos produits, votre liste s’enregistre automatiquement."}
          </p>
        </header>
      )}
      <div style={card({ padding: isMobile ? 18 : 24, order: 3, display: standalone && estimate.items.length === 0 ? "none" : undefined })}>
        <div style={{ color: COLORS.cyan, fontSize: 13, fontWeight: 950 }}>{standalone ? (locale === "cr" ? "Estimasion mon panier" : "Estimation de mon panier") : txt.smartLabel}</div>
        {!standalone && <h2 style={{ color: COLORS.text, margin: "8px 0", fontFamily: "'DM Serif Display', serif", fontSize: isMobile ? 34 : 42, fontWeight: 400 }}>{txt.title}</h2>}
        {estimate.items.length > 0 ? (
          <>
            <div style={{ color: COLORS.green, fontSize: 28, fontWeight: 950 }}>
              {estimate.missingPriceCount > 0 ? txt.knownSubtotal : txt.estimate} : {formatMontant(estimate.total)}
            </div>
            {estimate.missingPriceCount > 0 && (
              <div role="status" style={{ color: COLORS.yellow, marginTop: 6, fontWeight: 850 }}>
                {txt.incompleteEstimate(estimate.missingPriceCount)}
              </div>
            )}
            <div style={{ color: COLORS.muted, marginTop: 6 }}>
              {estimate.promotionPricedItemCount > 0
                ? txt.mixedBasketInfo
                : estimate.missingPriceCount > 0
                  ? txt.mixedPriceInfo
                  : txt.basketRange(formatMontant(estimate.min), formatMontant(estimate.max))}
            </div>
            {estimate.reliableSavingsTotal > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(3, minmax(0, 1fr))", gap: 8, marginTop: 16 }}>
                <SummaryAmount label={txt.historicalBudget} value={estimate.historicalBasketEstimate} color={COLORS.text} />
                <SummaryAmount label={txt.reliablePromotions} value={-estimate.reliableSavingsTotal} color={COLORS.green} />
                <SummaryAmount label={txt.optimizedBudget} value={estimate.optimizedBasketEstimate} color={COLORS.cyan} />
              </div>
            )}
          </>
        ) : foodReceiptCount === 0 ? (
          <>
            <div style={{ color: COLORS.yellow, fontSize: 22, fontWeight: 950 }}>{txt.learningTitle}</div>
            <div style={{ color: COLORS.muted, marginTop: 6 }}>{txt.learningText}</div>
          </>
        ) : !learningReady && estimate.total <= 0 ? (
          <>
            <div style={{ color: COLORS.yellow, fontSize: 22, fontWeight: 950 }}>{txt.moreDataTitle}</div>
            <div style={{ color: COLORS.muted, marginTop: 6 }}>{txt.moreDataText}</div>
          </>
        ) : null}
        {multiRetailOptimization.retailOfferMatchedCount > 0 && (
          <div
            data-shopping-multi-retail-optimizer
            style={{
              marginTop: 16,
              border: `1px solid ${COLORS.cyan}55`,
              borderRadius: 16,
              background: "rgba(35,211,214,.08)",
              padding: 14,
            }}
          >
            <div style={{ color: COLORS.cyan, fontWeight: 950, fontSize: 13 }}>
              {txt.multiRetailTitle}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline", flexWrap: "wrap", marginTop: 6 }}>
              <div>
                <span style={{ display: "block", color: COLORS.muted, fontSize: 11 }}>
                  {multiRetailOptimization.completePriceCoverage ? txt.optimizedBudget : txt.multiRetailKnownSubtotal}
                </span>
                <strong style={{ display: "block", color: COLORS.text, fontSize: 24 }}>
                  {formatMontant(multiRetailOptimization.optimizedTotal)}
                </strong>
              </div>
              <span style={{ color: COLORS.muted, fontSize: 12 }}>
                {txt.multiRetailCoverage(multiRetailOptimization.retailOfferMatchedCount, multiRetailOptimization.totalItems)}
              </span>
            </div>
            {multiRetailOptimization.missingPriceCount > 0 && (
              <div style={{ color: COLORS.yellow, fontSize: 12, fontWeight: 850, marginTop: 5 }}>
                {txt.multiRetailKnownSubtotal} · {txt.incompleteEstimate(multiRetailOptimization.missingPriceCount)}
              </div>
            )}
            <div style={{ color: multiRetailOptimization.potentialSaving > 0 ? COLORS.green : COLORS.muted, fontWeight: 850, marginTop: 6 }}>
              {multiRetailOptimization.potentialSaving > 0
                ? txt.multiRetailSaving(formatMontant(multiRetailOptimization.potentialSaving))
                : txt.multiRetailNoSaving}
            </div>
            <details style={{ marginTop: 10 }}>
              <summary style={{ color: COLORS.cyan, cursor: "pointer", fontWeight: 850 }}>{txt.compareDetails}</summary>
              {multiRetailOptimization.retailerBreakdown.length > 0 && (
                <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
                  {multiRetailOptimization.retailerBreakdown.map(retailer => (
                    <div key={retailer.retailerKey} style={{ display: "flex", justifyContent: "space-between", gap: 12, color: COLORS.text, fontSize: 13 }}>
                      <span>{retailer.retailerName} · {txt.retailerItems(retailer.itemCount)}</span>
                      <strong>{formatMontant(retailer.subtotal)}</strong>
                    </div>
                  ))}
                </div>
              )}
              {multiRetailOptimization.splitAcrossRetailers && (
                <div style={{ color: COLORS.yellow, fontSize: 12, marginTop: 8 }}>{txt.multiRetailSplit}</div>
              )}
              {multiRetailOptimization.selectedRetailOfferCount < multiRetailOptimization.totalItems && (
                <div style={{ color: COLORS.muted, fontSize: 12, marginTop: 8 }}>
                  {txt.multiRetailFallback(multiRetailOptimization.totalItems - multiRetailOptimization.selectedRetailOfferCount)}
                </div>
              )}
            </details>
          </div>
        )}

      </div>

      {notice?.message && (
        <div role={notice.kind === "error" ? "alert" : "status"} style={{ order: 0, background: notice.kind === "error" ? COLORS.redSoft : "rgba(35,211,214,.12)", border: `1px solid ${notice.kind === "error" ? `${COLORS.danger}55` : `${COLORS.cyan}55`}`, color: notice.kind === "error" ? COLORS.danger : COLORS.text, borderRadius: 14, padding: 12, fontWeight: 800 }}>
          {notice.message}
        </div>
      )}

      <div style={card({ order: 1 })}>
        <div data-shopping-add-actions style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 8 }}>
          <input ref={searchInputRef} data-shopping-add value={query} onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)} onChange={e => { setQuery(e.target.value); setShowAllSuggestions(false); if (isMobile) window.requestAnimationFrame(() => searchInputRef.current?.scrollIntoView({ block: "start", behavior: "smooth" })) }} onKeyDown={e => e.key === "Enter" && addItem()} placeholder={txt.addPlaceholder} style={{ minHeight: 50, scrollMarginTop: 100, borderRadius: 14, border: `1px solid ${COLORS.inputBorder}`, background: COLORS.input, color: COLORS.text, padding: "0 12px", minWidth: 0 }} />
          <button className="bkp-shopping-add-button" type="button" disabled={!query.trim()} onClick={() => addItem()} style={{ minHeight: 50, borderRadius: 14, background: "#E0ECCD", color: "#405B2C", border: "1px solid #BCD1A9", boxShadow: "none", fontWeight: 850, padding: "0 12px", display: "inline-flex", alignItems: "center", gap: 5 }}><Plus size={16} aria-hidden="true" />{txt.add}</button>
        </div>
        {draftError && <p role="alert" style={{ color: COLORS.danger }}>{locale === "cr" ? "La lis lé gardé isi. Réessaye an rouvrant la page." : "Liste conservée sur cet appareil. Rouvrez la page pour réessayer la synchronisation."}</p>}
        {editingSnapshot && (
          <div style={{ marginTop: 10, display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", color: COLORS.text, fontSize: 12 }}>
            <span>{locale === "cr" ? "Ou i modifi" : "Liste en cours"} : {editingSnapshot.title}<span role="status" style={{ display: "block", marginTop: 4, color: autoSaveState === "error" ? COLORS.danger : COLORS.muted }}>{autoSaveState === "error" ? (locale === "cr" ? "Anrezistreman la pa abouti." : "Enregistrement impossible. Vos modifications restent ici.") : autoSaveState === "saving" || editDirty ? (locale === "cr" ? "I anrezistre..." : "Enregistrement automatique…") : (locale === "cr" ? "Bann modifikasion lé anrezistré" : "Enregistrée automatiquement")}</span>{autoSaveState === "error" && <button type="button" onClick={() => autoSaveRef.current?.retry()} style={{ marginTop: 4, color: COLORS.text, background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "8px 12px" }}>{locale === "cr" ? "Réessayé" : "Réessayer"}</button>}</span>
            <button type="button" onClick={requestFinishSnapshotEdit} disabled={editDirty || autoSaveState !== "saved"} style={{ minHeight: 44, border: `1px solid ${COLORS.border}`, borderRadius: 12, background: COLORS.card, padding: "0 12px", color: COLORS.text, fontWeight: 800 }}>{locale === "cr" ? "Nouvèl lis" : "Nouvelle liste"}</button>
          </div>
        )}
        {duplicateCandidate && (
          <div role="status" data-shopping-duplicate-prompt style={{ marginTop: 12, border: `1px solid ${COLORS.yellow}66`, borderRadius: 14, background: "rgba(245,158,11,.10)", padding: 12 }}>
            <div style={{ color: COLORS.text, fontWeight: 900 }}>{txt.duplicateTitle(duplicateCandidate.name)}</div>
            <div style={{ color: COLORS.muted, fontSize: 13, marginTop: 3 }}>{txt.duplicateText}</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
              <button type="button" onClick={acceptDuplicateQuantity} style={{ minHeight: 42, border: "none", borderRadius: 12, background: COLORS.accent, color: "#fff", fontWeight: 900, padding: "0 13px" }}>{txt.increaseDuplicate}</button>
              <button type="button" onClick={() => setDuplicateCandidate(null)} style={{ minHeight: 42, border: `1px solid ${COLORS.border}`, borderRadius: 12, background: COLORS.card, color: COLORS.text, fontWeight: 850, padding: "0 13px" }}>{txt.cancelDuplicate}</button>
            </div>
          </div>
        )}
        <div data-shopping-autocomplete style={{ maxHeight: isMobile && searchFocused ? "min(42dvh, 280px)" : "none", overflowY: isMobile && searchFocused ? "auto" : "visible", overscrollBehavior: "contain" }}>
        {suggestions.groupOrder.map(group => suggestionGroupNodes[group])}
        {suggestionCount > 4 && (
          <button
            type="button"
            data-shopping-more-suggestions
            onClick={() => setShowAllSuggestions(value => !value)}
            style={{ minHeight: 42, marginTop: 12, borderRadius: 12, border: `1px solid ${COLORS.border}`, background: COLORS.card, color: COLORS.cyan, fontWeight: 900, padding: "0 13px" }}
          >
            {showAllSuggestions ? txt.showFewerSuggestions : txt.showMoreSuggestions(suggestionCount - 4)}
          </button>
        )}
        </div>
        {hasQueryWithoutResult && <div style={{ color: COLORS.muted, marginTop: 10 }}>{txt.noProduct}</div>}
        {frequentProducts.length > 0 && (
          <details data-shopping-frequent-products style={{ marginTop: 14, padding: 12, border: "1px solid #BCD1A9", borderRadius: 14, background: "#F1F6EC" }}>
            <summary style={{ cursor: "pointer", color: "#405B2C", fontWeight: 900, padding: "8px 0" }}>{locale === "cr" ? "Mon bann achats abitiel" : "Mes achats habituels"} ({frequentProducts.length})</summary>
            <div style={{ display: "grid", gap: 6 }}>
              {frequentProducts.map(product => (
                <div key={product.normalizedName} style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", padding: "8px 0", borderTop: `1px solid ${COLORS.border}` }}>
                  <span style={{ color: COLORS.text, minWidth: 0, overflowWrap: "anywhere" }}>{product.label}</span>
                  <button type="button" disabled={product.inList} onClick={() => addItem(product)} style={{ flexShrink: 0, minHeight: 44, maxWidth: "48%", border: "1px solid #BCD1A9", borderRadius: 12, background: product.inList ? COLORS.card : "#E0ECCD", color: "#405B2C", fontWeight: 800, padding: "0 9px" }}>{product.inList ? (locale === "cr" ? "Déjà dann la lis" : "Déjà dans la liste") : (locale === "cr" ? "Azouté" : "Ajouter")}</button>
                </div>
              ))}
            </div>
          </details>
        )}
        {!query.trim() && frequentSuggestion && (
          <div data-shopping-frequent-suggestion aria-live="polite" style={{ marginTop: 14, padding: 12, border: "1px solid #BCD1A9", borderRadius: 14, background: "#F1F6EC", display: "grid", gap: 8 }}>
            <div style={{ color: "#405B2C", fontWeight: 800, lineHeight: 1.4 }}>
              {locale === "cr"
                ? `Ou i asté souvan ${frequentSuggestion.label}. Ou vé azouté ?`
                : `Tu achètes souvent ${frequentSuggestion.label}. Tu veux l'ajouter ?`}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
              <button type="button" aria-label={locale === "cr" ? "Azouté dann la lis" : "Ajouter à ma liste"} onClick={() => addItem(frequentSuggestion)} style={{ minWidth: 0, minHeight: 44, border: "1px solid #BCD1A9", borderRadius: 12, background: "#E0ECCD", color: "#405B2C", fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "0 6px", cursor: "pointer", boxShadow: "none" }}>
                <Plus size={18} aria-hidden="true" /> {locale === "cr" ? "Azouté" : "Ajouter"}
              </button>
              <button type="button" data-shopping-skip-suggestion onClick={() => setSkippedFrequentProductKeys(prev => new Set([...prev, frequentSuggestion.normalizedName]))} style={{ minWidth: 0, minHeight: 44, border: "1px solid #CBD8E1", borderRadius: 12, background: "#EEF4F8", color: "#375D77", fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "0 6px", cursor: "pointer", boxShadow: "none" }}>
                {locale === "cr" ? "Suivan" : "Suivant"} <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      <div style={card({ order: 2, display: standalone && estimate.items.length === 0 ? "none" : undefined })}>
        {estimate.items.length > 0 && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}><strong style={{ color: COLORS.text }}>{txt.products(estimate.totalItems)}</strong><strong style={{ color: COLORS.green }}>{formatMontant(estimate.total)}</strong></div>}
        {estimate.items.length === 0 ? <div style={{ color: COLORS.muted }}>{txt.empty}</div> : estimate.items.map(item => {
          const displayedPrice = Number(item.estimatedLineCost || 0)
          const listQuantity = getShoppingListQuantity(item)
          const priceLearning = item.historicalPrice === null && item.estimatedPriceSource === "promotion"
          const retailObservedPrice = item.estimatedPriceSource === "retail_observed"
          // Resolve the dated price at the point of display, independently of
          // the current-budget estimator. This also repairs older saved lists.
          const fallback = !displayedPrice
            ? getDatedShoppingListPrice({
                item, products: sharedCatalog, observations: sharedUnitPrices,
              })
            : null
          const datedReferencePrice = Number(item.datedReferencePrice || fallback?.price || 0)
          const datedReferenceAt = item.datedReferenceAt || fallback?.observedAt
          const datedReferenceRetailer = item.datedReferenceRetailer || fallback?.retailer || ""
          return <div key={item.id} style={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr) auto", gap: 10, alignItems: "start", color: COLORS.text, borderBottom: `1px solid ${COLORS.borderSubtle}`, padding: "12px 0" }}>
            <input aria-label={item.name} type="checkbox" checked={item.checked} onChange={e => setItems(prev => prev.map(row => row.id === item.id ? { ...row, checked: e.target.checked } : row))} style={{ marginTop: 4 }} />
            <div style={{ minWidth: 0 }}>
              <span style={{ textDecoration: item.checked ? "line-through" : "none" }}>
                {item.name}
                <span style={{ display: "block", color: COLORS.muted, fontSize: 12, marginTop: 2 }}>
                  {datedReferencePrice > 0 && !displayedPrice
                    ? `${datedReferenceRetailer ? datedReferenceRetailer + " · " : ""}Prix relevé le ${new Date(datedReferenceAt).toLocaleDateString("fr-FR")}`
                    : priceLearning
                    ? txt.usualPriceLearning
                    : retailObservedPrice
                      ? `${item.retailObservedRetailerName || "Magasin"} · ${item.retailObservedAt ? `Prix relevé le ${new Date(item.retailObservedAt).toLocaleDateString("fr-FR")}` : "Prix observé"}`
                      : item.historicalPrice !== null
                        ? item.priceLabel
                        : txt.priceMissing}
                </span>
                {item.comparisonUnitPrice > 0 && (
                  <span style={{ display: "block", color: COLORS.green, fontSize: 12, fontWeight: 800, marginTop: 2 }}>
                    {formatSmartPrice(item.comparisonUnitPrice, item.comparisonUnitLabel)}
                  </span>
                )}
                {listQuantity > 1 && (
                  <span style={{ display: "block", color: COLORS.cyan, fontSize: 12, fontWeight: 850, marginTop: 2 }}>
                    {txt.quantity(listQuantity)}
                    {item.estimatedUnitPrice > 0 ? ` · ${formatSmartPrice(item.estimatedUnitPrice, item.priceUnitLabel)}` : ""}
                  </span>
                )}
              </span>
              {item.promotionMatchStatus === "reliable" && item.promotion && (
                <PromotionHint item={item} txt={txt} onOpen={() => openPromotion(item.promotion)} reliable />
              )}
              {item.promotionMatchStatus === "suggested" && item.promotion && (
                <PromotionHint item={item} txt={txt} onOpen={() => openPromotion(item.promotion)} />
              )}
            </div>
            <div style={{ display: "grid", justifyItems: "end", gap: 7 }}>
              <strong style={{ color: displayedPrice ? COLORS.green : datedReferencePrice ? COLORS.text : COLORS.muted, whiteSpace: "nowrap" }}>
                {displayedPrice
                  ? listQuantity > 1
                    ? formatMontant(displayedPrice)
                    : formatSmartPrice(displayedPrice, item.priceUnitLabel)
                  : datedReferencePrice > 0 ? formatMontant(datedReferencePrice) : txt.priceMissing}
              </strong>
              <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <IconButton
                  label={txt.decreaseQuantity(item.name)}
                  onClick={() => changeItemQuantity(item.id, -1)}
                  disabled={listQuantity <= 1}
                  icon={<Minus size={16} aria-hidden="true" />}
                />
                <span aria-label={txt.quantity(listQuantity)} style={{ minWidth: 22, textAlign: "center", color: COLORS.text, fontSize: 13, fontWeight: 900 }}>{listQuantity}</span>
                <IconButton
                  label={txt.increaseQuantity(item.name)}
                  onClick={() => changeItemQuantity(item.id, 1)}
                  icon={<Plus size={16} aria-hidden="true" />}
                />
                <IconButton
                  label={txt.removeItem(item.name)}
                  onClick={() => removeItem(item.id)}
                  icon={<Trash2 size={17} aria-hidden="true" />}
                  danger
                />
              </div>
            </div>
          </div>
        })}
        {estimate.items.length > 0 && <div data-shopping-list-actions style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 8, marginTop: 12 }}>
          <button type="button" disabled={!editingSnapshot || editDirty || autoSaveState !== "saved"} onClick={() => { const current = snapshots.find(row => row.id === editingSnapshot?.id); if (current) { setPreviewSnapshot(current); window.scrollTo({ top: 0 }) } }} style={{ minHeight: 44, borderRadius: 12, border: "1px solid #BCD1A9", background: "#E7EFDF", color: "#426238", fontWeight: 850, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "8px" }}><ShoppingCart size={18} /> {locale === "cr" ? "Komanse mon courses" : "Commencer mes courses"}</button>
          <button className="bkp-shopping-share-button" type="button" onClick={startShare} style={{ minHeight: 44, borderRadius: 12, border: "1px solid #D6CBE0", background: "#F1EDF5", color: "#705B83", fontWeight: 850, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5, padding: "8px" }}><Share2 size={16} /> {txt.share}</button>
        </div>}
      </div>

      <div ref={savedListsRef} data-shopping-saved-lists style={card({ order: 5, scrollMarginTop: 88, display: standalone && visibleSnapshots.length === 0 ? "none" : undefined })}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <div>
            <h2 style={{ color: COLORS.text, margin: 0, fontSize: 22 }}>{txt.savedLists}</h2>
            <div style={{ color: COLORS.muted, marginTop: 4 }}>{locale === "cr" ? "7 zour san modifikasion, la lis i efas." : "Suppression après 7 jours sans modification."}</div>
          </div>
        </div>
        <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
          {visibleSnapshots.length === 0 ? (
            <div style={{ color: COLORS.muted }}>{txt.noSavedLists}</div>
          ) : visibleSnapshots.map(snapshot => {
            const isDeleting = deletingSnapshotIds.has(snapshot.id)
            return (
            <div key={snapshot.id} style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr auto", gap: 12, alignItems: "center", border: `1px solid ${COLORS.border}`, background: COLORS.row, borderRadius: 14, padding: 12 }}>
              <div>
                <div style={{ color: COLORS.text, fontWeight: 950 }}>{snapshot.title}</div>
                <div style={{ color: COLORS.muted, marginTop: 4, fontSize: 13 }}>
                  {[
                    new Date(snapshot.updatedAt || snapshot.createdAt).toLocaleDateString("fr-FR"),
                    txt.expiresIn(daysUntil(snapshot.expiresAt)),
                    txt.products(snapshot.totalItems),
                    snapshot.totalEstimated > 0 ? txt.estimatedTotal(formatMontant(snapshot.totalEstimated)) : null,
                    snapshot.missingPriceCount > 0 ? txt.missingPrices(snapshot.missingPriceCount) : null,
                  ].filter(Boolean).join(" · ")}
                </div>
              </div>
              <div className="bkp-snapshot-actions" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8, minWidth: 0 }}>
                <SmallButton onClick={() => editSavedSnapshot(snapshot)} disabled={Boolean(editingSnapshot)} icon={<Pencil size={16} />} label={locale === "cr" ? "Modifié" : "Modifier"} />
                <button type="button" onClick={() => { setPreviewSnapshot(snapshot); window.scrollTo({ top: 0 }) }}
                  style={{ minHeight: 44, minWidth: 0, borderRadius: 12, border: `1px solid ${COLORS.border}`, background: "#E7EFDF", color: "#426238", fontWeight: 850, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "8px 6px", fontSize: 13 }} aria-label={readShoppingRun(user?.id, snapshot) ? (locale === "cr" ? "Repran mon courses" : "Reprendre mes courses") : (locale === "cr" ? "Komanse mon courses" : "Commencer mes courses")}>
                  <ShoppingCart size={16} /> {readShoppingRun(user?.id, snapshot) ? (locale === "cr" ? "Repran" : "Reprendre") : (locale === "cr" ? "Komanse" : "Commencer")}
                </button>
                <SmallButton onClick={() => shareSavedSnapshot(snapshot)} icon={<Send size={16} />} label={txt.share} />
                <SmallButton onClick={() => deleteSnapshot(snapshot.id)} icon={<Trash2 size={16} />} label={isDeleting ? txt.deleting : txt.delete} disabled={isDeleting || editingSnapshot?.id === snapshot.id} danger />
              </div>
            </div>
            )
          })}
        </div>
      </div>

      {shareModal && (
        <Modal title={txt.shareTitle} closeLabel={txt.close} onClose={() => setShareModal(null)}>
          <textarea readOnly value={shareModal.text} style={{ width: "100%", minHeight: 190, borderRadius: 12, border: `1px solid ${COLORS.inputBorder}`, background: COLORS.input, color: COLORS.text, padding: 12, resize: "vertical" }} />
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(4, 1fr)", gap: 10, marginTop: 12 }}>
            <ActionButton onClick={() => shareWith("copy", shareModal.text)} icon={<Copy size={18} />} label={txt.copy} />
            <ActionButton onClick={() => shareWith("email", shareModal.text)} icon={<Mail size={18} />} label="Email" />
            <ActionButton onClick={() => shareWith("sms", shareModal.text)} icon={<MessageCircle size={18} />} label="SMS" />
            <ActionButton onClick={() => shareWith("whatsapp", shareModal.text)} icon={<Send size={18} />} label="WhatsApp" />
          </div>
        </Modal>
      )}


    </div>
  )
}


function shoppingRunKey(userId, snapshotId) {
  return `budgetkazpei:shopping-run:${userId}:${snapshotId}`
}

function shoppingRunIdentity(snapshot) {
  return JSON.stringify(snapshot.items.map(item => [item.id || "", item.name, getShoppingListQuantity(item)]))
}

function readShoppingRun(userId, snapshot) {
  if (!userId || !snapshot?.id) return null
  try {
    const key = shoppingRunKey(userId, snapshot.id)
    const raw = JSON.parse(window.localStorage.getItem(key) || "null")
    if (!raw) return null
    if (new Date(snapshot.expiresAt).getTime() <= Date.now() ||
        new Date(raw.expiresAt).getTime() <= Date.now() ||
        raw.identity !== shoppingRunIdentity(snapshot) ||
        !Array.isArray(raw.checked) || raw.checked.length !== snapshot.items.length) {
      return null
    }
    return raw.checked.map(Boolean)
  } catch { return null }
}

function persistShoppingRun(userId, snapshot, checked) {
  if (!userId || !snapshot?.id) return false
  try {
    const prefix = `budgetkazpei:shopping-run:${userId}:`
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const key = window.localStorage.key(i)
      if (!key?.startsWith(prefix)) continue
      try {
        const entry = JSON.parse(window.localStorage.getItem(key) || "null")
        if (!entry || new Date(entry.expiresAt).getTime() <= Date.now()) window.localStorage.removeItem(key)
      } catch { window.localStorage.removeItem(key) }
    }
    window.localStorage.setItem(shoppingRunKey(userId, snapshot.id), JSON.stringify({
      identity: shoppingRunIdentity(snapshot), expiresAt: snapshot.expiresAt, checked,
    }))
    return true
  } catch { return false }
}

function shoppingRunReference(item, sharedCatalog, sharedUnitPrices) {
  const quantity = getShoppingListQuantity(item)
  const dated = getDatedShoppingListPrice({ item, products: sharedCatalog, observations: sharedUnitPrices })
  const estimate = Number(item.estimatedLineCost ?? item.estimatedPrice) || 0
  const source = item.estimatedPriceSource || item.priceSource
  // A ticket's last price is not the same as the average used in the budget.
  if (Number(item.lastKnownPrice) > 0 && (source === "known" || Number(item.historicalPrice) > 0)) {
    return { price: Number(item.lastKnownPrice), unit: item.priceUnitLabel || "", store: item.knownStore || "", kind: "history" }
  }
  if (source === "retail_observed" && Number(item.retailObservedUnitPrice || item.estimatedUnitPrice) > 0) {
    return { price: Number(item.retailObservedUnitPrice || item.estimatedUnitPrice), unit: item.priceUnitLabel || "",
      store: item.retailObservedRetailerName || item.retailObservedStoreName || "", date: item.retailObservedAt, kind: "observed" }
  }
  if (dated || Number(item.datedReferencePrice) > 0) {
    return { price: Number(dated?.price || item.datedReferencePrice) / quantity, unit: "",
      store: dated?.retailer || item.datedReferenceRetailer, date: dated?.observedAt || item.datedReferenceAt, kind: "observed" }
  }
  if (estimate > 0) return { price: estimate / quantity, unit: item.priceUnitLabel || "", kind: "estimate" }
  return null
}

function InStoreShopping({ previewSnapshot, userId, locale, txt, sharedCatalog, sharedUnitPrices, onClose }) {
  const cr = locale === "cr"
  const [checked, setChecked] = useState(() => readShoppingRun(userId, previewSnapshot) || previewSnapshot.items.map(item => Boolean(item.checked)))
  const [storageFailed, setStorageFailed] = useState(false)
  const [keepAwake, setKeepAwake] = useState(false)
  const [awakeFailed, setAwakeFailed] = useState(false)
  const count = checked.filter(Boolean).length
  const total = previewSnapshot.items.length
  const pickedTotal = previewSnapshot.items.reduce((sum, item, i) => sum + (checked[i] ? Number(item.estimatedLineCost ?? item.estimatedPrice) || 0 : 0), 0)
  const pickedMissing = previewSnapshot.items.filter((item, i) => checked[i] && !(Number(item.estimatedLineCost ?? item.estimatedPrice) > 0)).length

  useEffect(() => {
    if (!readShoppingRun(userId, previewSnapshot) && !persistShoppingRun(userId, previewSnapshot, checked)) setStorageFailed(true)
    // The initial check is scoped by the component key (account and snapshot).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, previewSnapshot])

  useEffect(() => {
    if (!keepAwake) return
    let disposed = false
    let lock
    let pending = false
    async function acquire() {
      if (disposed || pending || (lock && !lock.released) || document.visibilityState !== "visible") return
      pending = true
      try {
        const next = await navigator.wakeLock.request("screen")
        if (disposed) await next.release()
        else lock = next
      } catch { if (!disposed) setAwakeFailed(true) }
      finally { pending = false }
    }
    acquire()
    document.addEventListener("visibilitychange", acquire)
    return () => {
      disposed = true
      document.removeEventListener("visibilitychange", acquire)
      if (lock && !lock.released) lock.release().catch(() => {})
    }
  }, [keepAwake])

  function changeChecked(index, value) {
    const next = checked.map((old, i) => i === index ? value : old)
    setChecked(next)
    setStorageFailed(!persistShoppingRun(userId, previewSnapshot, next))
  }

  return (
    <section aria-label={cr ? "Mon courses" : "Mes courses en cours"} style={{ display: "grid", gap: 12, minWidth: 0 }}>
      <div style={card({ padding: 14 })}>
        <button type="button" onClick={onClose} style={{ minHeight: 44, border: `1px solid ${COLORS.border}`, background: COLORS.card, color: COLORS.text, borderRadius: 12, padding: "8px 12px", fontWeight: 800 }}>
          {cr ? "Rétour bann lis" : "Retour à mes listes"}
        </button>
        <h1 style={{ fontSize: 24, margin: "14px 0 4px", color: COLORS.text }}>{cr ? "Mon courses en cours" : "Mes courses en cours"}</h1>
        <div style={{ color: COLORS.muted, overflowWrap: "anywhere" }}>{previewSnapshot.title}</div>
        <div aria-live="polite" style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 16, flexWrap: "wrap", alignItems: "baseline" }}>
          <strong style={{ color: COLORS.green, fontSize: 22 }}>{count}/{total} {cr ? "produits pris" : "articles récupérés"}</strong>
          <span style={{ color: COLORS.muted }}>{total - count} {cr ? "i reste" : "restants"}</span>
        </div>
        <progress value={count} max={Math.max(total, 1)} aria-label={cr ? "Progression" : "Progression des courses"} style={{ width: "100%", height: 12, accentColor: "#648B50", margin: "8px 0 12px" }} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 8 }}>
          <SummaryAmount label={previewSnapshot.missingPriceCount ? txt.knownSubtotal : txt.estimate} value={previewSnapshot.totalEstimated} color={COLORS.green} />
          <SummaryAmount label={cr ? "Estimasion produits pris" : "Estimation des articles pris"} value={pickedTotal} color={COLORS.green} />
        </div>
        {(previewSnapshot.missingPriceCount > 0 || pickedMissing > 0) && <p style={{ color: COLORS.muted, fontSize: 12 }}>{txt.missingPrices(previewSnapshot.missingPriceCount)}{pickedMissing > 0 ? ` · ${pickedMissing} ${cr ? "produits pris san pri" : "articles pris sans estimation"}` : ""}</p>}
        {typeof navigator !== "undefined" && navigator.wakeLock && (
          <label style={{ minHeight: 44, display: "flex", gap: 8, alignItems: "center", color: COLORS.text, fontSize: 13 }}>
            <input type="checkbox" checked={keepAwake} onChange={event => { setAwakeFailed(false); setKeepAwake(event.target.checked) }} />
            {cr ? "Gard l’écran alumé" : "Garder l’écran allumé"}
          </label>
        )}
        {awakeFailed && <p role="status" style={{ color: COLORS.muted, fontSize: 12 }}>{cr ? "L’écran i pé éteinn." : "Le téléphone peut mettre l’écran en veille."}</p>}
        {storageFailed && <p role="alert" style={{ color: COLORS.danger }}>{cr ? "Progression pa anrezistré." : "La progression ne peut pas être enregistrée sur cet appareil."}</p>}
      </div>
      <div style={card({ padding: 12 })}>
        <p style={{ color: COLORS.muted, fontSize: 13, margin: "2px 0 8px" }}>{cr ? "Konpar bann pri dann rayon. Bann pri i pé sanjé." : "Comparez avec les prix en rayon. Les prix de référence sont indicatifs."}</p>
        {previewSnapshot.items.map((item, index) => {
          const ref = shoppingRunReference(item, sharedCatalog, sharedUnitPrices)
          const quantity = getShoppingListQuantity(item)
          const date = ref?.date && Number.isFinite(new Date(ref.date).getTime()) ? new Date(ref.date).toLocaleDateString("fr-FR") : ""
          const sourceLabel = ref?.kind === "history" ? (cr ? "Dernié pri koni" : "Dernier prix connu") : ref?.kind === "observed" ? (cr ? "Pri relevé" : "Prix relevé") : (cr ? "Pri estimé" : "Prix estimé")
          return (
            <label key={item.id || index} style={{ display: "grid", gridTemplateColumns: "28px minmax(0, 1fr) auto", gap: 10, alignItems: "center", minHeight: 68, padding: "12px 6px", borderBottom: `1px solid ${COLORS.borderSubtle}`, background: checked[index] ? COLORS.row : COLORS.card, color: COLORS.text, cursor: "pointer" }}>
              <input type="checkbox" checked={checked[index]} onChange={event => changeChecked(index, event.target.checked)} style={{ width: 23, height: 23, accentColor: "#648B50" }} />
              <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                <strong style={{ textDecoration: checked[index] ? "line-through" : "none", color: checked[index] ? COLORS.muted : COLORS.text }}>{item.name}</strong>
                <span style={{ display: "block", fontSize: 12, color: COLORS.muted, marginTop: 3 }}>{txt.quantity(quantity)}{item.package_format && !String(item.name).includes(item.package_format) ? ` · ${item.package_format}` : ""}</span>
                {ref && <span style={{ display: "block", fontSize: 12, color: COLORS.muted, marginTop: 3 }}>{[sourceLabel, ref.store, date].filter(Boolean).join(" · ")}</span>}
                {Number(item.comparisonUnitPrice) > 0 && item.comparisonUnitLabel && <span style={{ display: "block", fontSize: 12, color: COLORS.muted }}>{formatSmartPrice(item.comparisonUnitPrice, item.comparisonUnitLabel)}</span>}
              </span>
              <span style={{ textAlign: "right", maxWidth: 100, overflowWrap: "anywhere" }}>
                <strong style={{ fontSize: ref ? 18 : 12, color: ref ? COLORS.green : COLORS.muted }}>{ref ? formatSmartPrice(ref.price, ref.unit) : txt.priceMissing}</strong>
                {ref && !ref.unit && quantity > 1 && <span style={{ display: "block", fontSize: 11, color: COLORS.muted }}>{cr ? "par produit" : "par article"}</span>}
              </span>
            </label>
          )
        })}
        {total > 0 && count === total && <p role="status" style={{ color: COLORS.green, fontWeight: 850, textAlign: "center" }}>{cr ? "Out courses lé fini !" : "Vos courses sont terminées !"}</p>}
      </div>
    </section>
  )
}

function SummaryAmount({ label, value, color }) {
  return (
    <div style={{ border: `1px solid ${COLORS.border}`, background: COLORS.row, borderRadius: 13, padding: 10 }}>
      <div style={{ color: COLORS.muted, fontSize: 12 }}>{label}</div>
      <strong style={{ display: "block", color, marginTop: 3 }}>{formatMontant(value)}</strong>
    </div>
  )
}

function PromotionHint({ item, txt, onOpen, reliable = false }) {
  const promotion = item.promotion
  const saving = reliable ? item.reliableSaving : item.possibleSaving
  const store = [promotion.retailerName, promotion.storeName || promotion.storeCity].filter(Boolean).join(" · ")
  const destination = resolveRetailPromotionDestination(promotion)
  const actionLabel = destination.kind === "external_catalog"
    ? txt.seeCatalog
    : destination.kind === "external_offer"
      ? txt.seeOffer
      : txt.seeDeal
  return (
    <div style={{ marginTop: 8, borderRadius: 12, padding: 10, background: reliable ? "rgba(34,197,94,.10)" : "rgba(245,158,11,.10)", border: `1px solid ${reliable ? `${COLORS.green}55` : `${COLORS.yellow}55`}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, color: reliable ? COLORS.green : COLORS.yellow, fontSize: 13, fontWeight: 950 }}>
        <Tag size={15} aria-hidden="true" /> {reliable ? txt.currentPromotion : txt.nearbyOffer}
      </div>
      <div style={{ color: COLORS.text, fontSize: 13, marginTop: 4 }}>
        {formatSmartPrice(promotion.smartPriceValue ?? promotion.promoPrice, promotion.smartPriceUnitLabel)}{store ? ` chez ${store}` : ""}
      </div>
      {!reliable && <div style={{ color: COLORS.muted, fontSize: 12, marginTop: 3 }}>{txt.verifyOffer}</div>}
      {Number(saving || 0) > 0 && (
        <div style={{ color: reliable ? COLORS.green : COLORS.yellow, fontSize: 12, fontWeight: 850, marginTop: 3 }}>
          {txt.potentialSaving(formatMontant(saving))}
        </div>
      )}
      <button type="button" onClick={onOpen} style={{ minHeight: 38, marginTop: 8, borderRadius: 11, border: `1px solid ${COLORS.cyan}66`, background: COLORS.card, color: COLORS.text, fontWeight: 900, padding: "0 11px", display: "inline-flex", alignItems: "center", gap: 6 }}>
        {actionLabel} <ExternalLink size={14} aria-hidden="true" />
      </button>
    </div>
  )
}

function SmallButton({ icon, label, onClick, disabled = false, danger = false }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} style={{ minHeight: 36, borderRadius: 12, border: `1px solid ${danger ? `${COLORS.danger}55` : COLORS.border}`, background: danger ? COLORS.redSoft : COLORS.card, color: danger ? COLORS.danger : COLORS.text, fontWeight: 850, padding: "0 10px", display: "inline-flex", alignItems: "center", gap: 6, opacity: disabled ? 0.65 : 1, cursor: disabled ? "wait" : "pointer" }}>
      {icon} {label}
    </button>
  )
}

function IconButton({ icon, label, onClick, disabled = false, danger = false }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      style={{ width: 44, minWidth: 44, height: 44, display: "inline-grid", placeItems: "center", borderRadius: 11, border: `1px solid ${danger ? `${COLORS.danger}55` : COLORS.border}`, background: danger ? COLORS.redSoft : COLORS.card, color: danger ? COLORS.danger : COLORS.text, opacity: disabled ? 0.45 : 1, cursor: disabled ? "not-allowed" : "pointer" }}
    >
      {icon}
    </button>
  )
}

function ActionButton({ icon, label, onClick }) {
  return (
    <button type="button" onClick={onClick} style={{ minHeight: 44, borderRadius: 14, border: `1px solid ${COLORS.cyan}55`, background: "rgba(35,211,214,.12)", color: COLORS.text, fontWeight: 950, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
      {icon} {label}
    </button>
  )
}

function Modal({ title, children, onClose, closeLabel = "Fermer" }) {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(2,6,23,.72)", display: "flex", alignItems: "center", justifyContent: "center", padding: 18 }}>
      <div style={{ width: "min(680px, 100%)", background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 18, padding: 18, boxShadow: COLORS.shadow }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", marginBottom: 12 }}>
          <h3 style={{ margin: 0, color: COLORS.text }}>{title}</h3>
          <button type="button" onClick={onClose} style={{ minHeight: 36, borderRadius: 12, border: `1px solid ${COLORS.border}`, background: COLORS.surface, color: COLORS.text, fontWeight: 900, padding: "0 12px" }}>{closeLabel}</button>
        </div>
        {children}
      </div>
    </div>
  )
}
