import assert from "node:assert/strict";
import { formatSharedPriceRetailer, isSharedPriceHistorical, getSharedPriceStatusLabel } from "../src/services/shoppingList/sharedPricePresentation.js";
import { loadSharedShoppingCatalog, loadSharedShoppingPrices, searchSharedShoppingAliases } from "../src/services/shoppingList/sharedCatalogLoader.js";

assert.equal(formatSharedPriceRetailer({ retailer_slug: "leader-price", commune: "Saint-Paul", locality: "Ermitage" }), "Leader Price · Ermitage · Saint-Paul");
assert.equal(formatSharedPriceRetailer({ retailer_slug: "super-u", commune: "Saint-Leu" }), "Super U · Saint-Leu");
assert.equal(formatSharedPriceRetailer({ retailer_slug: "carrefour", commune: "La Réunion" }), "Carrefour");
assert.equal(formatSharedPriceRetailer({ retailer_slug: "e-leclerc", commune: "Saint-Pierre" }), "E.Leclerc · Saint-Pierre");
assert.equal(isSharedPriceHistorical("2026-10-29T12:00:00Z", "2026-11-05T12:00:00Z"), false);
assert.equal(isSharedPriceHistorical("2026-07-29T12:00:00Z", "2026-11-05T12:00:00Z"), true);
assert.match(getSharedPriceStatusLabel(null, "2026-11-05T12:00:00Z"), /historique/);

const makeClient = (table, source) => ({
  from(name) {
    assert.equal(name, table);
    let start = 0, end = 0;
    const builder = {
      select() { return builder; },
      eq() { return builder; },
      order() { return builder; },
      range(a,b) { start=a; end=b; return Promise.resolve({ data: source.slice(start,end+1), error: null }); },
    };
    return builder;
  },
});
const products = Array.from({length: 1507}, (_,i)=>({id:String(i),display_name:"Product "+i}));
const prices = Array.from({length: 2051}, (_,i)=>({id:String(i),product_id:String(i),price:1}));
const gotProducts = await loadSharedShoppingCatalog({ client: makeClient("shopping_products", products) });
const gotPrices = await loadSharedShoppingPrices({ client: makeClient("shopping_price_observations", prices) });
assert.equal(gotProducts.length,1507);
assert.equal(gotPrices.length,2051);
assert.equal(new Set(gotProducts.map(p=>p.id)).size,1507);
assert.equal(new Set(gotPrices.map(p=>p.id)).size,2051);
console.log("OK: shared price attribution, freshness, and paginated catalog coverage.");

const aliasCalls = [];
const lookupClient = {
  rpc(name, args) {
    aliasCalls.push({ name, args });
    return Promise.resolve({ data: [{ product_id: "product-mikif", match_score: 120 }], error: null });
  },
};
assert.deepEqual(await searchSharedShoppingAliases({ client: lookupClient, query: "pain au lait curcuma MiKif x8" }), [
  { product_id: "product-mikif", match_score: 120 },
]);
assert.deepEqual(aliasCalls, [{ name: "shopping_find_product_ids_by_alias", args: { p_query: "pain au lait curcuma MiKif x8", p_limit: 24 } }]);
assert.deepEqual(await searchSharedShoppingAliases({ client: lookupClient, query: "la" }), []);
assert.equal(aliasCalls.length, 1, "Too-short searches must not call the private alias RPC");
console.log("OK: alias lookup returns only public product IDs/scores; no raw OCR data is fetched.");


import { loadPublishedRetailObservedPriceOffers, loadPublishedRetailObservedPrices } from "../src/services/retail/retailObservedPriceService.js";

// Regression: retail pagination must work beyond the PostgREST cap,
// retain distinct store offers, share concurrent loads, and fail closed.
const retailRows = Array.from({ length: 2051 }, (_, i) => ({
  id: String(i).padStart(6, "0"),
  product_id: "product-" + i,
  product_name: "Produit " + i,
  store_slug: "magasin",
  retailer_slug: "enseigne",
  price: 2,
  is_fresh: true,
  observed_at: "2026-12-09T00:00:00Z",
}));
retailRows.push({
  ...retailRows[0], id: "999999", store_slug: "autre-magasin", price: 1.8,
});
function retailClient({ cap = 1000, failAt = -1, missing = false } = {}) {
  let calls = 0;
  return {
    get calls() { return calls; },
    from(name) {
      assert.equal(name, "published_retail_observed_prices");
      let cursor = null, limit = 0;
      const builder = {
        select() { return builder; },
        order(column, options) {
          assert.equal(column, "id");
          assert.equal(options.ascending, true);
          return builder;
        },
        limit(value) { limit = value; return builder; },
        gt(column, value) {
          assert.equal(column, "id");
          cursor = value;
          return builder;
        },
        then(resolve, reject) {
          calls++;
          const response = missing ? { error: { code: "42P01" } }
            : calls === failAt ? { error: { code: "test_failure" } }
            : { data: retailRows.filter(row => cursor === null || row.id > cursor)
                .slice(0, Math.min(cap, limit)), error: null };
          return Promise.resolve(response).then(resolve, reject);
        },
      };
      return builder;
    },
  };
}

const retail = retailClient();
const [retailOffers, retailPrices] = await Promise.all([
  loadPublishedRetailObservedPriceOffers({ client: retail }),
  loadPublishedRetailObservedPrices({ client: retail }),
]);
assert.equal(retailOffers.length, 2052);
assert.equal(retailPrices.length, 2051);
assert.equal(new Set(retailOffers.map(row => row.id)).size, 2052);
assert.equal(retail.calls, 4, "Concurrent readers share a single paginated load");
await loadPublishedRetailObservedPrices({ client: retail });
assert.equal(retail.calls, 8, "Completed requests are not cached indefinitely");
assert.equal((await loadPublishedRetailObservedPriceOffers({ client: retailClient({ cap: 450 }) })).length, 2052);
assert.deepEqual(await loadPublishedRetailObservedPrices({ client: retailClient({ missing: true }) }), []);
const failingRetail = retailClient({ failAt: 2 });
await assert.rejects(loadPublishedRetailObservedPrices({ client: failingRetail }), { code: "test_failure" });
assert.equal((await loadPublishedRetailObservedPriceOffers({ client: failingRetail })).length, 2052);
console.log("OK: retail pagination, concurrent sharing, store preservation, lower row cap, failure and retry.");
