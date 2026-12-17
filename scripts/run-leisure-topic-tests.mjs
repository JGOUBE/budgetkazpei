import assert from "node:assert/strict"
import { getLeisureTopics, matchesLeisureTopic, LEISURE_TOPIC_OPTIONS } from "../src/services/leisureTopics.mjs"
import { readFileSync } from "node:fs"
const make = (title, tags = [], content_kind_resolved = "event", description = "") => ({
  title, tags, normalized_category: "leisure", content_kind_resolved, description,
})
const christmas = make("Kouler Désamb – Noël à Saint-Joseph", ["noel", "famille"], "event", "Marché de Noël, illuminations, concerts")
const kabar = make("Kabar 2 Zour à la Marine", "20-desanm,sortie_gratuite", "event", "Soirée musicale")
const show = make("Le Bout’show – théâtre petite enfance")
const market = make("Marché de la Maison Banian", ["noel", "sortie_gratuite"])
const beach = make("Baignade au lagon de l’Ermitage", ["plage","famille"], "permanent_leisure")
const walk = make("Randonnée vers la Cascade Bras Rouge", ["randonnee","cascade"], "permanent_leisure")
const commercial = { ...christmas, normalized_category: "shopping" }
for (const [deal, topic] of [[christmas,"year_end"],[christmas,"shows"],[christmas,"markets"],[kabar,"shows"],[kabar,"festivals"],[show,"shows"],[show,"family"],[market,"year_end"],[beach,"water"],[walk,"nature"],[walk,"water"]]) {
  assert.ok(matchesLeisureTopic(deal,topic), deal.title + ": " + topic)
}
assert.equal(matchesLeisureTopic(kabar,"year_end"),false,"20 Désanm is not automatically Christmas")
assert.equal(matchesLeisureTopic(commercial,"all"),false)
assert.equal(matchesLeisureTopic(commercial,"year_end"),false)
const rows = [christmas,kabar,show,market,beach,walk,commercial]
const event = getLeisureTopics(rows,"event")
const permanent = getLeisureTopics(rows,"permanent_leisure")
assert.equal(event.find(t=>t.id==="all").count,4)
assert.equal(event.find(t=>t.id==="year_end").count,2)
assert.equal(event.find(t=>t.id==="shows").count,3)
assert.equal(permanent.find(t=>t.id==="all").count,2)
assert.equal(permanent.find(t=>t.id==="water").count,2)
assert.equal(permanent.some(t=>t.id==="year_end"),false)
assert.ok(LEISURE_TOPIC_OPTIONS.every(t => t.fr && t.kr))
const page = readFileSync(new URL("../src/pages/GoodDealsPage.jsx",import.meta.url),"utf8")
assert.match(page,/matchesLeisureTopic\(deal, leisureTopic\)/)
assert.match(page,/getLeisureTopics\(geographicallyVisibleDeals, leisureView\)/)
assert.match(page,/includeRetailPromotions: false/)
assert.match(page,/setLeisureTopic\("all"\)/)
console.log("OK: bilingual leisure topics, multiple matches, locality/mode counts, Christmas vs Fèt Kaf, commercial exclusion.")
