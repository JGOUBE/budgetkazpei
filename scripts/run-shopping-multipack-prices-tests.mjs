import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getShoppingAutocompleteSuggestions, buildShoppingListItemFromSuggestion, estimateShoppingList, getFrequentShoppingSuggestion, getFrequentShoppingProducts } from "../src/services/shoppingList/shoppingListEngine.ts";

// Ticket réel : produit U3X20CL = trois briques de 20 cl vendues 2,59 €.
// Une quantité "1" désigne un lot, pas un centilitre.
const history = [{
  id: "lot-u3x20cl",
  product_name: "LAIT FLUIDE UHT 5%MG U3X20CL",
  normalized_name: "lait fluide uht 5 mg u3x20cl",
  quantity: 1, unit: "cl", price: 2.59, price_per_unit: 12.95,
  created_at: "2026-07-23T12:00:00Z",
}];
const result = getShoppingAutocompleteSuggestions("lait fluide", history, [], []);
assert.equal(result.historical.length, 1);
assert.equal(result.historical[0].lastPrice, 2.59);
assert.equal(result.historical[0].priceUnitLabel, "");
assert.equal(result.historical[0].label, history[0].product_name);
// Weighted produce must retain its accurate per-kg reference.
const weighted = getShoppingAutocompleteSuggestions("pomme", [{
  id: "weighted-apple", product_name:"Pomme Granny Smith",
  normalized_name:"pomme granny smith", quantity:0.428, unit:"kg",
  price:1.86, price_per_unit:1.86, created_at:"2026-11-01T00:00:00Z",
}], [], []);
assert.equal(weighted.historical[0].lastPrice, 4.35);
assert.equal(weighted.historical[0].priceUnitLabel, "€/kg");
const page = readFileSync(new URL("../src/pages/ShoppingListPage.jsx", import.meta.url), "utf8");
assert.match(page, /Number\(sharedPrice\?\.price\) > 0 \? 25 : 0/);
console.log("OK: U3X20CL displays €2.59/package, kg prices unaffected, priced catalog ranks first.");

const eggBox = getShoppingAutocompleteSuggestions("oeuf", [], [], [{
  id: "egg-10", productName: "Oeufs frais bio de plein air - 10 oeufs",
  normalizedProductName: "oeufs frais bio de plein air 10 oeufs",
  marketProductId: "test-egg-box", packageFormat: "10 oeufs",
  packCount: 10, price: 7.17, unitPrice: 0.717, unitPriceUnit: "unit",
  retailerName: "Leader Price Réunion", storeName: "LP Ermitage",
  observedAt: "2026-07-29T16:27:48Z", isFresh: false,
}]);
assert.equal(eggBox.observed.length, 1, "The dated, older egg box price should appear as a suggestion");
assert.equal(eggBox.observed[0].observedPrice, 7.17, "Egg box price must not be mistaken for one egg");
assert.equal(eggBox.observed[0].observedPriceUnitLabel, "");
assert.equal(eggBox.observed[0].observedPriceIsFresh, false, "Old price must never become a fresh estimate");
assert.match(page, /packPrice: sharedPrice\?\.price/, "Published catalogue box price must be displayed");
console.log("OK: published egg box prices use pack totals, with old prices kept dated.");

const kokotSuggestion = {label:"Œufs plein air Kokot x12",source:"catalog",shoppingProductId:"kokot-12",packPrice:5.35,observedAt:"2026-06-19T00:00:00Z",retailerName:"Leclerc"};
const kokotAdded = buildShoppingListItemFromSuggestion(kokotSuggestion);
assert.equal(kokotAdded.selected_pack_price, 5.35, "Displayed catalog box price must survive add-to-list");
assert.equal(kokotAdded.selected_price_observed_at, "2026-06-19T00:00:00Z");
assert.equal(estimateShoppingList([{...kokotAdded,id:"kokot-test",list_quantity:1}],[],[]).items[0].selected_pack_price,5.35);
const datedUi = readFileSync(new URL("../src/pages/ShoppingListPage.jsx", import.meta.url),"utf8");
assert.match(datedUi,/datedReferencePrice > 0 \? formatMontant\(datedReferencePrice\)/);
assert.match(datedUi,/selectedDate >= freshnessCutoff/);
console.log("OK: selected Kokot box price survives add-to-list and stale reference stays dated.");

