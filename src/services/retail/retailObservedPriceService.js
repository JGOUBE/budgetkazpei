const VIEW_NAME = "published_retail_observed_prices"

function numberOrNull(value) {
  if (value === null || value === undefined || value === "") return null
  const number = Number(String(value).replace(",", "."))
  return Number.isFinite(number) ? number : null
}

function normalizedText(value = "") {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function validTime(value) {
  const time = value ? new Date(value).getTime() : NaN
  return Number.isFinite(time) ? time : 0
}

function isMissingViewError(error) {
  const message = String(error?.message || error?.details || "").toLowerCase()
  return ["42P01", "PGRST205"].includes(error?.code) ||
    (message.includes(VIEW_NAME) && message.includes("not"))
}

function identityKey(item = {}) {
  const shoppingProductId = String(item.productId || item.product_id || "").trim()
  const marketProductId = String(item.marketProductId || item.market_product_id || "").trim()
  const barcode = String(item.barcode || "").trim()
  if (shoppingProductId) return `shopping:${shoppingProductId}`
  if (marketProductId) return `market:${marketProductId}`
  if (/^\d{8,14}$/.test(barcode)) return `barcode:${barcode}`
  const name = normalizedText(item.normalizedProductName || item.normalized_product_name || item.productName || item.product_name)
  const brand = normalizedText(item.brand)
  const format = normalizedText(item.packageFormat || item.package_format)
  return name ? `text:${name}|${brand}|${format}` : ""
}

export function toRetailObservedPriceViewModel(raw = {}) {
  const productName = String(raw.productName ?? raw.product_name ?? "").trim()
  return {
    id: raw.id ?? null,
    productId: raw.productId ?? raw.product_id ?? null,
    marketProductId: raw.marketProductId ?? raw.market_product_id ?? null,
    productName,
    normalizedProductName: normalizedText(
      raw.normalizedProductName ?? raw.normalized_product_name ?? productName,
    ),
    brand: String(raw.brand || "").trim(),
    packageFormat: String(raw.packageFormat ?? raw.package_format ?? "").trim(),
    quantityValue: numberOrNull(raw.quantityValue ?? raw.quantity_value),
    quantityUnit: raw.quantityUnit ?? raw.quantity_unit ?? null,
    packCount: numberOrNull(raw.packCount ?? raw.pack_count),
    totalQuantityValue: numberOrNull(raw.totalQuantityValue ?? raw.total_quantity_value),
    totalQuantityUnit: raw.totalQuantityUnit ?? raw.total_quantity_unit ?? null,
    barcode: String(raw.barcode || "").trim(),
    retailerSlug: raw.retailerSlug ?? raw.retailer_slug ?? "",
    retailerName: raw.retailerName ?? raw.retailer_name ?? "",
    storeSlug: raw.storeSlug ?? raw.store_slug ?? "",
    storeName: raw.storeName ?? raw.store_name ?? "",
    storeCity: raw.storeCity ?? raw.store_city ?? "",
    price: numberOrNull(raw.price),
    unitPrice: numberOrNull(raw.unitPrice ?? raw.unit_price),
    unitPriceUnit: raw.unitPriceUnit ?? raw.unit_price_unit ?? "",
    currency: raw.currency || "EUR",
    observedAt: raw.observedAt ?? raw.observed_at ?? null,
    lastSeenAt: raw.lastSeenAt ?? raw.last_seen_at ?? null,
    sourceUrl: raw.sourceUrl ?? raw.source_url ?? "",
    sourceType: raw.sourceType ?? raw.source_type ?? "",
    matchMethod: raw.matchMethod ?? raw.match_method ?? "",
    matchConfidence: numberOrNull(raw.matchConfidence ?? raw.match_confidence),
    isFresh: raw.isFresh ?? raw.is_fresh ?? false,
  }
}

function outletKey(item = {}) {
  const identity = identityKey(item)
  if (!identity) return ""

  const retailer = normalizedText(item.retailerSlug || item.retailer_slug || item.retailerName || item.retailer_name)
  const store = normalizedText(
    item.storeSlug || item.store_slug ||
    item.storeName || item.store_name ||
    item.storeCity || item.store_city ||
    "all-stores"
  )

  return `${identity}|${retailer || "unknown-retailer"}|${store || "all-stores"}`
}

export function deduplicateRetailObservedPriceOffers(rows = []) {
  const byOutlet = new Map()

  for (const row of Array.isArray(rows) ? rows : []) {
    const key = outletKey(row)
    if (!key || !row?.productName || !(Number(row?.price) > 0)) continue

    const current = byOutlet.get(key)
    const rowTime = validTime(row.lastSeenAt) || validTime(row.observedAt)
    const currentTime = validTime(current?.lastSeenAt) || validTime(current?.observedAt)

    if (!current ||
        Number(Boolean(row.isFresh)) > Number(Boolean(current.isFresh)) ||
        (Boolean(row.isFresh) === Boolean(current.isFresh) && rowTime > currentTime) ||
        (Boolean(row.isFresh) === Boolean(current.isFresh) && rowTime === currentTime && String(row.id) > String(current.id))) {
      byOutlet.set(key, row)
    }
  }

  return [...byOutlet.values()]
}

export function deduplicateRetailObservedPrices(rows = []) {
  const byIdentity = new Map()

  for (const row of Array.isArray(rows) ? rows : []) {
    const key = identityKey(row)
    if (!key || !row?.productName || !(Number(row?.price) > 0)) continue
    const current = byIdentity.get(key)
    const rowTime = Math.max(validTime(row.lastSeenAt), validTime(row.observedAt))
    const currentTime = Math.max(validTime(current?.lastSeenAt), validTime(current?.observedAt))

    if (!current ||
        Number(Boolean(row.isFresh)) > Number(Boolean(current.isFresh)) ||
        (Boolean(row.isFresh) === Boolean(current.isFresh) && rowTime > currentTime) ||
        (Boolean(row.isFresh) === Boolean(current.isFresh) && rowTime === currentTime && String(row.id) > String(current.id))) {
      byIdentity.set(key, row)
    }
  }

  return [...byIdentity.values()]
}

// Keyset pagination prevents the default PostgREST row cap from truncating
// the catalogue. Both public loaders share only the in-flight request.
const RETAIL_PAGE_SIZE = 1000
const inFlightRows = new WeakMap()

async function fetchAllRetailObservedRows(client) {
  const rows = []
  let cursor = null

  for (;;) {
    let query = client.from(VIEW_NAME).select("*")
      .order("id", { ascending: true })
      .limit(RETAIL_PAGE_SIZE)
    if (cursor !== null) query = query.gt("id", cursor)
    const result = await query

    // A missing view is backwards-compatible only on the first page.
    // A later failure must not present a partial catalogue as complete.
    if (result.error) {
      if (cursor === null && isMissingViewError(result.error)) return []
      throw result.error
    }
    const page = result.data || []
    if (!page.length) break

    const nextCursor = page[page.length - 1]?.id
    if (!nextCursor || (cursor !== null && String(nextCursor) <= String(cursor))) {
      throw new Error("retail_observed_price_pagination_invalid_cursor")
    }
    rows.push(...page)
    cursor = nextCursor
  }

  return rows.sort((a, b) =>
    Number(Boolean(b.is_fresh)) - Number(Boolean(a.is_fresh)) ||
    validTime(b.last_seen_at) - validTime(a.last_seen_at) ||
    validTime(b.observed_at) - validTime(a.observed_at) ||
    String(b.id).localeCompare(String(a.id))
  ).map(toRetailObservedPriceViewModel)
}

function loadRetailObservedRows(client) {
  if (!client) throw new Error("retail_observed_price_client_required")
  const existing = inFlightRows.get(client)
  if (existing) return existing
  const pending = fetchAllRetailObservedRows(client).finally(() => {
    inFlightRows.delete(client)
  })
  inFlightRows.set(client, pending)
  return pending
}

export async function loadPublishedRetailObservedPriceOffers({ client } = {}) {
  return deduplicateRetailObservedPriceOffers(await loadRetailObservedRows(client))
}

export async function loadPublishedRetailObservedPrices({ client } = {}) {
  return deduplicateRetailObservedPrices(await loadRetailObservedRows(client))
}
