import { LockKeyhole } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { CATEGORIES } from "../../../data/categories"
import { formatMontant } from "../../../utils/format"
import { createManualReceiptDraft } from "../utils/receiptParser"
import { suggestPersonalAliasesForScan } from "../services/personalReceiptAliases"
import { attachVerifiedShoppingLinks } from "../services/verifiedShoppingLinks"
import {
  applyValidatedReceiptItemDraft,
  buildReceiptItemPersistenceUpdates,
  buildReceiptItemDraftMap,
  createReceiptItemDraft,
  getReceiptItemVisibleName,
  hasReceiptItemPendingPersistence,
  hasReceiptItemDraftChanges,
} from "../utils/receiptItemEditor"
import {
  buildReceiptHistorySummary,
  buildReceiptSaveFailureUiState,
  buildReceiptSaveSuccessUiState,
  RECEIPT_DETAIL_BUTTON_LABELS,
  RECEIPT_DETAIL_CONFIRMATION_LABELS,
  splitReceiptDetailSavePayload,
} from "../utils/receiptDetailUx"
import {
  buildAnalysisSteps,
  buildScanPreviewSummary,
  canEditScannedReceiptDetails,
  countItemsNeedingReview,
  getReceiptScanValidationView,
  resolveAnalysisProgressContent,
} from "../utils/receiptScanUx"
import {
  buildManualAliasLearningCandidate,
  createReceipt,
  deleteReceipt,
  deleteReceiptItem,
  getReceiptDetail,
  getReceiptImageUrl,
  listReceipts,
  maybeLearnManualAliasForReceiptItem,
  uploadReceiptImage,
  updateReceipt,
  updateReceiptItem,
  upsertReceiptTransaction,
  validateReceipt,
} from "../services/receiptService"
import {
  formatReceiptQuotaTicketsLabelFr,
  formatReceiptQuotaTicketsLabelKr,
  getReceiptQuotaBlockingMessage,
  useReceiptQuota,
} from "../hooks/useReceiptQuota"
import { clearLastScanDraft, getLastScanDraft } from "../../../services/scan/scanEngine"
import {
  scanLongReceiptWithConfiguredEngine,
  scanReceiptWithConfiguredEngine,
} from "../../../services/scan/receiptScannerEngine"
import { findDuplicateReceipt, getConfidenceColor, getConfidenceIcon } from "../../../services/scan/receiptValidator"
import { importValidatedReceipt } from "../../../services/scan/receiptImporter"
import { isItemEligibleForSmartShopping, normalizeItemQualityStatus } from "../../../services/scan/receiptRules"
import { getScanErrorDetails, ScanError } from "../../../services/scan/scanErrors"
import { requestAppSectionNavigation } from "../../../services/appSectionNavigation"
import { handoffToAdvisor } from "../../../services/advisorHandoff"
import { createScanMetric, incrementScanUsage } from "../../../services/scan/scanUsageService"
import { syncShoppingItemsFromReceipt } from "../../shopping/services/shoppingEngine"
import { BkIcons } from "../../../components/icons-budgetkazpei"
import { createColorAliases, ds } from "../../../styles/designSystem"
import ReceiptScanGuide from "../components/ReceiptScanGuide"

const COLORS = createColorAliases({
  cardLight: () => ds.elevated,
})

const TEXT = {
  fr: {
    title: "Mes tickets",
    scanTitle: "Scanner ticket",
    scanCta: "Scanner ticket",
    camera: "Prendre une photo",
    gallery: "Importer une image",
    manual: "Remplir manuellement",
    longTicket: "Ticket long",
    longTicketTwoPhotos: "2 photos",
    longTicketThreePhotos: "3 photos",
    longTicketCamera: "Prendre les photos",
    longTicketSelected: count => `${count} photos sélectionnées`,
    longTicketReady: (ready, count) => `${ready} / ${count} photos prêtes`,
    longTicketHint: count => count === 3
      ? "Photo 1 — Haut du ticket · Photo 2 — Milieu du ticket · Photo 3 — Bas du ticket"
      : "Photo 1 — Haut du ticket · Photo 2 — Bas du ticket",
    longTicketOverlapHint: "Faites chevaucher légèrement chaque photo avec la précédente pour éviter de perdre des articles.",
    longTicketPart: (index, count) => count === 3
      ? ["Photo 1 — Haut du ticket", "Photo 2 — Milieu du ticket", "Photo 3 — Bas du ticket"][index]
      : ["Photo 1 — Haut du ticket", "Photo 2 — Bas du ticket"][index],
    longTicketGallery: "Importer les images",
    longTicketAnalyze: count => `Analyser les ${count} photos`,
    longTicketReset: "Recommencer",
    longTicketPartReady: index => `Photo ${index + 1} prête`,
    longTicketTakePart: "Prendre cette photo",
    longTicketRetakePart: "Reprendre cette photo",
    longTicketMissing: count => `Ajoutez les ${count} photos du ticket.`,
    longTicketNeedCount: count => `Sélectionnez exactement ${count} images dans l’ordre du haut vers le bas.`,
    longTicketMerging: count => `Analyse des ${count} parties du ticket...`,
    quota: quota => quota.plan === "premium_plus"
      ? `Analyses IA illimitées — ${quota.planLabel}`
      : `Analyses IA : ${quota.used} / ${quota.limit} — ${quota.planLabel}`,
    methodTitle: "Choisissez une méthode",
    smallTicket: "Petit ticket",
    mediumTicket: "Ticket moyen",
    largeTicket: "Grand ticket",
    scanInfoAria: "Informations sur le scan",
    privacyTitle: "Confidentialité du scan",
    privacy: "Votre ticket est transmis de façon sécurisée à notre service de reconnaissance afin d’en extraire les informations utiles.",
    privacyLink: "En savoir plus",
    foodHint: "Vous venez de faire vos courses ? Pensez à scanner votre ticket. Plus vous en scannez, mieux BudgetKazPeï comprend vos habitudes et affine ses conseils. Vous pouvez aussi ajouter vos dépenses à la main.",
    loaded: "Image chargée. Vérifiez les informations détectées.",
    saveTicket: "Enregistrer le ticket",
    savingTicket: "Enregistrement du ticket en cours...",
    savingTicketShort: "Enregistrement...",
    savingTicketHint: "Merci de patienter, cela peut prendre quelques secondes.",
    reviewOrImproveArticles: "Vérifier ou améliorer les articles",
    finalizingTicket: "Finalisation du ticket en cours...",
    analysisPreparing: "Analyse terminée. Encore un instant, nous préparons votre ticket...",
    ticketReady: "Ticket prêt",
    noMandatoryCorrection: "Aucune correction obligatoire",
    detectedItemsCount: count => `${count} article${count > 1 ? "s" : ""} détecté${count > 1 ? "s" : ""}`,
    reviewItemsCount: count => `${count} article${count > 1 ? "s" : ""} à vérifier`,
    progressOptimizing: "Optimisation de l'image",
    progressReading: "Lecture du ticket",
    progressStore: "Détection du magasin",
    progressProducts: "Extraction des articles",
    progressTotal: "Vérification du total",
    progressFinalizing: "Finalisation du ticket",
    analysisFootnote: "Optimisation, OCR, magasin, produits, total et vérification.",
    analysisPleaseWait: "Patientez quelques instants pendant l’analyse de votre ticket.",
    savingPleaseWait: "Votre ticket est en cours d’enregistrement…",
    savingSmartShoppingInfo: "BudgetKazPei enregistre vos achats et prépare les prix pour Courses intelligentes.",
    savingWaitReminder: "Merci de patienter quelques instants.",
    manualReady: "OCR indisponible : vous pouvez remplir le ticket manuellement.",
    store: "Magasin",
    date: "Date",
    total: "Montant total",
    totalReview: "Total à vérifier",
    totalReviewMessage: "BudgetKazPéi n'a pas pu lire le total avec certitude. Vérifiez ou saisissez le montant avant d'enregistrer.",
    estimatedLinesSum: "Somme estimée des lignes détectées :",
    category: "Catégorie globale",
    items: "Articles",
    addLine: "Ajouter une ligne",
    remove: "Supprimer",
    validateItem: "Valider l'article",
    itemValidated: "Article validé",
    save: "Enregistrer le ticket",
    saveAnyway: "Enregistrer quand même",
    cancel: "Annuler",
    empty: "Aucun ticket enregistré pour le moment.",
    status: "Statut",
    open: "Ouvrir",
    deleteTicket: "Retirer le ticket",
    confirmDelete: "Le ticket sera retiré de Mes tickets. La dépense, les statistiques, Mes courses et les données utiles à votre liste de courses seront conservées.",
    duplicateTitle: "Ticket déjà enregistré ?",
    duplicateMessage: "Ce ticket semble déjà enregistré. Voulez-vous quand même l'ajouter ?",
    duplicateAddAnyway: "Ajouter quand même",
    duplicateCancel: "Annuler",
    budgetArticlesBlockedTitle: "Ticket reconnu pour le budget.",
    budgetArticlesBlockedMessage: "Les articles détectés ne sont pas assez fiables pour vos Courses intelligentes.",
    budgetTransactionPossible: "Transaction possible : oui",
    smartShoppingNotFed: "Courses intelligentes : non alimentées",
    blockedSaveNotice: "Ce ticket sera enregistré pour votre budget, mais ses articles ne seront pas utilisés pour vos Courses intelligentes.",
    saveTicketChanges: RECEIPT_DETAIL_BUTTON_LABELS.fr,
    ticketChangesSaved: RECEIPT_DETAIL_CONFIRMATION_LABELS.fr,
    showDetectedLines: "Voir les lignes détectées",
    hideDetectedLines: "Masquer les lignes détectées",
    itemNeedsReview: "À vérifier",
    itemNotUsedForSmartShopping: "Non utilisé pour Courses intelligentes",
    articlesToReview: "Articles à vérifier",
    partialArticlesLabel: "Budget valide — certains articles à vérifier",
    correctArticles: "Corriger les articles",
    unreliableDetectedLines: "Lignes détectées non fiables",
    viewDetails: "Voir le détail",
    saved: "Ticket enregistré.",
    deleted: "Ticket retiré de l'historique.",
    error: "Analyse impossible. Vous pouvez réessayer ou remplir manuellement.",
    quotaReached: "Quota atteint. Vous pouvez quand même remplir manuellement.",
    discoveryEnded: "Vos scans découverte sont terminés. Passez à Premium pour continuer à scanner vos tickets.",
    intensiveUsage: "Par sécurité, le scanner nécessite une vérification avant toute nouvelle analyse. Contactez notre équipe pour rétablir ce service.",
    quotaLoading: "Chargement de votre formule en cours...",
    expenseCreated: "Dépense créée",
    noUser: "Utilisateur non connecté.",
  },
  kr: {
    title: "Mon bann tike",
    scanTitle: "Scanner tike",
    scanCta: "Scanner tike",
    camera: "Pran in foto",
    gallery: "Import in zimaz",
    manual: "Ranpli amain",
    longTicket: "Tiké long",
    longTicketTwoPhotos: "2 foto",
    longTicketThreePhotos: "3 foto",
    longTicketCamera: "Pran bann foto",
    longTicketSelected: count => `${count} foto sélectionnées`,
    longTicketReady: (ready, count) => `${ready} / ${count} foto lé paré`,
    longTicketHint: count => count === 3
      ? "Foto 1 — Lao tiké-la · Foto 2 — Milié tiké-la · Foto 3 — Anba tiké-la"
      : "Foto 1 — Lao tiké-la · Foto 2 — Anba tiké-la",
    longTicketOverlapHint: "Fé sak foto chevauche in pé ek foto avan pou pa perdi bann lartik.",
    longTicketPart: (index, count) => count === 3
      ? ["Foto 1 — Lao tiké-la", "Foto 2 — Milié tiké-la", "Foto 3 — Anba tiké-la"][index]
      : ["Foto 1 — Lao tiké-la", "Foto 2 — Anba tiké-la"][index],
    longTicketGallery: "Import bann zimaz",
    longTicketAnalyze: count => `Analiz ${count} foto-la`,
    longTicketReset: "Recommansé",
    longTicketPartReady: index => `Foto ${index + 1} lé paré`,
    longTicketTakePart: "Pran sa foto-la",
    longTicketRetakePart: "Repran sa foto-la",
    longTicketMissing: count => `Azout ${count} foto tiké-la.`,
    longTicketNeedCount: count => `Swazi exactement ${count} zimaz depi lao ziska anba.`,
    longTicketMerging: count => `Analiz ${count} parti tiké-la...`,
    quota: quota => quota.plan === "premium_plus"
      ? `Analiz IA san limit — ${quota.planLabel}`
      : `Analiz IA : ${quota.used} / ${quota.limit} — ${quota.planLabel}`,
    methodTitle: "Swazi in fason",
    smallTicket: "Ti tiké",
    mediumTicket: "Tiké mwayen",
    largeTicket: "Gran tiké",
    scanInfoAria: "Zinformasyon su scan-la",
    privacyTitle: "Konfidansyalité scan-la",
    privacy: "Out tiké lé anvoyé an tout sékirité dann nout servis pou tir bann zinformasion itil.",
    privacyLink: "Konn plis",
    foodHint: "Ou vien fé out courses ? Pense scanne out tiké. Plis ou scanne, mié BudgetKazPeï i comprend out labitid ek i affine son bann konsey. Ou pé osi azoute out dépans à la main.",
    loaded: "Zimaz-la la chargé. Vérifié bann zinformasyon.",
    saveTicket: "Anrezistre lo tiké",
    savingTicket: "Anrezistreman tike-la an kour...",
    savingTicketShort: "Anrezistreman...",
    savingTicketHint: "Mersi atann, sa pe pran in pe segonn.",
    reviewOrImproveArticles: "Vérifie ousa amelyor bann lartik",
    finalizingTicket: "Finalizasyon tiké-la an kour...",
    analysisPreparing: "Analiz fini. Ankor in ti moman, nou pe prepar out tiké...",
    ticketReady: "Tiké paré",
    noMandatoryCorrection: "Oken korèksyon obligatwar",
    detectedItemsCount: count => `${count} lartik détecté${count > 1 ? "s" : ""}`,
    reviewItemsCount: count => `${count} lartik pou vérifié`,
    progressOptimizing: "Optimización zimaz-la",
    progressReading: "Lecture tiké-la",
    progressStore: "Déteksyon magazin-la",
    progressProducts: "Ekstraksyon bann lartik",
    progressTotal: "Vérifikasyon total-la",
    progressFinalizing: "Finalizasyon tiké-la",
    analysisFootnote: "Optimización, OCR, magazin, bann lartik, total ek vérifikasyon.",
    analysisPleaseWait: "Atann in ti moman, nou lé an trin analiz out tiké.",
    savingPleaseWait: "Nou lé an trin anrezistré out tiké…",
    savingSmartShoppingInfo: "BudgetKazPei i anrezistr out bann zasha é i prépar bann pri pou Courses intelligentes.",
    savingWaitReminder: "Mersi atann ankor in ti moman.",
    manualReady: "OCR lé pa disponib : ou pé ranpli tiké-la amain.",
    store: "Magazin",
    date: "Dat",
    total: "Montan total",
    totalReview: "Total pou vérifié",
    totalReviewMessage: "BudgetKazPéi la pa réussi lir total-la bien. Vérifié ousa rant montan-la avan anrezistré.",
    estimatedLinesSum: "Som bann lign détecté an estimasyon :",
    category: "Kategori",
    items: "Bann lartik",
    addLine: "Azout in lign",
    remove: "Suprim",
    validateItem: "Valid lartik",
    itemValidated: "Lartik validé",
    save: "Anrezistré tiké-la",
    saveAnyway: "Anrezistré kan même",
    cancel: "Anilé",
    empty: "Nana poin tiké anrezistré pou linstan.",
    status: "Leta",
    open: "Ouvrir",
    deleteTicket: "Tir tike-la",
    confirmDelete: "Tike-la va sorti dann Mon bann tike. Depans, statistik, Mes courses ek bann done itil pou out liste courses va reste conserve.",
    duplicateTitle: "Tiké-la déjà anrezistré ?",
    duplicateMessage: "Sa tiké-la i semble déjà anrezistré. Ou veu azout ali kan même ?",
    duplicateAddAnyway: "Azout kan même",
    duplicateCancel: "Anilé",
    budgetArticlesBlockedTitle: "Tiké-la rekonu pou bidzé.",
    budgetArticlesBlockedMessage: "Bann lartik trouvé pa ase sir pou out Courses intelligentes.",
    budgetTransactionPossible: "Tranzaksyon posib : wi",
    smartShoppingNotFed: "Courses intelligentes : pa alimante",
    blockedSaveNotice: "Tiké-la va anrezistré pou out bidzé, mé bann lartik-la pa va servi pou out Courses intelligentes.",
    saveTicketChanges: RECEIPT_DETAIL_BUTTON_LABELS.kr,
    ticketChangesSaved: RECEIPT_DETAIL_CONFIRMATION_LABELS.kr,
    showDetectedLines: "War bann lign trouvé",
    hideDetectedLines: "Kasiet bann lign trouvé",
    itemNeedsReview: "Pou vérifié",
    itemNotUsedForSmartShopping: "Pa servi pou Courses intelligentes",
    articlesToReview: "Bann lartik pou vérifié",
    partialArticlesLabel: "Bidzé validé — nana lartik pou vérifié",
    correctArticles: "Korize bann lartik",
    unreliableDetectedLines: "Bann lign trouvé pa ase sir",
    viewDetails: "War detay",
    saved: "Tiké anrezistré.",
    deleted: "Tiké retiré dann listwar.",
    error: "Analiz-la pa marche. Ou pé réessayé ou ranpli amain.",
    quotaReached: "Quota atteint. Ou pé kan même ranpli amain.",
    discoveryEnded: "Out bann scans dékouvèrte lé terminé. Pass Premium pou continue scanner bann tiket.",
    intensiveUsage: "Pou sécurité, scanner-la i demande in vérification avant in nouvo analiz. Kontakte nout lekip pou continuer.",
    quotaLoading: "Nou pe charg out formule...",
    expenseCreated: "Dépans créée",
    noUser: "Utilisateur pa connecté.",
  },
}

function hasRealAiCall(metrics = {}) {
  return Boolean(metrics?.aiUsed || metrics?.openaiCalled || metrics?.visionUsed || metrics?.textAiUsed || Number(metrics?.openaiDurationMs || 0) > 0)
}

function getIsKreol(t) {
  const lang = String(t?.lang || "").toLowerCase()
  if (lang === "cr" || lang === "kreol") return true
  return String(t?.("nav", "dashboard") || "").toLowerCase().includes("tablo")
}

function emptyItem() {
  return {
    name: "",
    quantity: 1,
    unit_price: "",
    total_price: "",
    category: "alimentaire",
    confidence_score: null,
  }
}

function normalizeLabel(value = "") {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function isIsoDate(value = "") {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))
}


function isClearlyNonProductReceiptLine(value = "") {
  const raw = normalizeLabel(value)
  if (!raw) return true

  if (/\b(carte|corte)\s+bleue\b/.test(raw)) return true
  if (/\b(cb|especes|cash|paiement|monnaie|rendu)\b/.test(raw)) return true
  if (/\b(total|reste a payer|net a payer|a payer|tva|ttc|ht|operation|vente|bienvenue|duplicata|fidelite|client|points?)\b/.test(raw)) return true

  const productWords = [
    "chips", "rosette", "fuet", "tlj", "barre", "cereal", "cereale", "choco",
    "mimolette", "wimolette", "gouda", "camembert", "panenbert", "gouverneur",
    "crevette", "brocoli", "nugget", "nuggets", "huile", "kinder", "bueno",
    "salade", "pomme", "terre", "champignon", "echalote",
  ]
  const hasProductSignal = productWords.some(word => raw.includes(word))
    || /\b\d{8,14}\b/.test(raw)
    || /\b\d+(?:[,.]\d+)?\s*(g|gr|kg|ml|cl|l)\b/.test(raw)
    || /\b\d+\s*(tranches?|tr|x)\b/.test(raw)

  const sectionOnly = /^(charcuter(?:ie|te)?|epicer(?:ie|te)(?: sucree| salee)?|cremerie|crererie|surgeles|sungeles|surgele|boissons(?: sans alcool)?|ultra frais|volaille|ppi)(?:\s+(?:1s|ls|l5|is))?$/.test(raw)
  if (sectionOnly && !hasProductSignal) return true

  const tokens = raw.split(" ").filter(Boolean)
  const letters = raw.replace(/[^a-z]/g, "")
  if (!hasProductSignal && tokens.length <= 3 && letters.length <= 8) return true
  if (!hasProductSignal && tokens.every(token => token.length <= 3)) return true

  return false
}

