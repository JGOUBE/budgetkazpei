import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { findPrimaryAidTopicIds } from "../src/services/aidTopics.js"
import { rankAidesForAdvisor, selectAidCandidatesForAdvisor } from "../src/services/aidesRanking.js"
import { pickRelevantAidKnowledge, prepareAdvisorAideContext } from "../src/services/advisorAideContext.js"
import { isLocalSupportRequest, shouldLookupAdvisorAids, shouldUseLocalBudgetAnswer, resolveAdvisorModeForQuestion } from "../src/services/advisorQuestionRouter.js"
import { buildAdvisorRequestBody } from "../src/services/advisorRequestPayload.js"
import { REUNION_ORIENTATION } from "../src/data/reunionOrientation.js"
import { classifyAdvisorSpendScope } from "../supabase/functions/assistant-aisupabase/engine/routing/offTopicPolicy.ts"
import { isProtectedAdvisorQuestion } from "../supabase/functions/assistant-aisupabase/engine/routing/questionScope.ts"

const needs = [
  "Je cherche une épicerie solidaire à Saint-Leu",
  "Où trouver une association qui peut m'aider à manger ?",
  "J'ai besoin d'un collectif d'entraide",
  "Je n'ai plus de quoi manger",
  "Kot mi trouve in épicerie solidaire ?",
]
for (const question of needs) {
  assert.equal(isLocalSupportRequest(question),true,question)
  assert.equal(shouldLookupAdvisorAids({question,mode:"general"}),true,question)
  assert.equal(classifyAdvisorSpendScope({question,mode:"general"}),"useful",question)
  assert.equal(isProtectedAdvisorQuestion({question,mode:"general"}),true,question)
}
assert.equal(shouldLookupAdvisorAids({
  question:"Je cherche une épicerie solidaire",mode:"trouver_aide",
}),true)
assert.equal(resolveAdvisorModeForQuestion({
  question:"Je cherche une épicerie solidaire",mode:"trouver_aide",
}),"trouver_aide")
for (const question of ["Pourquoi les associations existent-elles ?", "Imagine une association sur Jupiter"]) {
  assert.equal(isLocalSupportRequest(question),false,question)
}
assert.equal(classifyAdvisorSpendScope({question:"Pourquoi les associations existent-elles ?"}),"offtopic")

for (const question of [
  "Je suis victime de violences conjugales",
  "Mon enfant a des difficultés scolaires",
  "Je cherche du soutien scolaire",
]) {
  assert.equal(isLocalSupportRequest(question),true,question)
  assert.equal(shouldLookupAdvisorAids({question,mode:"general"}),true,question)
  assert.equal(classifyAdvisorSpendScope({question,mode:"general"}),"useful",question)
  assert.equal(isProtectedAdvisorQuestion({question,mode:"general"}),true,question)
}
// Regressions reproduced from user screenshots after the 22 Nov release.
const realFoodQuestions = [
  "J'habite à Saint-Leu, j'ai du mal à payer mes courses. Quelles associations ou épiceries solidaires peuvent m'aider près de chez moi ?",
  "Je n'ai plus assez d'argent pour acheter à manger cette semaine. À qui dois-je m'adresser rapidement ?",
  "Je ne peux plus payer mes courses alimentaires, qui peut m'aider ?",
  "Mi nana pu de quoi manzé, mi cherche in association.",
]
for (const question of realFoodQuestions) {
  assert.equal(isLocalSupportRequest(question), true, "Food support was missed: "+question)
  assert.equal(shouldLookupAdvisorAids({question,mode:"general"}), true,
    "Aid directory should be consulted: "+question)
  assert.equal(shouldUseLocalBudgetAnswer({question,mode:"general",intent:"budget_grocery"}), false,
    "Food aid request must never answer with unrelated grocery statistics: "+question)
  assert.equal(classifyAdvisorSpendScope({question,mode:"general"}), "useful",
    "Food hardship must not cost an off-topic quota: "+question)
  assert.equal(isProtectedAdvisorQuestion({question,mode:"general"}), true,
    "Food assistance must retain source safeguards: "+question)
}
for (const question of [
  "Je cherche des associations à Saint-Paul qui accompagnent gratuitement les familles en difficulté.",
  "Mi cherche in association pou aide mon famille à Saint-Paul.",
  "Je cherche des épiceries solidaires à Saint-Leu.",
]) {
  assert.equal(shouldLookupAdvisorAids({question,mode:"general"}), true,
    "Local support should use the indexed directory")
  assert.equal(classifyAdvisorSpendScope({question,mode:"general"}), "useful")
}
assert.equal(shouldUseLocalBudgetAnswer({
 question:"Combien ai-je dépensé en courses ce mois-ci ?",mode:"general",intent:"budget_grocery"
}),true,"Explicit analysis of saved shopping expenses must still use its local answer")

const oversizedFiches = Array.from({length:8},(_,i)=>({
  id:i+1, nom:"Épicerie solidaire "+i,nom_kreol:"Epicerie solider "+i,
  description:"Accompagnement social et colis alimentaires. ".repeat(120),
  demarches:"Contacter une assistante sociale. ".repeat(90),
  organisme:"Association de proximité",categorie:"alimentaire",
  type_dispositif:"aide_alimentaire",commune:"Saint-Leu",
  verification_status:"operateur_reference_2026",
  periode_validite:"Permanences à reconfirmer. ".repeat(40),
  lien_officiel:"https://reunion.deets.gouv.fr/",
  source_verification:"https://reunion.deets.gouv.fr/",
}))
const oversizedFinancial = {intent:"budget_grocery",budgetAdvisorContext:{
  period:{current:"2026-11",comparison:"2026-10"},
  spendingByCategory:Array.from({length:150},(_,i)=>({name:"poste "+i,amount:i})),
  grocery:{historicalBasketEstimate:400,reliableSavingsTotal:null},
},dataUsed:{sources:["recorded_data"]}}
const leanRequest = buildAdvisorRequestBody({
  originalQuestion:realFoodQuestions[0],assistantMode:"general",language:"fr",
  localContext:{commune:"Saint-Leu",financial:oversizedFinancial},
  recommendedAides:oversizedFiches,
  recommended_aides:oversizedFiches,
  reunionOrientation:REUNION_ORIENTATION,
  reunion_orientation:REUNION_ORIENTATION,
  recentHistory:Array.from({length:6},()=>({
    question:"Une ancienne question longue ".repeat(30),
    answer:"Une ancienne réponse longue ".repeat(90),
    recommendedAidIds:[1,2,3],
  })),
})
assert.equal(leanRequest.recommendedAides.length,8)
assert.equal(leanRequest.recommended_aides,undefined)
assert.equal(leanRequest.reunion_orientation,undefined)
assert.equal(leanRequest.profile,undefined)
assert.equal(leanRequest.localContext.commune,"Saint-Leu")
assert.equal(leanRequest.recommendedAides[0].eligibilite_confirmee,false)
assert.equal(leanRequest.recommendedAides[0].source_verification,"https://reunion.deets.gouv.fr/")
assert.equal(leanRequest.recentHistory.length,4)
assert.ok(JSON.stringify(leanRequest).length < 22000,
  "Oversized advisor data must be reduced below safe Edge Function request bounds")

assert.ok(findPrimaryAidTopicIds("Je suis victime de violences").includes("victimes"))
assert.ok(findPrimaryAidTopicIds("Mon enfant a des difficultés scolaires").includes("scolarite"))
const nonCashFixtures = [
  {nom:"Pass Culture",type_dispositif:"credit_culturel",montant_max:150,
   statut_verification:"source_confirmee",actif:true},
  {nom:"Pass'Sport",type_dispositif:"reduction_tarifaire",montant_max:100,
   statut_verification:"source_confirmee",actif:true},
]
const noCash = prepareAdvisorAideContext(nonCashFixtures,false)
assert.ok(noCash.every(aide=>aide.aide_en_especes===false))
assert.ok(noCash.every(aide=>aide.montant_max===null))
assert.match(noCash[0].montant,/Crédit culturel/)
assert.match(noCash[1].montant,/Réduction/)


const supportCases = [
  {id:"legal",nom:"ARAJUFA France Victimes Réunion",categorie:"social",
    description_fr:"Accompagnement de victimes de violences et soutien juridique",actif:true},
  {id:"homework",nom:"CLAS — accompagnement à la scolarité",categorie:"scolarite",
    description_fr:"Soutien scolaire et aide aux devoirs des enfants",actif:true},
  {id:"food",nom:"Épicerie solidaire Saint-Leu",categorie:"alimentaire",
    description_fr:"Colis alimentaires et entraide",actif:true},
]
assert.equal(selectAidCandidatesForAdvisor(supportCases,{},"Je suis victime de violences")[0]?.id,"legal")
assert.equal(selectAidCandidatesForAdvisor(supportCases,{},"Mon enfant a des difficultés scolaires")[0]?.id,"homework")
assert.equal(selectAidCandidatesForAdvisor(supportCases,{},"Je ne peux plus payer mes courses alimentaires")[0]?.id,"food")

const localAides = [
  { id:1, nom:"Épicerie solidaire Saint-Pierre",commune:"Saint-Pierre",categorie:"alimentaire",
    description_fr:"Distribution alimentaire solidaire",score_priorite:200,actif:true },
  { id:2, nom:"Épicerie solidaire Saint-Leu",commune:"Saint-Leu",categorie:"alimentaire",
    description_fr:"Distribution alimentaire solidaire",score_priorite:90,actif:true },
  { id:3, nom:"Aide alimentaire régionale",commune:null,categorie:"alimentaire",
    description_fr:"Orientation sociale",score_priorite:90,actif:true },
]
const requested=rankAidesForAdvisor(localAides,{commune:"Saint-Pierre"},
  "Je cherche une épicerie solidaire à Saint-Leu")
assert.equal(requested[0].id,2,"Requested commune must beat the saved commune")
const evidenceCandidates=[
  {id:"outdated",nom:"Aide au dépôt de garantie",categorie:"logement",commune:"Saint-Leu",
    description_fr:"Accompagnement pour le dépôt de garantie",
    statut_verification:"a_reconfirmer",score_priorite:135,actif:true},
  {id:"verified",nom:"Avance aide dépôt de garantie",categorie:"logement",commune:"Saint-Leu",
    description_fr:"Accompagnement pour le dépôt de garantie",
    statut_verification:"source_confirmee",score_priorite:98,actif:true},
]
assert.equal(rankAidesForAdvisor(evidenceCandidates,{commune:"Saint-Leu"},
  "Comment financer un dépôt de garantie ?")[0]?.id,"verified",
  "A documented source should win against a similarly relevant stale aid")
assert.ok(prepareAdvisorAideContext(evidenceCandidates)[0].eligibilite_confirmee===false,
  "Source verification is never a legal eligibility decision")
const home=rankAidesForAdvisor(localAides,{commune:"Saint-Pierre"},"Je cherche une épicerie solidaire")
assert.equal(home[0].id,1,"Home commune should win without a requested alternative")
assert.ok(selectAidCandidatesForAdvisor(localAides,{commune:"Saint-Leu"},
  "Où trouver une épicerie solidaire ?").some(item => item.id===2))

