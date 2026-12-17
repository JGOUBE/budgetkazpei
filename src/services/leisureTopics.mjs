// Themes for local outings only. A deal may belong to several themes.
// Match explicit tags first; use title and (for dated events) description as a fallback.
export const LEISURE_TOPIC_OPTIONS = [
  { id: "all", fr: "Tous les thèmes", kr: "Tout bann tém" },
  { id: "shows", fr: "Théâtre, spectacles & concerts", kr: "Téat, spektak ek konsèr" },
  { id: "year_end", fr: "Fêtes de fin d’année", kr: "Fèt fin lanné", eventOnly: true },
  { id: "festivals", fr: "Festivals & fêtes culturelles", kr: "Festival ek fèt kiltirèl" },
  { id: "family", fr: "En famille & enfants", kr: "An famiy ek zanfan" },
  { id: "water", fr: "Plages, bassins & cascades", kr: "Plaz, basin ek kaskad" },
  { id: "nature", fr: "Randonnées, balades & nature", kr: "Rando, balad ek natir" },
  { id: "heritage", fr: "Musées, patrimoine & expositions", kr: "Mizé, patrimwann ek lékspozisyon" },
  { id: "markets", fr: "Marchés & artisanat", kr: "Marsi ek artizana" },
  { id: "sports", fr: "Sport & aventure", kr: "Spor ek lavantir" },
]

const rules = {
  shows: /\b(theatre|teat|spectacles?|spektak|concerts?|konser|comedie musicale|clownesque|musicales?|musical|scene ouverte|kabar|maloya|soiree musicale|animations musicales)\b/,
  year_end: /\b(noel|fetes? de fin d annee|fin d annee|reveillon|saint sylvestre|nouvel an|jour de l an|p[eè]re noel|fin lanne)\b/,
  festivals: /\b(festivals?|festi|fetes? culturelles?|fet kaf|fet kaf|20 desanm|20 decembre|commemoration|defile|maloya|kabar|fete de la liberte)\b/,
  family: /\b(familles?|familial(?:e|es|s)?|famiy|enfants?|zanfan|jeunesse|petite enfance|jeux|ludotheque|ados?|jeunes)\b/,
  water: /\b(plages?|plaz|lagons?|baignade|bassins?|cascades?|kaskad|piscines?|jeux eau|jeux d eau|littoral|bord de mer|sortie en mer|nautique)\b/,
  nature: /\b(randonnees?|randos?|rando|balades?|balad|promenades?|nature|forets?|sentiers?|panorama|montagne|botanique|jardins?|parcs?|volcan|pique nique|pique niques|reserve|belvedere)\b/,
  heritage: /\b(musees?|miz[eé]|patrimoine|patrimwann|expositions?|culture|culturels?|culturelles?|histoire|historique|architecture|monument|chapelle|temple|eglise|artotheque|mediatheque|visite guidee|terroir|artisanat)\b/,
  markets: /\b(marches?|marsi|artisanat|artisans?|createurs? locaux|creations locales|forain|savoir faire)\b/,
  sports: /\b(sports?|spor|aventure|canyoning|kayak|velo|poney|cheval|equestre|natation|escalade|surf|plongee|accrobranche|course|trail|famille sportive)\b/,
}

function fold(value) {
  return String(value || "").toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim()
}

export function matchesLeisureTopic(deal, topic) {
  if (deal?.normalized_category !== "leisure") return false
  if (topic === "all") return true
  const option = LEISURE_TOPIC_OPTIONS.find(item => item.id === topic)
  if (!option || (option.eventOnly && deal.content_kind_resolved !== "event")) return false
  const tags = Array.isArray(deal.tags) ? deal.tags : String(deal.tags || "").split(",")
  // Descriptions of dated events can identify a concert or family animation
  // even when the title is just the name of the festival.
  const text = [deal.title, ...tags, ...(deal.content_kind_resolved === "event" ? [deal.description] : [])]
    .map(fold).join(" ")
  return rules[topic]?.test(text) === true
}

export function getLeisureTopics(deals, mode) {
  const relevant = deals.filter(deal => deal.normalized_category === "leisure" && deal.content_kind_resolved === mode)
  return LEISURE_TOPIC_OPTIONS
    .filter(option => !option.eventOnly || mode === "event")
    .map(option => ({ ...option, count: relevant.filter(deal => matchesLeisureTopic(deal, option.id)).length }))
}