function isBlockedReceiptItem(item = {}) {
  const name = normalizeLabel(item.name)
  const ocrName = normalizeLabel(item.ocr_name)
  const raw = name || ocrName
  const price = Number(item.total_price ?? item.price ?? item.unit_price ?? 0)

  if ((!name && !ocrName) || price <= 0) return true
  if (raw.includes("jeudi") || raw.includes("judith")) return true
  if (raw.includes("mdd") && (raw.includes("alcool") || raw.includes("remise") || raw.includes("10"))) return true
  if (raw.includes("prix promotion") || raw.includes("total") || raw.includes("carte bleue")) return true
  if (raw.includes("duplicata") || raw.includes("operation") || raw.includes("bienvenue")) return true
  if (raw.includes("ventilation") || raw.includes("tva") || raw.includes("ttc") || raw.includes(" ht ")) return true
  if (isClearlyNonProductReceiptLine(item.name || item.ocr_name || item.raw_text || item.source_line || "")) return true

  return false
}

function getReceiptItemStatusPresentation(item = {}) {
  const rawStatus = String(item.item_status || item.status || item.review_status || "")
    .trim()
    .toLowerCase()

  if (rawStatus === "user_validated" || rawStatus === "user validated") {
    return { label: "✓ Article validé", color: COLORS.green }
  }
  if (rawStatus === "trusted") {
    return { label: "✓ Article fiable", color: COLORS.green }
  }
  if (rawStatus === "needs_review" || rawStatus === "a_verifier") {
    return { label: "À vérifier", color: COLORS.yellow }
  }
  if (rawStatus === "rejected") {
    return { label: "Article non retenu", color: COLORS.red }
  }
  if (rawStatus === "detected") {
    return { label: "Article détecté", color: COLORS.muted }
  }

  return { label: "Statut de l’article indisponible", color: COLORS.muted }
}

function getValidDraftItems(draft = {}) {
  const scanStatus = String(draft.scan_status || "")
  const trustedAutoScan = isTrustedAutoScanPayload(draft)

  const hardReviewScan = !trustedAutoScan && (
    scanStatus.includes("partial_low_items") ||
    scanStatus.includes("long_manual_review")
  )

  return (draft.items || [])
    .filter(item => !isBlockedReceiptItem(item))
    .map(item => {
      const placeholder = /produit.*v.*rifier/.test(normalizeLabel(item.name))
      const confidence = Number(item.confidence_score ?? item.item_quality_score ?? 0)
      const lowConfidence = confidence > 0 && confidence < 70

      const forceReview =
        hardReviewScan ||
        item.needs_review ||
        placeholder ||
        lowConfidence

      const qualityStatus = forceReview
        ? "needs_review"
        : trustedAutoScan
          ? "trusted"
          : normalizeItemQualityStatus(item)

      const finalStatus = qualityStatus === "needs_review" ? "a_verifier" : qualityStatus

      return {
        ...item,
        name: String(item.name || item.ocr_name || "Produit à vérifier").trim(),
        total_price: item.total_price ?? item.price ?? item.unit_price ?? "",
        item_status: finalStatus,
        status: finalStatus,
        review_status: qualityStatus,
        needs_review: qualityStatus === "needs_review",
        item_quality_score: item.item_quality_score ?? item.confidence_score ?? (qualityStatus === "needs_review" ? 55 : 88),
      }
    })
}

function getDraftValidationError(draft = {}) {
  if (Number(draft.total_amount || 0) <= 0) {
    return draft.total_needs_review
      ? "BudgetKazPéi n'a pas pu lire le total avec certitude. Vérifiez ou saisissez le montant avant d'enregistrer."
      : "Montant total non détecté. Veuillez reprendre ou importer une image plus lisible du ticket."
  }

  return ""
}

function getCurrentMonthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
}

function getTicketMonthDiagnostic(purchaseDate) {
  const ticketDate = String(purchaseDate || "").slice(0, 10)
  const currentMonth = getCurrentMonthKey()
  const ticketMonth = /^\d{4}-\d{2}-\d{2}$/.test(ticketDate) ? ticketDate.slice(0, 7) : ""

  return {
    ticket_date: ticketDate || null,
    current_month: currentMonth,
    date_in_current_month: Boolean(ticketMonth && ticketMonth === currentMonth),
    save_blocked_reason: ticketMonth && ticketMonth !== currentMonth ? "ticket_outside_current_month" : "",
  }
}

function isScannedReceiptDraft(draft = {}, scanMetrics = null) {
  return draft?.ocr_status !== "manual" || Boolean(scanMetrics?.provider)
}

function getTicketOutsideCurrentMonthMessage(isKreol = false) {
  return isKreol
    ? "Tike-la le pa dann mwa-la. Nou pa pe azout ali dann depans mwa-la."
    : "Ce ticket n'appartient pas au mois en cours. Il ne peut pas être ajouté aux dépenses de ce mois."
}

function isTrustedScanResult(parsed = {}, validItems = []) {
  const expectedCount = Number(parsed.expected_items_count || 0)
  const total = Number(parsed.total_amount || 0)
  const scanStatus = String(parsed.scan_status || "")
  const itemsQualityStatus = String(parsed.items_quality_status || parsed.parser_debug?.items_quality_status || "")
  const smartShoppingSafe = parsed.smart_shopping_safe ?? parsed.parser_debug?.smart_shopping_safe

  if (isBudgetOkArticlesBlocked(parsed)) return false
  if (smartShoppingSafe === false) return false
  if (itemsQualityStatus === "blocked" || itemsQualityStatus === "needs_review") return false

  return (scanStatus.includes("budget_ok_articles_ok") || scanStatus.includes("trusted"))
    && total > 0
    && parsed.total_needs_review !== true
    && parsed.date_status === "detected"
    && Boolean(parsed.store_name || parsed.merchant_name)
    && expectedCount > 0
    && validItems.length === expectedCount
}

function isBudgetOkArticlesBlocked(parsed = {}) {
  const scanStatus = String(parsed.scan_status || parsed.final_scan_status || parsed.parser_debug?.final_scan_status || "")
  const budgetStatus = String(parsed.budget_status || parsed.parser_debug?.budget_status || "")
  const itemsQualityStatus = String(parsed.items_quality_status || parsed.parser_debug?.items_quality_status || "")
  const smartShoppingSafe = parsed.smart_shopping_safe ?? parsed.parser_debug?.smart_shopping_safe

  return scanStatus.includes("budget_ok_articles_blocked")
    || (budgetStatus === "reliable" && smartShoppingSafe === false)
    || (budgetStatus === "reliable" && itemsQualityStatus === "blocked")
}

function isBudgetOkArticlesPartial(receipt = {}) {
  const scanStatus = String(receipt.scan_status || receipt.final_scan_status || receipt.parser_debug?.final_scan_status || "")
  const itemsQualityStatus = String(receipt.items_quality_status || receipt.parser_debug?.items_quality_status || "")
  const smartShoppingSafe = receipt.smart_shopping_safe ?? receipt.parser_debug?.smart_shopping_safe
  const total = Number(receipt.total_amount || 0)

  return total > 0
    && receipt.total_needs_review !== true
    && (scanStatus.includes("budget_ok_articles_partial") || (smartShoppingSafe === true && itemsQualityStatus === "partial"))
}

function isBudgetReliableScannedReceipt(receipt = {}) {
  const total = Number(receipt.total_amount || 0)
  const scanStatus = String(receipt.scan_status || receipt.final_scan_status || receipt.parser_debug?.final_scan_status || "")
  const budgetStatus = String(receipt.budget_status || receipt.parser_debug?.budget_status || "")
  return total > 0
    && receipt.total_needs_review !== true
    && String(receipt.ocr_status || "").toLowerCase() !== "manual"
    && (budgetStatus === "reliable" || scanStatus.includes("budget_ok_articles_"))
}

function getReceiptLearningCounts(receipt = {}) {
  const items = Array.isArray(receipt.receipt_items) ? receipt.receipt_items : Array.isArray(receipt.items) ? receipt.items : []
  const usableItems = items.filter(item => !isBlockedReceiptItem(item))
  const trustedItems = usableItems.filter(item => isItemEligibleForSmartShopping(item))
  const storedTrusted = Number(receipt.trusted_items_count || receipt.parser_debug?.trusted_items_count || 0)
  const storedNeedsReview = Number(receipt.needs_review_items_count || receipt.parser_debug?.needs_review_items_count || 0)
  const storedReference = Number(receipt.real_items_count_if_known || receipt.parser_debug?.real_items_count_if_known || receipt.parser_debug?.raw_items_detected_by_vision || receipt.parser_debug?.reliable_items_detected_by_vision || 0)

  const trusted = trustedItems.length || storedTrusted
  const total = storedReference || usableItems.length || trusted + storedNeedsReview
  const needsReview = Math.max(0, total - trusted) || storedNeedsReview

  return { trusted, total, needsReview }
}

function getPartialArticleLabel(receipt = {}, txt) {
  const counts = getReceiptLearningCounts(receipt)
  if (counts.trusted > 0 && counts.total > counts.trusted) {
    return `${counts.trusted} article(s) exploitables / ${counts.total}`
  }
  if (counts.trusted > 0) return `${counts.trusted} article(s) exploitables`
  return txt.partialArticlesLabel
}

function getSmartShoppingUsedCount(receipt = {}) {
  const items = Array.isArray(receipt.receipt_items) ? receipt.receipt_items : Array.isArray(receipt.items) ? receipt.items : []
  const eligibleItemsCount = items.filter(item => !isBlockedReceiptItem(item) && isItemEligibleForSmartShopping(item)).length
  const parserDebug = receipt.parser_debug || {}
  const storedValues = [
    receipt.items_sent_to_smart_shopping_count,
    receipt.shopping_items_count,
    receipt.trusted_items_count,
    receipt.displayed_items_count,
    parserDebug.items_sent_to_smart_shopping_count,
    parserDebug.trusted_items_count,
    parserDebug.displayed_items_count,
  ]
    .map(value => Number(value || 0))
    .filter(value => Number.isFinite(value) && value > 0)

  return eligibleItemsCount || storedValues[0] || 0
}

function getDetectedReceiptItemsCount(receipt = {}) {
  const items = Array.isArray(receipt.receipt_items) ? receipt.receipt_items : Array.isArray(receipt.items) ? receipt.items : []
  const parserDebug = receipt.parser_debug || {}
  const storedValues = [
    receipt.real_items_count_if_known,
    receipt.items_detected,
    receipt.receipt_items_count,
    receipt.displayed_items_count,
    receipt.trusted_items_count,
    parserDebug.real_items_count_if_known,
    parserDebug.raw_items_detected_by_vision,
    parserDebug.reliable_items_detected_by_vision,
    parserDebug.displayed_items_count,
    parserDebug.trusted_items_count,
  ]
    .map(value => Number(value || 0))
    .filter(value => Number.isFinite(value) && value > 0)

  return items.filter(item => !isBlockedReceiptItem(item)).length || storedValues[0] || getSmartShoppingUsedCount(receipt)
}

function hasReliableBudgetForReceipt(receipt = {}) {
  const total = Number(receipt.total_amount || 0)
  const budgetStatus = String(receipt.budget_status || receipt.parser_debug?.budget_status || "")
  const scanStatus = String(receipt.scan_status || receipt.final_scan_status || receipt.parser_debug?.final_scan_status || "")
  const category = normalizeLabel(receipt.budget_category || receipt.category || "")

  return total > 0
    && receipt.total_needs_review !== true
    && (
      budgetStatus === "reliable"
      || scanStatus.includes("budget_ok_articles_")
      || Boolean(receipt.transaction_id)
      || category.includes("course")
      || receipt.is_food_ticket === true
    )
}

function formatBudgetCategoryLabel(receipt = {}) {
  const raw = String(receipt.budget_category || receipt.category || "").trim()
  const normalized = normalizeLabel(raw)
  const isFood = receipt.is_food_ticket === true
    || ["alimentaire", "food", "courses", "course", "groceries", "grocery"].some(value => normalized.includes(value))
    || (normalized.includes("other") || normalized.includes("divers"))

  if (isFood) return "Courses - alimentaire"
  if (!raw) return ""
  const category = CATEGORIES.find(item => item.id === raw)
  return category?.label || raw
}

function isTrustedAutoScanPayload(receipt = {}) {
  const scanStatus = String(receipt.scan_status || receipt.final_scan_status || receipt.parser_debug?.final_scan_status || "")
  const itemsQualityStatus = String(receipt.items_quality_status || receipt.parser_debug?.items_quality_status || "")
  const smartShoppingSafe = receipt.smart_shopping_safe ?? receipt.parser_debug?.smart_shopping_safe
  const total = Number(receipt.total_amount || 0)

  if (total <= 0 || receipt.total_needs_review === true) return false
  if (scanStatus.includes("budget_ok_articles_ok") || scanStatus.includes("trusted")) return true
  if (smartShoppingSafe === true && itemsQualityStatus === "trusted") return true
  if (receipt.primary_vision_trusted_for_smart_shopping === true || receipt.parser_debug?.primary_vision_trusted_for_smart_shopping === true) return true

  return false
}

function isLockedScannedReceipt(receipt = {}) {
  if (!isTrustedAutoScanPayload(receipt)) return false
  return String(receipt.ocr_status || "").toLowerCase() !== "manual"
}

function canFeedSmartShoppingFromDraft(draft = {}) {
  const scanStatus = String(draft.scan_status || "")
  if (draft.total_needs_review === true) return false
  if (isTrustedAutoScanPayload(draft)) return true
  if (isBudgetOkArticlesBlocked(draft)) return false
  if (draft.smart_shopping_safe === false || draft.parser_debug?.smart_shopping_safe === false) return false
  if (String(draft.items_quality_status || draft.parser_debug?.items_quality_status || "") === "blocked") return false
  if (scanStatus.includes("budget_needs_review") || scanStatus.includes("rejected")) return false
  return true
}

function receiptHasUnreliableArticleCount(receipt = {}) {
  if (isTrustedAutoScanPayload(receipt) || isBudgetOkArticlesPartial(receipt)) return false

  const scanStatus = String(receipt.scan_status || receipt.final_scan_status || receipt.parser_debug?.final_scan_status || "")
  const itemsQualityStatus = String(receipt.items_quality_status || receipt.parser_debug?.items_quality_status || "")
  const smartShoppingSafe = receipt.smart_shopping_safe ?? receipt.parser_debug?.smart_shopping_safe

  return scanStatus.includes("budget_ok_articles_blocked")
    || scanStatus.includes("partial_low_items")
    || scanStatus.includes("long_manual_review")
    || scanStatus.includes("long_usable_review")
    || scanStatus.includes("budget_needs_review")
    || smartShoppingSafe === false
    || itemsQualityStatus === "blocked"
    || itemsQualityStatus === "needs_review"
}

function getReceiptArticleCountLabel(receipt = {}, txt) {
  const usedCount = getSmartShoppingUsedCount(receipt)
  const detectedCount = getDetectedReceiptItemsCount(receipt)

  if (hasReliableBudgetForReceipt(receipt) && usedCount > 0) {
    if (detectedCount > usedCount) {
      return `Budget valide — ${usedCount} article(s) utilisés / ${detectedCount} détectés`
    }
    return `Budget valide — ${usedCount} article(s) utilisés`
  }

  if (hasReliableBudgetForReceipt(receipt)) {
    const scanStatus = String(receipt.scan_status || receipt.final_scan_status || receipt.parser_debug?.final_scan_status || "")
    const itemsQualityStatus = String(receipt.items_quality_status || receipt.parser_debug?.items_quality_status || "")
    const smartShoppingSafe = receipt.smart_shopping_safe ?? receipt.parser_debug?.smart_shopping_safe
    const explicitLabel = receipt.item_count_display_label || receipt.parser_debug?.item_count_display_label

    if (explicitLabel && !String(explicitLabel).toLowerCase().includes("non fiable")) {
      return String(explicitLabel).startsWith("Budget")
        ? String(explicitLabel)
        : `Budget valide — ${explicitLabel}`
    }

    if (scanStatus.includes("budget_ok_articles_partial") || itemsQualityStatus === "partial" || smartShoppingSafe === true) {
      return "Budget valide — articles partiellement exploitables"
    }

    return "Budget valide — détail des articles disponible"
  }

  if (isTrustedAutoScanPayload(receipt)) {
    return detectedCount > 0 ? `Budget valide — ${detectedCount} article(s) utilisés` : "Budget valide — articles reconnus"
  }

  if (isBudgetOkArticlesPartial(receipt)) {
    return getPartialArticleLabel(receipt, txt)
  }

  const explicitLabel = receipt.item_count_display_label || receipt.parser_debug?.item_count_display_label
  if (explicitLabel && (String(explicitLabel).includes("exploitable") || !/^\d+\s+article/i.test(String(explicitLabel)))) return explicitLabel
  if (receiptHasUnreliableArticleCount(receipt)) return txt.articlesToReview

  return detectedCount > 0 ? `${detectedCount} article(s)` : txt.unreliableDetectedLines
}

function getArticleCountDisplayInfo({ parsed = {}, items = [], trustedItems = [], needsReviewItems = [] }) {
  if (isTrustedAutoScanPayload(parsed)) {
    const trustedCount = trustedItems.length || items.filter(item => !isBlockedReceiptItem(item)).length
    return {
      displayed_items_count: trustedCount || null,
      displayed_items_count_source: "trusted_auto_scan",
      real_items_count_if_known: null,
      item_count_display_label: trustedCount > 0 ? `${trustedCount} article(s)` : "Articles reconnus",
    }
  }

  const expectedCount = Number(parsed.expected_items_count || parsed.expected_items_min || parsed.declared_items_count || 0)
  const declaredCountKnown = expectedCount > 0 && String(parsed.expected_items_source || parsed.items_count_status || "").includes("declared")
  const itemsQualityStatus = String(parsed.items_quality_status || parsed.parser_debug?.items_quality_status || "")
  const smartShoppingSafe = parsed.smart_shopping_safe ?? parsed.parser_debug?.smart_shopping_safe
  if (smartShoppingSafe === true && trustedItems.length > 0 && (itemsQualityStatus === "partial" || needsReviewItems.length > 0)) {
    const referenceCount = expectedCount || items.length || trustedItems.length + needsReviewItems.length
    return {
      displayed_items_count: trustedItems.length,
      displayed_items_count_source: "partial_trusted_items_count",
      real_items_count_if_known: referenceCount || null,
      item_count_display_label: `${trustedItems.length} article(s) exploitables / ${referenceCount || items.length}`,
    }
  }

  const blocked = isBudgetOkArticlesBlocked(parsed)
    || smartShoppingSafe === false
    || itemsQualityStatus === "blocked"
    || itemsQualityStatus === "needs_review"

  if (blocked) {
    return {
      displayed_items_count: null,
      displayed_items_count_source: "blocked_unreliable",
      real_items_count_if_known: declaredCountKnown ? expectedCount : null,
      item_count_display_label: "Articles à vérifier",
    }
  }

  if (declaredCountKnown && trustedItems.length === expectedCount) {
    return {
      displayed_items_count: expectedCount,
      displayed_items_count_source: "declared_trusted_count",
      real_items_count_if_known: expectedCount,
      item_count_display_label: `${expectedCount} article(s)`,
    }
  }

  if (smartShoppingSafe === true && trustedItems.length > 0 && trustedItems.length === items.length) {
    return {
      displayed_items_count: trustedItems.length,
      displayed_items_count_source: "trusted_items_count",
      real_items_count_if_known: declaredCountKnown ? expectedCount : null,
      item_count_display_label: `${trustedItems.length} article(s)`,
    }
  }

  return {
    displayed_items_count: null,
    displayed_items_count_source: "unknown_or_unreliable",
    real_items_count_if_known: declaredCountKnown ? expectedCount : null,
    item_count_display_label: "Articles à vérifier",
  }
}