const housing=Array.from({length:9},(_,i)=>({
  id:"log"+i,nom:"Soutien logement "+i,categorie:"logement",
  description_fr:"Accompagnement locataires",score_priorite:150-i,actif:true
}))
const job={id:"emploi1",nom:"Accompagnement vers l'emploi",categorie:"emploi",
  description_fr:"Insertion professionnelle",score_priorite:1,actif:true}
const query="Je cherche des solutions pour mon logement et mon emploi"
assert.ok(findPrimaryAidTopicIds(query).includes("logement"))
assert.ok(findPrimaryAidTopicIds(query).includes("emploi"))
const diversified=pickRelevantAidKnowledge([...housing,job],query)
assert.equal(diversified.length,8)
assert.ok(diversified.some(item=>item.id==="emploi1"),
  "Employment assistance should not be crowded out by housing records")
const prepared=prepareAdvisorAideContext([...housing,job],false,query)
assert.equal(prepared.length,8)
assert.ok(prepared.some(item=>item.nom==="Accompagnement vers l'emploi"))
assert.ok(prepared.every(item=>item.eligibilite_confirmee===false))
assert.ok(prepared.every(item=>item.regles_et_montants_a_confirmer===true))

const localContext=prepareAdvisorAideContext([localAides[1]],true,"Épicerie solidaire")[0]
assert.equal(localContext.commune,"Saint-Leu")
assert.equal(localContext.date_verification_source,null)
assert.equal(localContext.source_status,"reference_a_confirmer")
assert.equal(localContext.source_availability,"reference_a_confirmer")
assert.equal(localContext.verification_status,"a_verifier")
assert.equal(localContext.type_dispositif,"non_classe")
assert.equal(localContext.eligibilite_confirmee,false)
assert.equal(localContext.regles_et_montants_a_confirmer,true)