const savedListUi = readFileSync(new URL("../src/pages/ShoppingListPage.jsx", import.meta.url), "utf8");
assert.match(savedListUi,/publishedPrices\.get\(productId\)/, "The basket must resolve catalog prices again for saved or old list items");
assert.match(savedListUi,/datedReferencePrice: Number\(\(Number\(price\.price\)/, "A dated older catalog price must remain visible on the basket line");
assert.match(savedListUi,/key\(storedProduct\.display_name\) === key\(item\.name\)/, "Do not carry prices across different package names");
console.log("OK: old saved shopping items recover exact-product dated prices.");

const recurringRows = (label, receipts) => receipts.map((receipt_id, index) => ({
  id: label + index, receipt_id, product_name: label,
  normalized_name: label.toLowerCase(), quantity: 1, unit: "unit", price: 2,
  created_at: `2026-11-${String(index + 1).padStart(2, "0")}T10:00:00Z`,
}));
const recurringHistory = [
  ...recurringRows("Tranches de gouda Eco+ 300 g", ["a","b","c","d"]),
  ...recurringRows("Lait UHT 1 L", ["a","b","c"]),
  ...recurringRows("Beurre doux 250 g", ["a","b"]),
  ...recurringRows("Pâtes 500 g", ["a","a","a","a","a"]),
];
const firstHabit = getFrequentShoppingSuggestion([], recurringHistory);
assert.equal(firstHabit.label, "Tranches de gouda Eco+ 300 g");
assert.equal(firstHabit.receiptCount, 4);
const firstAdded = buildShoppingListItemFromSuggestion(firstHabit);
const secondHabit = getFrequentShoppingSuggestion([firstAdded], recurringHistory);
assert.equal(secondHabit.label, "Lait UHT 1 L");
assert.equal(secondHabit.receiptCount, 3);
assert.equal(getFrequentShoppingSuggestion([firstAdded, buildShoppingListItemFromSuggestion(secondHabit)], recurringHistory), null);
assert.equal(getFrequentShoppingSuggestion([{name:"Tranches de gouda Eco+ 300g"}], recurringHistory).label, "Lait UHT 1 L");
assert.equal(getFrequentShoppingSuggestion([], recurringRows("Pâtes 500 g", ["a","a","a"])), null);
assert.equal(getFrequentShoppingSuggestion([{name:"Poulet entier"}], []), null);
assert.match(page, /onClick=\{\(\) => addItem\(frequentSuggestion\)\}/);
assert.match(page, /Ajouter à ma liste/);
assert.match(page, /Azouté dann la lis/);
console.log("OK: recurring suggestions use distinct receipts, add the exact product, advance, avoid duplicates and stop when exhausted.");

const skippedHabits = new Set([firstHabit.normalizedName]);
const skipNext = (currentItems, skipped) => getFrequentShoppingSuggestion(currentItems, recurringHistory, [], undefined, skipped);
assert.equal(skipNext([], skippedHabits).label, "Lait UHT 1 L", "Next skips without adding");
assert.equal(skipNext([buildShoppingListItemFromSuggestion(secondHabit)], skippedHabits), null, "Adding the next product must not bring back the skipped product");
const skipAll = new Set([...skippedHabits, secondHabit.normalizedName]);
assert.equal(skipNext([], skipAll), null, "All skipped products exhaust the suggestions without looping");
assert.equal(skipNext([], new Set()).label, firstHabit.label, "A fresh list session can suggest skipped products again");
assert.match(page, /data-shopping-skip-suggestion onClick=\{\(\) => setSkippedFrequentProductKeys\(prev => new Set\(\[\.\.\.prev, frequentSuggestion\.normalizedName\]\)\)\}/);
assert.match(page, /"Suivan" : "Suivant"/);
console.log("OK: Next skips without changing the list, stays skipped after adding, ends without looping and resets for a fresh session.");

const allHabits = getFrequentShoppingProducts([firstAdded, buildShoppingListItemFromSuggestion(secondHabit)], recurringHistory)
assert.equal(allHabits.length, 2, "All recurring purchases remain available after all products were added")
assert.ok(allHabits.every(product => product.inList))
assert.equal(getFrequentShoppingProducts([], recurringHistory).length, 2, "Skipped products remain available in the independent catalogue")
assert.equal(getFrequentShoppingProducts([firstAdded], recurringHistory).filter(product => !product.inList).length, 1)
assert.match(page, /data-shopping-frequent-products/)
assert.match(page, /frequentProducts\.map\(product =>/)
assert.match(page, /disabled=\{product\.inList\}/)
assert.match(page, /Déjà dans la liste/)
console.log("OK: permanent recurring-product catalogue, skipped and added products remain visible, duplicate additions blocked.")

import {createShoppingSnapshotAutosave,readPendingShoppingSnapshot,writePendingShoppingSnapshot} from "../src/services/shoppingList/shoppingListSnapshotModel.js"
{
  const autosaveStates=[], writes=[], acknowledged=[], journals=[]
  let release
  const queue=createShoppingSnapshotAutosave({
    persist:async payload=>{writes.push(payload);if(writes.length===1)await new Promise(resolve=>{release=resolve});return {id:"list",...payload}},
    onState:s=>autosaveStates.push(s),
    onSaved:(row,signature)=>acknowledged.push(signature),
    onPending:job=>journals.push(job?.signature??null),
  })
  const first=queue.enqueue({items:[{name:"Farine",list_quantity:1}]},"v1")
  await Promise.resolve()
  queue.enqueue({items:[{name:"Farine",list_quantity:2}]},"v2")
  queue.enqueue({items:[]},"v3")
  assert.equal(writes.length,1,"Only one write may be in flight")
  release()
  assert.equal(await first,true)
  assert.equal(writes.length,2,"The latest version supersedes intermediate updates")
  assert.deepEqual(writes[1].items,[],"Deleting the last item must also persist")
  assert.deepEqual(acknowledged,["v1","v3"])
  assert.equal(queue.hasPending(),false)
  assert.equal(journals.at(-1),null)
  assert.equal(autosaveStates.at(-1),"saved")
  let fail=true
  const failureStates=[]
  const retryQueue=createShoppingSnapshotAutosave({persist:async p=>{if(fail)throw Error("offline");return p},onState:s=>failureStates.push(s)})
  assert.equal(await retryQueue.enqueue({items:[{name:"Pain",checked:true}]},"v4"),false)
  assert.equal(retryQueue.hasPending(),true)
  assert.equal(failureStates.at(-1),"error")
  fail=false
  assert.equal(await retryQueue.retry(),true)
  assert.equal(retryQueue.hasPending(),false)
  assert.equal(failureStates.at(-1),"saved")
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
  const owner={userId:"a",id:"list",storage}
  assert.equal(writePendingShoppingSnapshot({...owner,items:[{name:"Farine",list_quantity:3}]}),true)
  assert.deepEqual(readPendingShoppingSnapshot(owner),[{name:"Farine",list_quantity:3}])
  assert.equal(readPendingShoppingSnapshot({...owner,userId:"b"}),null)
  assert.equal(readPendingShoppingSnapshot({...owner,id:"other"}),null)
  writePendingShoppingSnapshot({...owner,items:null})
  assert.equal(readPendingShoppingSnapshot(owner),null)
}
assert.doesNotMatch(page, /bkp-shopping-save-button|saveCurrentSnapshot/)
assert.match(page, /if \(!user\?\.id \|\| !snapshotsReady \|\| editingSnapshot \|\| !items\.length/)
assert.match(page, /saveShoppingListSnapshot\(\{ \.\.\.payload, title: snapshot\.title/)
assert.match(page, /window\.localStorage\.setItem\(draftKey, snapshot\.id\)/)
assert.doesNotMatch(page, /Terminer les modifications|confirmSnapshotEdit/)
assert.match(page, /autoSaveRef\.current\.enqueue/)
assert.match(page, /if \(!editingSnapshot\) saveShoppingListDraft/)
assert.match(page, /disabled=\{editDirty \|\| autoSaveState !== "saved"\}/)
console.log("OK: serial autosave, latest edit wins, retry and recovery isolation, no manual edit-save button.")