function getScanResultMessage({ parsed = {}, detectedItemsCount = 0, issues = [], isKreol = false }) {
  const scanStatus = String(parsed.scan_status || "")

  if (isBudgetOkArticlesBlocked(parsed)) {
    return isKreol
      ? "Tiké-la rekonu pou bidzé. Bann lartik trouvé pa ase sir pou out Courses intelligentes."
      : "Ticket reconnu pour le budget. Les articles détectés ne sont pas assez fiables pour vos Courses intelligentes."
  }

  if (isTrustedScanResult(parsed, Array(detectedItemsCount).fill(true))) {
    return isKreol
      ? `Tiké-la lé bien lir - ${detectedItemsCount} lartik trouvé.`
      : `Ticket lu avec succès - ${detectedItemsCount} articles détectés.`
  }

  if (isBudgetOkArticlesPartial(parsed)) {
    const counts = getReceiptLearningCounts(parsed)
    return isKreol
      ? `Bidzé validé - ${counts.trusted || detectedItemsCount} lartik eksplwatab, ${counts.needsReview} pou vérifié.`
      : `Budget valide - ${counts.trusted || detectedItemsCount} article(s) exploitables, ${counts.needsReview} à vérifier.`
  }

  if (scanStatus.includes("usable_review")) {
    if (scanStatus.includes("long_usable_review")) {
      return isKreol
        ? "Tike long-la le lir an parti. Verifie bann lalinn avan anrezistre."
        : "Ticket long lu partiellement. Vérifiez les lignes avant d'enregistrer."
    }

    return isKreol
      ? "Tiké-la lé lir, vérifié vitman bann zinfo avan anrezistré."
      : "Ticket lu, vérifiez rapidement les informations avant d'enregistrer."
  }

  if (scanStatus.includes("long_manual_review")) {
    return isKreol
      ? "Tike-la ankor difisil pou lir. Korize bann zinformasyon avan anrezistre."
      : "Le ticket reste difficile à lire. Corrigez les informations avant d'enregistrer."
  }

  const partialScan = scanStatus.includes("partial") || issues.includes("items_total_mismatch")
  if (partialScan) {
    return isKreol
      ? `Tiké-la lir an parti - vérifié bann lign trouvé (${detectedItemsCount} lartik).`
      : `Ticket lu partiellement - vérifiez les lignes détectées (${detectedItemsCount} article(s)).`
  }

  if (detectedItemsCount >= 3) {
    return isKreol
      ? `Tiké anrezistré - ${detectedItemsCount} lartik trouvé.`
      : `Ticket enregistré avec succès - ${detectedItemsCount} articles détectés.`
  }

  if (detectedItemsCount === 0) {
    return isKreol
      ? "Tike anrezistre, me okenn lartik trouve. Ou pe azout bann lign amain."
      : "Ticket enregistré, mais aucun article détecté. Vous pouvez ajouter les lignes manuellement."
  }

  return isKreol
    ? `Tiké-la lir an parti - vérifié bann lign trouvé (${detectedItemsCount} lartik).`
    : `Ticket lu partiellement - vérifiez les lignes détectées (${detectedItemsCount} article(s)).`
}

function buildScannerSummary({ parsed = {}, items = [], metrics = {}, importResult = {}, duplicateDetected = false, duplicateConfirmed = false }) {
  const trustedItems = items.filter(item => isItemEligibleForSmartShopping(item))
  const needsReviewItems = items.filter(item => !trustedItems.includes(item))
  const countDisplay = getArticleCountDisplayInfo({ parsed, items, trustedItems, needsReviewItems })
  const rejectedLines = parsed.parser_debug?.rejected_lines || parsed.rejected_lines || metrics?.rejectedLines || []
  const rejectedReasons = Array.isArray(rejectedLines)
    ? rejectedLines.map(line => line?.reason).filter(Boolean)
    : []
  const dateDiagnostic = getTicketMonthDiagnostic(parsed.purchase_date)

  return {
    provider: metrics?.provider || parsed.provider || parsed.source || "local",
    scan_strategy_used: metrics?.scanStrategyUsed || parsed.scan_strategy_used || metrics?.scan_strategy_used || "",
    ai_calls_count: Number(metrics?.scanAiCallsCount || metrics?.aiCallsCount || metrics?.scan_ai_calls_count || 0),
    inputTokens: Number(metrics?.inputTokens || metrics?.input_tokens || 0),
    expected_items_count: Number(parsed.expected_items_count || parsed.expected_items_min || 0),
    items_detected: items.length,
    trusted_items: Number(metrics?.trustedItemsCount ?? parsed.parser_debug?.trusted_items_count ?? trustedItems.length),
    needs_review_items: Number(metrics?.needsReviewItemsCount ?? parsed.parser_debug?.needs_review_items_count ?? needsReviewItems.length),
    rejected_items: Number(metrics?.rejectedItemsCount ?? parsed.parser_debug?.rejected_items_count ?? parsed.parser_debug?.rejected_lines_count ?? metrics?.rejectedLinesCount ?? rejectedReasons.length ?? 0),
    rejected_reasons: [...new Set(rejectedReasons)].slice(0, 8),
    trusted_items_ratio: metrics?.trustedItemsRatio ?? parsed.parser_debug?.trusted_items_ratio ?? null,
    items_quality_status: metrics?.itemsQualityStatus || parsed.parser_debug?.items_quality_status || "",
    items_sent_to_smart_shopping_count: Number(importResult?.smartShoppingEligibleItems ?? metrics?.itemsSentToSmartShoppingCount ?? parsed.parser_debug?.items_sent_to_smart_shopping_count ?? trustedItems.length),
    items_excluded_from_smart_shopping_count: Number(importResult?.smartShoppingExcludedItems ?? metrics?.itemsExcludedFromSmartShoppingCount ?? parsed.parser_debug?.items_excluded_from_smart_shopping_count ?? needsReviewItems.length),
    displayed_items_count: countDisplay.displayed_items_count,
    displayed_items_count_source: countDisplay.displayed_items_count_source,
    real_items_count_if_known: countDisplay.real_items_count_if_known,
    item_count_display_label: countDisplay.item_count_display_label,
    items_excluded_reasons_summary: metrics?.itemsExcludedReasonsSummary || parsed.parser_debug?.items_excluded_reasons_summary || {},
    smart_shopping_blocked_reasons: metrics?.smartShoppingBlockedReasons || parsed.smart_shopping_blocked_reasons || parsed.parser_debug?.smart_shopping_blocked_reasons || [],
    section_subtotals_rejected_count: Number(metrics?.sectionSubtotalsRejectedCount ?? parsed.parser_debug?.section_subtotals_rejected_count ?? 0),
    section_subtotals_rejected_lines: metrics?.sectionSubtotalsRejectedLines || parsed.parser_debug?.section_subtotals_rejected_lines || [],
    rejected_section_subtotal_examples: (metrics?.sectionSubtotalsRejectedLines || parsed.parser_debug?.section_subtotals_rejected_lines || []).slice(0, 8),
    items_kept_lines: metrics?.itemsKeptLines || parsed.parser_debug?.items_kept_lines || [],
    items_rejected_lines: metrics?.itemsRejectedLines || parsed.parser_debug?.items_rejected_lines || rejectedLines,
    item_quality_summary: metrics?.itemQualitySummary || parsed.parser_debug?.item_quality_summary || {},
    budget_reliable: metrics?.budgetReliable ?? parsed.parser_debug?.budget_reliable ?? null,
    smart_shopping_safe: metrics?.smartShoppingSafe ?? parsed.parser_debug?.smart_shopping_safe ?? null,
    budget_status: metrics?.budgetStatus || parsed.parser_debug?.budget_status || "",
    ticket_date: dateDiagnostic.ticket_date,
    current_month: dateDiagnostic.current_month,
    date_in_current_month: dateDiagnostic.date_in_current_month,
    save_blocked_reason: importResult?.transactionSkipReason === "ticket_outside_current_month" ? "ticket_outside_current_month" : dateDiagnostic.save_blocked_reason,
    date_raw_text: parsed.raw_date_detected || parsed.date_raw_text || "",
    date_source: parsed.date_source || parsed.date_status || "",
    total_status: parsed.total_needs_review ? "needs_review" : "trusted",
    total_source: parsed.total_source || "",
    split_status: metrics?.splitRetryUsed ? "used" : (metrics?.splitRetryEligible ? "eligible_not_used" : "not_used"),
    expected_items_source: parsed.expected_items_source || metrics?.expectedItemsSource || "",
    declared_items_count: parsed.declared_items_count || metrics?.declaredItemsCount || null,
    declared_items_raw_text: parsed.declared_items_raw_text || metrics?.declaredItemsRawText || "",
    recovery_ratio: parsed.recovery_ratio ?? metrics?.recoveryRatio ?? null,
    recovery_ratio_status: parsed.recovery_ratio_status || metrics?.recoveryRatioStatus || "",
    split_cost_warning: parsed.split_cost_warning ?? metrics?.splitCostWarning ?? false,
    local_ocr_available: metrics?.localOcrAvailable ?? null,
    local_ocr_attempted: metrics?.localOcrAttempted ?? null,
    local_ocr_engine: metrics?.localOcrEngine ?? "",
    local_ocr_import_status: metrics?.localOcrImportStatus ?? "",
    local_ocr_worker_status: metrics?.localOcrWorkerStatus ?? "",
    local_ocr_error_type: metrics?.localOcrErrorType ?? "",
    local_ocr_duration_ms: metrics?.localOcrDurationMs ?? null,
    local_ocr_error: metrics?.localOcrError ?? "",
    local_ocr_skipped_reason: metrics?.localOcrSkippedReason ?? "",
    browserTextLength_before_payload: metrics?.browserTextLengthBeforePayload ?? null,
    browserTextLength_sent_to_edge: metrics?.browserTextLengthSentToEdge ?? null,
    ai_called_after_local_ocr_technical_failure: metrics?.aiCalledAfterLocalOcrTechnicalFailure ?? null,
    ai_call_risk_reason: metrics?.aiCallRiskReason ?? "",
    should_skip_ai_due_to_local_ocr_failure: metrics?.shouldSkipAiDueToLocalOcrFailure ?? null,
    edge_text_length: metrics?.edgeTextLength ?? null,
    image_preprocessing_for_ocr: metrics?.imagePreprocessingForOcr ?? null,
    text_empty_reason: metrics?.textEmptyReason || "",
    expected_items_min_is_proven: metrics?.expectedItemsMinIsProven ?? null,
    recovery_ratio_denominator_source: metrics?.recoveryRatioDenominatorSource || "",
    recovery_ratio_blocked_reason: metrics?.recoveryRatioBlockedReason || "",
    image_quality_warning: metrics?.imageQualityWarning ?? false,
    final_scan_status: metrics?.finalScanStatus || parsed.final_scan_status || parsed.parser_debug?.final_scan_status || parsed.scan_status || "",
    scan_status_legacy: metrics?.scanStatusLegacy || parsed.scan_status_legacy || parsed.parser_debug?.scan_status_legacy || "",
    receipt_saved: Boolean(importResult?.receiptSaved || importResult?.receipt_id),
    receipt_id: importResult?.receipt_id || null,
    receipt_items_saved_count: Number(importResult?.receiptItemsCreated || 0),
    transaction_created: Boolean(importResult?.transactionCreated),
    transaction_updated: Boolean(importResult?.transactionUpdated),
    transaction_skip_reason: importResult?.transactionSkipReason || "",
    transaction_id: importResult?.transaction?.id || null,
    duplicate_detected: Boolean(duplicateDetected),
    duplicate_confirmed: Boolean(duplicateConfirmed),
  }
}

function inputStyle() {
  return {
    width: "100%",
    minHeight: 48,
    border: `1px solid ${COLORS.border}`,
    background: COLORS.cardLight,
    borderRadius: 14,
    color: COLORS.text,
    padding: "11px 13px",
    fontFamily: "inherit",
    fontSize: 15,
    outline: "none",
  }
}

function cardStyle(extra = {}) {
  return {
    background: COLORS.card,
    border: `1px solid ${COLORS.border}`,
    borderRadius: 22,
    padding: 18,
    boxShadow: "0 12px 30px rgba(15,23,42,.06)",
    ...extra,
  }
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()

    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }

    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("Image illisible."))
    }

    image.src = url
  })
}

// Android camera/gallery apps may return a landscape bitmap for the third
// segment even when the user photographed a vertical receipt. Normalize the
// bitmap itself before preview and OCR, and allow a manual 90° correction.
async function rotateLongTicketPhoto(file) {
  const image = await loadImageFromFile(file)
  const sourceWidth = image.naturalWidth || image.width
  const sourceHeight = image.naturalHeight || image.height
  if (!sourceWidth || !sourceHeight) throw new Error("Image illisible.")
  const scale = Math.min(1, 2400 / Math.max(sourceWidth, sourceHeight))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(sourceHeight * scale)
  canvas.height = Math.round(sourceWidth * scale)
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Rotation impossible.")
  ctx.fillStyle = "#FFFFFF"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.translate(canvas.width, 0)
  ctx.rotate(Math.PI / 2)
  ctx.drawImage(image, 0, 0, canvas.height, canvas.width)
  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.93))
  if (!blob) throw new Error("Rotation impossible.")
  return new File([blob], "ticket-portrait-" + Date.now() + ".jpg", {
    type: "image/jpeg",
    lastModified: Date.now(),
  })
}

async function normalizeLongTicketPortrait(file) {
  if (!file) return null
  const image = await loadImageFromFile(file)
  const width = image.naturalWidth || image.width
  const height = image.naturalHeight || image.height
  // A receipt segment should be portrait; a landscape photo is almost
  // certainly Android orientation metadata or an accidental phone rotation.
  if (width > height * 1.06) return rotateLongTicketPhoto(file)
  return file
}

async function mergeReceiptImagesVertically(files = []) {
  const validFiles = files.filter(Boolean)

  if (validFiles.length < 2) {
    throw new Error("Deux photos sont nécessaires.")
  }

  const images = await Promise.all(validFiles.map(loadImageFromFile))

  const naturalWidths = images
    .map(image => image.naturalWidth || image.width || 0)
    .filter(width => width > 0)

  const targetWidthInitial = Math.min(1280, Math.max(...naturalWidths, 900))
  const gap = 16

  function computeLayout(targetWidth) {
    const parts = images.map(image => {
      const width = image.naturalWidth || image.width || targetWidth
      const height = image.naturalHeight || image.height || targetWidth
      const scale = targetWidth / width

      return {
        image,
        width: Math.round(width * scale),
        height: Math.round(height * scale),
      }
    })

    const totalHeight = parts.reduce((sum, part) => sum + part.height, 0) + gap * (parts.length - 1)

    return { parts, totalHeight }
  }

  let targetWidth = targetWidthInitial
  let layout = computeLayout(targetWidth)

  const maxTotalHeight = 5200
  if (layout.totalHeight > maxTotalHeight) {
    targetWidth = Math.max(900, Math.round(targetWidth * (maxTotalHeight / layout.totalHeight)))
    layout = computeLayout(targetWidth)
  }

  const canvas = document.createElement("canvas")
  canvas.width = targetWidth
  canvas.height = layout.totalHeight

  const context = canvas.getContext("2d")
  if (!context) {
    throw new Error("Fusion image impossible.")
  }

  context.fillStyle = "#FFFFFF"
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = "high"

  let y = 0
  for (const part of layout.parts) {
    const x = Math.round((targetWidth - part.width) / 2)
    context.drawImage(part.image, x, y, part.width, part.height)
    y += part.height + gap
  }

  const blob = await new Promise(resolve => {
    canvas.toBlob(resolve, "image/jpeg", 0.86)
  })

  if (!blob) {
    throw new Error("Fusion image impossible.")
  }

  return new File([blob], `ticket-long-${validFiles.length}-photos-${Date.now()}.jpg`, {
    type: "image/jpeg",
    lastModified: Date.now(),
  })
}