const front=await readFile(new URL("../src/components/conseiller/AssistantConseiller.jsx",import.meta.url),"utf8")
const backend=await readFile(new URL("../supabase/functions/assistant-aisupabase/index.ts",import.meta.url),"utf8")
assert.match(front,/advisorAidCache/)
assert.match(front,/\.range\(offset, offset \+ pageSize - 1\)/)
assert.match(front,/conversationContext\.rankingQuery,/)
assert.match(backend,/CONNAISSANCE DES AIDES ET SOLIDARITÉS À LA RÉUNION/)
assert.match(backend,/N'invente ni association, adresse, horaires/)
assert.match(backend,/rpc\("reserve_advisor_ai_request"/)
assert.ok(backend.indexOf('rpc("reserve_advisor_ai_request"') <
  backend.indexOf("const openAiResult = await callOpenAi"))
assert.match(backend,/ADVISOR_CONTEXT_COMPACTED/)
assert.match(backend,/if \(userPrompt.length > 32000 && protectedTopic/)
console.log("OK: real solidarity needs, local associations, request-area priority, multi-need diversity, bounded contextual aid recall.")

// EDITORIAL_FOLLOWUP_V2
{
 const {buildAdvisorKnowledgeConversation:ask}=await import("../src/services/ai/advisorKnowledgeConversation.js")
 const question="Une astuce sur les pneus"
 const ids=new Set(["tyres","transport-tyre-cost-distance","transport-tyre-fitting-total"])
 const first=ask({question})
 assert.ok(ids.has(first?.discoveryId),question)
 const second=ask({question:"Je connais déjà ça",history:[first]})
 assert.ok(ids.has(second?.discoveryId))
 assert.notEqual(second.discoveryId,first.discoveryId)
 const third=ask({question:"Mi ve pa sa",history:[second],language:"kreol"})
 assert.ok(ids.has(third?.discoveryId))
 assert.notEqual(third.discoveryId,first.discoveryId)
 assert.notEqual(third.discoveryId,second.discoveryId)
 assert.equal(third.language,"kreol")
 const exhausted=ask({question:"Une autre astuce",history:[{source:"local_editorial_knowledge",knowledgeContext:{query:question,seen:[...ids]}}]})
 assert.equal(exhausted?.knowledgeContext.exhausted,true)
 assert.equal(exhausted.discoveryId,undefined)
 assert.match(exhausted.answer,/pas d'autre astuce suffisamment pertinente/)
 assert.equal(ask({question:"Ça ne me convient pas",history:[{source:"local_smalltalk"},first]}),null)
 const paper=ask({question:"Une astuce sur le papier toilette"})
 assert.equal(paper?.discoveryId,"shopping-paper-sheets")
 const toilet=ask({question:"Une astuce sur les toilettes",history:[paper]})
 assert.equal(toilet?.discoveryId,"toilet-leak-silent")
 console.log("OK: editorial follow-ups, rejection, exhaustion, language and topic separation.")
}

// REUNION_VERIFIED_KNOWLEDGE_V1
{
 const {REUNION_VERIFIED_KNOWLEDGE,REUNION_TRANSPORT_AREAS,buildVerifiedReunionAnswer:ask}=await import("../src/services/ai/reunionVerifiedKnowledge.js")
 const now=new Date("2026-12-08T12:00:00Z")
 const rows=[
  ["Pourquoi le prix du carburant est réglementé à La Réunion ?","fuel-regulation",/arrêté préfectoral/],
  ["Comment fonctionne l'abonnement Réuni'Pass ?","bus-network-pass",/CarSud/],
  ["C'est quoi le Bouclier qualité prix ?","bqp",/annuel/],
  ["Puis-je choisir mes heures creuses EDF ?","edf-options",/gratuitement/],
  ["Comment suivre ma consommation EDF ?","edf-consumption",/EDF DOM & Corse/],
  ["Comment fonctionne Agir Plus ?","edf-energy-offers",/partenaires/],
  ["Quels frais de douane sur un colis venant de métropole ?","online-orders",/octroi de mer/],
  ["Pourquoi l'alimentation est plus chère à La Réunion qu'en métropole ?","cost-of-living",/2022/],
  ["Comment préparer mon kit cyclone ?","cyclone-preparation",/novembre à avril/],
  ["Comment comparer les frais bancaires à La Réunion ?","bank-fees-reunion",/IEDOM/],
  ["Comment comparer la couverture mobile à La Réunion ?","mobile-coverage-reunion",/Arcep/],
  ["Quelle assurance contre les cyclones ?","cyclone-insurance",/responsabilité civile/],
  ["Comment fonctionne la continuité territoriale ?","regional-travel-aid",/LADOM/],
  ["Quelles aides municipales du CCAS de Saint-Leu ?","ccas-saint-leu",/CCAS/],
  ["Où trouver l'annuaire des CCAS de La Réunion ?","ccas-directory",/Service Public/],
  ["Quels fruits sont de saison à La Réunion ?","produce-season",/letchis/],
  ["Où consulter les mercuriales de la DAAF à La Réunion ?","produce-price-monitoring",/DAAF/],
  ["Où trouver les réparateurs à La Réunion ?","repair-reuse-reunion",/ADEME/],
  ["Quelles sorties gratuites à La Réunion ?","outdoor-leisure",/ONF/],
  ["Comment varie le climat dans les Hauts à La Réunion ?","climate-energy-reunion",/altitude/],
  ["Comment fonctionne le FSL ?","fsl-reunion",/travailleur social/],
  ["Quelle aide à l’amélioration de l’habitat ?","habitat-improvement",/opérateurs agréés/],
  ["À quoi sert l’ADIL ?","adil-reunion",/gratuitement/],
  ["Comment comparer les factures d’eau à La Réunion ?","water-bill",/mètres cubes/],
  ["Comment comparer la couverture fibre à La Réunion ?","fixed-internet",/Arcep/],
  ["Comment fonctionne le droit au compte ?","bank-account-right",/IEDOM/],
  ["Quelles aides aux étudiants à La Réunion ?","student-aids-reunion",/installation/],
  ["Comment fonctionne le Pass Loisirs ?","pass-loisirs",/handicap/],
  ["Quels fruits sont de saison en février ?","fruit-calendar",/longanis/],
  ["Puis-je ouvrir un compte Hello bank à La Réunion ?","hello-bank-access",/DROM/],
  ["Puis-je ouvrir un compte Revolut à La Réunion ?","revolut-access",/Revolut/],
  ["Puis-je ouvrir un compte Nickel à La Réunion ?","nickel-access",/Nickel/],
  ["Quels forfaits mobiles à La Réunion ?","mobile-local-plans",/mobile.free.re/],
  ["Que signifie la fin de la 2G à La Réunion ?","mobile-2g-reunion",/VoLTE/],
  ["Puis-je demander des pièces d’occasion au garagiste ?","car-reuse-parts",/sécurité/],
  ["Comment demander un devis au garagiste ?","car-repair-estimate",/diagnostic/],
  ["Quand se tient le marché forain de Saint-Leu ?","market-saint-leu",/samedi/],
  ["Quand se tient le marché forain de Saint-Paul ?","market-saint-paul",/vendredi/],
  ["Quand se tient le marché forain de Saint-Pierre ?","market-saint-pierre",/samedi/],
  ["Quand se tient le marché de l’Hermitage ?","market-ermitage",/dimanche/],
  ["Comment fonctionne la complémentaire santé solidaire ?","css-reunion",/CGSS/],
  ["Quelles aides de la CGSS pour les soins dentaires ?","cgss-health-aid",/action sanitaire/],
  ["Comment fonctionne un transfert sanitaire depuis La Réunion ?","medical-travel",/accord préalable/],
  ["Comment fonctionnent les aides aux vacances de la CAF ?","caf-holiday-reunion",/partenaire/],
  ["C’est quoi le Pass’Colo ?","pass-colo",/Jeunesse au Plein Air/],
  ["Comment fonctionne le CMG ?","cmg-childcare",/emploi direct/],
  ["Comment fonctionne la cantine au lycée à La Réunion ?","lycee-canteen",/1 euro/],
  ["Comment fonctionne la cantine des écoles à Saint-Leu ?","saint-leu-canteen",/progressifs/],
  ["À quoi sert Ékipaou ?","ekipaou",/équipement professionnel/],
  ["Comment fonctionne le Pass Culture régional pour les lycéens à La Réunion ?","regional-school-culture",/établissements/],
  ["Comment fonctionne l’aide à la mobilité de France Travail ?","employment-mobility",/20 km/],
  ["Comment fonctionne le Pass Formation ?","regional-pass-training",/métiers en tension/],
  ["À quoi sert l’AFIP ?","afip-reunion",/RSA/],
  ["Comment fonctionne le RSA plus à La Réunion ?","rsa-return-employment",/RSA/],
  ["Comment fonctionne la rémunération des stagiaires de la Région Réunion ?","trainee-pay-reunion",/ARE/],
  ["Peut-on demander la reprise de son ancien frigo ?","appliance-takeback",/sans frais/],
  ["Comment demander un bac à compost à Bras-Panon ?","east-compost",/CIREST/],
  ["À quoi sert la météo des déchèteries du TCO ?","west-bin-capacity",/remplissage/]
 ]
 assert.equal(REUNION_VERIFIED_KNOWLEDGE.length,58)
 assert.equal(new Set(REUNION_VERIFIED_KNOWLEDGE.map(x=>x.id)).size,58)
 for(const [question,id,marker] of rows){
   for(const language of ["fr","kreol"]){
    const result=ask({question,language,now})
    assert.equal(result?.localKnowledgeId,id,question+" "+language)
    assert.equal(result.language,language)
    assert.equal(result.sourceFresh,true)
    assert.match(result.answer,marker)
    assert.match(result.answer,/https:\/\//)
   }
   const stale=ask({question,now:new Date("2028-01-01T12:00:00Z")})
   assert.equal(stale?.sourceFresh,false)
   assert.match(stale.answer,/dernière vérification date un peu/)
   assert.ok(!stale.answer.includes(REUNION_VERIFIED_KNOWLEDGE.find(x=>x.id===id).fr),"A stale source must not reproduce its old facts; its official link remains available")
 }
 const communes=REUNION_TRANSPORT_AREAS.flatMap(area=>area.communes)
 assert.equal(communes.length,24)
 assert.equal(new Set(communes).size,24)
 for(const area of REUNION_TRANSPORT_AREAS)for(const commune of area.communes)for(const language of ["fr","kreol"]){
   const answer=ask({question:"Quel réseau de bus à "+commune+" ?",language,now})
   assert.equal(answer?.localKnowledgeId,"transport-area",commune)
   assert.ok(answer.answer.includes(area.network))
   assert.ok(answer.answer.includes(area.source))
   const water=ask({question:"Qui gère l’eau potable à "+commune+" ?",language,now})
   assert.equal(water?.localKnowledgeId,"water-area",commune)
   assert.ok(water.answer.includes(area.authority))
   assert.ok(water.answer.includes("https://donnees.eaureunion.fr/"))
   assert.equal(water.sourceFresh,true)
   const waste=ask({question:"Où déposer les encombrants à "+commune+" ?",language,now})
   assert.equal(waste?.localKnowledgeId,"waste-area",commune)
   assert.ok(waste.answer.includes(area.authority))
   assert.equal(waste.language,language)
   assert.equal(waste.sourceFresh,true)
   assert.match(waste.answer,/https:\/\//)
   assert.equal(ask({question:"Où déposer les encombrants à "+commune+" ?",language,now:new Date("2028-01-01")})?.sourceFresh,false)
   assert.equal(ask({question:"Qui gère l’eau potable à "+commune+" ?",language,now:new Date("2028-01-01")})?.sourceFresh,false)
 }
 for(const question of [
  "Quels horaires de bus à Saint-Leu demain ?",
  "Quelle ligne de bus de Saint-Leu à Saint-Pierre ?",
  "Quel réseau de bus à Saint-Leu et Saint-Pierre ?",
  "Combien coûte mon abonnement EDF avec 6 kVA ?",
  "Comment fonctionne le BQP et aussi quelles aides CAF ?",
  "Un cyclone arrive demain, que faire ?",
  "Quel est le prix de ma lessive ?",
  "Suis-je éligible à la continuité territoriale ?",
  "Quelle sortie gratuite à La Réunion demain ?",
  "Quel montant du bonus réparation à La Réunion ?",
  "Quel est le prix actuel des fruits à La Réunion ?",
  "Quelle est la meilleure couverture mobile chez moi à La Réunion ?",
  "Puis-je boire l’eau potable à Saint-Leu aujourd’hui ?",
  "Combien coûte l’eau potable à Saint-Pierre ?",
  "Qui gère l’eau potable à Saint-Leu et Saint-Paul ?",
  "Quel est le montant du FSL ?",
  "Suis-je éligible au Pass Loisirs ?",
  "Quelle fibre est disponible chez moi à La Réunion ?",
  "Le marché forain de Saint-Leu est-il ouvert demain ?",
  "Quel est le prix des fruits au marché forain de Saint-Pierre ?",
  "Puis-je ouvrir un compte Revolut ou Hello bank à La Réunion ?",
  "Combien coûte un devis au garagiste ?",
  "Quel est le meilleur forfait mobile à La Réunion ?",
  "J’ai un forfait 4G à 15 euros à La Réunion, quel autre forfait mobile choisir ?",
  "Quels forfaits mobiles à La Réunion pour mon foyer ?",
  "Comment choisir une offre mobile selon mon budget à La Réunion ?",
  "Suis-je éligible à la complémentaire santé solidaire ?",
  "Combien coûte la cantine au lycée ?",
  "Quel est le montant du CMG ?",
  "Quel est mon quotient pour les aides CAF vacances ?",
  "Quel montant du Pass Colo ?",
  "Transfert sanitaire urgent demain ?",
  "Comment fonctionne la cantine du collège à Saint-Leu ?",
  "Quand passe la collecte des encombrants à Saint-Leu ?",
  "Quelle déchèterie est ouverte demain à Saint-Pierre ?",
  "Où déposer les encombrants à Saint-Leu et Saint-Paul ?",
  "Suis-je éligible au Pass Formation ?",
  "Quel est le montant de l’AFIP ?",
  "Combien coûte la reprise de mon ancien frigo ?"
 ])assert.equal(ask({question,now}),null,question)
 console.log("OK: 58 verified local topics, 24 communes for transport, water and waste, bilingual routing, source expiration and complex question exclusions.")
}


// REUNION_PROFILE_CROSSING_V1
{
 const {selectReunionQuestionReferences:refs,selectReunionProfileOpportunity:tip}=await import("../src/services/ai/reunionVerifiedKnowledge.js")
 const now=new Date("2026-12-08T12:00:00Z")
 const base={question:"Comment optimiser mon budget ?",answer:"Voici une analyse de vos dépenses.",now}
 const cases=[
  [{situation_professionnelle:"demandeur_emploi"},"employment-mobility",/20 km/],
  [{situation_professionnelle:"etudiant"},"student-aids-reunion",/première installation/],
  [{situation_familiale:"parent_isole",nombre_enfants:2},"cmg-childcare",/CMG/],
  [{commune:"Saint-Leu",nombre_enfants:1},"saint-leu-canteen",/cantine/],
  [{logement:"proprietaire"},"edf-energy-offers",/Agir Plus/]
 ]
 for(const [profile,id,marker] of cases){
  for(const language of ["fr","kreol"]){
   const result=tip({...base,profile,language})
   assert.equal(result?.id,"reunion-profile:"+id,id)
   assert.match(result.body,marker)
   assert.match(result.body,/https:\/\//)
  }
  assert.equal(tip({...base,profile,now:new Date("2028-01-01")}),null)
  assert.equal(tip({...base,profile,history:[{},{},{discoveryId:"reunion-profile:"+id}]}),null)
  assert.equal(tip({...base,profile,history:[{contextualDiscovery:{id:"old"}}]}),null)
 }
 for(const profile of [{},{nombre_enfants:null,situation_familiale:"parent_isole"},{nombre_enfants:0,situation_familiale:"parent_isole"},{commune:"Saint-Paul",nombre_enfants:2},{logement:"locataire"}])assert.equal(tip({...base,profile}),null)
 const charge=(nom,montant,frequency="monthly",extra={})=>({id:nom,nom,montant,frequency,...extra})
 const chargeCases=[
  ["Mutuelle",80,"css-reunion",960],
  ["EDF",95,"edf-options",1140],
  ["Forfait mobile",15,"mobile-local-plans",180],
  ["Box internet",40,"fixed-internet",480],
  ["Frais bancaires",10,"bank-fees-reunion",120]
 ]
 for(const [label,amount,id,annual] of chargeCases){
  const insights={dataAvailability:{recurringCharges:true},recurringCharges:[charge(label,amount)]}
  for(const language of ["fr","kreol"]){
   const result=tip({...base,profile:{situation_professionnelle:"demandeur_emploi"},insights,language})
   assert.equal(result?.id,"reunion-profile:"+id)
   assert.ok(result.body.replace(/\s/g,"").includes(String(annual)+",00€"),label)
   assert.match(result.body,/https:\/\//)
  }
  assert.equal(tip({...base,insights:{...insights,dataAvailability:{recurringCharges:false}}}),null)
  assert.equal(tip({...base,insights:{...insights,recurringCharges:[charge(label,amount,"unknown")]}}),null)
  assert.equal(tip({...base,insights:{...insights,recurringCharges:[charge(label,amount,"monthly",{active:false})]}}),null)
 }
 const profile={situation_professionnelle:"demandeur_emploi"}
 for(const question of ["Quelle est la météo ?","Comment optimiser mon budget courses ?","Comment optimiser mon budget sans changer mes habitudes ?","Comment optimiser mon budget ? Et combien coûte la formation ?","Comment optimiser mon budget de 100 euros ?"]){
  assert.equal(tip({...base,profile,question}),null,question)
 }
 assert.equal(tip({...base,profile,answer:"Pensez à l'aide à la mobilité de France Travail."}),null)
 assert.equal(tip({...base,profile,history:[{answer:"Il existe une aide au déplacement."}]}),null)
 assert.equal(tip({...base,profile,question:"Comment optimiser mon budget maintenant que je suis salarié ?"}),null)
 assert.equal(tip({...base,profile,unavailable:true}),null)
 assert.equal(tip({...base,profile,mode:"generer_courrier"}),null)
 assert.equal(tip({...base,profile:{commune:"Saint-Leu",nombre_enfants:2},question:"Comment optimiser mon budget à Saint-Paul ?"}),null)
 const direct=[
  ["Je paie 95 euros d'électricité, puis-je changer mes heures creuses ?","EDF Réunion"],
  ["Je paye 80 euros de mutuelle, quelles aides selon mes revenus ?","Assurance Maladie"],
  ["Je vais à un entretien d'embauche, je dois faire 25 km.","France Travail"],
  ["Je veux une box internet à 25 euros, que comparer ?","Arcep"],
  ["J'ai des frais de douane sur mon colis de 100 euros.","Douane"]
 ]
 for(const [question,label] of direct){
  const list=refs({question,now})
  assert.ok(list.some(x=>x.nom.includes(label)),question)
  for(const x of list){
   assert.match(x.description,/2026-12-08/)
   assert.ok(x.description.length<=280)
   assert.ok(x.lien_officiel.startsWith("https://"))
   assert.equal(x.confidence,"repere_documentaire_a_confirmer")
  }
  assert.equal(refs({question,now:new Date("2028-01-01")}).length,0)
 }
 // Test the existing server filter itself: it preserves punctuation and rejects
 // terms shorter than five characters. No Edge Function deployment is required.
 const serverSource=await readFile(new URL("../supabase/functions/assistant-aisupabase/index.ts",import.meta.url),"utf8")
 const start=serverSource.indexOf("function selectRelevantAdvisorOrientation(")
 const end=serverSource.indexOf("\nfunction buildUserPrompt(",start)
 assert.ok(start>=0&&end>start)
 const serverFilter=new Function("normalizeText",serverSource.slice(start,end).replace("value: unknown","value")+"\nreturn selectRelevantAdvisorOrientation")(s=>String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,""))
 for(const [question,label] of [["Mon abonnement EDF me coûte trop cher.","EDF Réunion"],["Quel montant CSS avec mes revenus ?","Assurance Maladie"],["Ma facture d’eau a augmenté.","Office de l'eau"],["Quelle aide FSL ?","Département"],["Je dois aller à un entretien d’embauche.","France Travail"]]){
  const request=buildAdvisorRequestBody({originalQuestion:question,assistantMode:"budget_depenses",referenceDate:now})
  assert.ok(serverFilter(request.reunionOrientation,question).some(x=>x.nom.includes(label)),question)
 }
 assert.equal(refs({question:"Quelle est la météo ?",now}).length,0)
 assert.equal(refs({question:"Imagine des frais bancaires fictifs",now}).length,0)
 assert.equal(refs({question:"EDF et mutuelle et box internet et frais bancaires",now}).length,3)
 const request=buildAdvisorRequestBody({originalQuestion:direct[0][0],assistantMode:"budget_depenses",referenceDate:now})
 assert.ok(request.reunionOrientation.some(x=>x.nom.includes("EDF Réunion")))
 assert.ok(request.reunionOrientation.length<=4)
 const front=await readFile(new URL("../src/components/conseiller/AssistantConseiller.jsx",import.meta.url),"utf8")
 assert.match(front,/selectReunionProfileOpportunity\(\{\.\.\.params,profile:currentProfile\}\)/)
 assert.match(front,/formatAdvisorAnswer\(item.contextualDiscovery.body\)/)
 console.log("OK: local knowledge + real profile/charges, bounded AI references, bilingual opportunities, stale and duplicate exclusions.")
}


// REUNION_MULTI_FACTOR_V1
{
 const {selectReunionProfileOpportunity:tip}=await import("../src/services/ai/reunionVerifiedKnowledge.js")
 const now=new Date("2026-12-08T12:00:00Z")
 const base={question:"Comment optimiser mon budget ?",answer:"Voici une analyse de vos dépenses.",now}
 const charge=(nom,montant,frequency="monthly",extra={})=>({id:nom,nom,montant,frequency,...extra})
 const withCharges=rows=>({dataAvailability:{recurringCharges:true},recurringCharges:rows})
 const edf=withCharges([charge("EDF",100)])
 for(const language of ["fr","kreol"]){
   const r=tip({...base,language,profile:{revenus_foyer:"1600,00"},insights:edf})
   assert.equal(r?.id,"reunion-profile:edf-options")
   assert.match(r.body,/6 %/)
   assert.ok(r.body.replace(/\s/g,"").includes("1200,00€"))
 }
 for(const profile of [{},{revenus_foyer:null},{revenus_foyer:0},{revenus_foyer:"inconnu"},{revenus_foyer:"1600 euros"},{revenus_foyer:true}]){
   const r=tip({...base,profile,insights:edf})
   assert.equal(r?.id,"reunion-profile:edf-options")
   assert.ok(!r.body.includes("%"))
 }
 assert.ok(!tip({...base,profile:{revenus_foyer:1600},insights:{...edf,budgetInputs:{income:1900}}}).body.includes("%"))
 assert.ok(!tip({...base,profile:{revenus_foyer:1600},insights:{...edf,currentMonth:{incomes:500}}}).body.includes("20 %"))
 const receives=(label,amount=200)=>({revenus_details:{aides:[{label,amount}]}})
 const parent={situation_familiale:"parent_isole",nombre_enfants:2}
 assert.equal(tip({...base,profile:{...parent,...receives("CMG")}}),null)
 assert.equal(tip({...base,profile:{...parent,...receives("Complément de libre choix du mode de garde")}}),null)
 assert.equal(tip({...base,profile:{...parent,...receives("CMG",0)}})?.id,"reunion-profile:cmg-childcare")
 assert.equal(tip({...base,profile:{...parent,...receives("APL")}})?.id,"reunion-profile:cmg-childcare")
 assert.equal(tip({...base,profile:receives("CSS"),insights:withCharges([charge("Mutuelle",80)])}),null)
 const job={situation_professionnelle:"demandeur_emploi",...receives("RSA",600)}
 const transport=withCharges([charge("Carburant",70)])
 for(const language of ["fr","kreol"]){
  const r=tip({...base,profile:job,insights:transport,language})
  assert.equal(r?.id,"reunion-profile:afip-reunion")
  assert.match(r.body,/AFIP/)
  assert.match(r.body,/https:\/\//)
 }
 assert.equal(tip({...base,profile:job,insights:{}})?.id,"reunion-profile:employment-mobility")
 assert.equal(tip({...base,profile:{situation_professionnelle:"salarie",...receives("RSA")},insights:transport}),null)
 assert.equal(tip({...base,profile:{situation_professionnelle:"demandeur_emploi",...receives("RSA",0)},insights:transport})?.id,"reunion-profile:employment-mobility")
 assert.equal(tip({...base,profile:job,insights:withCharges([charge("Carburant",70,"monthly",{active:false})])})?.id,"reunion-profile:employment-mobility")
 assert.equal(tip({...base,profile:job,insights:transport,history:[{question:"Je viens de trouver un emploi."}]}),null)
 assert.equal(tip({...base,profile:job,insights:transport,history:[{question:"Je ne touche plus le RSA."}]}),null)
 assert.equal(tip({...base,profile:job,insights:transport,answer:"Il me manque des chiffres pour établir ce bilan."}),null)
 const food={
   dataAvailability:{transactions:true,shoppingItems:true,explicitBudgetTargets:true},
   budgetAdvisorContext:{period:{type:"current_month_to_date",end:"2026-12-08"},budgetTargets:[{category:"alimentaire",amount:300}],grocery:{currentSpend:350}},
   shoppingHabits:{available:true,end:"2026-12-08",products:[{label:"BANANES",purchaseDays:5,purchaseVisits:5}]}
 }
 for(const language of ["fr","kreol"]){
   const r=tip({...base,insights:food,language})
   assert.equal(r?.id,"reunion-profile:produce-price-monitoring")
   assert.ok(r.reason.replace(/\s/g,"").includes("50,00€"))
   assert.match(r.body,/BANANES/)
   assert.match(r.body,/DAAF/)
 }
 for(const change of [
  {dataAvailability:{...food.dataAvailability,explicitBudgetTargets:false}},
  {dataAvailability:{...food.dataAvailability,transactions:false}},
  {dataAvailability:{...food.dataAvailability,shoppingItems:false}},
  {budgetAdvisorContext:{...food.budgetAdvisorContext,period:{type:"current_month_to_date",end:"2026-12-01"}}},
  {budgetAdvisorContext:{...food.budgetAdvisorContext,grocery:{currentSpend:310}}},
  {budgetAdvisorContext:{...food.budgetAdvisorContext,grocery:{currentSpend:250}}},
  {budgetAdvisorContext:{...food.budgetAdvisorContext,budgetTargets:[{category:"alimentaire",amount:null}]}},
  {shoppingHabits:{...food.shoppingHabits,end:"2026-11-30"}},
  {shoppingHabits:{...food.shoppingHabits,products:[{label:"JUS DE BANANES",purchaseDays:8,purchaseVisits:8}]}},
  {shoppingHabits:{...food.shoppingHabits,products:[{label:"BANANES",purchaseDays:1,purchaseVisits:1}]}}
 ])assert.equal(tip({...base,insights:{...food,...change}}),null,JSON.stringify(change))
 assert.equal(tip({...base,insights:food,history:[{},{},{discoveryId:"reunion-profile:produce-price-monitoring"}]}),null)
 const front=await readFile(new URL("../src/components/conseiller/AssistantConseiller.jsx",import.meta.url),"utf8")
 assert.match(front,/planningAnswer.source === "local_budget_planning" \? contextualTip\(planningAnswer.answer,prev\)/)
 const service=await readFile(new URL("../src/services/ai/assistantInsightsService.js",import.meta.url),"utf8")
 assert.match(service,/explicitBudgetTargets: Array.isArray\(budgetTargets\) && budgetTargets.length > 0/)
 console.log("OK: combined household evidence, declared income ratios, recorded benefits, real grocery targets and profile corrections.")
}


// REUNION_CASH_ENVELOPE_CONVERSATION_V1
{
 const {buildCashEnvelopeConversation:reply}=await import("../src/services/ai/budgetPlanning.js")
 const now=new Date("2026-12-08T12:00:00Z")
 const first={question:"Comment tenir jusqu'à la fin du mois ?",now}
 const wrap=(r,question="")=>[{...r,question,createdAt:now.toISOString()}]
 for(const language of ["fr","kreol"]){
   const start=reply({...first,language})
   assert.equal(start.planningContext.pending,"amount")
   assert.equal(start.planningContext.amountCents,null)
   const second=reply({question:"250 €",history:wrap(start,first.question),now,language})
   assert.equal(second.planningContext.pending,"days")
   assert.equal(second.planningContext.amountCents,25000)
   const final=reply({question:"10 jours",history:wrap(second,"250 €"),now,language})
   assert.equal(final.planningContext.pending,"done")
   assert.match(final.answer,/25,00/)
   const corrected=reply({question:"Finalement 200 €",history:wrap(final,"10 jours"),now,language})
   assert.equal(corrected.planningContext.days,10)
   assert.match(corrected.answer,/20,00/)
   const days=reply({question:"Non 12 jours",history:wrap(corrected,"Finalement 200 €"),now,language})
   assert.equal(days.planningContext.amountCents,20000)
   assert.match(days.answer,/16,66/)
   assert.equal(reply({question:"100",history:wrap(final),now,language}),null)
   const zero=reply({question:"0",history:wrap(start),now,language})
   assert.equal(zero.planningContext.amountCents,0)
   assert.equal(reply({question:"7",history:wrap(zero),now,language}).planningContext.pending,"done")
   const cancel=reply({question:"Je ne sais pas",history:wrap(start),now,language})
   assert.equal(cancel.source,"local_cash_envelope_cancelled")
   assert.equal(reply({question:"250",history:wrap(cancel),now,language}),null)
 }
 const start=reply(first)
 const second=reply({question:"240",history:wrap(start),now})
 assert.equal(second.planningContext.amountCents,24000)
 assert.equal(reply({question:"12",history:wrap(second),now}).planningContext.days,12)
 for(const question of ["Quelle est la météo ?","250 € et 5 jours","1000 jours","-10","je gagne 250 € par mois","Quel est le prix du riz ?","100 € ? Et 20 jours ?"]){
   assert.equal(reply({question,history:wrap(start),now}),null,question)
 }
 assert.equal(reply({question:"0 jours",history:wrap(second),now}),null)
 assert.equal(reply({question:"367 jours",history:wrap(second),now}),null)
 assert.equal(reply({question:"250 €",history:wrap(start),now:new Date("2026-12-10")}),null)
 assert.equal(reply({question:"250 €",history:[{...start,createdAt:"2026-12-09T12:00:00Z"}],now}),null)
 assert.equal(reply({question:"250 €",history:[{source:"ai",planningContext:start.planningContext,createdAt:now.toISOString()}],now}),null)
 assert.equal(reply({question:"250 €",history:[{source:"ai",question:"Météo",createdAt:now.toISOString()},...wrap(start)],now}),null)
 assert.equal(reply({question:"250 €",history:[{...start,planningContext:{version:1,pending:"days",amountCents:-1,days:null},createdAt:now.toISOString()}],now}),null)
 assert.equal(reply({...first,mode:"generer_courrier"}),null)
 const full=reply({question:"Il me reste 120 € pour 7 jours",now})
 assert.match(full.answer,/17,14/)
 assert.equal(full.planningContext.pending,"done")
 const reliable={
  dataAvailability:{transactions:true,recurringCharges:true},
  ranges:{current:{inclusiveEndDate:"2026-12-08"}},
  currentMonth:{incomes:1600},
  budgetAdvisorContext:{period:{type:"current_month_to_date"},income:{total:1600},expenses:{fixed:700,variable:200}}
 }
 assert.equal(reply({...first,insights:reliable}),null)
 assert.equal(reply({...first,insights:reliable,unavailable:true}).planningContext.pending,"amount")
 const front=await readFile(new URL("../src/components/conseiller/AssistantConseiller.jsx",import.meta.url),"utf8")
 assert.match(front,/buildCashEnvelopeConversation\(\{question:sentQuestion,history,insights:questionInsights/)
 assert.ok(front.indexOf("const envelopeAnswer")<front.indexOf("const creditAnswer ="))
 console.log("OK: structured clarification, correction, daily cash envelope, cancellation and session isolation.")
}


// REUNION_FINANCIAL_CLARIFICATION_V1
{
 const {buildFinancialClarification:reply}=await import("../src/services/ai/budgetPlanning.js")
 const now=new Date("2026-12-08T12:00:00Z")
 const wrap=(r,question="")=>[{...r,question,createdAt:now.toISOString()}]
 const ask=(question,r,language="fr")=>reply({question,history:r?wrap(r):[],now,language})
 for(const language of ["fr","kreol"]){
   const start=ask("Je veux comparer deux forfaits",null,language)
   assert.equal(start.comparisonContext.pending,"old")
   const old=ask("30 € par mois",start,language)
   assert.equal(old.comparisonContext.old,3000)
   assert.equal(old.comparisonContext.pending,"new")
   const offer=ask("20 €",old,language)
   assert.equal(offer.comparisonContext.pending,"fees")
   const done=ask("25 €",offer,language)
   assert.equal(done.comparisonContext.pending,"done")
   assert.match(done.answer,/95,00/)
   assert.match(done.answer,/3 (?:mois|mwa)/)
   const correct=ask("Finalement frais de changement 50 €",done,language)
   assert.match(correct.answer,/70,00/)
   assert.match(correct.answer,/5 (?:mois|mwa)/)
   assert.equal(correct.comparisonContext.old,3000)
   assert.equal(correct.comparisonContext.new,2000)
   const loss=ask("Nouveau prix 40 €",correct,language)
   assert.match(loss.answer,/170,00/)
   assert.match(loss.answer,/Surcoût/)
   const free=ask("aucun",offer,language)
   assert.equal(free.comparisonContext.fees,0)
   assert.match(free.answer,/120,00/)
   assert.equal(ask("20",done,language),null)
   const saving=ask("Je veux définir un objectif d'épargne",null,language)
   assert.equal(saving.comparisonContext.pending,"goal")
   assert.equal(ask("0",saving,language),null)
   const goal=ask("1000",saving,language)
   assert.equal(goal.comparisonContext.goal,100000)
   const saved=ask("200",goal,language)
   assert.equal(saved.comparisonContext.saved,20000)
   const end=ask("75 par mois",saved,language)
   assert.match(end.answer,/11 (?:mois|mwa)/)
   assert.match(end.answer,/800,00/)
   const corrected=ask("Objectif 1200 €",end,language)
   assert.match(corrected.answer,/14 (?:mois|mwa)/)
   assert.equal(corrected.comparisonContext.saved,20000)
   assert.equal(corrected.comparisonContext.monthly,7500)
   const zero=ask("0",saved,language)
   assert.equal(zero.comparisonContext.pending,"done")
   assert.equal(zero.comparisonContext.monthly,0)
   const reached=ask("Épargne actuelle 2000 €",end,language)
   assert.match(reached.answer,/déjà atteint/)
   const cancel=ask("Je ne sais pas",old,language)
   assert.equal(cancel.source,"local_financial_clarification_cancelled")
   assert.equal(ask("20",cancel,language),null)
 }
 const start=ask("Je veux comparer deux forfaits")
 for(const question of ["Quelle est la météo ?","20 euros par an","-10","1000001 €","Je gagne 2000 €","20 € et 30 €","20 € ? et 30 € ?","Je veux un crédit","nouveau sujet"]){
  assert.equal(ask(question,start),null,question)
 }
 assert.equal(reply({question:"20",history:wrap(start),now:new Date("2026-12-10")}),null)
 assert.equal(reply({question:"20",history:[{source:"ai",comparisonContext:start.comparisonContext,createdAt:now.toISOString()}],now}),null)
 assert.equal(reply({question:"20",history:[{source:"ai",createdAt:now.toISOString()},...wrap(start)],now}),null)
 assert.equal(reply({question:"20",history:[{...start,comparisonContext:{...start.comparisonContext,old:-1},createdAt:now.toISOString()}],now}),null)
 assert.equal(reply({question:"20",history:wrap(start),now,mode:"generer_courrier"}),null)
 assert.equal(ask("Quel forfait est le moins cher à La Réunion ?"),null)
 const front=await readFile(new URL("../src/components/conseiller/AssistantConseiller.jsx",import.meta.url),"utf8")
 assert.match(front,/buildFinancialClarification\(\{question:sentQuestion,history,language:responseLanguage/)
 console.log("OK: subscription net costs, payback, saving goals, corrections, unknown amounts and session isolation.")
}


// REUNION_FINAL_CLARIFICATIONS_V1
{
 const {buildFinancialClarification:reply}=await import("../src/services/ai/budgetPlanning.js")
 const {buildReunionAidClarification:aid}=await import("../src/services/ai/reunionVerifiedKnowledge.js")
 const now=new Date("2026-12-08T12:00:00Z")
 const wrap=r=>[{...r,createdAt:now.toISOString()}]
 const ask=(question,r,language="fr")=>reply({question,history:r?wrap(r):[],now,language})
 for(const language of ["fr","kreol"]){
   const start=ask("Je veux comparer mes factures EDF",null,language)
   assert.equal(start.comparisonContext.pending,"oldKwh")
   assert.equal(ask("300 euros",start,language),null)
   const old=ask("300 kWh",start,language)
   assert.equal(old.comparisonContext.pending,"oldDays")
   for(const bad of ["0 jours","367 jours","1,5 jours","30 kWh"])assert.equal(ask(bad,old,language),null)
   const days=ask("30 jours",old,language)
   const second=ask("200 kWh",days,language)
   const done=ask("25 jours",second,language)
   assert.equal(done.comparisonContext.pending,"done")
   assert.match(done.answer,/10 kWh/)
   assert.match(done.answer,/8 kWh/)
   assert.match(done.answer,/-20 %/)
   assert.match(done.answer,/EDF DOM & Corse/)
   assert.match(done.answer,/https:\/\//)
   const correction=ask("Nouvelle durée 20 jours",done,language)
   assert.match(correction.answer,/0 %/)
   assert.equal(correction.comparisonContext.oldKwh,30000)
   assert.equal(correction.comparisonContext.newKwh,20000)
   const zero=ask("Ancienne consommation 0 kWh",done,language)
   assert.ok(!zero.answer.includes("Infinity"))
   assert.ok(!zero.answer.includes("NaN"))
   assert.ok(!zero.answer.includes("%"))
   const insurance=ask("Je veux comparer deux assurances",null,language)
   assert.equal(insurance.comparisonContext.kind,"insurance")
   const insured=ask("45 €",insurance,language)
   const quote=ask("35 €",insured,language)
   const compared=ask("aucun",quote,language)
   assert.match(compared.answer,/120,00/)
   assert.match(compared.answer,/franchises/)
   assert.match(compared.answer,/garanties/)
   assert.match(compared.answer,/couverture/)
   assert.ok(!compared.answer.includes("Économie nette la première année"))
   const expensive=ask("Nouveau prix 50 €",compared,language)
   assert.match(expensive.answer,/60,00/)
   const check=aid({question:"Ai-je droit à la CSS ?",now,language,profile:{revenus_foyer:1600}})
   assert.match(check.answer,/CSS/)
   assert.match(check.answer,/douze mwa|douze mois/)
   assert.match(check.answer,/simulateur/)
   assert.match(check.answer,/DOM/)
   assert.match(check.answer,/https:\/\//)
   assert.equal(check.sourceFresh,true)
   const rsaProfile={revenus_details:{aides:[{label:"RSA",amount:600}]}}
   const rsa=aid({question:"Suis-je éligible à la CSS ?",profile:rsaProfile,now,language})
   assert.match(rsa.answer,/RSA/)
   assert.match(rsa.answer,/automatiquement/)
   const oldProfile=aid({question:"Ai-je droit à la CSS ?",profile:rsaProfile,history:[{question:"Je ne touche plus le RSA."}],now,language})
   assert.ok(!oldProfile.answer.includes("automatiquement"))
   const unavailable=aid({question:"Ai-je droit à la CSS ?",profile:rsaProfile,unavailable:true,now,language})
   assert.ok(!unavailable.answer.includes("automatiquement"))
   const known=aid({question:"Ai-je droit à la CSS ?",profile:{revenus_details:{aides:[{label:"CSS",amount:1}]}},now,language})
   assert.match(known.answer,/attestation/)
 }
 for(const q of ["Combien coûte la CSS ?","Ai-je droit à la CSS et au RSA ?","Imagine la CSS","Ai-je droit à la CSS ? Et combien ?","Quelles aides pour mon logement ?"]){
  assert.equal(aid({question:q,now}),null,q)
 }
 assert.equal(aid({question:"Ai-je droit à la CSS ?",now:new Date("2028-01-01")}),null)
 assert.equal(aid({question:"Ai-je droit à la CSS ?",mode:"generer_courrier",now}),null)
 const front=await readFile(new URL("../src/components/conseiller/AssistantConseiller.jsx",import.meta.url),"utf8")
 assert.match(front,/buildReunionAidClarification\(\{question:sentQuestion,profile:currentProfile,insights:questionInsights,history/)
 console.log("OK: EDF consumption, insurance coverage, CSS resource basis and recorded profile corrections.")
}


// REUNION_REAL_USER_SCREENSHOTS_V1
{
 const {buildVerifiedReunionAnswer:local,buildReunionProfileAidOverview:aid}=await import("../src/services/ai/reunionVerifiedKnowledge.js")
 const {answerAssistantQuestion:answer,identifyPersonalBudgetAudit:kind}=await import("../src/services/ai/assistantIntentEngine.js")
 const now=new Date("2026-12-08T12:00:00Z")
 const fuel="Est-ce vraiment intéressant de faire le plein dans une autre station-service à La Réunion ?"
 for(const language of ["fr","kreol"]){
   const got=local({question:fuel,language,now})
   assert.equal(got.localKnowledgeId,"fuel-regulation")
   assert.match(got.answer,/124 €/)
   assert.match(got.answer,/chaque mois|chaque mwa/)
   assert.match(got.answer,/hypothétique/)
 }
 for(const q of ["Imagine une station service fictive à La Réunion moins chère","Quelle station service est ouverte à La Réunion ?","J'ai une panne à une station service à La Réunion"]){
   assert.equal(local({question:q,now}),null,q)
 }
 const auditQuestions=["Analyse mon budget et dis-moi où je pourrais économiser sans changer mon mode de vie.","Quelles sont les dépenses qui te semblent excessives dans mon budget ?","Si tu étais à ma place, quelles seraient les trois premières choses que tu changerais ?"]
 const fixture={budgetAdvisorContext:{period:{type:"current_month_to_date",label:"1er décembre → 8 décembre"},spendingByCategory:[{category:"alimentaire",amount:278.30}],recurringCharges:[{label:"Loyer",amount:500,category:"logement",frequency:"monthly"}],currentAvailableMargin:1173.76,shoppingHabits:{available:true,products:[{label:"Madeleines x15 340 g",purchaseDays:3},{label:"Pains au chocolat x10",purchaseDays:3}]}}}
 const results=auditQuestions.map(question=>answer({question,insights:fixture}))
 assert.equal(kind(auditQuestions[0]),"savings")
 assert.equal(kind(auditQuestions[1]),"diagnosis")
 assert.equal(kind(auditQuestions[2]),"priorities")
 assert.equal(new Set(results.map(r=>r.fr)).size,3)
 for(const r of results){assert.ok(!/5 %|13,92|Madeleines x15.*Pains au chocolat x10/.test(r.fr))}
 assert.match(results[1].fr,/ne peux pas qualifier/)
 assert.match(results[1].fr,/pas nécessairement le loyer brut/)
 assert.match(results[2].fr,/\*\*3\./)
 const target={...fixture,dataAvailability:{explicitBudgetTargets:true},budgetAdvisorContext:{...fixture.budgetAdvisorContext,budgetTargets:[{category:"alimentaire",amount:250}]}}
 assert.match(answer({question:auditQuestions[1],insights:target}).fr,/28,30/)
 const validBasket={...fixture,budgetAdvisorContext:{...fixture.budgetAdvisorContext,grocery:{historicalBasketEstimate:100,optimizedBasketEstimate:90,reliableSavingsTotal:10,missingPriceCount:0}}}
 assert.match(answer({question:auditQuestions[0],insights:validBasket}).fr,/10,00/)
 const invalidBasket={...validBasket,budgetAdvisorContext:{...validBasket.budgetAdvisorContext,grocery:{...validBasket.budgetAdvisorContext.grocery,missingPriceCount:1}}}
 assert.ok(!answer({question:auditQuestions[0],insights:invalidBasket}).fr.includes("Écart estimé sur ta liste"))
 const q="Y a-t-il des aides auxquelles je pourrais prétendre compte tenu de mon profil ?"
 const p={commune:"Saint-Leu",situation_professionnelle:"demandeur_emploi",logement:"locataire",nombre_enfants:2,revenus_details:{aides:[{label:"APL",amount:473}]}}
 for(const language of ["fr","kreol"]){
   const r=aid({question:q,profile:p,language,now})
   assert.match(r.answer,/CSS/)
   assert.match(r.answer,/France Travail/)
   assert.match(r.answer,/20 km/)
   assert.match(r.answer,/Déjà renseigné/)
   assert.ok(!/Point Conseil Budget|CCAS de Saint-Paul|ALCF/.test(r.answer))
   assert.ok(!r.answer.includes("473"))
 }
 assert.equal(aid({question:"J'ai besoin d'une aide alimentaire d'urgence compte tenu de mon profil",profile:p,now}),null)
 const front=await readFile(new URL("../src/components/conseiller/AssistantConseiller.jsx",import.meta.url),"utf8")
 const start=front.indexOf("function cleanAdvisorClosing("),end=front.indexOf("function normalizeText(",start)
 const clean=new Function(front.slice(start,end)+"\nreturn cleanAdvisorClosing")()
 const body="À La Réunion, les prix sont réglementés et révisés chaque mois par la préfecture."
 assert.equal(clean(body+" Je suis là pour vous aider avec votre budget et vos courses.\n\nMon rôle, c'est surtout de vous aider avec votre budget, vos courses, vos aides et vos démarches.",fuel),body)
 assert.equal(clean("Mon rôle, c'est surtout de vous aider avec votre budget, vos courses, vos aides et vos démarches.","Quel est ton rôle ?"),"Mon rôle, c'est surtout de vous aider avec votre budget, vos courses, vos aides et vos démarches.")
 assert.ok(!clean("Compte tenu de votre situation de demandeur d'emploi avec un revenu de un montant à vérifier par simulation officielle, voici des pistes à explorer.",q).includes("un revenu de un montant"))
 assert.ok(front.indexOf("const realLocal")<front.indexOf("const envelopeAnswer"))
 console.log("OK: actual production screenshots, local fuel, three distinct budget intents, profile benefits and closing boilerplate.")
}


// REUNION_INDEPENDENT_QUALITY_V1
{
 const {answerAssistantQuestion:answer}=await import("../src/services/ai/assistantIntentEngine.js")
 const {buildVerifiedReunionAnswer:local,selectReunionQuestionReferences:refs}=await import("../src/services/ai/reunionVerifiedKnowledge.js")
 const now=new Date("2026-12-08T12:00:00Z")
 const question="Analyse mon budget et dis-moi où je pourrais économiser sans changer mon mode de vie."
 const fixture={dataAvailability:{shoppingItems:true,transactions:true,recurringCharges:true},budgetAdvisorContext:{period:{label:"1er au 8 décembre"},spendingByCategory:[{category:"alimentaire",amount:278.30}],recurringCharges:[{id:"a",label:"Only",amount:12.45,frequency:"monthly",category:"telecom"},{id:"b",label:"Loyer",amount:500,frequency:"monthly",category:"logement"}]}}
 const plain=answer({question,insights:fixture,now})
 assert.match(plain.fr.slice(0,200),/que comprend la charge « Only »/)
 assert.match(plain.fr,/149,40/)
 assert.equal(plain.auditContext.pending,"contract_details")
 assert.equal(plain.auditContext.monthlyAmount,12.45)
 assert.match(plain.kr.slice(0,200),/Only/)
 assert.ok(!plain.fr.includes("forfait mobile"))
 const row={wording:"historical_observation",productKey:"p",product:"Riz 1 kg",referenceStore:"Magasin A",bestStore:"Magasin B",referencePrice:3.20,alternativePrice:2.40,potentialSaving:.8,referenceDate:"2026-12-07",lastObservedAt:"2026-12-01",observationsCount:2,comparedStoresCount:2,normalizedComparison:false}
 const withRow=(r,available=true)=>({...fixture,dataAvailability:{...fixture.dataAvailability,shoppingItems:available},savings:{hasReliableComparison:true,suggestions:[r]}})
 const found=answer({question,insights:withRow(row),now})
 assert.match(found.fr,/Riz 1 kg/)
 assert.match(found.fr,/0,80/)
 assert.match(found.fr,/07\/12\/2026/)
 assert.match(found.fr,/01\/12\/2026/)
 assert.match(found.fr,/trajet exprès/)
 assert.equal(found.auditContext,undefined)
 assert.match(found.kr,/Riz 1 kg/)
 for(const bad of [{...row,lastObservedAt:"2026-01-01"},{...row,referenceDate:"2027-01-01"},{...row,bestStore:"Magasin A"},{...row,potentialSaving:5},{...row,wording:"unverified"},{...row,comparedStoresCount:1}]){
  assert.ok(!answer({question,insights:withRow(bad),now}).fr.includes("Riz 1 kg"),JSON.stringify(bad))
 }
 assert.ok(!answer({question,insights:withRow(row,false),now}).fr.includes("Riz 1 kg"))
 assert.ok(!answer({question,insights:withRow(row),history:[{answer:found.fr}],now}).fr.includes("Riz 1 kg"))
 const localCases=[
 ["Est-ce vraiment intéressant de faire le plein dans une autre station-service à La Réunion ?","fuel-regulation",/arrêté préfectoral/],
 ["Pourquoi le prix de l'essence est-il le même partout sur l'île ?","fuel-regulation",/arrêté préfectoral/],
 ["Comment savoir si mon abonnement EDF est adapté à ma consommation ?","edf-options",/kVA/],
 ["Puis-je choisir mes heures creuses EDF ?","edf-options",/gratuitement/],
 ["Est-il plus intéressant de commander sur Internet en métropole ou d'acheter directement à La Réunion ?","online-orders",/115 €/],
 ["Quels frais pour un colis à La Réunion ?","online-orders",/octroi de mer/],
 ["Quelles banques me permettraient de réduire mes frais bancaires à La Réunion ?","bank-fees-reunion",/IEDOM/],
 ["Comment suivre ma consommation EDF ?","edf-consumption",/EDF DOM & Corse/],
 ["Comment fonctionne l'abonnement Réuni'Pass ?","bus-network-pass",/CarSud/],
 ["Comment fonctionne le Bouclier qualité prix ?","bqp",/annuel/]
 ]
 for(const [q,id,marker] of localCases)for(const language of ["fr","kreol"]){
   const r=local({question:q,language,now})
   assert.equal(r?.localKnowledgeId,id,q)
   assert.match(r.answer,marker)
   assert.match(r.answer,/https:\/\//)
 }
 for(const [q,label] of [["Quels sont les fruits et légumes à privilégier en décembre pour réduire mon budget alimentaire ?","saisons des fruits"],["Je dois remplacer mon chauffe-eau. Existe-t-il des aides à La Réunion ?","Agir Plus"],["Comment réduire mes dépenses d'électricité sans investir dans de nouveaux équipements ?","EDF Réunion"],["Je veux commander sur Internet en métropole pour 200 euros","Douane"]]){
   assert.ok(refs({question:q,now}).some(r=>r.nom.includes(label)),q)
 }
 for(const q of ["Quel est le prix exact du kilo de tomates aujourd'hui sur le marché de Saint-Leu ?","Combien coûte mon abonnement EDF ?","Imagine un tarif de carburant pour un roman","Je paie 100 euros d'électricité, est-ce trop ?"])assert.equal(local({question:q,now}),null,q)
 console.log("OK: actual audit questions, dated comparisons, no fabricated savings, actionable contract clarification, natural local wording and fresh references.")
}


// REUNION_NATURAL_CONVERSATIONS_V2
{
 const {buildCashEnvelopeConversation:cash,buildFinancialClarification:finance}=await import("../src/services/ai/budgetPlanning.js")
 const now=new Date("2026-12-08T12:00:00Z")
 const scenarios=[
  [["Comment tenir jusqu'à la fin du mois ?","Il me reste 250 €.","10 jours.","Finalement, seulement 180 €.","Et si je garde 50 € de côté pour une urgence ?"],[/25,00/,/18,00/,/13,00/]],
  [["Je veux comparer deux forfaits.","Je paie 35 € par mois.","Le nouveau coûte 19,99 €.","Les frais de changement sont de 49 €.","Finalement, le nouveau forfait coûte 24,99 € après six mois."],[/131,12/,/101,12/]],
  [["Je veux définir un objectif d'épargne.","1 500 €.","J'ai déjà 300 €.","100 € par mois.","Finalement, je peux mettre 150 € par mois."],[/12 (?:mois|mwa)/,/8 (?:mois|mwa)/]],
  [["Je veux comparer mes factures EDF.","300 kWh.","30 jours.","200 kWh.","20 jours."],[/10 kWh/,/0 %/]]
 ]
 for(const [questions,markers] of scenarios)for(const language of ["fr","kreol"]){
   let history=[]
   for(const question of questions){
     const result=cash({question,history,now,language})||finance({question,history,now,language})
     assert.ok(result?.answer,question)
     history.unshift({...result,question,createdAt:now.toISOString()})
   }
   for(const marker of markers)assert.match(history.map(x=>x.answer).join(" "),marker)
   assert.ok(!history[0].answer.includes("NaN"))
   assert.ok(!history[0].answer.includes("Infinity"))
   if(history[0].planningContext){
     assert.equal(history[0].planningContext.reserveCents,5000)
     const changed=cash({question:"Et si je garde 30 € de côté ?",history,now,language})
     assert.match(changed.answer,/15,00/)
     assert.equal(changed.planningContext.reserveCents,3000)
     assert.equal(cash({question:"Et si je garde 200 € de côté ?",history,now,language}),null)
   }
   if(history[0].comparisonContext?.kind==="subscription"){
     assert.equal(history[0].comparisonContext.promoMonths,6)
     assert.equal(history[0].comparisonContext.afterPrice,2499)
     assert.equal(history[0].comparisonContext.fees,4900)
   }
 }
 const first=finance({question:"Je veux définir un objectif d'épargne.",now})
 const history=[{...first,createdAt:now.toISOString()}]
 for(const amount of ["1 500 €","1 500 €","1 500 euros"]){
   assert.equal(finance({question:amount,history,now})?.comparisonContext.goal,150000)
 }
 assert.equal(finance({question:"1 500,50 €",history,now})?.comparisonContext.goal,150050)
 for(const q of ["1 50 €","1 500 000 €","-1 500 €","1500 € et 300 €","1500 € par an"]){
   assert.equal(finance({question:q,history,now}),null,q)
 }
 console.log("OK: independently replayed realistic conversations, grouped amounts, corrections, reserves, staged pricing and energy comparisons.")
}


// REUNION_CONTEXTUAL_QUALITY_V1
{
 const {requiresContextualAdvisorReasoning:reason,shouldUseLocalBudgetAnswer:useLocal}=await import("../src/services/advisorQuestionRouter.js")
 const {buildReunionSourceFollowUp:source,buildVerifiedReunionAnswer:local}=await import("../src/services/ai/reunionVerifiedKnowledge.js")
 const {buildAdvisorProfileCheck:profileCheck}=await import("../src/services/ai/proactiveAdvisor.js")
 const {compactAdvisorHistoryText:compact,buildAdvisorRequestBody:payload}=await import("../src/services/advisorRequestPayload.js")
 const now=new Date("2026-12-08T12:00:00Z")
 const history=[{question:"Analyse mon budget et dis-moi où je pourrais économiser.",source:"local_budget_audit",mode:"budget_depenses",createdAt:now.toISOString()}]
 for(const question of [
  "Je fais déjà tout ce que tu me proposes.",
  "Ce sont des conseils trop évidents. Trouve-moi autre chose.",
  "Peux-tu me démontrer concrètement l'économie sur une année ?",
  "Tu n'as pas tenu compte de ma situation personnelle.",
  "Je ne veux pas changer mes habitudes alimentaires.",
  "Es-tu certain que cela fonctionne ainsi à La Réunion ?",
  "D'où tiens-tu cette information ?",
  "Je ne veux pas changer de magasin.",
  "Je préfère garder mes marques.",
  "Je fais déjà attention à tout. Trouve-moi des économies auxquelles je n'aurais pas pensé."
 ]){
  assert.equal(reason(question,history),true,question)
  assert.equal(useLocal({question,history,intent:"budget_general",mode:"budget_depenses"}),false,question)
 }
 for(const question of ["Combien ai-je dépensé en courses ce mois-ci ?","Analyse mon budget et dis-moi où je pourrais économiser sans changer mon mode de vie.","Pourquoi le soleil est-il jaune ?","Quel est le prix du carburant à La Réunion ?","Je veux comparer deux forfaits."]){
  assert.equal(reason(question,history),false,question)
 }
 assert.equal(reason("Je fais déjà tout ce que tu me proposes.",[]),false)
 assert.equal(reason("Je fais déjà tout ce que tu me proposes.",[{question:"Pourquoi le soleil est-il jaune ?",source:"ai",mode:"general"}]),false)
 assert.equal(reason("Comment réduire mes dépenses sans investir ?",[]),true)
 assert.equal(reason("Imagine un conseil pour économiser sans changer de magasin",history),false)
 const question="Est-ce vraiment intéressant de faire le plein dans une autre station-service à La Réunion ?"
 for(const language of ["fr","kreol"]){
   const initial=local({question,language,now})
   const h=[{...initial,createdAt:now.toISOString(),question}]
   for(const q of ["D'où tiens-tu cette information ?","Quelle est ta source ?","Es-tu certain que cela fonctionne ainsi à La Réunion ?","Le lien officiel"]){
     const result=source({question:q,history:h,language,now})
     assert.equal(result.localKnowledgeId,"fuel-regulation")
     assert.equal(result.sourceFresh,true)
     assert.match(result.answer,/08\/12\/2026/)
     assert.match(result.answer,/reunion\.gouv\.fr/)
     assert.ok(!result.answer.includes("124 €"))
   }
   assert.equal(source({question:"D'où tiens-tu cette information ?",history:h,language,now:new Date("2026-12-10")}),null)
   assert.equal(source({question:"Quelle est ta source ?",history:[{source:"ai",question:"Météo",createdAt:now.toISOString()},...h],language,now}),null)
   assert.equal(source({question:"Quel est le prix du carburant aujourd'hui ?",history:h,language,now}),null)
   const stale=source({question:"Quelle est ta source ?",history:[{...initial,createdAt:"2027-03-01T10:00:00Z"}],language,now:new Date("2027-03-01T12:00:00Z")})
   assert.equal(stale.sourceFresh,false)
   assert.match(stale.answer,/reunion\.gouv\.fr/)
 }
 const full={id:"test",revenus_foyer:0,nombre_enfants:0,commune:"Saint-Leu",logement:"locataire",situation_familiale:"seul",situation_professionnelle:"demandeur_emploi"}
 for(const language of ["fr","kreol"]){
  const q="Quelles informations te manquent dans mon profil pour mieux me conseiller ?"
  const complete=profileCheck({question:q,profile:full,userId:"test",language})
  assert.equal(complete.source,"local_profile_check")
  assert.match(complete.answer,/six/)
  const incomplete=profileCheck({question:q,profile:{...full,revenus_foyer:null,commune:""},userId:"test",language})
  assert.match(incomplete.answer,/- revenus/)
  assert.match(incomplete.answer,/- commune/)
  assert.ok(!/- (?:nombre d.enfants|nombre zanfan)/.test(incomplete.answer))
  const denied=profileCheck({question:q,profile:full,userId:"other",language})
  assert.ok(!denied.answer.includes("Saint-Leu"))
  assert.ok(!denied.answer.includes("six"))
  assert.equal(profileCheck({question:"Quels sont mes droits avec mon profil ?",profile:full,userId:"test",language}),null)
  assert.equal(profileCheck({question:q,profile:full,userId:"test",language,mode:"generer_courrier"}),null)
 }
 const long="Voici l'analyse de ton budget. "+"Les postes enregistrés sont présentés avec leur période, sans prétendre qu'ils sont excessifs. ".repeat(20)+"Pour avancer, quel montant paies-tu pour les données mobiles ?"
 const clipped=compact(long,430)
 assert.ok(clipped.length<=430)
 assert.match(clipped,/Voici l'analyse/)
 assert.match(clipped,/quel montant paies-tu pour les données mobiles/)
 assert.match(clipped,/passage intermédiaire omis/)
 assert.equal(compact("Courte réponse",430),"Courte réponse")
 const body=payload({originalQuestion:"12,45 €",recentHistory:[{question:"Analyse mon budget",answer:long}],referenceDate:now})
 assert.equal(body.originalQuestion,"12,45 €")
 assert.ok(body.recentHistory[0].answer.length<=430)
 assert.match(body.recentHistory[0].answer,/quel montant paies-tu pour les données mobiles/)
 const front=await readFile(new URL("../src/components/conseiller/AssistantConseiller.jsx",import.meta.url),"utf8")
 assert.match(front,/const needsContextualReasoning = requiresContextualAdvisorReasoning/)
 assert.match(front,/const realAudit = [^\n]+!needsContextualReasoning/)
 assert.match(front,/const habitAnswer = !needsContextualReasoning/)
 assert.match(front,/buildReunionSourceFollowUp\(\{question:sentQuestion,history/)
 assert.match(front,/buildAdvisorProfileCheck\(\{question:sentQuestion,profile:currentProfile,userId:user\?\.id/)
 console.log("OK: contextual objections, evidence requests, fresh source provenance, profile completion and bounded conversational continuity.")
}


// ADVISOR_FINANCIAL_BASIS_QUALITY_V1
{
 const {buildBudgetAdvisorContext:build}=await import("../src/services/ai/budgetAdvisorContext.js")
 const {answerAssistantQuestion:answer}=await import("../src/services/ai/assistantIntentEngine.js")
 const base={ranges:{current:{type:"current_month_to_date",label:"1er au 8 décembre"}},currentMonth:{transactionsCount:1,incomes:0,expenses:100},budgetInputs:{income:1600},dataAvailability:{transactions:true,recurringCharges:true},recurringCharges:[{id:"a",nom:"Assurance",montant:600,frequency:"annual"},{id:"b",nom:"Loyer",montant:500,frequency:"monthly"},{id:"c",nom:"Contrat trimestriel",montant:90,frequency:"quarterly"},{id:"d",nom:"Contrat résilié",montant:200,active:false}]}
 const c=build(base)
 assert.equal(c.expenses.fixed,580)
 assert.equal(c.recurringCharges.length,3)
 assert.equal(c.recurringCharges[0].label,"Loyer")
 assert.equal(c.recurringCharges.find(r=>r.id==="a").monthlyAmount,50)
 assert.equal(c.recurringCharges.find(r=>r.id==="c").monthlyAmount,30)
 assert.equal(c.income.basis,"declared")
 assert.equal(c.income.recorded,null)
 assert.equal(c.income.declaredMonthly,1600)
 assert.equal(c.currentAvailableMargin,920)
 const unknown=build({...base,recurringCharges:[{nom:"Contrat",montant:600,frequency:"unknown"}]})
 assert.equal(unknown.expenses.fixed,null)
 assert.equal(unknown.currentAvailableMargin,null)
 assert.equal(build({...base,dataAvailability:{transactions:true,recurringCharges:false}}).expenses.fixed,null)
 assert.equal(build({...base,currentMonth:{...base.currentMonth,incomes:800}}).income.basis,"recorded")
 assert.equal(build({...base,currentMonth:{...base.currentMonth,incomes:800}}).income.total,800)
 assert.equal(build({...base,dataAvailability:{transactions:false,recurringCharges:true},currentMonth:{...base.currentMonth,incomes:800}}).income.basis,"declared")
 const zero=build({...base,budgetInputs:{income:0}})
 assert.equal(zero.income.total,0)
 assert.equal(zero.income.available,true)
 assert.equal(zero.income.basis,"declared")
 assert.equal(build({...base,budgetInputs:{income:null}}).income.available,false)
 const result=answer({question:"Combien me reste-t-il ce mois-ci ?",insights:{budgetAdvisorContext:c}})
 assert.match(result.fr,/revenus mensuels prévus/)
 assert.match(result.fr,/marge théorique/)
 assert.match(result.fr,/pas l’argent dont tu disposes réellement/)
 assert.match(result.fr,/920,00/)
 assert.match(result.kr,/revenus mensuels prévus/)
 assert.ok(!result.fr.includes("1 600,00 € de revenus enregistrés"))
 const fixed=answer({question:"Combien je paie en charges fixes ?",insights:{budgetAdvisorContext:c}})
 assert.match(fixed.fr,/580,00/)
 assert.match(fixed.fr,/en moyenne/)
 assert.match(fixed.fr,/Loyer/)
 const old=build({...base,ranges:{current:{type:"previous_month"}},currentMonth:{...base.currentMonth,incomes:1000}})
 const oldAnswer=answer({question:"Combien me reste-t-il ce mois-ci ?",insights:{budgetAdvisorContext:old}})
 assert.match(oldAnswer.fr,/période passée/)
 const annualOnly=build({...base,recurringCharges:[{nom:"Assurance",montant:600,frequency:"annual"}]})
 const annual=answer({question:"Combien je paie en charges fixes ?",insights:{budgetAdvisorContext:annualOnly}})
 assert.match(annual.fr,/50,00/)
 assert.ok(!annual.fr.includes("600,00"))
 assert.equal(build({...base,recurringCharges:[{nom:"Service",montant:12,frequency:"weekly"}]}).expenses.fixed,52)
 console.log("OK: distinguish declared/recorded income, monthly equivalent costs, inactive contracts, unknown periods and theoretical margins.")
}


// ADVISOR_DUPLICATION_AND_UNIT_QUALITY_V1
{
 const {buildBudgetAdvisorContext:build}=await import("../src/services/ai/budgetAdvisorContext.js")
 const {answerAssistantQuestion:answer}=await import("../src/services/ai/assistantIntentEngine.js")
 const {buildLocalShoppingHabitAnswer:habit}=await import("../src/services/ai/shoppingHabitSummary.js")
 const base={ranges:{current:{type:"current_month_to_date",label:"1er au 8 décembre"}},currentMonth:{transactionsCount:2,incomes:1600,expenses:500},budgetInputs:{income:1600},dataAvailability:{transactions:true,recurringCharges:true},recurringCharges:[{nom:"Loyer",montant:500,frequency:"monthly"}],currentTransactions:[{label:"Loyer",amount:-500}]}
 const overlap=build(base)
 assert.equal(overlap.expenses.possibleDuplicateCharge,true)
 assert.equal(overlap.currentAvailableMargin,null)
 assert.equal(overlap.expenses.total,null)
 assert.equal(overlap.expenses.fixed,500)
 assert.equal(overlap.expenses.variable,500)
 const answerOverlap=answer({question:"Combien me reste-t-il ce mois-ci ?",insights:{budgetAdvisorContext:overlap}})
 assert.match(answerOverlap.fr,/deux fois/)
 assert.match(answerOverlap.fr,/Je ne supprime ni ne corrige automatiquement/)
 assert.match(answerOverlap.kr,/deux fwa/)
 assert.equal(build({...base,currentTransactions:[{label:"Courses",amount:-500}]}).expenses.possibleDuplicateCharge,false)
 assert.equal(build({...base,currentTransactions:[{label:"Loyer",amount:-250}]}).expenses.possibleDuplicateCharge,false)
 assert.equal(build({...base,recurringCharges:[{...base.recurringCharges[0],active:false}]}).expenses.possibleDuplicateCharge,false)
 const comparison={wording:"historical_observation",productKey:"lessive-2l",product:"LESSIVE LIQUIDE 2 L",referenceStore:"Magasin A",bestStore:"Magasin B",referencePrice:5.5,alternativePrice:4.5,potentialSaving:2,referenceDate:"2026-12-07",lastObservedAt:"2026-12-01",observationsCount:2,comparedStoresCount:2,normalizedComparison:true,unitLabel:"€/L"}
 const shoppingHabits={available:true,end:"2026-12-08",products:[{label:comparison.product,purchaseDays:5,purchaseVisits:5}]}
 const fixture={budgetAdvisorContext:{period:{label:"1er au 8 décembre"},spendingByCategory:[{category:"alimentaire",amount:278.30}]},shoppingHabits,dataAvailability:{shoppingItems:true},savings:{hasReliableComparison:true,suggestions:[comparison]}}
 const audit=answer({question:"Analyse mon budget et dis-moi où je pourrais économiser",insights:fixture,now:new Date("2026-12-08T12:00:00Z")})
 assert.match(audit.fr,/1,00\s*€\/L/)
 assert.match(audit.fr,/5,50\s*€\/L/)
 assert.match(audit.fr,/4,50\s*€\/L/)
 assert.doesNotMatch(audit.fr,/€\s+€\/L/)
 assert.doesNotMatch(audit.fr,/2,00\s*€\/L/)
 const recurrent=habit({question:"Quels sont les produits que j'achète régulièrement et sur lesquels je pourrais économiser ?",insights:fixture})
 assert.match(recurrent.answer,/1,00\s*€\/L/)
 assert.match(recurrent.answer,/5,50\s*€\/L/)
 assert.doesNotMatch(recurrent.answer,/€\s+€\/L/)
 assert.doesNotMatch(recurrent.answer,/2,00\s*€\/L/)
 for(const change of [{unitLabel:"inconnu"},{lastObservedAt:"2026-12-08"}]){
  const result=answer({question:"Analyse mon budget et dis-moi où je pourrais économiser",insights:{...fixture,savings:{hasReliableComparison:true,suggestions:[{...comparison,...change}]}},now:new Date("2026-12-08T12:00:00Z")})
  assert.doesNotMatch(result.fr,/Magasin A|Magasin B/)
 }
 console.log("OK: possible double counting and correct unit-price explanations without fabricated savings.")
}


// ADVISOR_PREMIUM_REASONING_ROUTING_V2
{
 const {requiresContextualAdvisorReasoning:reason,shouldUseLocalBudgetAnswer:local}=await import("../src/services/advisorQuestionRouter.js")
 const qs=[
 "Analyse l'ensemble de mes dépenses et trouve-moi trois économies auxquelles je n'aurais probablement pas pensé.",
 "Je voudrais économiser 100 € par mois sans changer mon alimentation, mes loisirs ni mon logement. Est-ce réalisable compte tenu de mon profil ?",
 "Est-ce réellement rentable de faire mes courses dans plusieurs magasins à La Réunion, compte tenu du prix du carburant ?",
 "Si je reprends un travail à 1 600 € net par mois, serai-je réellement gagnant compte tenu des aides que je perçois actuellement ?",
 "Parmi mes charges fixes et mes abonnements, lesquels pourrais-je optimiser sans perdre en qualité de service ?",
 "Avec les informations dont tu disposes sur mon foyer, penses-tu que mon budget alimentaire est raisonnable pour vivre à La Réunion ?",
 "Quelles dépenses pourrais-je anticiper dans les six prochains mois pour éviter les mauvaises surprises financières ?",
 "Je fais déjà attention à mes dépenses, je compare les prix et je n'achète que ce dont j'ai besoin. Que peux-tu réellement m'apporter de plus ?"
 ]
 for(const question of qs){
  assert.equal(reason(question,[]),true,question)
  assert.equal(local({question,intent:"budget_general",mode:"budget_depenses"}),false,question)
 }
 for(const q of ["Combien ai-je dépensé en courses ce mois-ci ?","Quel est le prix du carburant à La Réunion ?","Analyse mon budget et dis-moi où je pourrais économiser sans changer mon mode de vie."]){
  assert.equal(reason(q,[]),false,q)
 }
 console.log("OK: complex personal decisions use reasoning rather than a statistic.")
}


// ADVISOR_RECURRING_CHARGES_COVERAGE_V1
{
 const {compactBudgetContext:server,compactRecurringChargeContext:compact}=await import("../supabase/functions/assistant-aisupabase/engine/routing/compactAdvisorContext.mjs")
 const {buildAdvisorRequestBody:payload}=await import("../src/services/advisorRequestPayload.js")
 const {answerAssistantQuestion:answer}=await import("../src/services/ai/assistantIntentEngine.js")
 const rows=[["Loyer",950,"logement"],["Assurance A",37.35,"assurances"],["Assurance B",26.96,"assurances"],["Stockage A",25,"divers"],["Stockage B",25,"divers"],["Assurance C",20.84,"assurances"],["Forfait A",15.99,"telephonie"],["Forfait B",9.99,"telephonie"],["Assurance habitation",7.75,"assurances"],["Forfait C",1.99,"telephonie"],["Épargne retraite",50,"divers"]].map(([label,amount,category],i)=>({id:"test-"+i,label,amount,category,monthlyAmount:amount,frequency:"monthly"})).sort((a,b)=>b.amount-a.amount)
 const b={recurringCharges:rows,expenses:{fixed:1170.87}}
 for(const c of [compact(b),server(b),server(payload({originalQuestion:"Analyse mon budget",localContext:{financial:{intent:"budget_general",budgetAdvisorContext:{...b,shoppingHabits:{filler:"x".repeat(7000)}}}}}).localContext.financial.budgetAdvisorContext)]){
   assert.equal(c.recurringCharges.length,11)
   assert.equal(c.recurringChargeCoverage.complete,true)
   assert.equal(c.recurringChargeCoverage.categoryTotals.find(r=>r.category==="telephonie").monthlyAmount,27.97)
   assert.equal(c.recurringChargeCoverage.categoryTotals.find(r=>r.category==="telephonie").count,3)
   assert.equal(c.recurringChargeCoverage.categoryTotals.find(r=>r.category==="assurances").monthlyAmount,92.9)
   assert.ok(c.recurringCharges.some(r=>r.label==="Forfait C"))
   assert.ok(c.recurringCharges.every(r=>!Object.hasOwn(r,"id")))
 }
 const large={recurringCharges:Array.from({length:35},(_,i)=>({label:"Contrat "+i,amount:10,monthlyAmount:10,frequency:"monthly",category:"divers"}))}
 const twice=server(compact(large))
 assert.equal(twice.recurringCharges.length,24)
 assert.equal(twice.recurringChargeCoverage.totalCount,35)
 assert.equal(twice.recurringChargeCoverage.complete,false)
 assert.equal(twice.recurringChargeCoverage.categoryTotals[0].monthlyAmount,350)
 const a=answer({question:"Analyse mon budget et dis-moi où je pourrais économiser sans changer mon mode de vie.",insights:{budgetAdvisorContext:b}})
 assert.match(a.fr,/3 charges de téléphonie/)
 assert.match(a.fr,/27,97/)
 assert.match(a.fr,/335,64/)
 for(const r of ["Forfait A","Forfait B","Forfait C"])assert.ok(a.fr.includes(r))
 assert.match(a.fr,/pas une économie acquise/)
 console.log("OK: all ordinary recurring charges, grouped contracts and explicit coverage across client and server.")
}
