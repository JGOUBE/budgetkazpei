import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { loadPublishedGoodDeals } from "../src/services/retail/retailPromotionService.js"
import { resolveAppSectionTarget } from "../src/services/appSectionNavigation.js"

const read = path => readFileSync(new URL(path, import.meta.url), "utf8")
const page = read("../src/pages/GoodDealsPage.jsx")
const landing = read("../src/components/landing/AdvisorAndLocalDeals.jsx")
const catalog = read("../src/services/shoppingList/sharedCatalogLoader.js")
const shopping = read("../src/pages/ShoppingListPage.jsx")

assert.doesNotMatch(page, /id: "shopping", fr: "Promos & bons prix"/,
  "No supermarkets/catalogs filter in Mes bons plans")
assert.match(page, /normalizeCategory\(deal.category\) === "shopping"/,
  "All-category must exclude grocery/catalog rows")
assert.match(page, /getDealContentKind\(deal\) === "observed_price"/,
  "Observed prices must not leak into local deals")
assert.match(page, /includeRetailPromotions: false/,
  "Mes bons plans must not load supermarket promotion projection")
assert.doesNotMatch(landing, /<PromotionsSection content=\{localDeals.promotions\}/,
  "Public landing should not promote supermarket catalogues")
assert.match(landing, /id="bons-plans"/,
  "Local deals must own the original public landing anchor")
assert.match(catalog, /\.from\("shopping_price_observations"\)/,
  "Courses intelligentes still uses verified price observations")
assert.match(shopping, /loadActiveRetailPromotions\(\{ client: supabase \}\)/,
  "Shopping promo-price lookup must stay operational independently")
assert.equal(resolveAppSectionTarget("promotions").section, "shopping")
assert.equal(resolveAppSectionTarget("promotions").shoppingTab, "savings")

const calls = []
const localRows = Array.from({ length: 1012 }, (_, index) => ({
  id: "local-" + index, title: "Sortie " + index, category: "leisure",
}))
const rows = [...localRows, { id: "catalog", category: "shopping" }]
const territoryCalls = []
const client = { from(table) {
  calls.push(table)
  if (table === "published_retail_promotions") throw new Error("Retail projection must not be queried")
  let filtered = rows
  return {
    select() { return this },
    neq(column, value) { filtered = filtered.filter(row => row[column] !== value); return this },
    order() { return this },
    range(from, to) { return Promise.resolve({ data: filtered.slice(from, to + 1), error: null }) },
    in(column, ids) {
      assert.equal(table, "good_deal_territories")
      assert.ok(ids.length <= 30, "Territory requests must remain bounded")
      territoryCalls.push(...ids)
      return Promise.resolve({ data: ids.includes("local-1011") ? [{ good_deal_id: "local-1011", commune: "Saint-Leu" }] : [], error: null })
    },
  }
}}
const items = await loadPublishedGoodDeals({ client, includeRetailPromotions: false })
assert.equal(items.length, 1012)
assert.equal(territoryCalls.length, 1012)
assert.deepEqual(items.at(-1).targeted_communes, ["Saint-Leu"])
assert.ok(!calls.includes("published_retail_promotions"))
assert.ok(!territoryCalls.includes("catalog"))
console.log("OK: local Bons plans loads every page and bounded territory batches independently of shopping.")