export default function ReceiptsPage({
  user,
  isAdmin = false,
  t,
  isMobile = false,
  isPremium = false,
  isPremiumPlus = false,
  subscriptionLoading = false,
  onAddTransaction,
  onOpenReceipts,
  onOpenShoppingList,
}) {
  const canEditScanDetails = canEditScannedReceiptDetails({ isAdmin, userEmail: user?.email })
  const isKreol = getIsKreol(t)
  const txt = isKreol ? TEXT.kr : TEXT.fr
  const quota = useReceiptQuota({
    userId: user?.id,
    isPremium,
    isPremiumPlus,
    subscriptionLoading,
  })
  const cameraRef = useRef(null)
  const galleryRef = useRef(null)
  const longSegmentCameraRefs = useRef([])
  const longGalleryRef = useRef(null)

  const [mode, setMode] = useState("history")
  const [draft, setDraft] = useState(null)
  const [receipt, setReceipt] = useState(null)
  const [validationView, setValidationView] = useState("editor")
  const [receipts, setReceipts] = useState([])
  const [detail, setDetail] = useState(null)
  const [detailImageUrl, setDetailImageUrl] = useState("")
  const [message, setMessage] = useState("")
  const [scanAdvisorResult, setScanAdvisorResult] = useState(null)
  const [scanError, setScanError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [scanProgress, setScanProgress] = useState(null)
  const [duplicateReceipt, setDuplicateReceipt] = useState(null)
  const [allowDuplicateImport, setAllowDuplicateImport] = useState(false)
  const [scanMetrics, setScanMetrics] = useState(null)
  const [resumeDraft, setResumeDraft] = useState(null)
  const [pendingImagePath, setPendingImagePath] = useState(null)
  const [showBlockedDetectedLines, setShowBlockedDetectedLines] = useState(false)
  const [longTicketMode, setLongTicketMode] = useState(false)
  const [showScanInfo, setShowScanInfo] = useState(false)
  const scanNoticeSeen = useRef(false)
  const freeScanBlocked = !quota.loading && quota.plan === "free" && quota.reached
  const [longTicketPhotoCount, setLongTicketPhotoCount] = useState(null)
  const [longTicketFiles, setLongTicketFiles] = useState([null, null, null])
  const automatedScanDisabled = busy || quota.loading

  const globalCategory = draft?.items?.[0]?.category || "alimentaire"
  const receiptRows = useMemo(() => Array.isArray(receipts) ? receipts : [], [receipts])
  const showMethodActions = mode === "history"

  useEffect(() => {
    scanNoticeSeen.current = false
    setShowScanInfo(false)
  }, [user?.id])

  useEffect(() => {
    if (!freeScanBlocked) {
      if (!quota.loading) scanNoticeSeen.current = false
      return
    }
    if (busy || mode !== "history" || scanNoticeSeen.current) return
    scanNoticeSeen.current = true
    setShowScanInfo(true)
  }, [freeScanBlocked, quota.loading, busy, mode, user?.id])

  useEffect(() => {
    if (!showScanInfo) return
    const onKey = event => { if (event.key === "Escape") setShowScanInfo(false) }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [showScanInfo])

  function openSmallTicket() {
    if (automatedScanDisabled) return
    if (freeScanBlocked) { setShowScanInfo(true); return }
    cameraRef.current?.click()
  }

  useEffect(() => {
    if (!draft || !isBudgetOkArticlesBlocked(draft)) {
      setShowBlockedDetectedLines(false)
    }
  }, [draft?.scan_status, draft?.smart_shopping_safe, draft?.items_quality_status])

  useEffect(() => {
    refreshReceipts()
  }, [user?.id])

  useEffect(() => {
    const lastScan = getLastScanDraft()
    if (!lastScan?.receipt) return
    setResumeDraft(lastScan.receipt)
  }, [])

  function resumeLastScan() {
    if (!resumeDraft) return
    const items = Array.isArray(resumeDraft.items) && resumeDraft.items.length ? resumeDraft.items : [emptyItem()]
    setDraft({ ...resumeDraft, items })
    const nextValidationView = getReceiptScanValidationView({
      isPendingSave: Boolean(resumeDraft.python_scan_pending_save),
      reviewItemsCount: countItemsNeedingReview(items),
      totalNeedsReview: Boolean(resumeDraft.total_needs_review),
      requiresQuickReview: Boolean(resumeDraft.python_scan_decision?.requires_user_validation)
        || String(resumeDraft.items_quality_status || "").toLowerCase() === "partial",
    })
    setValidationView(nextValidationView)
    if (nextValidationView === "preview") {
      setMessage(buildScanPreviewSummary({
        detectedItemsCount: getValidDraftItems({ ...resumeDraft, items }).length,
        reviewItemsCount: countItemsNeedingReview(items),
        txt,
      }))
    }
    setResumeDraft(null)
    setScanError(null)
    setMode("validate")
  }

  function ignoreLastScan() {
    clearLastScanDraft()
    setResumeDraft(null)
  }

  async function refreshReceipts() {
    if (!user?.id) return

    try {
      const rows = await listReceipts({ userId: user?.id })
      setReceipts(rows)
    } catch (error) {
      console.error("Erreur chargement tickets:", error)
    }
  }

  function openMultiPhotoTicketMode(count) {
    if (automatedScanDisabled) return
    if (freeScanBlocked) { setShowScanInfo(true); return }
    setLongTicketMode(true)
    setLongTicketPhotoCount(count)
    setLongTicketFiles([null, null, null])
    setMessage("")
  }

  function openLongTicketMode() {
    openMultiPhotoTicketMode(3)
  }

  function resetLongTicketScan() {
    setLongTicketFiles([null, null, null])
    setLongTicketPhotoCount(null)
    setLongTicketMode(false)

    longSegmentCameraRefs.current.forEach(input => {
      if (input) input.value = ""
    })
    if (longGalleryRef.current) longGalleryRef.current.value = ""
  }

  function selectLongTicketPhotoCount(count) {
    setLongTicketPhotoCount(count)
    setLongTicketFiles([null, null, null])
    setMessage("")
  }

  function startLongTicketCamera() {
    if (!longTicketPhotoCount || automatedScanDisabled) return

    const nextIndex = longTicketFiles
      .slice(0, longTicketPhotoCount)
      .findIndex(file => !file)

    if (nextIndex < 0) return

    setMessage("")
    longSegmentCameraRefs.current[nextIndex]?.click()
  }

  async function handleLongTicketPart(index, file) {
    if (!file) return
    try {
      const portraitFile = await normalizeLongTicketPortrait(file)
      setLongTicketFiles(previous => previous.map((current, currentIndex) => (
        currentIndex === index ? portraitFile : current
      )))
      setMessage("")
    } catch {
      setMessage("Photo illisible. Reprenez-la ou choisissez-la depuis la galerie.")
    }
  }

  async function rotateLongTicketPart(index) {
    const file = longTicketFiles[index]
    if (!file || automatedScanDisabled) return
    try {
      const rotated = await rotateLongTicketPhoto(file)
      setLongTicketFiles(previous => previous.map((current, currentIndex) => (
        currentIndex === index ? rotated : current
      )))
      setMessage("")
    } catch {
      setMessage("Impossible de pivoter cette photo. Vous pouvez la reprendre.")
    }
  }

  async function handleLongTicketGallery(files) {
    const images = Array.from(files || []).filter(file => file?.type?.startsWith("image/"))
    if (!longTicketPhotoCount || images.length !== longTicketPhotoCount) {
      setMessage(txt.longTicketNeedCount(longTicketPhotoCount || 2))
      return
    }
    try {
      const portraits = await Promise.all(images.map(normalizeLongTicketPortrait))
      setLongTicketFiles(previous => previous.map((_, index) => portraits[index] || null))
      setMessage("")
    } catch {
      setMessage("Une des photos est illisible. Réessayez avec des images JPEG.")
    }
  }

  async function processCompletedScan(scan, sourceFile) {
    // Personal alias lookup is optional: scan must still work if history is unavailable.
    let parsed = scan.receipt
    try {
      parsed = await suggestPersonalAliasesForScan({ userId: user?.id, draft: parsed })
    } catch (aliasError) {
      console.warn("[scanner] Suggestions personnelles indisponibles", aliasError)
    }
    try {
      parsed = await attachVerifiedShoppingLinks({ userId: user?.id, draft: parsed })
    } catch (linkError) {
      console.warn("[scanner] Liens catalogue indisponibles", linkError)
    }
    setScanProgress({
      step: "finalizing",
      label: txt.analysisPreparing,
      progress: 92,
    })
    const dateDiagnostic = getTicketMonthDiagnostic(parsed.purchase_date)
    console.info("[scanner] ticket_date_month_check", dateDiagnostic)
    if (!dateDiagnostic.date_in_current_month) {
      setReceipt(null)
      setPendingImagePath(null)
      setScanMetrics(scan.metrics || null)
      setDraft(null)
      setDuplicateReceipt(null)
      setAllowDuplicateImport(false)
      setMode("history")
      setMessage(getTicketOutsideCurrentMonthMessage(isKreol))
      console.info("SCANNER_SUMMARY", buildScannerSummary({
        parsed,
        items: getValidDraftItems(parsed),
        metrics: scan.metrics || null,
        importResult: {
          receiptSaved: false,
          receiptItemsCreated: 0,
          transactionCreated: false,
          transactionUpdated: false,
          transactionSkipReason: "ticket_outside_current_month",
        },
      }))
      return
    }

    const imageToUpload = scan.optimizedFile || sourceFile
    const { imagePath } = await uploadReceiptImage({
      userId: user?.id,
      file: imageToUpload,
    })
    const scanStatus = String(parsed.scan_status || "")
    const requiresManualCorrection = ["partial_low_items", "manual_review_required", "long_manual_review"].some(status => scanStatus.includes(status)) || parsed.total_needs_review
    const requiresQuickReview = scanStatus.includes("usable_review") || scanStatus.includes("long_usable_review")
    if (requiresManualCorrection || requiresQuickReview) {
      setReceipt(null)
      setPendingImagePath(imagePath)
      setScanMetrics(scan.metrics || null)
      setDraft({ ...parsed, items: parsed.items.length ? parsed.items : [emptyItem()] })
      setValidationView("editor")
      setDuplicateReceipt(null)
      setAllowDuplicateImport(false)
      setMode("validate")
      const splitRetryUsed = Boolean(scan.metrics?.splitRetryUsed)
      const splitStillNeedsReview = splitRetryUsed && (String(parsed.scan_status || "").includes("manual_review_required") || String(parsed.scan_status || "").includes("long_manual_review"))
      const longUsableReview = String(parsed.scan_status || "").includes("long_usable_review")
      setMessage(!canEditScanDetails ? "" : isKreol
        ? splitStillNeedsReview
          ? "Tike-la ankor difisil pou lir. Korize bann zinformasyon avan anrezistre."
          : splitRetryUsed
            ? "Lektir renforcee Premium fini. Verifie bann zinfo avan anrezistre."
          : longUsableReview
            ? "Tike long-la le lir an parti. Verifie bann lalinn avan anrezistre."
          : requiresQuickReview
            ? "Tiké-la lé lir, vérifié vitman bann zinfo avan anrezistré."
            : "BudgetKazPéi la pa reisi lir total-la bien. Verifie ousa rant montan-la avan anrezistre."
        : splitStillNeedsReview
          ? "Le ticket reste difficile à lire. Corrigez les informations avant d'enregistrer."
          : splitRetryUsed
            ? "Lecture renforcée Premium terminée. Vérifiez les informations avant d'enregistrer."
          : longUsableReview
            ? "Ticket long lu partiellement. Vérifiez les lignes avant d'enregistrer."
          : requiresQuickReview
            ? "Ticket lu, vérifiez rapidement les informations avant d'enregistrer."
            : "BudgetKazPéi n'a pas pu lire le total avec certitude. Vérifiez ou saisissez le montant avant d'enregistrer.")
      return
    }

    const validationError = getDraftValidationError(parsed)
    if (validationError) {
      throw new ScanError("SCAN_PARSE_FAILED", validationError)
    }

    const duplicate = findDuplicateReceipt(parsed, receipts)
    if (duplicate) {
      setReceipt(null)
      setPendingImagePath(imagePath)
      setScanMetrics(scan.metrics || null)
      setDraft({ ...parsed, items: parsed.items.length ? parsed.items : [emptyItem()] })
      setValidationView("editor")
      setDuplicateReceipt(duplicate)
      setAllowDuplicateImport(false)
      setMode("validate")
      setMessage(isKreol
        ? "Sa tiké-la i semble déjà anrezistré. Ou pé anilé ou azout ali kan même."
        : "Ce ticket semble déjà enregistré. Vous pouvez annuler ou l'ajouter quand même.")
      return
    }

    const items = parsed.items.length ? parsed.items : [emptyItem()]
    const detectedItemsCount = getValidDraftItems({ ...parsed, items }).length
    const reviewItemsCount = countItemsNeedingReview(items)

    setReceipt(null)
    setPendingImagePath(imagePath)
    setScanMetrics(scan.metrics || null)
    setDraft({ ...parsed, items })
    setValidationView(getReceiptScanValidationView({
      isPendingSave: Boolean(parsed.python_scan_pending_save),
      reviewItemsCount,
      totalNeedsReview: Boolean(parsed.total_needs_review),
      requiresQuickReview: Boolean(parsed.python_scan_decision?.requires_user_validation)
        || String(parsed.items_quality_status || "").toLowerCase() === "partial",
      hasValidationError: Boolean(validationError),
    }))
    setDuplicateReceipt(null)
    setAllowDuplicateImport(false)
    setMode("validate")
    setMessage(canEditScanDetails ? buildScanPreviewSummary({
      detectedItemsCount,
      reviewItemsCount,
      txt,
    }) : "")
  }

  async function handleLongTicketScan() {
    const segments = longTicketFiles.slice(0, longTicketPhotoCount || 0)
    if (!longTicketPhotoCount || segments.length !== longTicketPhotoCount || segments.some(file => !file)) {
      setMessage(txt.longTicketMissing(longTicketPhotoCount || 2))
      return
    }

    if (!user?.id) {
      setMessage(txt.noUser)
      return
    }

    if (quota.loading) {
      setMessage(txt.quotaLoading)
      return
    }

    if (quota.reached) {
      if (quota.plan === "free") { setShowScanInfo(true); return }
      setMessage(getReceiptQuotaBlockingMessage(quota, txt))
      startManual({ keepError: true })
      return
    }

    setBusy(true)
    setMessage("")
    setScanError(null)

    const inputBytes = segments.reduce((sum, file) => sum + Number(file?.size || 0), 0)

    try {
      setMode("analysis")
      setScanProgress({
        step: "optimizing",
        label: txt.longTicketMerging(longTicketPhotoCount),
        progress: 5,
      })

      const scan = await scanLongReceiptWithConfiguredEngine(
        { segments },
        {
          onProgress: progress => setScanProgress(progress),
          plan: quota.plan,
        },
      )

      setScanProgress({
        step: "finalizing",
        label: txt.analysisPreparing,
        progress: 95,
      })

      const mergedFile = await mergeReceiptImagesVertically(segments)

      await processCompletedScan(scan, mergedFile)
      resetLongTicketScan()
    } catch (error) {
      console.error("Erreur scanner ticket long:", error)
      const details = getScanErrorDetails(error)
      const technicalMessage = String(details.technicalMessage || error.message || "")
      const isDateError = /date\/time field value out of range|invalid_ocr_date|date invalide/i.test(technicalMessage)
      setScanError(details)
      setMessage(isDateError
        ? "Ticket lu, mais la date a été estimée automatiquement. Réessayez l'enregistrement."
        : details.userMessage || txt.error)
      try {
        await createScanMetric({
          userId: user?.id,
          metrics: { imageInitialBytes: inputBytes, scanMode: "long_receipt" },
          status: "error",
          error: { code: details.code, message: details.technicalMessage },
        })
      } catch (metricError) {
        console.warn("Metrique scanner indisponible:", metricError)
      }
      const canRetakeLongTicket = [
        "long_receipt_overlap_unreliable",
        "overlap_not_found",
        "images_order_invalid",
        "image_quality_failed",
      ].includes(details.code)
      if (canRetakeLongTicket) {
        setMode("history")
      } else {
        startManual({ keepError: true })
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleFile(file) {
    if (!file) return

    if (!user?.id) {
      setMessage(txt.noUser)
      return
    }

    if (quota.loading) {
      setMessage(txt.quotaLoading)
      return
    }

    if (quota.reached) {
      if (quota.plan === "free") { setShowScanInfo(true); return }
      setMessage(getReceiptQuotaBlockingMessage(quota, txt))
      startManual({ keepError: true })
      return
    }

    setBusy(true)
    setMessage("")
    setScanError(null)

    try {
      setMode("analysis")
      setScanProgress({
        step: "optimizing",
        label: "Préparation...",
        progress: 5,
      })

      const scan = await scanReceiptWithConfiguredEngine(file, {
        onProgress: progress => setScanProgress(progress),
        plan: quota.plan,
      })

      await processCompletedScan(scan, file)
    } catch (error) {
      console.error("Erreur scanner ticket:", error)
      const details = getScanErrorDetails(error)
      const technicalMessage = String(details.technicalMessage || error.message || "")
      const isDateError = /date\/time field value out of range|invalid_ocr_date|date invalide/i.test(technicalMessage)
      setScanError(details)
      setMessage(isDateError
        ? "Ticket lu, mais la date a été estimée automatiquement. Réessayez l'enregistrement."
        : details.userMessage || txt.error)
      try {
        await createScanMetric({
          userId: user?.id,
          metrics: { imageInitialBytes: file.size },
          status: "error",
          error: { code: details.code, message: details.technicalMessage },
        })
      } catch (metricError) {
        console.warn("Metrique scanner indisponible:", metricError)
      }
      startManual({ keepError: true })
    } finally {
      setBusy(false)
    }
  }

  function startManual(options = {}) {
    if (!canEditScanDetails) {
      // Never open a manual editor for a non-administrator, even on scan failure.
      setDraft(null)
      setPendingImagePath(null)
      setMode("history")
      return
    }
    setReceipt(null)
    setDraft({ ...createManualReceiptDraft(), items: [emptyItem()] })
    setValidationView("editor")
    setDuplicateReceipt(null)
    setAllowDuplicateImport(false)
    setScanProgress(null)
    setScanMetrics(null)
    setPendingImagePath(null)
    if (!options.keepError) setScanError(null)
    setMode("validate")
  }

  async function autoSaveScan({ parsed, imagePath, metrics }) {
    console.info("[scanner] Auto-save: START", {
      store: parsed.store_name,
      total: parsed.total_amount,
      items: parsed.items.length || 0,
      payload: parsed,
    })
    console.info("[scanner] scan_summary", {
      total_detected: Number(parsed.total_amount || 0),
      merchant_detected: parsed.store_name || parsed.merchant_name || "",
      articles_regex_count: parsed.items.filter(item => item.source === "ocr_fallback" || item.item_source === "ocr_fallback").length || 0,
      articles_parser_count: parsed.items.filter(item => item.source === "parser").length || 0,
      articles_gpt_count: parsed.items.filter(item => !item.source || item.source === "gpt").length || 0,
      scan_status: parsed.scan_status || "success",
      processing_time_ms: parsed.scan_duration_ms || 0,
    })

    const validItems = getValidDraftItems(parsed)
    const trustedValidItems = validItems.filter(item => isItemEligibleForSmartShopping(item))
    const needsReviewValidItems = validItems.filter(item => !isItemEligibleForSmartShopping(item))
    const partialLabel = `${trustedValidItems.length} article(s) exploitables / ${validItems.length || trustedValidItems.length}`
    const draftToPersist = isTrustedAutoScanPayload(parsed)
      ? {
          ...parsed,
          items: validItems,
          smart_shopping_safe: true,
          items_quality_status: "trusted",
          item_count_display_label: `${validItems.length} article(s)`,
          scan_status: parsed.scan_status || "budget_ok_articles_ok",
          parser_debug: {
            ...(parsed.parser_debug || {}),
            smart_shopping_safe: true,
            items_quality_status: "trusted",
            trusted_items_count: validItems.length,
            needs_review_items_count: 0,
            displayed_items_count: validItems.length,
            displayed_items_count_source: "trusted_auto_scan",
            item_count_display_label: `${validItems.length} article(s)`,
          },
        }
      : isBudgetOkArticlesPartial(parsed)
        ? {
            ...parsed,
            items: validItems,
            smart_shopping_safe: true,
            items_quality_status: "partial",
            item_count_display_label: partialLabel,
            scan_status: "budget_ok_articles_partial",
            parser_debug: {
              ...(parsed.parser_debug || {}),
              smart_shopping_safe: true,
              items_quality_status: "partial",
              trusted_items_count: trustedValidItems.length,
              needs_review_items_count: needsReviewValidItems.length,
              displayed_items_count: trustedValidItems.length,
              displayed_items_count_source: "partial_trusted_items_count",
              item_count_display_label: partialLabel,
            },
          }
        : parsed
    const currentReceipt = await createReceipt({ userId: user?.id, draft: draftToPersist, imagePath })
    const importStartedAt = performance.now()
    const importResult = await importValidatedReceipt({
      userId: user?.id,
      receipt: currentReceipt,
      draft: draftToPersist,
      items: validItems,
    })
    const importDurationMs = Math.round(performance.now() - importStartedAt)
    console.info("[scanner] scan_persisted", {
      receipt_created: Boolean(currentReceipt.id),
      receipt_items_inserted: importResult.receiptItemsCreated || 0,
      processing_time_ms: importDurationMs,
    })

    try {
      const scanUsageIncremented = quota.plan === "free" || hasRealAiCall(metrics)
      if (scanUsageIncremented) {
        console.info("[scanner] Mise a jour scan_usage: START", { userId: user?.id, plan: quota.plan })
        await incrementScanUsage({
          userId: user?.id,
          plan: quota.plan,
          kind: "ai",
        })
        await quota.refresh?.()
        console.info("[scanner] Mise a jour scan_usage: OK")
      } else {
        console.info("[scanner] Mise a jour scan_usage: SKIP", { reason: "no_real_ai_call" })
      }

      await createScanMetric({
        userId: user?.id,
        receiptId: currentReceipt.id,
        metrics: {
          ...(metrics || {}),
          importDurationMs,
          itemsDetected: validItems.length,
          receiptItemsCreated: importResult.receiptItemsCreated || 0,
          shoppingItemsCreated: importResult.shoppingItemsCreated || 0,
          transactionCreated: importResult.transactionCreated === true,
          transactionUpdated: importResult.transactionUpdated === true,
          transactionSkipReason: importResult.transactionSkipReason || "",
          scanUsageIncremented,
          success: true,
        },
        status: "success",
      })
    } catch (usageError) {
      console.warn("[scanner] scan_usage ou scan_metrics ERREUR exacte:", usageError)
    }

    clearLastScanDraft()
    await refreshReceipts()
    window.dispatchEvent(new CustomEvent("budgetkazpei:transactions-updated"))
    console.info("SCANNER_SUMMARY", buildScannerSummary({
      parsed: draftToPersist,
      items: validItems,
      metrics,
      importResult: {
        ...importResult,
        receiptSaved: Boolean(currentReceipt.id),
        receipt_id: currentReceipt.id,
      },
    }))
    console.info("[scanner] Auto-save: OK", { receiptId: currentReceipt.id })
    return currentReceipt
  }

  function updateItem(index, updates) {
    setDraft(prev => ({
      ...prev,
      items: prev.items.map((item, itemIndex) => itemIndex === index
        ? {
            ...item,
            ...updates,
            _pre_save_validated: updates?._pre_save_validated === true
              ? true
              : false,
          }
        : item),
    }))
  }

  function validateDraftItem(index) {
    setDraft(prev => ({
      ...prev,
      items: prev.items.map((item, itemIndex) => {
        if (itemIndex !== index) return item

        const correctedName = String(
          item.corrected_name
          || item.name
          || item.ocr_name
          || "",
        ).trim()

        if (!correctedName) return item

        return {
          ...item,
          name: correctedName,
          corrected_name: correctedName,
          item_status: "user_validated",
          status: "user_validated",
          review_status: "trusted",
          needs_review: false,
          _pre_save_validated: true,
        }
      }),
    }))
  }

  function removeItem(index) {
    setDraft(prev => ({
      ...prev,
      items: prev.items.filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  async function handleSave() {
    if (!user?.id || !draft) return
    const validationError = getDraftValidationError(draft)
    if (validationError) {
      console.warn("[scanner] Validation bloquee", { reason: validationError, draft })
      setMessage(validationError)
      return
    }
    const validItems = getValidDraftItems(draft)

    setBusy(true)

    try {
      console.info("[scanner] Enregistrement centralise", { items: validItems.length })
      const currentReceipt = receipt || await createReceipt({ userId: user?.id, draft, imagePath: pendingImagePath })
      setReceipt(currentReceipt)
      const importStartedAt = performance.now()
      const importResult = await importValidatedReceipt({
        userId: user?.id,
        receipt: currentReceipt,
        draft,
        items: validItems,
      })
      const importDurationMs = Math.round(performance.now() - importStartedAt)

      try {
        await createScanMetric({
          userId: user?.id,
          receiptId: currentReceipt.id,
          metrics: {
            manualSave: draft.ocr_status === "manual",
            importDurationMs,
            itemsDetected: validItems.length,
            receiptItemsCreated: importResult.receiptItemsCreated || 0,
            shoppingItemsCreated: importResult.shoppingItemsCreated || 0,
            transactionCreated: importResult.transactionCreated === true,
            transactionUpdated: importResult.transactionUpdated === true,
            transactionSkipReason: importResult.transactionSkipReason || "",
            success: true,
          },
          status: "success",
        })
      } catch (metricError) {
        console.warn("[scanner] scan_metrics manuel indisponible", metricError)
      }

      setMessage(txt.saved)
      setDraft(null)
      setReceipt(null)
      setValidationView("editor")
      setPendingImagePath(null)
      setMode("history")
      await refreshReceipts()
      window.dispatchEvent(new CustomEvent("budgetkazpei:transactions-updated"))
    } catch (error) {
      console.error("[scanner] Enregistrement manuel ERREUR exacte", error)
      setMessage(`Enregistrement impossible : ${error.message || txt.error}`)
    } finally {
      setBusy(false)
    }
  }

  async function handleSmartImport(options = {}) {
    if (!user?.id || !draft) return
    const dateDiagnostic = getTicketMonthDiagnostic(draft.purchase_date)
    console.info("[scanner] ticket_date_month_check", dateDiagnostic)
    if (isScannedReceiptDraft(draft, scanMetrics) && !dateDiagnostic.date_in_current_month) {
      setMessage(getTicketOutsideCurrentMonthMessage(isKreol))
      console.info("SCANNER_SUMMARY", buildScannerSummary({
        parsed: draft,
        items: getValidDraftItems(draft),
        metrics: scanMetrics,
        importResult: {
          receiptSaved: false,
          receiptItemsCreated: 0,
          transactionCreated: false,
          transactionUpdated: false,
          transactionSkipReason: "ticket_outside_current_month",
        },
      }))
      return
    }

    const validationError = getDraftValidationError(draft)
    if (validationError) {
      console.warn("[scanner] Validation bloquee", { reason: validationError, draft })
      setMessage(validationError)
      return
    }
    const validItems = getValidDraftItems(draft)

    setBusy(true)
    setScanError(null)

    try {
      const duplicate = duplicateReceipt || findDuplicateReceipt(draft, receipts)

      if (duplicate && !allowDuplicateImport && !options.skipDuplicateCheck) {
        setDuplicateReceipt(duplicate)
        setMessage(isKreol ? txt.duplicateMessage : txt.duplicateMessage)
        setBusy(false)
        return
      }

      const draftToSave = duplicate
        ? { ...draft, duplicate_confirmed: true, duplicate_of_receipt_id: duplicate.id }
        : draft
      const currentReceipt = receipt || await createReceipt({ userId: user?.id, draft: draftToSave, imagePath: pendingImagePath })
      setReceipt(currentReceipt)
      const importStartedAt = performance.now()
      const importResult = await importValidatedReceipt({
        userId: user?.id,
        receipt: currentReceipt,
        draft: draftToSave,
        items: validItems,
      })
      const importDurationMs = Math.round(performance.now() - importStartedAt)

      try {
        const scanWasProcessed = draft.ocr_status !== "manual" || Boolean(scanMetrics?.provider)
        const scanUsageIncremented = scanWasProcessed && (quota.plan === "free" || hasRealAiCall(scanMetrics))
        if (scanUsageIncremented) {
          console.info("[scanner] Mise a jour scan_usage: START", { userId: user?.id, plan: quota.plan })
          await incrementScanUsage({
            userId: user?.id,
            plan: quota.plan,
            kind: "ai",
          })
          await quota.refresh?.()
          console.info("[scanner] Mise a jour scan_usage: OK")
        } else if (scanWasProcessed) {
          console.info("[scanner] Mise a jour scan_usage: SKIP", { reason: "no_real_ai_call" })
        }
        console.info("[scanner] Creation scan_metrics: START", { receiptId: currentReceipt.id })
        await createScanMetric({
          userId: user?.id,
          receiptId: currentReceipt.id,
          metrics: {
            ...(scanMetrics || {}),
            importDurationMs,
            itemsDetected: validItems.length,
            receiptItemsCreated: importResult.receiptItemsCreated || 0,
            shoppingItemsCreated: importResult.shoppingItemsCreated || 0,
            transactionCreated: importResult.transactionCreated === true,
            transactionUpdated: importResult.transactionUpdated === true,
            transactionSkipReason: importResult.transactionSkipReason || "",
            scanUsageIncremented,
            success: true,
          },
          status: "success",
        })
        console.info("[scanner] Creation scan_metrics: OK")
      } catch (usageError) {
        console.warn("[scanner] scan_usage ou scan_metrics ERREUR exacte:", usageError)
      }

      const importedShoppingCount = Number(importResult.shoppingItemsCreated || 0)
      const savedMessage = !canEditScanDetails && draft.ocr_status !== "manual" && importedShoppingCount > 0
        ? `${txt.saved} · ${importResult.shoppingItemsCreated} prix transmis à Courses intelligentes`
        : txt.saved
      setScanAdvisorResult(draft.ocr_status !== "manual" && importedShoppingCount > 0 ? { count: importedShoppingCount, message: savedMessage, userId: user?.id } : null)
      setMessage(savedMessage)
      setDraft(null)
      setReceipt(null)
      setDuplicateReceipt(null)
      setAllowDuplicateImport(false)
      setScanMetrics(null)
      setValidationView("editor")
      setPendingImagePath(null)
      setMode("history")
      clearLastScanDraft()
      await refreshReceipts()
      window.dispatchEvent(new CustomEvent("budgetkazpei:transactions-updated"))
      console.info("SCANNER_SUMMARY", buildScannerSummary({
        parsed: draftToSave,
        items: validItems,
        metrics: scanMetrics,
        importResult: {
          ...importResult,
          receiptSaved: Boolean(currentReceipt.id),
          receipt_id: currentReceipt.id,
        },
        duplicateDetected: Boolean(duplicate),
        duplicateConfirmed: Boolean(draftToSave.duplicate_confirmed),
      }))
    } catch (error) {
      console.error("[scanner] Import intelligent ERREUR exacte", error)
      const details = getScanErrorDetails(error)
      setScanError(details)
      setMessage(`Enregistrement impossible : ${error.message || details.technicalMessage || txt.error}`)
    } finally {
      setBusy(false)
    }
  }

  async function openDetail(row) {
    setBusy(true)

    try {
      const data = await getReceiptDetail({ receiptId: row.id, userId: user?.id })
      setDetail(data)
      setDetailImageUrl(await getReceiptImageUrl(data))
      setMode("detail")
    } catch (error) {
      console.error("Erreur detail ticket:", error)
      setMessage(txt.error)
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!detail || !window.confirm(txt.confirmDelete)) return

    setBusy(true)

    try {
      await deleteReceipt({ receipt: detail, userId: user?.id, removeBudget: false, removeLearning: false, reason: "user_removed_receipt" })
      setDetail(null)
      setDetailImageUrl("")
      setMode("history")
      setMessage(txt.deleted)
      await refreshReceipts()
    } catch (error) {
      console.error("Erreur suppression ticket:", error)
      setMessage(txt.error)
    } finally {
      setBusy(false)
    }
  }

  async function handleDeleteReceiptRow(row) {
    if (!row || !window.confirm(txt.confirmDelete)) return

    setBusy(true)
    try {
      await deleteReceipt({ receipt: row, userId: user?.id, removeBudget: false, removeLearning: false, reason: "user_removed_receipt" })
      setReceipts(prev => prev.filter(receiptRow => receiptRow.id !== row.id))
      setMessage(txt.deleted)
      await refreshReceipts()
    } catch (error) {
      console.error("Erreur suppression ticket:", error)
      setMessage(txt.error)
    } finally {
      setBusy(false)
    }
  }

  async function handleUpdateReceipt(payload = {}) {
    if (!detail || !user?.id) return
    if (isLockedScannedReceipt(detail)) {
      setMessage("Ce ticket est issu d'un scan fiable. Il est verrouille pour proteger vos Courses intelligentes.")
      return
    }

    setBusy(true)
    try {
      const next = await updateReceipt({ receiptId: detail.id, userId: user?.id, updates: payload })
      const mergedReceipt = { ...detail, ...next }
      const transactionResult = await upsertReceiptTransaction({
        userId: user?.id,
        receipt: mergedReceipt,
        draft: {
          ...mergedReceipt,
          total_needs_review: false,
          is_food_ticket: mergedReceipt.is_food_ticket ?? true,
        },
        transactionId: mergedReceipt.transaction_id,
      })
      setDetail(prev => ({ ...prev, ...next, transaction_id: transactionResult?.transaction?.id || next.transaction_id || prev?.transaction_id }))
      console.info("[scanner] receipt_update_transaction", {
        receipt_id: detail.id,
        transaction_created: Boolean(transactionResult?.created),
        transaction_updated: Boolean(transactionResult?.updated),
        transaction_skip_reason: transactionResult?.skipReason || "",
        transaction_id: transactionResult?.transaction?.id || null,
      })
      setMessage("Ticket mis à jour.")
      await refreshReceipts()
      window.dispatchEvent(new CustomEvent("budgetkazpei:transactions-updated"))
    } catch (error) {
      console.error("Erreur modification ticket:", error)
      setMessage(txt.error)
    } finally {
      setBusy(false)
    }
  }

  async function handleUpdateReceiptItem(itemId, updates, previousItem = null) {
    if (!detail || !user?.id) return
    if (isLockedScannedReceipt(detail)) {
      setMessage("Ce ticket est issu d'un scan fiable. Ses articles ne sont plus modifiables.")
      return
    }

    setBusy(true)
    try {
      const next = await updateReceiptItem({ itemId, userId: user?.id, updates })
      const updatedItem = { ...next, ...updates }
      setDetail(prev => ({
        ...prev,
        receipt_items: (prev.receipt_items || []).map(item => item.id === itemId ? { ...item, ...updatedItem } : item),
      }))

      if (detail.is_food_ticket && detail.transaction_id && isItemEligibleForSmartShopping(updatedItem)) {
        await syncShoppingItemsFromReceipt({
          userId: user?.id,
          transactionId: detail.transaction_id,
          receipt: {
            id: detail.id,
            store_name: detail.store_name,
            purchase_date: detail.purchase_date,
            scan_status: detail.scan_status,
          },
          items: [updatedItem],
        })
        window.dispatchEvent(new CustomEvent("budgetkazpei:transactions-updated"))
      }

      setMessage("Ligne mise à jour.")
    } catch (error) {
      console.error("Erreur modification ligne ticket:", error)
      setMessage(txt.error)
    } finally {
      setBusy(false)
    }
  }

  async function handleDeleteReceiptItem(itemId) {
    if (!detail || !user?.id) return
    if (isLockedScannedReceipt(detail)) {
      setMessage("Ce ticket est issu d'un scan fiable. Ses articles ne sont plus modifiables.")
      return
    }

    setBusy(true)
    try {
      await deleteReceiptItem({ itemId, userId: user?.id })
      setDetail(prev => ({
        ...prev,
        receipt_items: (prev.receipt_items || []).filter(item => item.id !== itemId),
      }))
      setMessage("Ligne supprimee.")
    } catch (error) {
      console.error("Erreur suppression ligne ticket:", error)
      setMessage(txt.error)
    } finally {
      setBusy(false)
    }
  }

  const handleReceiptDetailSave = async (payload = {}) => {
    if (!detail || !user?.id) return
    if (isLockedScannedReceipt(detail)) {
      setMessage("Ce ticket est issu d'un scan fiable. Il est verrouille pour proteger vos Courses intelligentes.")
      return
    }

    const { receiptUpdates, itemUpdates } = splitReceiptDetailSavePayload(payload)
    const hasReceiptUpdates = Boolean(receiptUpdates && Object.keys(receiptUpdates).length > 0)
    const hasItemUpdates = itemUpdates.length > 0

    if (!hasReceiptUpdates && !hasItemUpdates) {
      setMessage("Aucune modification a enregistrer.")
      return
    }

    console.info("[scanner] receipt_detail_save_requested", {
      receipt_id: detail.id,
      receipt_updates_present: hasReceiptUpdates,
      receipt_update_keys: Object.keys(receiptUpdates || {}),
      item_updates_count: itemUpdates.length,
      item_update_ids: itemUpdates.map(change => change?.itemId).filter(Boolean),
    })

    setBusy(true)
    try {
      let nextDetail = detail
      let transactionResult = null

      if (hasReceiptUpdates) {
        const nextReceipt = await updateReceipt({ receiptId: detail.id, userId: user?.id, updates: receiptUpdates })
        nextDetail = { ...nextDetail, ...nextReceipt }
        transactionResult = await upsertReceiptTransaction({
          userId: user?.id,
          receipt: nextDetail,
          draft: {
            ...nextDetail,
            total_needs_review: false,
            is_food_ticket: nextDetail.is_food_ticket ?? true,
          },
          transactionId: nextDetail.transaction_id,
        })
        nextDetail = {
          ...nextDetail,
          transaction_id: transactionResult?.transaction?.id || nextDetail.transaction_id,
        }
        console.info("[scanner] receipt_update_transaction", {
          receipt_id: detail.id,
          transaction_created: Boolean(transactionResult?.created),
          transaction_updated: Boolean(transactionResult?.updated),
          transaction_skip_reason: transactionResult?.skipReason || "",
          transaction_id: transactionResult?.transaction?.id || null,
        })
      }

      const syncedItems = []
      const aliasCandidates = []

      for (const change of itemUpdates) {
        const currentItem = (nextDetail.receipt_items || []).find(item => item.id === change.itemId) || change.previousItem || null
        const aliasCandidate = buildManualAliasLearningCandidate({
          itemId: change.itemId,
          previousItem: currentItem,
          item: { ...(currentItem || {}), ...(change.updates || {}) },
        })
        const nextItem = await updateReceiptItem({
          itemId: change.itemId,
          userId: user?.id,
          updates: change.updates,
          previousItem: currentItem,
          learnAlias: false,
        })
        const updatedItem = { ...(currentItem || {}), ...change.updates, ...(nextItem || {}) }
        nextDetail = {
          ...nextDetail,
          receipt_items: (nextDetail.receipt_items || []).map(item => item.id === change.itemId ? updatedItem : item),
        }
        aliasCandidates.push({
          itemId: change.itemId,
          previousItem: currentItem,
          item: updatedItem,
          candidate: aliasCandidate,
        })

        if (nextDetail.is_food_ticket && nextDetail.transaction_id && isItemEligibleForSmartShopping(updatedItem)) {
          syncedItems.push(updatedItem)
        }
      }

      if (syncedItems.length > 0) {
        await syncShoppingItemsFromReceipt({
          userId: user?.id,
          transactionId: nextDetail.transaction_id,
          receipt: {
            id: nextDetail.id,
            store_name: nextDetail.store_name,
            purchase_date: nextDetail.purchase_date,
            scan_status: nextDetail.scan_status,
          },
          items: syncedItems,
        })
      }

      if (aliasCandidates.length > 0) {
        console.info("[scanner] alias_learning_candidate_count", {
          receipt_id: nextDetail.id,
          count: aliasCandidates.length,
        })
        for (const aliasCandidate of aliasCandidates) {
          console.info("[scanner] alias_learning_candidate", {
            receipt_item_id: aliasCandidate.candidate?.itemId || aliasCandidate.itemId,
            raw_name: aliasCandidate.candidate?.rawName || null,
            previous_corrected_name: aliasCandidate.candidate?.previousCorrectedName || null,
            next_corrected_name: aliasCandidate.candidate?.nextCorrectedName || null,
            status: aliasCandidate.candidate?.status || null,
            should_attempt: Boolean(aliasCandidate.candidate?.shouldAttempt),
            skip_reason: aliasCandidate.candidate?.skipReason || "",
          })
        }

        const learnedItems = new Map()

        for (const candidate of aliasCandidates) {
          const learnedItem = await maybeLearnManualAliasForReceiptItem({
            itemId: candidate.itemId,
            userId: user?.id,
            item: candidate.item,
            previousItem: candidate.previousItem,
            candidate: candidate.candidate,
          })
          learnedItems.set(candidate.itemId, learnedItem || candidate.item)
        }

        nextDetail = {
          ...nextDetail,
          receipt_items: (nextDetail.receipt_items || []).map(item => learnedItems.get(item.id) || item),
        }
      }

      const successUiState = buildReceiptSaveSuccessUiState({
        rows: receiptRows,
        updatedReceipt: nextDetail,
        confirmationMessage: txt.ticketChangesSaved,
      })
      setReceipts(successUiState.nextRows)
      setDetail(successUiState.nextDetail)
      setDetailImageUrl(successUiState.nextDetailImageUrl)
      setMode(successUiState.nextMode)
      setMessage(successUiState.nextMessage)
      refreshReceipts()
      if (hasReceiptUpdates || syncedItems.length > 0) {
        window.dispatchEvent(new CustomEvent("budgetkazpei:transactions-updated"))
      }
    } catch (error) {
      console.error("Erreur modification ticket:", error)
      const failureUiState = buildReceiptSaveFailureUiState({
        mode,
        detail,
        detailImageUrl,
        message: `Enregistrement impossible : ${error?.message || txt.error}`,
      })
      setMode(failureUiState.nextMode)
      setDetail(failureUiState.nextDetail)
      setDetailImageUrl(failureUiState.nextDetailImageUrl)
      setMessage(failureUiState.nextMessage)
    } finally {
      setBusy(false)
    }
  }

  const handleReceiptDetailItemUpdate = async (itemId, updates, previousItem = null) => {
    if (!detail || !user?.id) return
    if (isLockedScannedReceipt(detail)) {
      setMessage("Ce ticket est issu d'un scan fiable. Ses articles ne sont plus modifiables.")
      return
    }

    setBusy(true)
    try {
      const currentItem = previousItem || (detail.receipt_items || []).find(item => item.id === itemId) || null
      const next = await updateReceiptItem({ itemId, userId: user?.id, updates, previousItem: currentItem })
      const updatedItem = { ...(currentItem || {}), ...updates, ...(next || {}) }
      setDetail(prev => ({
        ...prev,
        receipt_items: (prev.receipt_items || []).map(item => item.id === itemId ? { ...item, ...updatedItem } : item),
      }))

      if (detail.is_food_ticket && detail.transaction_id && isItemEligibleForSmartShopping(updatedItem)) {
        await syncShoppingItemsFromReceipt({
          userId: user?.id,
          transactionId: detail.transaction_id,
          receipt: {
            id: detail.id,
            store_name: detail.store_name,
            purchase_date: detail.purchase_date,
            scan_status: detail.scan_status,
          },
          items: [updatedItem],
        })
        window.dispatchEvent(new CustomEvent("budgetkazpei:transactions-updated"))
      }

      setMessage("Ligne mise a jour.")
    } catch (error) {
      console.error("Erreur modification ligne ticket:", error)
      setMessage(txt.error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="bkp-receipts-page" style={{ display: "flex", flexDirection: "column", gap: 18, paddingBottom: isMobile ? 24 : 0 }}>
      <div className="bkp-receipts-hero" style={cardStyle({ padding: isMobile ? 18 : 24, position: "relative" })}>
        <button
          type="button"
          onClick={() => setShowScanInfo(prev => !prev)}
          aria-expanded={showScanInfo}
          aria-label={txt.scanInfoAria}
          style={{
            position: "absolute", top: 14, right: 14, width: 40, height: 40,
            borderRadius: "50%", border: `1px solid ${COLORS.cyan}55`,
            background: `${COLORS.cyan}12`, color: COLORS.cyan,
            fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 900, cursor: "pointer",
          }}
        >
          i
        </button>
        <div style={{ color: COLORS.cyan, fontSize: 13, fontWeight: 900, marginBottom: 7 }}>
          {txt.scanTitle}
        </div>
        <h1 style={{ margin: 0, paddingRight: 48, color: COLORS.text, fontFamily: "'DM Serif Display', serif", fontSize: isMobile ? 30 : 38 }}>
          {txt.title}
        </h1>
        <div style={{ marginTop: 16, display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
          <strong style={{ color: quota.plan === "free" ? "#365E92" : "#38684A", fontSize: 16 }}>{quota.planLabel || (isPremium || isPremiumPlus ? "Premium" : "Gratuit")}</strong>
          <span style={{ color: COLORS.muted, fontSize: 13, fontWeight: 800 }}>
            {quota.loading ? "…" : (isKreol ? "Analyse de vos tickets" : "Analyse de vos tickets")}
          </span>
        </div>

      </div>

      {showScanInfo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={quota.plan === "free" ? (isKreol ? "Bann scans dékouvèrte" : "Vos scans découverte") : txt.privacyTitle}
          onClick={() => setShowScanInfo(false)}
          style={{
            position: "fixed", inset: 0, zIndex: 120, background: "rgba(3,10,24,.62)",
            display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
          }}
        >
          <div className="bkp-scan-info-panel" style={cardStyle({ width: "100%", maxWidth: 430, padding: 22, position: "relative", background: "#E5EEF8" })}>
            <button type="button" onClick={() => setShowScanInfo(false)} aria-label="Fermer" style={{
              position: "absolute", top: 12, right: 12, width: 40, height: 40, border: 0,
              background: "transparent", color: COLORS.text, fontSize: 25, cursor: "pointer",
            }}>×</button>
            <div style={{ color: COLORS.cyan, fontFamily: "Georgia, serif", fontSize: 28, fontWeight: 900, marginBottom: 12 }}>ⓘ</div>
            <h2 style={{ color: COLORS.text, margin: "0 42px 12px 0", fontFamily: "'DM Serif Display', serif" }}>{quota.plan === "free" ? (isKreol ? "Out bann scans dékouvèrte" : "Vos scans découverte") : txt.privacyTitle}</h2>
            {!quota.loading && quota.plan === "free" && (
              <div style={{ color: COLORS.text, lineHeight: 1.55, fontSize: 14, marginBottom: 14 }}>
                <p style={{ margin: "0 0 8px" }}>{isKreol ? "Lof Gratuit i permet aou scanne 3 tiké dann bann 30 promié zour." : "L’offre gratuite vous permet de scanner 3 tickets pendant les 30 premiers jours."}</p>
                <strong>{freeScanBlocked ? (Number(quota.used) >= 3 ? (isKreol ? "Ou la servi out 3 scans offerts." : "Vous avez utilisé vos 3 scans offerts.") : (isKreol ? "Out périod dékouvèrte lé fini." : "Votre période de découverte est terminée.")) : (isKreol ? `${quota.remaining} scan i reste aou.` : `${quota.remaining} scan${quota.remaining > 1 ? "s" : ""} offert${quota.remaining > 1 ? "s" : ""} restant${quota.remaining > 1 ? "s" : ""}.`)}</strong>
                {freeScanBlocked && <button className="bkp-offer-discover" type="button" onClick={event => { event.stopPropagation(); setShowScanInfo(false); requestAppSectionNavigation("premium") }} style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12, padding: "10px 14px", borderRadius: 12 }}><LockKeyhole size={16} aria-hidden="true" />{isKreol ? "Dékouv Premium" : "Découvrir Premium"}</button>}
              </div>
            )}
            <p style={{ color: COLORS.muted, lineHeight: 1.6, fontSize: 14 }}>{txt.privacy}{" "}
              <a onClick={event => event.stopPropagation()} href="/privacy#tickets-scanner" style={{ color: COLORS.cyan, fontWeight: 900 }}>{txt.privacyLink}</a>
            </p>
            <div style={{ height: 1, background: COLORS.border, margin: "16px 0" }} />
            <p style={{ color: COLORS.muted, lineHeight: 1.6, margin: 0, fontSize: 14 }}>{txt.foodHint}</p>
          </div>
        </div>
      )}

      {scanError && <ScanErrorMessage details={scanError} />}

      {message && (
        <div style={{
          background: "rgba(35,211,214,.13)",
          border: "1px solid rgba(35,211,214,.25)",
          color: COLORS.text,
          borderRadius: 16,
          padding: "16px 16px",
          fontSize: 13,
          fontWeight: 800,
        }}>
          {message}
          {mode === "history" && !busy && !scanError && scanAdvisorResult?.userId === user?.id && scanAdvisorResult?.message === message && (isPremium || isPremiumPlus) && (
            <div style={{ marginTop: 12, fontWeight: 500, lineHeight: 1.5 }}>
              <div>{isKreol ? `${scanAdvisorResult.count} lartik en plus dann out historique pou bann konsey mié adaptés à out labitid.` : `${scanAdvisorResult.count} articles de plus dans votre historique pour des conseils toujours mieux adaptés à vos habitudes.`}</div>
              <button type="button" onClick={() => handoffToAdvisor({ mode: "general", prompt: isKreol ? "Regarde out bann achats anrezistré ek di a moin kosa mi pé amélioré pou mon bidzé." : "Analyse mes achats enregistrés, notamment les plus récents, et propose-moi des économies adaptées à mes habitudes." })} style={{ display: "block", marginTop: 10, padding: "10px 14px", borderRadius: 12, border: "1px solid #A7C7C0", background: "#EDF7F3", color: "#24554A", fontWeight: 750, cursor: "pointer", fontFamily: "inherit" }}>
                {isKreol ? "Voir bann conseils su mon achats" : "Analyser mes achats avec le Conseiller"}
              </button>
            </div>
          )}
          {quota.safetyLimitReached && (
            <button type="button" onClick={() => requestAppSectionNavigation("contact")}
              style={{ display: "block", marginTop: 12, padding: "10px 14px",
                borderRadius: 12, border: "1px solid #A7C7C0",
                background: "#EDF7F3", color: "#24554A", fontWeight: 750,
                cursor: "pointer", fontFamily: "inherit" }}>
              {isKreol ? "Kontakte nout lekip" : "Contacter l'équipe"}
            </button>
          )}
        </div>
      )}

      {resumeDraft && (
        <div style={cardStyle({
          display: "grid",
          gridTemplateColumns: isMobile ? "1fr" : "1fr auto auto",
          alignItems: "center",
          gap: 10,
          padding: 14,
        })}>
          <div>
            <div style={{ color: COLORS.text, fontWeight: 950 }}>
              Scan en cours retrouve
            </div>
            <div style={{ color: COLORS.muted, fontSize: 13, marginTop: 3 }}>
              Vous pouvez reprendre le dernier ticket détecté ou l'ignorer.
            </div>
          </div>
          <button type="button" disabled={busy} onClick={resumeLastScan} style={{ minHeight: 42, borderRadius: 12, border: "none", background: COLORS.accent, color: "#fff", fontWeight: 950, padding: "0 14px" }}>
            Reprendre
          </button>
          <button type="button" disabled={busy} onClick={ignoreLastScan} style={{ minHeight: 42, borderRadius: 12, border: `1px solid ${COLORS.border}`, background: "transparent", color: COLORS.text, fontWeight: 950, padding: "0 14px" }}>
            Ignorer
          </button>
        </div>
      )}

      {showMethodActions && <ReceiptScanGuide isKreol={isKreol} />}

      <div style={{ display: showMethodActions ? "grid" : "none", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4, 1fr)", gap: 12 }}>
        <ActionButton
          label={txt.smallTicket}
          Icon={BkIcons.receipts}
          disabled={automatedScanDisabled}
          onClick={openSmallTicket}
          variant="primary"
        />
        <ActionButton
          label={txt.mediumTicket}
          Icon={BkIcons.receipts}
          disabled={automatedScanDisabled}
          onClick={() => openMultiPhotoTicketMode(2)}
          variant="secondary"
        />
        <ActionButton
          label={txt.largeTicket}
          Icon={BkIcons.receipts}
          disabled={automatedScanDisabled}
          onClick={openLongTicketMode}
          variant="special"
          active={longTicketMode}
        />
        {canEditScanDetails && (
          <ActionButton
            label={txt.manual}
            Icon={BkIcons.add}
            disabled={busy}
            onClick={startManual}
            variant="neutral"
          />
        )}
      </div>

      {showMethodActions && longTicketMode && (
        <div style={{ display: "grid", gap: 10, marginTop: -3, padding: "0 2px 2px" }}>
          {longTicketPhotoCount && (
            <>
              <div style={{ color: COLORS.text, fontSize: 14, fontWeight: 950 }}>
                {txt.longTicketSelected(longTicketPhotoCount)}
              </div>

              <div style={{
                display: "grid",
                gridTemplateColumns: isMobile
                  ? "1fr"
                  : `repeat(${longTicketPhotoCount}, minmax(0, 1fr))`,
                gap: 10,
                maxWidth: isMobile ? 440 : 760,
              }}>
                {Array.from({ length: longTicketPhotoCount }, (_, index) => (
                  <div key={index} style={{ display: "grid", gap: 7, minWidth: 0 }}>
                    <LongTicketPhotoSlot
                      label={txt.longTicketPart(index, longTicketPhotoCount)}
                      file={longTicketFiles[index]}
                      disabled={automatedScanDisabled}
                      takeLabel={txt.longTicketTakePart}
                      retakeLabel={txt.longTicketRetakePart}
                      readyLabel={txt.longTicketPartReady(index)}
                      onClick={() => longSegmentCameraRefs.current[index]?.click()}
                    />
                    {longTicketFiles[index] && (
                      <button
                        type="button"
                        disabled={automatedScanDisabled}
                        onClick={() => rotateLongTicketPart(index)}
                        aria-label={`Pivoter la photo ${index + 1} de 90 degrés`}
                        style={{
                          minHeight: 44,
                          border: `1px solid ${COLORS.border}`,
                          borderRadius: 12,
                          background: COLORS.cardLight,
                          color: COLORS.text,
                          fontWeight: 850,
                          cursor: "pointer",
                        }}
                      >
                        ↻ Pivoter la photo
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div style={{ color: COLORS.muted, fontSize: 12, fontWeight: 800 }}>
                {txt.longTicketReady(
                  longTicketFiles.slice(0, longTicketPhotoCount).filter(Boolean).length,
                  longTicketPhotoCount,
                )}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 8, maxWidth: isMobile ? 420 : 560 }}>
                <ActionButton
                  label={txt.longTicketCamera}
                  Icon={BkIcons.scan}
                  disabled={automatedScanDisabled || longTicketFiles.slice(0, longTicketPhotoCount).every(Boolean)}
                  onClick={startLongTicketCamera}
                  variant="primary"
                  compact
                />
                <ActionButton
                  label={txt.longTicketGallery}
                  Icon={BkIcons.receipts}
                  disabled={automatedScanDisabled}
                  onClick={() => longGalleryRef.current?.click()}
                  variant="secondary"
                  compact
                />
              </div>

              {longTicketFiles.slice(0, longTicketPhotoCount).every(Boolean) && (
                <ActionButton
                  label={txt.longTicketAnalyze(longTicketPhotoCount)}
                  Icon={BkIcons.scan}
                  disabled={automatedScanDisabled}
                  onClick={handleLongTicketScan}
                  compact
                />
              )}
            </>
          )}
        </div>
      )}

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={event => handleFile(event.target.files?.[0])} />
      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={event => handleFile(event.target.files?.[0])} />
      {[0, 1, 2].map(index => (
        <input
          key={index}
          ref={input => { longSegmentCameraRefs.current[index] = input }}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={event => {
            handleLongTicketPart(index, event.target.files?.[0])
            event.target.value = ""
          }}
        />
      ))}
      <input
        ref={longGalleryRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={event => {
          handleLongTicketGallery(event.target.files)
          event.target.value = ""
        }}
      />

      {mode === "analysis" && (
        <AnalysisScreen progress={scanProgress} txt={txt} />
      )}

      {mode === "validate" && draft && (
        <ValidationForm
          txt={txt}
          isAdmin={canEditScanDetails}
          draft={draft}
          busy={busy}
          validationView={validationView}
          duplicateReceipt={duplicateReceipt}
          allowDuplicateImport={allowDuplicateImport}
          setAllowDuplicateImport={setAllowDuplicateImport}
          showBlockedDetectedLines={showBlockedDetectedLines}
          setShowBlockedDetectedLines={setShowBlockedDetectedLines}
          setDraft={setDraft}
          updateItem={updateItem}
          validateItem={validateDraftItem}
          removeItem={removeItem}
          onOpenEditor={() => setValidationView("editor")}
          onSave={handleSmartImport}
          onCancel={() => {
            setDraft(null)
            setReceipt(null)
            setValidationView("editor")
            setDuplicateReceipt(null)
            setAllowDuplicateImport(false)
            setPendingImagePath(null)
            setScanMetrics(null)
            setScanProgress(null)
            clearLastScanDraft()
            setMode("history")
          }}
        />
      )}

      {mode === "history" && (
        <HistoryList
          txt={txt}
          isAdmin={canEditScanDetails}
          rows={receiptRows}
          busy={busy}
          onOpen={openDetail}
          onDelete={handleDeleteReceiptRow}
        />
      )}

      {mode === "detail" && detail && (
        <ReceiptDetail
          txt={txt}
          isAdmin={canEditScanDetails}
          receipt={detail}
          imageUrl={detailImageUrl}
          busy={busy}
          onBack={() => setMode("history")}
          onDelete={handleDelete}
          onUpdateReceipt={handleReceiptDetailSave}
          onUpdateItem={handleReceiptDetailItemUpdate}
          onDeleteItem={handleDeleteReceiptItem}
          onScanAnother={() => {
            setDetail(null)
            setDetailImageUrl("")
            setMode("history")
            openSmallTicket()
          }}
          onBackToTickets={() => {
            onOpenReceipts?.()
            setMode("history")
          }}
          onOpenShoppingList={onOpenShoppingList}
        />
      )}
    </div>
  )
}

function ScanErrorMessage({ details }) {
  return (
    <div style={{
      background: "rgba(239,68,68,.12)",
      border: "1px solid rgba(239,68,68,.35)",
      color: COLORS.text,
      borderRadius: 16,
      padding: 14,
      fontSize: 13,
      lineHeight: 1.5,
    }}>
      <strong>{details.title}</strong>
      <div>Cause probable : {details.userMessage}</div>
      <div>Action : {details.action}</div>
    </div>
  )
}

function LongTicketPhotoSlot({
  label,
  file,
  disabled,
  takeLabel,
  retakeLabel,
  readyLabel,
  onClick,
}) {
  const [previewUrl, setPreviewUrl] = useState("")

  useEffect(() => {
    if (!file) {
      setPreviewUrl("")
      return undefined
    }

    const objectUrl = URL.createObjectURL(file)
    setPreviewUrl(objectUrl)

    return () => URL.revokeObjectURL(objectUrl)
  }, [file])

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={`${label} — ${file ? retakeLabel : takeLabel}`}
      style={{
        minHeight: file ? 92 : 88,
        borderRadius: 16,
        border: `1px solid ${file ? COLORS.cyan : COLORS.border}`,
        background: file
          ? `color-mix(in srgb, ${COLORS.cyan} 8%, ${COLORS.card})`
          : COLORS.cardLight,
        color: COLORS.text,
        padding: "8px 10px",
        display: "grid",
        gridTemplateColumns: previewUrl ? "58px 1fr" : "1fr",
        gap: 10,
        alignItems: "center",
        textAlign: "left",
        fontFamily: "inherit",
        cursor: disabled ? "wait" : "pointer",
        opacity: disabled ? 0.58 : 1,
      }}
    >
      {previewUrl ? (
        <img
          src={previewUrl}
          alt=""
          style={{
            width: 58,
            height: 68,
            objectFit: "cover",
            borderRadius: 11,
            border: `1px solid ${COLORS.border}`,
            background: COLORS.card,
          }}
        />
      ) : null}

      <span style={{ display: "grid", gap: 6, minWidth: 0 }}>
        <span style={{ color: COLORS.text, fontSize: 13, fontWeight: 950, lineHeight: 1.35 }}>
          {label}
        </span>

        <span style={{ color: file ? COLORS.cyan : COLORS.muted, fontSize: 12, fontWeight: 850 }}>
          {file ? `✓ ${readyLabel}` : takeLabel}
        </span>

        {file && (
          <span style={{ color: COLORS.muted, fontSize: 11, fontWeight: 800 }}>
            {retakeLabel}
          </span>
        )}

        {!file && (
          <span style={{
            minHeight: 30,
            borderRadius: 11,
            border: `1px dashed ${COLORS.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: COLORS.cyan,
          }}>
            <BkIcons.scan size={18} aria-hidden="true" />
          </span>
        )}
      </span>
    </button>
  )
}

function ActionButton({
  label,
  Icon,
  onClick,
  disabled,
  muted = false,
  variant = "primary",
  active = false,
  compact = false,
}) {
  const resolvedVariant = muted && variant === "primary" ? "neutral" : variant

  const palettes = {
    primary: { background: "#DFEBCF", border: "#BDCFAB", color: "#3C592B", shadow: "none" },
    secondary: { background: "#E7DACD", border: "#D1BBA8", color: "#624732", shadow: "none" },
    special: { background: active ? "#EAD6DF" : "#F0DFE6", border: "#D8BFCB", color: "#724F61", shadow: "none" },
    neutral: { background: "#F0E8DF", border: "#D7C8B9", color: "#6B5342", shadow: "none" },
  }

  const palette = palettes[resolvedVariant] || palettes.primary

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`bkp-receipt-method bkp-receipt-method--${resolvedVariant}`}
      aria-pressed={resolvedVariant === "special" ? active : undefined}
      style={{
        minHeight: compact ? 46 : 58,
        border: `1px solid ${palette.border}`,
        borderRadius: 16,
        background: palette.background,
        color: palette.color,
        boxShadow: palette.shadow,
        fontWeight: 950,
        cursor: disabled ? "wait" : "pointer",
        fontFamily: "inherit",
        fontSize: compact ? 15 : 16,
        opacity: disabled ? 0.58 : 1,
        transition: "transform .18s ease, box-shadow .18s ease, background .18s ease, border-color .18s ease",
      }}
    >
      {Icon && <Icon size={18} style={{ marginRight: 8, verticalAlign: "text-bottom" }} />}
      {label}
    </button>
  )
}

function AnalysisScreen({ progress, txt }) {
  const value = progress.progress || 8
  const steps = buildAnalysisSteps(txt)
  const progressContent = resolveAnalysisProgressContent(progress, txt)
  const currentIndex = Math.max(0, steps.findIndex(([step]) => step === progressContent.step))

  return (
    <div style={{
      minHeight: "62vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    }}>
      <div style={cardStyle({ width: "100%", maxWidth: 520, textAlign: "center", padding: 28 })}>
        <div style={{ color: COLORS.cyan, fontSize: 13, fontWeight: 950, marginBottom: 10 }}>
          {txt.scanTitle}
        </div>
        <h2 style={{ color: COLORS.text, margin: "0 0 12px", fontSize: 28 }}>
          {txt === TEXT.kr ? "Analiz tiké-la" : "Analyse du ticket"}
        </h2>
        <div role="status" aria-live="polite" style={{ marginBottom: 18, padding: "12px 14px", borderRadius: 14, background: COLORS.cardLight, border: `1px solid ${COLORS.border}`, fontSize: 15, lineHeight: 1.5, fontWeight: 850, color: COLORS.text }}>
          {txt.analysisPleaseWait}
        </div>
        <div style={{ height: 12, borderRadius: 999, background: COLORS.cardLight, overflow: "hidden", border: `1px solid ${COLORS.border}` }}>
          <div style={{
            width: `${value}%`,
            height: "100%",
            borderRadius: 999,
            background: "#688A4F",
            transition: "width .35s ease",
          }} />
        </div>
        <div style={{ color: COLORS.text, fontWeight: 950, marginTop: 18 }}>
          {progressContent.title || progress.label || "Lecture..."}
        </div>
        <div style={{ display: "grid", gap: 8, marginTop: 16, textAlign: "left" }}>
          {steps.map(([step, label], index) => {
            const done = value >= 100 || index < currentIndex
            const active = step === progressContent.step
            return (
              <div key={step} style={{ color: done ? COLORS.green : active ? COLORS.cyan : COLORS.muted, fontSize: 13, fontWeight: 900 }}>
                {done ? "OK" : active ? "..." : "--"} {label}
              </div>
            )
          })}
        </div>
        <div style={{ color: COLORS.muted, fontSize: 13, marginTop: 8, lineHeight: 1.5 }}>
          Optimisation, OCR, magasin, produits, total et vérification.
        </div>
      </div>
    </div>
  )
}

function ValidationForm({
  txt,
  draft,
  isAdmin = false,
  busy,
  validationView,
  duplicateReceipt,
  allowDuplicateImport,
  setAllowDuplicateImport,
  showBlockedDetectedLines,
  setShowBlockedDetectedLines,
  setDraft,
  updateItem,
  validateItem,
  removeItem,
  onOpenEditor,
  onSave,
  onCancel,
}) {
  const validationError = getDraftValidationError(draft)
  const articlesBlocked = isBudgetOkArticlesBlocked(draft)
  const partialLowItems = String(draft?.scan_status || "").includes("partial_low_items") || articlesBlocked
  const displayDetectedLines = !articlesBlocked || showBlockedDetectedLines
  const visibleDraftItems = (draft.items || [])
    .map((item, index) => ({ item, index }))
    .filter(row => !isBlockedReceiptItem(row.item))
  // Recalculer depuis les lignes réellement affichées : estimated_items_sum fourni
  // par l'OCR peut inclure un sous-total et ne se met pas à jour après correction.
  const visibleItemsSumCents = visibleDraftItems.reduce((sum, { item }) => {
    const amount = Number(String(item.total_price ?? item.price ?? 0).replace(",", "."))
    return sum + (Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) : 0)
  }, 0)
  const visibleItemsSum = visibleItemsSumCents / 100
  // A correct receipt total does not prove every product was recognized.
  // Show a short discrepancy warning, without forcing line-by-line editing.
  const ticketTotalCents = Math.round(Number(draft.total_amount || 0) * 100)
  const linesGapCents = ticketTotalCents > 0 && visibleItemsSumCents > 0
    ? ticketTotalCents - visibleItemsSumCents : 0
  const hasLinesGap = Math.abs(linesGapCents) > 1
  const linesGapNotice = hasLinesGap
    ? (txt === TEXT.kr
      ? `In lékar dé ${formatMontant(Math.abs(linesGapCents) / 100)} ant total tiké é bann lartik trouvé. Vérifié si nana in lartik mankan ou in rémiz.`
      : `Écart de ${formatMontant(Math.abs(linesGapCents) / 100)} entre le total et les articles détectés. Un article ou une remise peut manquer.`)
    : ""
  const editableDraftItems = (draft.items || [])
    .map((item, index) => ({ item, index }))
    .filter(row => {
      const ocrName = String(row.item?.ocr_name || "").trim()

      // In edit mode, visibility must not depend on the text currently being typed.
      // For scanned rows, use the immutable OCR label to decide whether the row is
      // a real product. For manual/user-added rows, keep the row visible even when
      // the input is temporarily empty while the user rewrites the designation.
      if (!ocrName) return true

      return !isBlockedReceiptItem({
        ...row.item,
        name: ocrName,
      })
    })
  const detectedItemsCount = visibleDraftItems.length
  const reviewItemsCount = countItemsNeedingReview(visibleDraftItems.map(row => row.item))
  const previewSummary = buildScanPreviewSummary({
    detectedItemsCount,
    reviewItemsCount,
    txt,
  })

  const simpleScan = !isAdmin
  const trustedPriceCount = draft.is_food_ticket && !draft.total_needs_review && !String(draft.scan_status || "").includes("manual_review_required")
    ? getValidDraftItems(draft).filter(item => isItemEligibleForSmartShopping(item)).length
    : 0
  if (simpleScan) {
    const totalValue = Number(draft.total_amount || 0)
    return (
      <div style={cardStyle({ display: "grid", gap: 14, maxWidth: 520, margin: "0 auto", width: "100%", boxSizing: "border-box" })}>
        <h2 style={{ color: COLORS.text, margin: 0, fontSize: 22 }}>
          {txt.ticketReady}
        </h2>
        <div style={{ color: COLORS.muted, fontSize: 13 }}>
          {[draft.store_name, draft.purchase_date].filter(Boolean).join(" · ")}
        </div>
        <div style={{ background: COLORS.cardLight, borderRadius: 16, padding: "18px 12px", textAlign: "center" }}>
          <div style={{ color: COLORS.muted, fontSize: 13 }}>{txt.total}</div>
          {totalValue > 0 && !draft.total_needs_review ? (
            <strong style={{ color: COLORS.text, display: "block", fontSize: 32, marginTop: 5 }}>{formatMontant(totalValue)}</strong>
          ) : (
            <div style={{ color: COLORS.yellow, fontWeight: 800, marginTop: 6 }}>
              {txt.totalReview || txt.total}
            </div>
          )}
        </div>
        {(totalValue <= 0 || draft.total_needs_review) && (
          <div role="status" style={{ color: COLORS.muted, fontSize: 13 }}>
            {txt.totalReview || txt.total} — {txt === TEXT.kr
              ? "Repran in foto pli net pou lir total-la."
              : "Reprenez une photo plus lisible pour détecter le total."}
          </div>
        )}
        <div style={{ color: COLORS.muted, fontSize: 13, textAlign: "center" }}>
          {getValidDraftItems(draft).length} {txt === TEXT.kr ? "linn itilizab" : "lignes exploitables"}
        </div>
        {/* Keep technical line-balance diagnostics for administrators only. */}
        {busy && <SavingReceiptNotice txt={txt} />}
        {trustedPriceCount > 0 && (
          <div style={{ color: COLORS.green, fontSize: 13, fontWeight: 800, textAlign: "center" }}>
            {trustedPriceCount} {txt === TEXT.kr ? "pri pou Courses intelligentes" : "prix proposés à Courses intelligentes"}
          </div>
        )}
        {duplicateReceipt && !allowDuplicateImport && (
          <div style={{ display: "grid", gap: 8, padding: 12, border: `1px solid ${COLORS.border}`, borderRadius: 12 }}>
            <strong style={{ color: COLORS.yellow }}>{txt.duplicateTitle}</strong>
            <div style={{ color: COLORS.muted, fontSize: 13 }}>{txt.duplicateMessage}</div>
            <button type="button" style={{ ...inputStyle(), cursor: "pointer" }} onClick={() => {
              setAllowDuplicateImport(true)
              setDraft(prev => ({ ...prev, duplicate_confirmed: true, duplicate_of_receipt_id: duplicateReceipt.id }))
            }}>{txt.duplicateAddAnyway}</button>
          </div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.3fr)", gap: 10 }}>
          <ActionButton label={txt.cancel} onClick={onCancel} disabled={busy} variant="neutral" />
          <ActionButton label={busy ? txt.savingTicketShort : txt.saveTicket} onClick={onSave} disabled={busy || Boolean(validationError) || (duplicateReceipt && !allowDuplicateImport)} />
        </div>
      </div>
    )
  }

  if (validationView === "preview") {
    return (
      <div style={cardStyle()}>
        {busy && <SavingReceiptNotice txt={txt} />}
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 10, alignItems: "center", marginBottom: 14 }}>
          <div>
            <div style={{ color: COLORS.cyan, fontSize: 13, fontWeight: 950 }}>
              {txt.ticketReady}
            </div>
            <div style={{ color: COLORS.text, fontSize: 20, fontWeight: 950, marginTop: 4 }}>
              {txt.scanTitle}
            </div>
          </div>
          <MetaChip label={previewSummary} strong />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 150px), 1fr))", gap: 12 }}>
          <Field label={txt.store}>
            <div style={readOnlyFieldStyle()}>{draft.store_name || "—"}</div>
          </Field>
          <Field label={txt.date}>
            <div style={readOnlyFieldStyle()}>{draft.purchase_date || "—"}</div>
          </Field>
          <Field label={txt.total}>
            <div style={readOnlyFieldStyle()}>{formatMontant(Number(draft.total_amount || 0))}</div>
          </Field>
          <Field label={txt.items}>
            <div style={readOnlyFieldStyle()}>{txt.detectedItemsCount(detectedItemsCount)}</div>
          </Field>
        </div>

        {hasLinesGap && (
          <div role="status" style={{ marginTop: 14, color: COLORS.yellow, background: COLORS.cardLight, padding: "10px 12px", borderRadius: 12, fontSize: 13, fontWeight: 850 }}>
            {linesGapNotice}
          </div>
        )}
        <div style={{ marginTop: 16, color: COLORS.text, fontWeight: 950 }}>
          {txt.reviewItemsCount(reviewItemsCount)}
        </div>
        {reviewItemsCount === 0 && (
          <div style={{ color: COLORS.cyan, fontSize: 13, fontWeight: 850, marginTop: 6 }}>
            {txt.noMandatoryCorrection}
          </div>
        )}

        <div style={{ marginTop: 18, color: COLORS.text, fontWeight: 950 }}>
          {txt.showDetectedLines}
        </div>
        <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
          {visibleDraftItems.map(({ item, index }) => {
            const visibleName = getReceiptItemVisibleName(item)
            return (
              <div key={`${visibleName}-${index}`} style={{ background: COLORS.cardLight, border: `1px solid ${COLORS.border}`, borderRadius: 16, padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
                  <div style={{ color: COLORS.text, fontWeight: 900, lineHeight: 1.4 }}>
                    {visibleName}
                  </div>
                  <div style={{ color: COLORS.muted, fontSize: 13, whiteSpace: "nowrap" }}>
                    {formatMontant(Number(item.total_price || item.unit_price || 0))}
                  </div>
                </div>
                {item.ocr_name && item.ocr_name !== visibleName && (
                  <div style={{ color: COLORS.muted, fontSize: 12, marginTop: 6, lineHeight: 1.4 }}>
                    OCR : {item.ocr_name}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 10, marginTop: 18 }}>
          <ActionButton label={busy ? txt.savingTicketShort : txt.saveTicket} onClick={onSave} disabled={busy || Boolean(validationError)} />
          <ActionButton label={txt.reviewOrImproveArticles} onClick={onOpenEditor} disabled={busy} variant="secondary" />
          <ActionButton label={txt.cancel} onClick={onCancel} disabled={busy} variant="neutral" />
        </div>
      </div>
    )
  }

  return (
    <div style={cardStyle()}>
      {busy && <SavingReceiptNotice txt={txt} />}
      <div style={{ color: COLORS.text, fontSize: 20, fontWeight: 950, marginBottom: 14 }}>
        {txt.scanTitle}
      </div>

      {duplicateReceipt && !allowDuplicateImport && (
        <div style={{
          background: "rgba(252,211,77,.12)",
          border: "1px solid rgba(252,211,77,.35)",
          borderRadius: 16,
          padding: 13,
          marginBottom: 14,
          color: COLORS.text,
          fontSize: 13,
          lineHeight: 1.45,
        }}>
          <strong>{txt.duplicateTitle}</strong>
          <div style={{ color: COLORS.text, marginTop: 4, fontWeight: 850 }}>
            {txt.duplicateMessage}
          </div>
          <div style={{ color: COLORS.muted, marginTop: 4 }}>
            {duplicateReceipt.store_name} - {duplicateReceipt.purchase_date} - {formatMontant(Number(duplicateReceipt.total_amount || 0))}
            {" - "}{getReceiptArticleCountLabel(duplicateReceipt, txt)}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 160px), 1fr))", gap: 8, marginTop: 10 }}>
            <button
              type="button"
              onClick={() => {
                setAllowDuplicateImport(true)
                setDraft(prev => ({
                  ...prev,
                  duplicate_confirmed: true,
                  duplicate_of_receipt_id: duplicateReceipt.id,
                }))
              }}
              style={{ minHeight: 44, borderRadius: 12, border: "none", background: COLORS.yellow, color: "#0A1628", fontWeight: 950 }}
            >
              {txt.duplicateAddAnyway}
            </button>
            <button type="button" onClick={onCancel} style={{ minHeight: 44, borderRadius: 12, border: `1px solid ${COLORS.border}`, background: "transparent", color: COLORS.text, fontWeight: 950 }}>
              {txt.duplicateCancel}
            </button>
          </div>
        </div>
      )}

      <div style={{ display: "grid", gap: 12 }}>
        <Field label={txt.store}>
          <input style={inputStyle()} value={draft.store_name || ""} onChange={e => setDraft(prev => ({ ...prev, store_name: e.target.value }))} />
        </Field>
        <Field label={txt.date}>
          <input style={inputStyle()} type="date" value={draft.purchase_date || ""} onChange={e => setDraft(prev => ({ ...prev, purchase_date: e.target.value }))} />
        </Field>
        <Field label={draft.total_needs_review ? (txt.totalReview || txt.total) : txt.total}>
          <input style={inputStyle()} type="number" min="0" step="0.01" value={draft.total_amount || ""} onChange={e => setDraft(prev => ({
            ...prev,
            total_amount: e.target.value,
            total_needs_review: Number(e.target.value || 0) <= 0,
            total_source: Number(e.target.value || 0) > 0 ? "user_confirmed" : "missing_or_unreliable",
            total_confidence: Number(e.target.value || 0) > 0 ? 1 : 0,
          }))} />
          {draft.total_needs_review && (
            <div style={{ color: COLORS.yellow, fontSize: 13, fontWeight: 850, marginTop: 7 }}>
              {txt.totalReviewMessage}
            </div>
          )}
          {visibleItemsSumCents > 0 && (
            <div style={{ color: COLORS.muted, fontSize: 12, marginTop: 5 }}>
              Somme des articles affichés : {formatMontant(visibleItemsSum)}
              {Math.abs(visibleItemsSum - Number(draft.total_amount || 0)) > 0.02 && (
                <span style={{ display: "block", color: COLORS.yellow, fontWeight: 800, marginTop: 4 }}>
                  Écart avec le total du ticket : vérifiez les articles avant enregistrement.
                </span>
              )}
            </div>
          )}
        </Field>
      </div>

      {articlesBlocked && (
        <div style={{
          background: "rgba(252,211,77,.11)",
          border: "1px solid rgba(252,211,77,.32)",
          borderRadius: 16,
          padding: 13,
          marginTop: 14,
          color: COLORS.text,
          fontSize: 13,
          lineHeight: 1.45,
        }}>
          <strong>{txt.budgetArticlesBlockedTitle}</strong>
          <div style={{ marginTop: 4, color: COLORS.text, fontWeight: 850 }}>
            {txt.budgetArticlesBlockedMessage}
          </div>
          <div style={{ color: COLORS.muted, marginTop: 8 }}>
            {txt.budgetTransactionPossible}
          </div>
          <div style={{ color: COLORS.muted, marginTop: 3 }}>
            {txt.smartShoppingNotFed}
          </div>
          <div style={{ color: COLORS.yellow, marginTop: 8, fontWeight: 850 }}>
            {txt.blockedSaveNotice}
          </div>
          <button
            type="button"
            onClick={() => setShowBlockedDetectedLines(prev => !prev)}
            style={{ marginTop: 10, minHeight: 42, borderRadius: 12, border: `1px solid ${COLORS.border}`, background: COLORS.cardLight, color: COLORS.text, fontWeight: 950, padding: "0 14px" }}
          >
            {showBlockedDetectedLines ? txt.hideDetectedLines : txt.showDetectedLines}
          </button>
        </div>
      )}

      <div style={{ color: COLORS.text, fontWeight: 950, margin: "18px 0 10px" }}>
        {txt.items}
      </div>

      {validationError && (
        <div style={{
          background: "rgba(252,211,77,.12)",
          border: "1px solid rgba(252,211,77,.35)",
          borderRadius: 14,
          color: COLORS.yellow,
          padding: "11px 13px",
          fontSize: 13,
          fontWeight: 900,
          marginBottom: 12,
        }}>
          {validationError}
        </div>
      )}

      <div style={{ display: displayDetectedLines ? "grid" : "none", gap: 12 }}>
        {editableDraftItems.map(({ item, index }) => {
          const normalizedItemStatus = normalizeItemQualityStatus(item)
          const itemUserValidated = item._pre_save_validated === true || normalizedItemStatus === "user_validated"
          const itemAllowed = itemUserValidated || isItemEligibleForSmartShopping(item)
          const itemNeedsReview = !itemUserValidated && (
            normalizedItemStatus !== "trusted"
            || articlesBlocked
            || item.needs_review === true
          )
          return (
          <div key={index} style={{ background: COLORS.cardLight, border: `1px solid ${COLORS.border}`, borderRadius: 16, padding: 12 }}>
            <div style={{ display: "grid", gap: 10 }}>
              {(itemUserValidated || itemNeedsReview || !itemAllowed) && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {itemUserValidated && <MetaChip label={`✓ ${txt.itemValidated}`} />}
                  {itemNeedsReview && <MetaChip label={txt.itemNeedsReview} strong />}
                  {!itemAllowed && <MetaChip label={txt.itemNotUsedForSmartShopping} />}
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, color: COLORS.muted, fontSize: 12, fontWeight: 900 }}>
                <span>{getConfidenceIcon(item.confidence_score || 0)} Confiance OCR</span>
                <span style={{ color: getConfidenceColor(item.confidence_score || 0) }}>
                  {Math.round(item.confidence_score || 0)} %
                </span>
              </div>
              {item._verified_shopping_product_id && (
                <div style={{ color: COLORS.green, fontSize: 12, fontWeight: 850 }}>
                  Référence identifiée dans les Courses intelligentes : {item._verified_shopping_product_name}
                </div>
              )}
              {item._personal_alias_suggestion === true && (
                <div style={{ color: COLORS.yellow, fontSize: 12, fontWeight: 850 }}>
                  Suggestion issue de vos anciens tickets : vérifiez puis validez l'article.
                </div>
              )}
              {item.ocr_name && item.ocr_name !== item.name && (
                <div style={{ color: COLORS.muted, fontSize: 12, lineHeight: 1.4 }}>
                  Texte OCR : {item.ocr_name}
                </div>
              )}
              {!itemUserValidated && (item.name === "Produit à vérifier" || Number(item.confidence_score || 0) < 70) && (
                <div style={{ color: COLORS.yellow, fontSize: 12, fontWeight: 900 }}>
                  Produit à vérifier avant enregistrement.
                </div>
              )}
              <input
                style={inputStyle()}
                placeholder={txt.items}
                value={item.name}
                onChange={e => updateItem(index, { name: e.target.value, corrected_name: e.target.value, normalized_name: "" })}
              />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <input style={inputStyle()} type="number" min="0" step="0.01" value={item.quantity} onChange={e => updateItem(index, { quantity: e.target.value })} />
                <input style={inputStyle()} type="number" min="0" step="0.01" value={item.total_price ?? ""} onChange={e => updateItem(index, { total_price: e.target.value })} />
              </div>
              {(item.department || item.subcategory || item.promotion) && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {item.department && <MetaChip label={`Rayon : ${item.department}`} />}
                  {item.subcategory && <MetaChip label={`Sous-categorie : ${item.subcategory}`} />}
                  {item.promotion && <MetaChip label="Promotion détectée" strong />}
                </div>
              )}
              <select style={inputStyle()} value={item.category || "alimentaire"} onChange={e => updateItem(index, { category: e.target.value })}>
                {CATEGORIES.map(category => (
                  <option key={category.id} value={category.id}>{category.id}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={!String(item.corrected_name || item.name || item.ocr_name || "").trim()}
                onClick={() => validateItem(index)}
                style={{
                  minHeight: 48,
                  borderRadius: 12,
                  border: `1px solid ${item._pre_save_validated ? COLORS.green : COLORS.cyan}`,
                  background: item._pre_save_validated ? "rgba(34,197,94,.10)" : "rgba(35,211,214,.10)",
                  color: item._pre_save_validated ? COLORS.green : COLORS.cyan,
                  fontWeight: 950,
                }}
              >
                {item._pre_save_validated ? `✓ ${txt.itemValidated}` : txt.validateItem}
              </button>
              <button type="button" onClick={() => removeItem(index)} style={{ minHeight: 48, borderRadius: 12, border: `1px solid ${COLORS.border}`, background: "transparent", color: COLORS.muted, fontWeight: 900 }}>
                {txt.remove}
              </button>
            </div>
          </div>
          )
        })}
      </div>

      <button type="button" onClick={() => {
        setShowBlockedDetectedLines(true)
        setDraft(prev => ({ ...prev, items: [...(prev.items || []), emptyItem()] }))
      }} style={{ marginTop: 12, minHeight: 48, borderRadius: 14, border: `1px solid ${COLORS.cyan}55`, background: "rgba(35,211,214,.10)", color: COLORS.cyan, fontWeight: 950 }}>
        {txt.addLine}
      </button>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 10, marginTop: 18 }}>
        <ActionButton label={txt.cancel} icon="" onClick={onCancel} disabled={busy} muted />
        <ActionButton label={busy ? txt.savingTicketShort : (partialLowItems ? txt.saveAnyway : txt.save)} icon="" onClick={onSave} disabled={busy || Boolean(validationError)} />
      </div>

      {busy && <SavingReceiptNotice txt={txt} />}
    </div>
  )
}

function SavingReceiptNotice({ txt }) {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        background: "rgba(35,211,214,.10)",
        border: "1px solid rgba(35,211,214,.32)",
        borderRadius: 14,
        color: COLORS.text,
        padding: "12px 14px",
        marginTop: 10,
        marginBottom: 0,
        lineHeight: 1.45,
      }}
    >
      <strong style={{ display: "block", fontSize: 16, fontWeight: 950 }}>{txt.savingPleaseWait}</strong>
      <div style={{ color: COLORS.text, fontSize: 14, marginTop: 7, lineHeight: 1.5 }}>
        {txt.savingSmartShoppingInfo}
      </div>
      <div style={{ color: COLORS.muted, fontSize: 13, marginTop: 7 }}>
        {txt.savingWaitReminder}
      </div>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <label style={{ display: "grid", gap: 6, color: COLORS.muted, fontSize: 13, fontWeight: 800 }}>
      {label}
      {children}
    </label>
  )
}

function readOnlyFieldStyle() {
  return {
    minHeight: 48,
    borderRadius: 14,
    border: `1px solid ${COLORS.border}`,
    background: COLORS.cardLight,
    color: COLORS.text,
    padding: "12px 14px",
    display: "flex",
    alignItems: "center",
    fontWeight: 800,
    lineHeight: 1.4,
  }
}

function MetaChip({ label, strong = false }) {
  return (
    <span style={{
      border: `1px solid ${strong ? COLORS.yellow : COLORS.border}`,
      background: strong ? "rgba(252,211,77,.13)" : COLORS.cardLight,
      color: strong ? COLORS.yellow : COLORS.muted,
      borderRadius: 999,
      padding: "5px 8px",
      fontSize: 11,
      fontWeight: 900,
      lineHeight: 1.2,
    }}>
      {label}
    </span>
  )
}

function HistoryList({ txt, rows, busy, isAdmin = false, onOpen, onDelete }) {
  const safeRows = Array.isArray(rows) ? rows : []

  return (
    <div className="bkp-receipts-history" style={cardStyle()}>
      {safeRows.length === 0 ? (
        <div style={{ color: COLORS.muted, fontSize: 14 }}>{txt.empty}</div>
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {safeRows.map(row => (
            <div className="bkp-receipt-history-item" key={row.id} style={{
              minHeight: 74,
              border: `1px solid ${COLORS.border}`,
              borderRadius: 16,
              background: COLORS.cardLight,
              color: COLORS.text,
              padding: 12,
              display: "grid",
              gap: 10,
            }}>
              <strong>{buildReceiptHistorySummary(row, formatMontant)}</strong>
              <span style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, width: "100%" }}>
                <button className="bkp-receipt-history-view" type="button" disabled={busy} onClick={() => onOpen(row)} style={{ minHeight: 40, borderRadius: 12, background: "#E1ECCE", color: "#3E5B2A", border: "1px solid #BFD1AA", boxShadow: "none", fontWeight: 950, padding: "0 7px", fontSize: 12 }}>
                  {!isAdmin ? txt.viewDetails : isBudgetOkArticlesPartial(row) || (hasReliableBudgetForReceipt(row) && !isLockedScannedReceipt(row))
                    ? txt.correctArticles
                    : isLockedScannedReceipt(row) || receiptHasUnreliableArticleCount(row)
                      ? txt.viewDetails
                      : "Modifier"}
                </button>
                <button className="bkp-receipt-history-remove" type="button" disabled={busy} onClick={() => onDelete(row)} style={{ minHeight: 40, borderRadius: 12, border: `1px solid ${COLORS.border}`, background: "#F1E3DF", color: "#855149", fontWeight: 950, padding: "0 7px", fontSize: 12 }}>
                  {txt.deleteTicket}
                </button>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function ReceiptDetail({
  txt,
  receipt,
  isAdmin = false,
  imageUrl,
  busy,
  onBack,
  onDelete,
  onUpdateReceipt,
  onUpdateItem,
  onDeleteItem,
  onScanAnother,
  onBackToTickets,
  onOpenShoppingList,
}) {
  const [showOriginal, setShowOriginal] = useState(false)
  const persistedItems = receipt.receipt_items || []
  const persistedItemMap = useMemo(
    () => Object.fromEntries(persistedItems.map(item => [item.id, item])),
    [persistedItems],
  )
  const [workingItems, setWorkingItems] = useState(() => persistedItems.map(item => ({ ...item })))
  const [receiptDraft, setReceiptDraft] = useState({
    store_name: receipt.store_name || "",
    purchase_date: receipt.purchase_date || "",
    total_amount: receipt.total_amount || "",
  })
  const [itemDrafts, setItemDrafts] = useState(() => buildReceiptItemDraftMap(receipt.receipt_items || []))

  useEffect(() => {
    setReceiptDraft({
      store_name: receipt.store_name || "",
      purchase_date: receipt.purchase_date || "",
      total_amount: receipt.total_amount || "",
    })
    setWorkingItems(persistedItems.map(item => ({ ...item })))
    setItemDrafts(buildReceiptItemDraftMap(persistedItems))
  }, [receipt])

  const lockedReceipt = isLockedScannedReceipt(receipt)
  const partialReceipt = isBudgetOkArticlesPartial(receipt)
  const headerLocked = lockedReceipt || isBudgetReliableScannedReceipt(receipt)
  const visibleItems = workingItems.filter(item => !isBlockedReceiptItem(item))
  const pendingItemUpdates = visibleItems
    .filter(item => hasReceiptItemPendingPersistence(persistedItemMap[item.id] || {}, item))
    .map(item => ({
      itemId: item.id,
      updates: buildReceiptItemPersistenceUpdates(persistedItemMap[item.id] || {}, item),
      previousItem: persistedItemMap[item.id] || item,
    }))
  const hasHeaderChanges = !headerLocked && (
    String(receiptDraft.store_name || "") !== String(receipt.store_name || "")
    || String(receiptDraft.purchase_date || "") !== String(receipt.purchase_date || "")
    || Number(receiptDraft.total_amount || 0) !== Number(receipt.total_amount || 0)
  )
  const canPersistHeader = !headerLocked && Number(receiptDraft.total_amount || 0) > 0
  const receiptUpdatePayload = hasHeaderChanges && canPersistHeader
    ? {
        store_name: receiptDraft.store_name || "Enseigne non reconnue",
        merchant_name: receiptDraft.store_name || "Enseigne non reconnue",
        purchase_date: receiptDraft.purchase_date || new Date().toISOString().slice(0, 10),
        date_status: receiptDraft.date_status || "detected",
        total_amount: Number(receiptDraft.total_amount || 0),
      }
    : null
  const showSaveButton = !lockedReceipt && (hasHeaderChanges || pendingItemUpdates.length > 0)
  const saveDisabled = busy || (pendingItemUpdates.length === 0 && !receiptUpdatePayload)

  function handleLocalValidate(item) {
    const currentItem = item || null
    if (!currentItem) return

    const draft = itemDrafts[currentItem.id] || createReceiptItemDraft(currentItem)
    const validatedItem = applyValidatedReceiptItemDraft(currentItem, draft)

    setWorkingItems(prev => prev.map(entry => entry.id === currentItem.id ? validatedItem : entry))
    setItemDrafts(prev => ({
      ...prev,
      [currentItem.id]: createReceiptItemDraft(validatedItem),
    }))
  }

  function handleLocalCancel(itemId) {
    const persistedItem = persistedItemMap[itemId]
    if (!persistedItem) return

    setWorkingItems(prev => prev.map(entry => entry.id === itemId ? { ...persistedItem } : entry))
    setItemDrafts(prev => ({
      ...prev,
      [itemId]: createReceiptItemDraft(persistedItem),
    }))
  }

  if (!isAdmin) {
    const contributed = receipt.is_food_ticket ? (receipt.receipt_items || []).filter(item => isItemEligibleForSmartShopping(item)).length : 0
    return (
      <div style={cardStyle({ display: "grid", gap: 12, maxWidth: 520, margin: "0 auto", width: "100%", boxSizing: "border-box" })}>
        <button type="button" onClick={onBack} style={{ color: COLORS.cyan, border: 0, background: "transparent", textAlign: "left", fontWeight: 850 }}>
          ← {txt.title}
        </button>
        <h2 style={{ margin: 0, color: COLORS.text }}>{receipt.store_name || txt.scanTitle}</h2>
        <div style={{ color: COLORS.muted, fontSize: 13 }}>{receipt.purchase_date}</div>
        <div style={{ background: COLORS.cardLight, borderRadius: 14, padding: 18, textAlign: "center" }}>
          <div style={{ color: COLORS.muted, fontSize: 13 }}>{txt.total}</div>
          <strong style={{ color: COLORS.text, fontSize: 30 }}>{formatMontant(Number(receipt.total_amount || 0))}</strong>
        </div>
        {contributed > 0 && (
          <div style={{ textAlign: "center", color: COLORS.green, fontSize: 13, fontWeight: 800 }}>
            {contributed} {txt === TEXT.kr ? "pri pou Courses intelligentes" : "prix retenus pour Courses intelligentes"}
          </div>
        )}
        {imageUrl && (
          <div>
            <button type="button" onClick={() => setShowOriginal(prev => !prev)} style={{ minHeight: 44, border: `1px solid ${COLORS.border}`, borderRadius: 12, background: COLORS.cardLight, color: COLORS.text, width: "100%", fontWeight: 800 }}>
              {showOriginal ? "Masquer la photo" : "Voir la photo du ticket"}
            </button>
            {showOriginal && <img src={imageUrl} alt="Photo du ticket" style={{ width: "100%", maxHeight: 420, objectFit: "contain", borderRadius: 12, marginTop: 10 }} />}
          </div>
        )}
        <ActionButton label="Scanner un autre ticket" onClick={onScanAnother} disabled={busy} />
        <ActionButton label="Retour à Mes tickets" onClick={onBackToTickets || onBack} disabled={busy} variant="neutral" />
        <button type="button" onClick={onDelete} disabled={busy} style={{ minHeight: 44, border: 0, background: "transparent", color: COLORS.red, fontWeight: 800 }}>
          {txt.deleteTicket}
        </button>
      </div>
    )
  }

  return (
    <div style={cardStyle()}>
      <button type="button" onClick={onBack} style={{ minHeight: 44, background: "transparent", border: "none", color: COLORS.cyan, fontWeight: 900, cursor: "pointer" }}>
        ← {txt.title}
      </button>
      {receipt.scan_status === "partial" && (
        <div style={{ marginTop: 8, color: COLORS.yellow, fontSize: 13, fontWeight: 900, lineHeight: 1.45 }}>
          L'analyse complete n'a pas pu etre terminee. Les donnees disponibles ont ete sauvegardees.
        </div>
      )}
      {lockedReceipt && (
        <div style={{ marginTop: 8, color: COLORS.cyan, fontSize: 13, fontWeight: 900, lineHeight: 1.45 }}>
          Ticket verrouille : le scan est assez fiable pour le budget et les Courses intelligentes. Vous pouvez le consulter ou le retirer, mais pas modifier ses lignes.
        </div>
      )}
      {partialReceipt && (
        <div style={{ marginTop: 8, color: COLORS.yellow, fontSize: 13, fontWeight: 900, lineHeight: 1.45 }}>
          Budget valide : le total est verrouillé. Vous pouvez corriger ou valider uniquement les articles à vérifier. Les articles fiables alimentent déjà Courses intelligentes.
        </div>
      )}
      <h2 style={{ color: COLORS.text, margin: "10px 0 6px" }}>{receipt.store_name || txt.scanTitle}</h2>
      <div style={{ color: COLORS.muted, fontSize: 13, marginBottom: 12 }}>
        {receipt.purchase_date} - {formatMontant(Number(receipt.total_amount || 0))}
        {receipt.date_status === "estimated" ? " - date estimee" : ""}
        {receipt.ticket_type ? ` - ${receipt.ticket_type}` : ""}
        {formatBudgetCategoryLabel(receipt) ? ` - ${formatBudgetCategoryLabel(receipt)}` : ""}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 170px), 1fr))", gap: 10, marginBottom: 14 }}>
        <ActionButton label="Scanner un autre ticket" icon="" onClick={onScanAnother} disabled={busy} />
        <ActionButton label="Retour à Mes tickets" icon="" onClick={onBackToTickets || onBack} disabled={busy} muted />
        {receipt.is_food_ticket && <ActionButton label="Voir mes Courses intelligentes" icon="" onClick={onOpenShoppingList} disabled={busy} muted />}
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        <input style={inputStyle()} value={receiptDraft.store_name} readOnly={headerLocked} onChange={event => !headerLocked && setReceiptDraft(prev => ({ ...prev, store_name: event.target.value }))} />
        <input style={inputStyle()} type="date" value={receiptDraft.purchase_date || ""} readOnly={headerLocked} onChange={event => !headerLocked && setReceiptDraft(prev => ({ ...prev, purchase_date: event.target.value, date_status: "detected" }))} />
        <input style={inputStyle()} type="number" min="0" step="0.01" value={receiptDraft.total_amount} readOnly={headerLocked} onChange={event => !headerLocked && setReceiptDraft(prev => ({ ...prev, total_amount: event.target.value }))} />
        {showSaveButton && (
          <button type="button" disabled={saveDisabled} onClick={() => onUpdateReceipt({
            receiptUpdates: receiptUpdatePayload,
            itemUpdates: pendingItemUpdates,
          })} style={{ minHeight: 44, borderRadius: 12, border: "none", background: COLORS.cyan, color: "#06101F", fontWeight: 950 }}>
            {txt.saveTicketChanges}
          </button>
        )}
      </div>
      {imageUrl && (
        <div style={{ marginTop: 14 }}>
          <button type="button" onClick={() => setShowOriginal(prev => !prev)} style={{ minHeight: 44, borderRadius: 12, border: `1px solid ${COLORS.border}`, background: COLORS.cardLight, color: COLORS.text, fontWeight: 950, width: "100%" }}>
            {showOriginal ? "Masquer le ticket original" : "Voir le ticket original"}
          </button>
          {showOriginal && <img src={imageUrl} alt="" style={{ width: "100%", maxHeight: 420, objectFit: "contain", borderRadius: 16, marginTop: 10, border: `1px solid ${COLORS.border}` }} />}
        </div>
      )}
      <div style={{ color: COLORS.text, fontSize: 18, fontWeight: 950, marginTop: 18 }}>
        Lignes d'articles
      </div>
      <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
        {visibleItems.map(item => {
          const itemDraft = itemDrafts[item.id] || createReceiptItemDraft(item)
          const itemUsedForSmartShopping = isItemEligibleForSmartShopping(item)
          const itemEditable = !lockedReceipt
          const draftDirty = hasReceiptItemDraftChanges(item, itemDraft)
          const pendingPersistence = hasReceiptItemPendingPersistence(persistedItemMap[item.id] || {}, item)
          const displayName = itemDraft.corrected_name ?? getReceiptItemVisibleName(item)
          const statusPresentation = getReceiptItemStatusPresentation(item)

          return (
          <div key={item.id} style={{ display: "grid", gap: 8, color: COLORS.text, borderBottom: `1px solid ${COLORS.border}`, paddingBottom: 10 }}>
            {item.ocr_name && item.ocr_name !== displayName && (
              <div style={{ color: COLORS.muted, fontSize: 12 }}>OCR : {item.ocr_name}</div>
            )}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {isItemEligibleForSmartShopping(item)
                ? <MetaChip label="Utilise pour Courses intelligentes" strong />
                : <MetaChip label="À vérifier avant Courses intelligentes" />}
            </div>
            <input
              style={inputStyle()}
              value={displayName}
              readOnly={!itemEditable}
              onChange={event => itemEditable && setItemDrafts(prev => ({ ...prev, [item.id]: { ...(prev[item.id] || createReceiptItemDraft(item)), corrected_name: event.target.value } }))}
            />
            <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto", gap: 8 }}>
              <input
                style={inputStyle()}
                type="number"
                min="0"
                step="0.01"
                value={itemDraft.total_price ?? item.total_price ?? ""}
                readOnly={!itemEditable}
                onChange={event => itemEditable && setItemDrafts(prev => ({ ...prev, [item.id]: { ...(prev[item.id] || createReceiptItemDraft(item)), total_price: event.target.value } }))}
              />
              {itemEditable && (
                <button type="button" disabled={busy} onClick={() => handleLocalValidate(item)} style={{ minHeight: 44, borderRadius: 12, border: "none", background: COLORS.green, color: "#06101F", fontWeight: 950, padding: "0 12px" }}>
                  Valider
                </button>
              )}
              {itemEditable && (
                <button type="button" disabled={busy} onClick={() => onDeleteItem(item.id)} style={{ minHeight: 44, borderRadius: 12, border: `1px solid ${COLORS.border}`, background: "transparent", color: COLORS.muted, fontWeight: 950, padding: "0 12px" }}>
                  {txt.remove}
                </button>
              )}
            </div>
            {itemEditable && (draftDirty || pendingPersistence) && (
              <button type="button" disabled={busy} onClick={() => handleLocalCancel(item.id)} style={{ minHeight: 40, borderRadius: 12, border: `1px solid ${COLORS.border}`, background: "transparent", color: COLORS.muted, fontWeight: 900 }}>
                Annuler la modification
              </button>
            )}
            <select
              style={inputStyle()}
              value={itemDraft.category || item.category || "alimentaire"}
              disabled={!itemEditable}
              onChange={event => itemEditable && setItemDrafts(prev => ({ ...prev, [item.id]: { ...(prev[item.id] || createReceiptItemDraft(item)), category: event.target.value } }))}
            >
              {CATEGORIES.map(category => (
                <option key={category.id} value={category.id}>{category.id}</option>
              ))}
            </select>
            <div style={{ color: COLORS.muted, fontSize: 12 }}>
              {formatMontant(Number(item.total_price || 0))} -{" "}
              <span style={{ color: statusPresentation.color, fontWeight: 900 }}>
                {statusPresentation.label}
              </span>{" "}- {Math.round(Number(item.confidence_score || 0))} %
            </div>
          </div>
          )
        })}
      </div>
      <button type="button" disabled={busy} onClick={onDelete} style={{ marginTop: 18, minHeight: 48, borderRadius: 14, border: "none", background: COLORS.red, color: "#fff", fontWeight: 950, width: "100%" }}>
        {txt.deleteTicket}
      </button>
    </div>
  )
}
