// Focused, no-network regression tests for smarter BudgetKazPeï responses.
// No authenticated user, Stripe call or OpenAI request is made.
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import {
  isSelfContainedNewQuestion,
  shouldLookupAdvisorAids,
  shouldUseLocalBudgetAnswer,
  resolveAdvisorModeForQuestion,
} from "../src/services/advisorQuestionRouter.js"
import {
  detectAssistantIntent,
  answerAssistantQuestion,
} from "../src/services/ai/assistantIntentEngine.js"
import {
  classifyAdvisorSpendScope,
} from "../supabase/functions/assistant-aisupabase/engine/routing/offTopicPolicy.ts"
import {
  buildSystemPrompt,
  buildOpenQuestionSystemPrompt,
} from "../supabase/functions/assistant-aisupabase/prompts/systemPrompt.ts"

const handoff = { aideId: 12, aideName: "APL" }
for (const [question, expected] of [
  ["C'est quoi un volcan ?", true],
  ["Kosa i lé in volcan ?", true],
  ["Parle-moi du soleil", true],
  ["Koman marche in volcan ?", true],
  ["Quelle est la capitale du Japon ?", true],
  ["C'est quoi ça ?", false],
  ["Combien ?", false],
  ["Et ensuite ?", false],
]) {
  assert.equal(isSelfContainedNewQuestion(question), expected, question)
}

for (const question of [
  "C'est quoi un volcan ?",
  "Kosa i lé in volcan ?",
  "Parle-moi du soleil",
  "Koman marche in volcan ?",
]) {
  assert.equal(shouldLookupAdvisorAids({
    question, mode:"trouver_aide", handoffContext:handoff,
  }), false, "Stale CAF handoff on new subject: " + question)
  assert.equal(resolveAdvisorModeForQuestion({
    question, mode:"trouver_aide", intent:detectAssistantIntent(question),
  }), "general", question)
}

assert.equal(shouldLookupAdvisorAids({
  question:"Et combien ?", mode:"trouver_aide", handoffContext:handoff,
}), true, "Real aid follow-ups stay in scope")

for (const question of [
  "Pourquoi les courses de chevaux existent-elles ce mois-ci ?",
  "Quelle course à pied faire ce mois-ci ?",
]) {
  assert.equal(shouldUseLocalBudgetAnswer({
    question, mode:"general", intent:detectAssistantIntent(question),
  }), false, "Sport should never trigger personal budget analytics: " + question)
}
assert.equal(classifyAdvisorSpendScope({
  question:"Pourquoi les courses de chevaux existent-elles ?", mode:"general",
}), "offtopic")
assert.equal(classifyAdvisorSpendScope({
  question:"Quelles aides pour payer mon loyer ?", mode:"general",
}), "useful")

const onlyFixed = {
  budgetAdvisorContext: {
    period:{label:"1er → 20 novembre"},
    spendingByCategory:[],
    recurringCharges:[{id:"rent",label:"Loyer",amount:700,category:"logement"}],
  },
}
const fixedAnswer = answerAssistantQuestion({
  question:"Comment améliorer mon budget ?",insights:onlyFixed,
})
assert.match(fixedAnswer.fr, /pas encore assez de dépenses classées/i)
assert.match(fixedAnswer.fr, /Loyer.*700,00\s*€/i)
assert.doesNotMatch(fixedAnswer.fr, /est\s+\./)
assert.match(fixedAnswer.kr, /Loyer.*700,00\s*€/i)

const onlyGrocery = {
  budgetAdvisorContext: {
    period:{label:"1er → 20 novembre"},
    spendingByCategory:[{category:"alimentaire",amount:210,share:100}],
    recurringCharges:null,
  },
}
const groceryAnswer = answerAssistantQuestion({
  question:"Comment réduire mes dépenses ?",insights:onlyGrocery,
})
assert.match(groceryAnswer.fr, /210,00\s*€/)
assert.match(groceryAnswer.fr, /prix unitaires/)
assert.match(groceryAnswer.fr, /historiques peuvent avoir changé/)
assert.match(groceryAnswer.kr, /210,00\s*€/)

const full = buildSystemPrompt("fr", "", "general")
for (const language of ["fr","kreol"]) {
  const compact = buildOpenQuestionSystemPrompt(language)
  assert.ok(compact.length < full.length / 3,
    "Open-topic system instructions must stay materially cheaper: " + language)
  assert.match(compact, /Internet en direct/)
  assert.match(compact, /profil/)
  assert.match(compact, language === "kreol" ? /créole réunionnais/ : /français uniquement/)
}
assert.match(buildOpenQuestionSystemPrompt("kreol",true), /bilingue/)

const backend = await readFile(new URL(
  "../supabase/functions/assistant-aisupabase/index.ts",import.meta.url),"utf8")
assert.match(backend, /buildOpenQuestionSystemPrompt\(/)
assert.match(backend, /protectedTopic \|\| context.action === "analyze_refusal"/)
assert.ok(backend.indexOf('rpc("reserve_advisor_ai_request"') <
  backend.indexOf("const openAiResult = await callOpenAi"))
assert.ok(backend.indexOf('rpc("reserve_advisor_openai"') <
  backend.indexOf("const openAiResult = await callOpenAi"))
assert.match(backend, /const memoryEnrichmentAllowed = false/)
assert.doesNotMatch(backend, /source: "local_offtopic"/)

console.log("OK: budget responses, short FR/KR topic changes, off-topic quotas, compact prompts and single-call safeguards.")

import { buildBudgetScenario } from "../supabase/functions/assistant-aisupabase/engine/routing/budgetScenarios.mjs"
import { buildExplicitBudgetEvidence,buildExplicitBudgetNotice } from "../src/services/ai/proactiveAdvisor.js"
import { buildBudgetAdvisorContext } from "../src/services/ai/budgetAdvisorContext.js"
assert.match(buildBudgetScenario({question:"Si j'économise 50 € par mois pendant 6 mois"}).answer,/300,00/)
assert.match(buildBudgetScenario({question:"Si mi met de koté 50 € par mwa pendant 6 mwa",language:"kreol"}).answer,/300,00/)
assert.match(buildBudgetScenario({question:"Je veux économiser 100 € en 3 mois"}).answer,/33,34/)
assert.match(buildBudgetScenario({question:"J'ai 200 € pour 9 jours"}).answer,/22,22/)
assert.match(buildBudgetScenario({question:"Avec 1800 € de revenus, 800 € de charges fixes, 600 € de dépenses variables"}).answer,/400,00/)
assert.match(buildBudgetScenario({question:"Avec 1000 € de revenus 800 € de charges fixes 400 € de dépenses variables"}).answer,/manquerait.*200,00/)
assert.equal(buildBudgetScenario({question:"J'ai 200 € pour 0 jours"}),null)
assert.equal(buildBudgetScenario({question:"J'ai 200 € pour 9 jours et quelles aides CAF ?"}),null)
assert.equal(buildBudgetScenario({question:"Je veux économiser 50 € par mois sur mes courses"}),null)
assert.equal(buildBudgetScenario({question:"Si j'économise 50 € par mois pendant 6 mois",mode:"comprendre_courrier"}),null)
const targetNow=new Date("2026-11-27T09:00:00Z"),targetUser="budget-test"
const targetData={userId:targetUser,now:targetNow,transactions:[{user_id:targetUser,category:"alimentaire",amount:-250,date:"2026-11-24"},{user_id:"other",category:"alimentaire",amount:-900,date:"2026-11-24"},{user_id:targetUser,category:"alimentaire",amount:-900,date:"2026-10-24"},{user_id:targetUser,category:"alimentaire",amount:50,date:"2026-11-24"}],targets:[{user_id:targetUser,id:"uuid",category:"alimentaire",amount:200,alert_enabled:true}]}
const evidence=buildExplicitBudgetEvidence(targetData)
assert.deepEqual(evidence,[{category:"alimentaire",spent:250,limit:200}])
assert.equal(buildExplicitBudgetEvidence({...targetData,loading:true}).length,0)
assert.equal(buildExplicitBudgetEvidence({...targetData,targets:[{...targetData.targets[0],alert_enabled:false}]}).length,0)
assert.equal(buildExplicitBudgetEvidence({...targetData,targets:[{...targetData.targets[0],user_id:"other"}]}).length,0)
assert.equal(buildExplicitBudgetNotice(evidence,"fr",targetNow).kind,"budget_target")
assert.match(buildExplicitBudgetNotice(evidence,"kreol",targetNow).text,/Ou la dépassé/)
const targetContext=buildBudgetAdvisorContext({currentMonth:{transactionsCount:1,categories:[{id:"alimentaire",amount:250}]},budgetTargets:[{id:"uuid",category:"alimentaire",amount:200}]})
assert.deepEqual(targetContext.budgetTargets,[{category:"alimentaire",amount:200,spent:250}])

assert.match(buildBudgetScenario({question:"Je veux économiser 600 € en six mois."}).answer,/100,00/)
assert.match(buildBudgetScenario({question:"Si je mets 80 € de côté chaque mois pendant un an ?"}).answer,/960,00/)
assert.match(buildBudgetScenario({question:"J'ai 100 € pour sept jours."}).answer,/14,28/)
assert.equal(buildBudgetScenario({question:"Je veux économiser 600 € en six mois et quelles aides CAF ?"}),null)

import { hasExplicitCashEnvelope } from "../supabase/functions/assistant-aisupabase/engine/routing/budgetScenarios.mjs"
const cashScenario="Il me reste 180 € pour 12 jours et je dois encore mettre 40 € d'essence. Comment m'organiser ?"
const cashAnswer=buildBudgetScenario({question:cashScenario})
assert.equal(cashAnswer.kind,"envelope_commitments")
assert.match(cashAnswer.answer,/140,00/)
assert.match(cashAnswer.answer,/11,66/)
assert.doesNotMatch(cashAnswer.answer,/996,10/)
assert.equal(shouldUseLocalBudgetAnswer({question:cashScenario,mode:"budget_depenses",intent:"budget_remaining"}),false)
assert.match(buildBudgetScenario({question:"Il me reste 200 € pour dix jours et je dois payer 40 € d'essence et je dois payer 60 € de téléphone. Comment faire ?"}).answer,/10,00/)
assert.match(buildBudgetScenario({question:"Il me reste 30 € pour 5 jours et je dois payer 40 € de carburant"}).answer,/manque.*10,00/)
assert.match(buildBudgetScenario({question:"Mi nana 180 € pou 12 zour ek mi doi met 40 € pou essence. Kosa mi pe fer ?",language:"kreol"}).answer,/11,66/)
assert.equal(buildBudgetScenario({question:"Il me reste 180 € pour 12 jours et je dois payer 40 € d'essence et quelles aides CAF ?"}),null)
assert.equal(buildBudgetScenario({question:"Il me reste 180 € pour 12 jours et je dois payer 40 € d'essence mais j'attends 200 € demain"}),null)
assert.equal(hasExplicitCashEnvelope("Il me reste 180 € pour 12 jours et j'attends un virement"),true)
assert.equal(shouldUseLocalBudgetAnswer({question:"Il me reste 180 € pour 12 jours et j'attends un virement",mode:"budget_depenses",intent:"budget_remaining"}),false)

const strategyFixture={budgetAdvisorContext:{period:{label:"1er au 28 novembre"},spendingByCategory:[{category:"alimentaire",amount:455.96}],recurringCharges:[{label:"Loyer",amount:500,category:"logement",frequency:"monthly"}],currentAvailableMargin:996.10,shoppingHabits:{available:true,products:[{label:"Gouda 300 g",purchaseDays:3},{label:"Chocolat noir",purchaseDays:4}]}}}
const strategy=answerAssistantQuestion({question:"Si tu étais à ma place, que changerais-tu dans mon budget ?",insights:strategyFixture})
assert.match(strategy.fr,/protégerais le logement/)
assert.match(strategy.fr,/455,96/)
assert.match(strategy.fr,/22,80/)
assert.match(strategy.fr,/Gouda 300 g/)
assert.match(strategy.fr,/objectif d'essai/)
assert.match(strategy.fr,/ce n'est pas ton solde bancaire/)
assert.equal(strategy.actions[0].target,"shoppingSavingsOnly")
assert.match(strategy.kr,/22,80/)
assert.match(strategy.kr,/pa out solde bancaire/)
assert.match(strategy.fr,/\n\n/)
const deficit=answerAssistantQuestion({question:"Comment améliorer mon budget ?",insights:{budgetAdvisorContext:{...strategyFixture.budgetAdvisorContext,currentAvailableMargin:-40}}})
assert.match(deficit.fr,/négative de 40,00/)
assert.doesNotMatch(deficit.fr,/Je garderais une réserve/)
const optionalBudget=answerAssistantQuestion({question:"Comment améliorer mon budget ?",insights:{budgetAdvisorContext:{...strategyFixture.budgetAdvisorContext,spendingByCategory:[{category:"alimentaire",amount:455.96},{category:"loisirs",amount:100}]}}})
assert.match(optionalBudget.fr,/loisirs en premier/)
assert.doesNotMatch(optionalBudget.fr,/réduire les repas/)

import { buildBudgetAlternativeAnswer } from "../src/services/ai/budgetAlternatives.js"
const alternativeQuestion="Je ne souhaite pas réduire mes dépenses alimentaires, car je trouve que je fais déjà attention. Quelles autres solutions me proposes-tu ?"
const altFixture={budgetAdvisorContext:{recurringCharges:[{label:"Loyer",amount:500,category:"logement",frequency:"monthly"},{label:"Forfait mobile",amount:20,category:"telecom",frequency:"monthly"},{label:"Assurance auto",amount:60,category:"assurances",frequency:"monthly"}]}}
const alt=buildBudgetAlternativeAnswer({question:alternativeQuestion,insights:altFixture})
assert.equal(alt.source,"local_budget_alternative")
assert.match(alt.answer,/budget alimentaire tranquille/)
assert.match(alt.answer,/Forfait mobile : 20,00/)
assert.match(alt.answer,/Assurance auto : 60,00/)
assert.doesNotMatch(alt.answer,/Loyer|CAF|promotions|cashback|simulation officielle/)
assert.equal(alt.actions[0].target,"abonnements")
assert.match(buildBudgetAlternativeAnswer({question:"Mi ve pa dimini mon bann courses, kosa lezot solutions ?",language:"kreol",insights:altFixture}).answer,/nou touche pa/i)
assert.equal(buildBudgetAlternativeAnswer({question:"Quelles autres solutions ?",history:[{question:alternativeQuestion,source:alt.source}],insights:altFixture}).source,alt.source)
assert.equal(buildBudgetAlternativeAnswer({question:"Finalement je peux réduire mes courses, quelles autres solutions ?",history:[{question:alternativeQuestion,source:alt.source}],insights:altFixture}),null)
assert.equal(buildBudgetAlternativeAnswer({question:"Quelles autres solutions ?",history:[{question:"Pourquoi le ciel est bleu ?"},{question:alternativeQuestion,source:alt.source}],insights:altFixture}),null)
assert.equal(buildBudgetAlternativeAnswer({question:alternativeQuestion+" Et quelles aides CAF ?",insights:altFixture}),null)
assert.match(buildBudgetAlternativeAnswer({question:alternativeQuestion,insights:altFixture,unavailable:true}).answer,/ne vois pas de contrat/)

const variedFixture={budgetAdvisorContext:{...altFixture.budgetAdvisorContext,period:{label:"novembre"},recurringCharges:[...altFixture.budgetAdvisorContext.recurringCharges,{label:"Internet",amount:15,category:"telecom",frequency:"monthly"}],spendingByCategory:[{category:"transport",amount:90},{category:"loisirs",amount:30}]}}
const altFirst=buildBudgetAlternativeAnswer({question:alternativeQuestion,insights:variedFixture})
const refusal2="Mes assurances sont déjà optimisées, et mes forfaits sont déjà optimisés. Quelles autres solutions ?"
const altSecond=buildBudgetAlternativeAnswer({question:refusal2,history:[{question:alternativeQuestion,...altFirst}],insights:variedFixture})
assert.match(altSecond.answer,/90,00/)
assert.doesNotMatch(altSecond.answer,/Assurance auto|Forfait mobile|Internet/)
assert.deepEqual(new Set(altSecond.alternativeContext.protectedGroups),new Set(["food","insurance","telecom"]))
const altThird=buildBudgetAlternativeAnswer({question:"Autre chose ?",history:[{question:refusal2,...altSecond}],insights:variedFixture})
assert.match(altThird.answer,/30,00/)
assert.doesNotMatch(altThird.answer,/90,00/)
const altExhausted=buildBudgetAlternativeAnswer({question:"Autre chose ?",history:[{question:"Autre chose ?",...altThird}],insights:variedFixture})
assert.match(altExhausted.answer,/ne vois pas d'autre poste/)
assert.equal(altExhausted.actions.length,0)
assert.equal(buildBudgetAlternativeAnswer({question:"Quelles autres solutions ?",history:[{question:"Pourquoi le ciel est bleu ?",source:"local_smalltalk"},{question:alternativeQuestion,...altFirst}],insights:variedFixture}),null)
const ackAlt=buildBudgetAlternativeAnswer({question:"C'est déjà fait",history:[{question:alternativeQuestion,...altFirst}],insights:variedFixture})
assert.match(ackAlt.answer,/90,00/)
assert.doesNotMatch(ackAlt.answer,/Assurance auto|Forfait mobile|Internet/)
const krAlt=buildBudgetAlternativeAnswer({question:"Mi ve pa dimini mon bann courses, kosa lezot solutions ?",language:"kreol",insights:variedFixture})
const krNext=buildBudgetAlternativeAnswer({question:"Kosa lezot solutions ?",language:"kreol",history:[{question:"Mi ve pa dimini mon bann courses, kosa lezot solutions ?",...krAlt}],insights:variedFixture})
assert.match(krNext.answer,/Internet/)
assert.doesNotMatch(krNext.answer,/Forfait mobile|Assurance auto/)

import { buildBudgetScenarioFollowUp } from "../supabase/functions/assistant-aisupabase/engine/routing/budgetScenarios.mjs"
let previousCash={question:cashScenario,...cashAnswer}
for(const [question,expected] of [
 ["Et si je dois payer 20 € de téléphone ?",/120,00.*12 jours.*10,00/s],
 ["Finalement 30 € d'essence au lieu de 40 €",/130,00.*12 jours.*10,83/s],
 ["Je veux garder 15 € en réserve",/115,00.*12 jours.*9,58/s],
 ["Finalement 10 jours au lieu de 12 jours",/115,00.*10 jours.*11,50/s],
]){
 const answer=buildBudgetScenarioFollowUp({question,history:[previousCash]})
 assert.match(answer.answer,expected)
 previousCash={question,...answer}
}
assert.equal(buildBudgetScenarioFollowUp({question:"Et si je dois payer 20 € de téléphone ?",history:[{source:"local_smalltalk",question:"Bonjour"},previousCash]}),null)
assert.equal(buildBudgetScenarioFollowUp({question:"Finalement 9 jours au lieu de 12 jours",history:[previousCash]}),null)
assert.equal(buildBudgetScenarioFollowUp({question:"Et si je dois payer 20 € de téléphone et demander l'APL ?",history:[previousCash]}),null)
assert.equal(buildBudgetScenarioFollowUp({question:"Et si je dois payer 20 € de téléphone ?",history:[{question:cashScenario,...cashAnswer}],mode:"comprendre_courrier"}),null)
assert.equal(buildBudgetScenarioFollowUp({question:"Et si je dois payer 20 € d'essence ?",history:[{question:cashScenario,...cashAnswer}]}).kind,"envelope_clarification")
let envelopeCaseCount=0
for(const language of ["fr","kreol"])for(const total of [30,100,180,250,500,999])for(const days of [1,3,7,12,31])for(const expense of [5,20,40,100,500]){
 const q=language==="fr"?"Il me reste "+total+" € pour "+days+" jours et je dois payer "+expense+" € d'essence":"Mi nana "+total+" € pou "+days+" zour ek mi doi met "+expense+" € pou essence"
 const answer=buildBudgetScenario({question:q,language})
 assert.equal(answer.kind,"envelope_commitments",q)
 assert.equal(answer.scenarioContext.total-answer.scenarioContext.expenses.reduce((sum,e)=>sum+e.value,0),(total-expense)*100,q)
 const expected=new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(total<expense?expense-total:Math.floor((total-expense)*100/days)/100)
 assert.ok(answer.answer.includes(expected),q)
 envelopeCaseCount++
}
assert.equal(envelopeCaseCount,300)
console.log("OK: 300 deterministic FR/KR cash envelope cases plus multi-turn corrections and scope checks.")

const ambiguousCash=buildBudgetScenarioFollowUp({question:"Et si je dois payer 20 € d'essence ?",history:[{question:cashScenario,...cashAnswer}]})
assert.equal(ambiguousCash.kind,"envelope_clarification")
assert.match(buildBudgetScenarioFollowUp({question:"En plus",history:[{question:"Et si je dois payer 20 € d'essence ?",...ambiguousCash}]}).answer,/120,00/)
assert.match(buildBudgetScenarioFollowUp({question:"C'est le nouveau montant",history:[{question:"Et si je dois payer 20 € d'essence ?",...ambiguousCash}]}).answer,/160,00/)

 
// Savings projections: exact cent arithmetic, bilingual continuity, changed
// amounts, duration boundaries and unrelated-topic rejection.
let savingsCases=0
for(const language of ["fr","kreol"])for(const monthly of [1,12.34,50,80,150,200,999.99,1500,2500,10000])for(const months of [1,3,6,12,24,120]){
 const question=language==="fr"?"Si j'économise "+monthly+" € par mois pendant "+months+" mois":"Si mi met de koté "+monthly+" € par mwa pendant "+months+" mwa"
 const first=buildBudgetScenario({question,language})
 assert.equal(first?.scenarioContext?.monthly,Math.round(monthly*100),question)
 assert.equal(first.scenarioContext.months,months)
 const next=buildBudgetScenarioFollowUp({question:language==="fr"?"Et sur 12 mois ?":"Ek",history:[{question,...first}],language})
 if(language==="fr")assert.equal(next?.scenarioContext?.months,12)
 const duration=buildBudgetScenarioFollowUp({question:language==="fr"?"Et sur 3 mois ?":"Et sur 3 mwa ?",history:[{question,...first}],language})
 assert.equal(duration?.scenarioContext?.months,3)
 const expected=new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(Math.round(monthly*100)*3/100)
 assert.ok(duration.answer.includes(expected))
 savingsCases++
}
assert.equal(savingsCases,120)
const projection=buildBudgetScenario({question:"Si je mets 150 € de côté chaque mois pendant 6 mois ?"})
const yearly=buildBudgetScenarioFollowUp({question:"Et sur un an ?",history:[projection]})
assert.equal(yearly?.scenarioContext?.months,12)
assert.equal(buildBudgetScenarioFollowUp({question:"Et si je mets 200 € ?",history:[yearly]})?.scenarioContext?.monthly,20000)
assert.equal(buildBudgetScenarioFollowUp({question:"Et sur 121 mois ?",history:[yearly]}),null)
assert.equal(buildBudgetScenarioFollowUp({question:"Et sur 3 mois ? Quelles aides CAF ?",history:[yearly]}),null)
assert.equal(buildBudgetScenarioFollowUp({question:"Et sur 3 mois ?",history:[{source:"local_smalltalk"},yearly]}),null)
console.log("OK: 120 additional savings projection scenarios and continuity checks.")

let savingsTargetCases=0
for(const language of ["fr","kreol"])for(const target of [1,33.34,100,500,1000,2000,10000])for(const months of [1,3,6,12,24,120]){
 const question=language==="fr"?"Je veux économiser "+target+" € en "+months+" mois":"Mi ve ekonomiz "+target+" € en "+months+" mwa"
 const first=buildBudgetScenario({question,language})
 assert.equal(first?.scenarioContext?.target,Math.round(target*100),question)
 assert.equal(first.scenarioContext.months,months)
 const changed=buildBudgetScenarioFollowUp({question:language==="fr"?"Et sur 6 mois ?":"Et sur 6 mwa ?",history:[{question,...first}],language})
 assert.equal(changed?.scenarioContext?.months,6)
 assert.equal(changed.scenarioContext.target,Math.round(target*100))
 const expected=new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(Math.ceil(Math.round(target*100)/6)/100)
 assert.ok(changed.answer.includes(expected))
 savingsTargetCases++
}
assert.equal(savingsTargetCases,84)
const savingsGoal=buildBudgetScenario({question:"Je veux économiser 2000 € en 12 mois"})
assert.equal(buildBudgetScenarioFollowUp({question:"Finalement je veux économiser 3000 €",history:[savingsGoal]})?.scenarioContext?.target,300000)
assert.equal(buildBudgetScenarioFollowUp({question:"Et sur 0 mois ?",history:[savingsGoal]}),null)
assert.equal(buildBudgetScenarioFollowUp({question:"Et sur 121 mois ?",history:[savingsGoal]}),null)
assert.equal(buildBudgetScenarioFollowUp({question:"Et sur 6 mois ? Et quelles aides CAF ?",history:[savingsGoal]}),null)
console.log("OK: 84 additional savings goal scenarios and scope checks.")

import { buildGroceryKnowHow } from "../src/services/ai/groceryKnowHow.js"
for(const language of ["fr","kreol"]){
 const dates=buildGroceryKnowHow({question:"Quelle est la différence entre la DLC et la DDM ?",language})
 assert.equal(dates?.source,"local_grocery_knowledge")
 assert.doesNotMatch(dates.answer,/https?:|DGCCRF/)
 assert.ok(buildGroceryKnowHow({question:"Comment profiter des produits à dates courtes ?",language}))
 assert.ok(buildGroceryKnowHow({question:"Comment optimiser les coupons de réduction ?",language}))
 assert.ok(buildGroceryKnowHow({question:"C'est quoi la shrinkflation ?",language}))
}
assert.equal(buildGroceryKnowHow({question:"DLC et DDM ? Et quelles aides CAF ?"}),null)
assert.equal(buildGroceryKnowHow({question:"DLC et DDM",mode:"comprendre_courrier"}),null)
assert.equal(buildGroceryKnowHow({question:"Puis-je manger mon poulet dont la DLC est dépassée ?"}),null)
console.log("OK: grocery education, safe scope and bilingual responses.")

for(const language of ["fr","kreol"])for(const question of ["Une astuce sur les conserves","Comment comparer les promotions par lots ?","Comment économiser sur les trajets de courses ?","Comment éviter le gaspillage alimentaire ?"]){
 const response=buildGroceryKnowHow({question,language})
 assert.ok(response?.answer,question)
 assert.doesNotMatch(response.answer,/https?:|DGCCRF/)
}


// Contextual discovery: only confirmed recurring purchases and relevant savings requests.
{
  const { selectContextualDiscovery } = await import("../src/services/ai/contextualDiscoveries.js")
  const { ADVISOR_DISCOVERIES } = await import("../src/services/ai/advisorDiscoveries.js")
  assert.equal(ADVISOR_DISCOVERIES.length,new Set(ADVISOR_DISCOVERIES.map(x=>x.id)).size)
  const scenarios=[
    ["THON NATURE","thon","drained"],["CAPSULES DE CAFÉ","café","coffee-prepared"],
    ["LESSIVE LIQUIDE","lessive","dose"],["PAPIER TOILETTE","papier toilette","shopping-paper-sheets"],
    ["SIROP GRENADINE","sirop","concentrate"],["YAOURTS NATURE","yaourts","pack"],
    ["LIQUIDE VAISSELLE","vaisselle","shopping-cleaner-refill"],["BAGUETTE","pain","shopping-bread-frequency"],
    ["POULET ENTIER","poulet","yield"],["CAROTTES","légumes","frozen-yield"],
    ["LENTILLES VERTES","lentilles","lentils"],["JUS D'ORANGE","jus","shopping-drink-small-bottles"],
    ["BISCUITS CHOCOLAT","biscuits","shopping-snack-unit"],["MANGUES","mangues","shopping-fruit-piece-kilo"],
    ["MOUTARDE","moutarde","condiment-servings"],["HUILE DE TOURNESOL","huile","cooking-oil-use"],
    ["OEUFS FRAIS","oeufs","price-per-egg"],["PERSIL FRAIS","persil","waste-herbs-quantity"],
    ["BANANES","bananes","fruit-ripeness-plan"],["SACS POUBELLE","poubelles","shopping-trashbag-size"]
  ]
  let checks=0
  for(const [label,subject,id] of scenarios){
    const product={label,purchaseVisits:3,purchaseDays:3}
    const insights={shoppingHabits:{available:true,products:[product]},dataAvailability:{shoppingItems:true}}
    const base={question:"Comment économiser sur mes achats de "+subject+" ?",answer:"Voici une piste adaptée à votre budget.",insights}
    const expected=ADVISOR_DISCOVERIES.find(x=>x.id===id)
    assert.ok(expected,id)
    for(const language of ["fr","kreol"]){
      const tip=selectContextualDiscovery({...base,language})
      assert.equal(tip?.id,id,label+" "+language)
      assert.equal(tip.body,language==="kreol"?expected.bodyKr:expected.body)
      checks+=2
    }
    for(const override of [
      {unavailable:true},{mode:"trouver_aide"},{history:[{discoveryId:id}]},
      {question:"Quelle est la météo ?"},
      {question:"Comment économiser sans changer mes achats de "+subject+" ?"},
      {answer:"Je ne peux pas vérifier vos achats."},
      {insights:{...insights,shoppingHabits:{available:true,products:[{...product,purchaseDays:1}]}}},
      {insights:{...insights,dataAvailability:{shoppingItems:false}}},
    ]){assert.equal(selectContextualDiscovery({...base,...override}),null,label);checks++}
  }
  assert.equal(selectContextualDiscovery({question:"Comment économiser sur le café ?",answer:"Comparez le coût par tasse.",insights:{shoppingHabits:{available:true,products:[{label:"CAPSULES DE CAFÉ",purchaseVisits:3,purchaseDays:3}]}}}),null)
  console.log("Découvertes contextualisées : "+(checks+1)+" contrôles FR/KR, sans appel réseau.")
}


{
 const {selectContextualDiscovery}=await import("../src/services/ai/contextualDiscoveries.js")
 const scenarios=[
 ["assurances",["Assurance auto","Mutuelle"],"duplicate-benefits"],
 ["assurance",["Assurance habitation"],"monthly-fee"],
 ["banque",["Cotisation carte bancaire"],"bank-package"],
 ["téléphone",["Forfait mobile Sosh"],"subscription-device-installments"],
 ["applications",["Abonnement logiciel"],"subscription-free-tier"],
 ["streaming",["Netflix","Disney+"],"streaming-rotation"],
 ["sport",["Salle de sport"],"subscription-gym-pause"],
 ["électricité",["EDF"],"offpeak"],
 ["eau",["Runéo"],"water-fixed-part"],
 ["loyer",["Loyer"],"rental-charge-detail"],
 ["voiture",["Assurance auto"],"insurance-mileage"],
 ["crédits",["Crédit auto","Prêt personnel"],"credit-refinance"],
 ["crédits",["Crédit auto","Prêt personnel"],"credit-existing"]
 ]
 let checks=0
 for(const [subject,labels,id] of scenarios){
  const insights={dataAvailability:{recurringCharges:true},recurringCharges:labels.map((nom,i)=>({id:i+1,nom,montant:50}))}
  const base={question:"Comment économiser sur "+subject+" ?",answer:"Voici une piste adaptée à votre budget.",insights,history:id==="credit-existing"?[{discoveryId:"credit-refinance"}]:[]}
  for(const language of ["fr","kreol"]){assert.equal(selectContextualDiscovery({...base,language})?.id,id,subject+" "+language);checks++}
  for(const override of [{unavailable:true},{mode:"trouver_aide"},{history:[...base.history,{discoveryId:id}],insights:{...insights,recurringCharges:[]}}, {question:"Quelle est la météo ?"}, {insights:{...insights,dataAvailability:{recurringCharges:false}}},{insights:{...insights,recurringCharges:[]}}]){
   assert.equal(selectContextualDiscovery({...base,...override}),null,subject);checks++
  }
 }
 console.log("Charges récurrentes : "+checks+" contrôles contextualisés.")
}


// Actual questions from the production user tests, including broad natural phrasing.
{
 const {buildGroceryKnowHow}=await import("../src/services/ai/groceryKnowHow.js")
 const {selectContextualDiscovery}=await import("../src/services/ai/contextualDiscoveries.js")
 const cases=[
 ["Est-ce vraiment intéressant d'acheter ma lessive en promotion ?",["prix au litre","prix au kilo","prix par dosette","prix par lavage"]],
 ["Comment réduire mon budget café sans boire moins de café ?",["prix au kilo","prix à l'unité","16 centimes","208 €"]],
 ["Quelle est la différence entre DLC, DDM et DLUO ?",["date limite de consommation","date de durabilité minimale","date limite d'utilisation optimale","pâtes sèches"]],
 ["Comment réduire le gaspillage alimentaire chez moi sans bouleverser mes habitudes ?",["260 €","130 €"]],
 ["Comment économiser sur le lait ?",["prix au litre","31,20 €"]]
 ]
 for(const [question,expected] of cases){
  const fr=buildGroceryKnowHow({question,language:"fr"})
  assert.ok(fr,question)
  for(const word of expected)assert.ok(fr.answer.includes(word),question+" : "+word)
  assert.ok(buildGroceryKnowHow({question,language:"kreol"})?.answer,question)
  assert.doesNotMatch(fr.answer,/loyer|Mon rôle|Je suis là pour/)
 }
 const base={question:"Comment économiser sur mes courses ?",answer:"Voici une piste adaptée à votre budget.",insights:{shoppingHabits:{available:true,products:[{label:"BISCUITS",purchaseVisits:2,purchaseDays:2},{label:"LAIT UHT DEMI ECREME",purchaseVisits:8,purchaseDays:7}]}}}
 assert.equal(selectContextualDiscovery(base)?.id,"milk-liter")
 assert.equal(selectContextualDiscovery({...base,history:[{discoveryId:"milk-liter"}]})?.id,"shopping-snack-unit")
 assert.equal(selectContextualDiscovery({...base,question:"Comment économiser sur le lait ?",insights:{shoppingHabits:{available:true,products:[{label:"LAIT INFANTILE",purchaseVisits:8,purchaseDays:7}]}}}),null)
 console.log("Questions réelles de production : lessive, café, dates, gaspillage et lait.")
}


// Recurring purchases: observed frequency, essential products and strict scope.
{
 const {buildLocalShoppingHabitAnswer}=await import("../src/services/ai/shoppingHabitSummary.js")
 const {selectContextualDiscovery}=await import("../src/services/ai/contextualDiscoveries.js")
 const question="Quels sont les produits que j'achète régulièrement et sur lesquels je pourrais économiser ?"
 const product=(label,days)=>({label,purchaseVisits:days,purchaseDays:days})
 const insights={shoppingHabits:{available:true,products:[product("BISCUITS AU LAIT",8)],recentProducts:[product("LAIT UHT DEMI ECREME",7),product("CAFE MOULU",5),product("LESSIVE LIQUIDE",3),product("RIZ",1)]},dataAvailability:{shoppingItems:true}}
 for(const language of ["fr","kreol"]){
   const response=buildLocalShoppingHabitAnswer({question,insights,language})
   assert.equal(response?.source,"local_recurring_purchase_savings")
   assert.match(response.answer,/LAIT UHT DEMI ECREME/)
   assert.match(response.answer,/CAFE MOULU/)
   assert.match(response.answer,/LESSIVE LIQUIDE/)
   assert.doesNotMatch(response.answer,/BISCUITS AU LAIT|\*\*RIZ\*\*|loyer/i)
 }
 for(const override of [{unavailable:true},{insights:{...insights,dataAvailability:{shoppingItems:false}}},{question:question+" Et aussi quelles aides CAF ?"},{question:"Quels produits j'achète régulièrement et sur lesquels économiser sans changer de marque ?"}]){
   assert.notEqual(buildLocalShoppingHabitAnswer({question,insights,...override})?.source,"local_recurring_purchase_savings")
 }
 const base={question:"Comment économiser sur le lait ?",answer:"Voici une piste adaptée.",insights}
 assert.equal(selectContextualDiscovery(base)?.id,"milk-liter")
 for(const label of ["BISCUITS AU LAIT","PAIN AU LAIT","LAIT INFANTILE","LAIT DE COCO"]){
   assert.equal(selectContextualDiscovery({...base,insights:{shoppingHabits:{available:true,products:[product(label,6)]}}}),null)
 }
 for(const label of ["THON FRAIS","FILET DE THON SURGELE"]){
   assert.equal(selectContextualDiscovery({...base,question:"Comment économiser sur le thon ?",insights:{shoppingHabits:{available:true,products:[product(label,6)]}}}),null)
 }
 console.log("OK: recurring purchases, extended evidence and false-positive exclusions.")
}


// Actual historical comparisons: no extrapolation, no obsolete or unrelated prices.
{
 const {buildLocalShoppingHabitAnswer}=await import("../src/services/ai/shoppingHabitSummary.js")
 const question="Quels sont les produits que j'achète régulièrement et sur lesquels je pourrais économiser ?"
 const product={label:"LAIT UHT DEMI ECREME",purchaseDays:7,purchaseVisits:8}
 const comparison={product:product.label,wording:"historical_observation",referenceDate:"2026-11-28T12:00:00Z",lastObservedAt:"2026-11-20T12:00:00Z",referenceStore:"Magasin A",bestStore:"Magasin B",referencePrice:1.4,alternativePrice:1.1,potentialSaving:0.3,normalizedComparison:true,unitLabel:"€/L",comparedStoresCount:2}
 const insights={shoppingHabits:{available:true,end:"2026-12-01",products:[product]},dataAvailability:{shoppingItems:true},savings:{hasReliableComparison:true,suggestions:[comparison]}}
 const answer=buildLocalShoppingHabitAnswer({question,insights})?.answer
 assert.match(answer,/1,40/)
 assert.match(answer,/1,10/)
 assert.match(answer,/0,30/)
 assert.match(answer,/28\/11\/2026/)
 assert.match(answer,/20\/11\/2026/)
 assert.match(answer,/Magasin A/)
 assert.match(answer,/ne sont pas garantis/)
 for(const override of [{lastObservedAt:"2026-09-01"},{lastObservedAt:"2026-12-02"},{product:"LAIT DE COCO"},{wording:"dated_verified_catalog_observation"},{comparedStoresCount:1},{alternativePrice:1.5},{unitLabel:"inconnu"},{referenceStore:"Magasin B"}]){
  const result=buildLocalShoppingHabitAnswer({question,insights:{...insights,savings:{hasReliableComparison:true,suggestions:[{...comparison,...override}]}}})
  assert.doesNotMatch(result.answer,/Magasin A|Magasin B|0,30/)
  assert.match(result.answer,/sans prix unitaires comparables récents/)
 }
 assert.match(buildLocalShoppingHabitAnswer({question,insights,language:"kreol"}).answer,/0,30/)
 console.log("OK: recent historical purchase comparisons, scope and bilingual caution.")
}


// Financial follow-ups must preserve the immediate topic and latest correction.
{
 const {buildAdvisorConversationContext,classifyAdvisorTurn}=await import("../src/services/advisorConversation.js")
 const cases=[
 ["Comment réduire mon budget café ?","Finalement je bois 4 cafés par jour","CORRECTION"],
 ["Comment économiser 1500 euros ?","Et sur 18 mois ?","FOLLOW_UP"],
 ["Comment réduire mes dépenses ?","En fait mes revenus sont de 1800 euros","CORRECTION"],
 ["Comment réduire mes frais de carburant ?","Et avec 800 kilomètres par mois ?","FOLLOW_UP"],
 ["Comment économiser sur le café ?","Autre question : pourquoi le ciel est bleu ?","NEW_TOPIC"],
 ["Comment réduire mon budget ?","Quelle est la capitale du Japon ?","NEW_TOPIC"]
 ]
 for(const [prior,question,expected] of cases){
  const c=buildAdvisorConversationContext({question,recentHistory:[{question:prior,answer:"Voici une estimation."}]})
  assert.equal(c.turnType,expected,question)
  if(expected!=="NEW_TOPIC")assert.ok(c.activeTopic.query.includes(prior),question)
  if(expected==="CORRECTION")assert.ok(c.activeTopic.query.includes(question),question)
  if(expected==="NEW_TOPIC")assert.equal(c.activeTopic.query,question)
 }
 console.log("OK: financial conversational corrections, parameter follow-ups and topic isolation.")
}


// Initiative: useful additional opportunities, recent evidence, restraint, FR/KR.
{
 const {selectAdvisorInitiative}=await import("../src/services/ai/advisorInitiative.js")
 const product={label:"LESSIVE LIQUIDE 2 L",purchaseDays:5,purchaseVisits:5}
 const comparison={product:product.label,wording:"historical_observation",referenceDate:"2026-11-28",lastObservedAt:"2026-11-20",referenceStore:"Magasin A",bestStore:"Magasin B",referencePrice:5.5,alternativePrice:4.5,potentialSaving:2,normalizedComparison:true,unitLabel:"€/L",comparedStoresCount:2}
 const insights={shoppingHabits:{available:true,end:"2026-12-01",products:[product]},dataAvailability:{shoppingItems:true},savings:{hasReliableComparison:true,suggestions:[comparison]}}
 const base={question:"Comment économiser sur mes courses ?",answer:"Comparez les produits que vous achetez régulièrement.",insights,now:new Date("2026-12-01T10:00:00Z")}
 for(const [language,question] of [["fr",base.question],["kreol","Kels lekonomi possibles su mon bann achats ?"]]){
  const tip=selectAdvisorInitiative({...base,question,language})
  assert.ok(tip,language)
  assert.match(tip.body,/LESSIVE LIQUIDE 2 L/)
  assert.match(tip.body,/5,50/)
  assert.match(tip.body,/4,50/)
  assert.match(tip.body,/2,00/)
  assert.match(tip.body,/28\/11\/2026/)
  assert.match(tip.body,/20\/11\/2026/)
 }
 const tip=selectAdvisorInitiative(base)
 for(const override of [{unavailable:true},{mode:"trouver_aide"},{question:"Comment économiser sur mes courses sans changer de magasin ?"},{question:"Comment économiser sur le lait dans mes courses ?"},{question:"Quelle est la météo ?"},{question:"Kels lekonomi su mon bann achats mi ve pa sanz magasin ?"},{answer:"LESSIVE LIQUIDE 2 L : comparez les prix."},{history:[{contextualDiscovery:{id:"old"}}]},{history:[{},{},{discoveryId:tip.id}]}]){
   assert.equal(selectAdvisorInitiative({...base,...override}),null,JSON.stringify(override))
 }
 for(const change of [{lastObservedAt:"2026-09-01"},{lastObservedAt:"2026-12-02"},{lastObservedAt:"2026-11-31"},{product:"AUTRE LESSIVE"},{wording:"dated_verified_catalog_observation"},{potentialSaving:0.1},{referenceStore:"Magasin B"},{alternativePrice:6}]){
   assert.equal(selectAdvisorInitiative({...base,insights:{...insights,savings:{hasReliableComparison:true,suggestions:[{...comparison,...change}]}}}),null,JSON.stringify(change))
 }
 assert.equal(selectAdvisorInitiative({...base,insights:{...insights,dataAvailability:{shoppingItems:false}}}),null)
 assert.equal(selectAdvisorInitiative({...base,now:new Date("2026-12-10T10:00:00Z")}),null,"stale shopping snapshot")
 assert.equal(selectAdvisorInitiative({...base,insights:{...insights,shoppingHabits:{...insights.shoppingHabits,end:"2026-99-99"}}}),null,"invalid shopping snapshot")
 assert.match(tip.body,/Si vous passez déjà dans ce magasin/)
 assert.match(tip.body,/prix actuel/)
 console.log("OK: proactive personal price opportunity, FR/KR, no stale prices or repetitive suggestions.")
}


// Initiative: annualized recurring services with explicit billing periods.
{
 const {selectAdvisorInitiative}=await import("../src/services/ai/advisorInitiative.js")
 const rows=[{id:"a",nom:"Netflix",montant:12,frequence:"monthly"},{id:"b",nom:"Disney+",montant:96,frequence:"annual"}]
 const insights={dataAvailability:{recurringCharges:true},recurringCharges:rows}
 const base={question:"Comment économiser sur mes charges fixes ?",answer:"Vérifiez les frais récurrents.",insights}
 for(const [language,question] of [["fr",base.question],["kreol","Kels lekonomi su mon bann sarz fixes ?"]]){
  const tip=selectAdvisorInitiative({...base,language,question})
  assert.ok(tip,language)
  assert.match(tip.body,/Netflix/)
  assert.match(tip.body,/Disney/)
  assert.match(tip.body,/240,00/)
 }
 const tip=selectAdvisorInitiative(base)
 for(const override of [{unavailable:true},{question:"Comment économiser sur mes charges fixes sans changer mes abonnements ?"},{question:"Comment économiser sur mon assurance dans mes charges fixes ?"},{answer:"Netflix et Disney sont à vérifier."},{history:[{},{},{discoveryId:tip.id}]}]){
  assert.equal(selectAdvisorInitiative({...base,...override}),null)
 }
 for(const changed of [[rows[0]],[rows[0],{...rows[1],frequence:""}],[rows[0],{...rows[1],active:false}],[rows[0],{...rows[0],id:"c"}],[rows[0],{...rows[1],nom:"Assurance habitation"}]]){
  assert.equal(selectAdvisorInitiative({...base,insights:{...insights,recurringCharges:changed}}),null)
 }
 assert.equal(selectAdvisorInitiative({...base,insights:{...insights,dataAvailability:{recurringCharges:false}}}),null)
 console.log("OK: subscription initiative, explicit frequencies, annual cost and FR/KR.")
}


// Initiative: reserve for non-monthly bills; no guessed due dates or double count.
{
 const {selectAdvisorInitiative}=await import("../src/services/ai/advisorInitiative.js")
 const recurringCharges=[{id:"a",nom:"Assurance habitation",montant:480,frequence:"annuelle"},{id:"b",nom:"Entretien",montant:240,frequence:"annual"},{id:"c",nom:"Facture trimestrielle",montant:90,frequence:"quarterly"}]
 const insights={dataAvailability:{recurringCharges:true},recurringCharges}
 const base={question:"Comment optimiser mes charges fixes ?",answer:"Examinez les montants enregistrés.",insights}
 for(const [language,question] of [["fr",base.question],["kreol","Kels lekonomi su mon bann sarz fixes ?"]]){
  const tip=selectAdvisorInitiative({...base,language,question})
  assert.ok(tip?.id.startsWith("initiative:reserve:"),language)
  assert.match(tip.body,/90,00/)
  assert.match(tip.body,/480,00/)
 }
 const tip=selectAdvisorInitiative(base)
 for(const override of [{unavailable:true},{answer:"Vous pouvez mettre de côté une provision."},{question:"Comment optimiser mes charges fixes sans toucher aux assurances ?"},{history:[{},{},{discoveryId:tip.id}]}]){
  assert.equal(selectAdvisorInitiative({...base,...override}),null)
 }
 for(const rows of [[],[{...recurringCharges[0],frequence:""}],[{...recurringCharges[0],active:false}],[{...recurringCharges[0],frequence:"monthly"}]]){
  assert.equal(selectAdvisorInitiative({...base,insights:{...insights,recurringCharges:rows}}),null)
 }
 const duplicate=selectAdvisorInitiative({...base,insights:{...insights,recurringCharges:[...recurringCharges,{...recurringCharges[0],id:"d"}]}})
 assert.match(duplicate.body,/90,00/)
 console.log("OK: non-monthly reserves, duplicate protection, FR/KR.")
}

// Initiative: observed intervals are not an inventory or proof of waste.
{
 const {selectAdvisorInitiative}=await import("../src/services/ai/advisorInitiative.js")
 const p={label:"YAOURTS NATURE",purchaseDays:4,purchaseVisits:4,typicalGapDays:7,lastObservedAt:"2026-11-29",daysSinceLast:2}
 const insights={dataAvailability:{shoppingItems:true},shoppingHabits:{available:true,end:"2026-12-01",replenishment:[p]}}
 const base={question:"Comment limiter le gaspillage dans mes courses ?",answer:"Vérifiez les réserves alimentaires.",insights,now:new Date("2026-12-01T10:00:00Z")}
 for(const [language,question] of [["fr",base.question],["kreol","Koman limite gaspiyaz dann mon bann courses ?"]]){
  const tip=selectAdvisorInitiative({...base,language,question})
  assert.ok(tip?.id.startsWith("initiative:stock:"),language)
  assert.match(tip.body,/29\/11\/2026/)
  assert.match(tip.body,/7/)
 }
 for(const change of [{purchaseDays:3},{purchaseVisits:3},{lastObservedAt:"2026-11-20",daysSinceLast:11},{label:"FRAISES SURGELEES"},{typicalGapDays:0},{daysSinceLast:8}]){
  assert.equal(selectAdvisorInitiative({...base,insights:{...insights,shoppingHabits:{...insights.shoppingHabits,replenishment:[{...p,...change}]}}}),null)
 }
 assert.equal(selectAdvisorInitiative({...base,answer:"YAOURTS NATURE : vérifiez votre frigo."}),null)
 console.log("OK: stock verification, historical intervals and FR/KR.")
}

// FINAL_DISCOVERY_CATALOGUE_INTEGRITY
{
 const { ADVISOR_DISCOVERIES, DISCOVERY_CATEGORIES, getDiscoverySlot, getScheduledDiscovery } =
   await import("../src/services/ai/advisorDiscoveries.js")
 const normalize = value => value.normalize("NFC").trim().toLowerCase().replace(/\s+/g," ")
 const catalogue = ADVISOR_DISCOVERIES
 assert.ok(catalogue.length > 0)
 const categoryIds = new Set(DISCOVERY_CATEGORIES.map(x => x.id))
 assert.equal(categoryIds.size, DISCOVERY_CATEGORIES.length)
 assert.deepEqual(new Set(catalogue.map(x => x.category)), categoryIds, "each category must have content")
 for (const field of ["id","title","titleKr","body","bodyKr"]) {
   assert.equal(new Set(catalogue.map(x => normalize(x[field]))).size, catalogue.length, "duplicate "+field)
 }
 for (const tip of catalogue) {
   for (const field of ["id","category","keywords","title","body","titleKr","bodyKr"]) {
     assert.ok(typeof tip[field] === "string" && tip[field].trim(), tip.id+" missing "+field)
     assert.ok(!tip[field].includes("\uFFFD"), tip.id+" invalid character in "+field)
   }
 }
 const contextual = await readFile(new URL("../src/services/ai/contextualDiscoveries.js", import.meta.url), "utf8")
 const references = [...contextual.matchAll(/\bid:\s*"([^"]+)"/g)].map(x => x[1])
 assert.ok(references.length > 0)
 const ids = new Set(catalogue.map(x => x.id))
 for (const id of references) assert.ok(ids.has(id), "missing contextual discovery "+id)
 // At 02:00 UTC it is 06:00 in Reunion; four daily slots.
 const start = Date.UTC(2026,11,7,2)
 const hours = [0,5,10,14]
 const startSlot = getDiscoverySlot(new Date(start))
 const timeAt = i => new Date(start + (Math.floor(i/4)*24 + hours[i%4])*3600000)
 assert.equal(getDiscoverySlot(new Date(start-1)),startSlot-1)
 const displayed = []
 for (let i=0;i<catalogue.length;i++) {
   const date = timeAt(i)
   assert.equal(getDiscoverySlot(date),startSlot+i)
   const tip = getScheduledDiscovery(date)
   assert.ok(ids.has(tip.id))
   assert.equal(getScheduledDiscovery(new Date(date.getTime()+60000)).id,tip.id)
   displayed.push(tip.id)
 }
 assert.equal(new Set(displayed).size,catalogue.length,"no repeat before full cycle")
 assert.equal(getScheduledDiscovery(timeAt(catalogue.length)).id,displayed[0],"cycle restarts deterministically")
 console.log("OK: discovery catalogue integrity, bilingual uniqueness, references, four Reunion slots and full cycle.")
}

// PRACTICAL_HOUSEHOLD_V2
{
 const {buildGroceryKnowHow}=await import("../src/services/ai/groceryKnowHow.js")
 const scenarios=[
  ["Comment économiser sur les yaourts ?","Koman fé lékonomi su bann yaourts ?",/yaourtière/,/1,50 €/],
  ["Comment réduire mon budget huile de cuisson ?","Koman fé lékonomi su dilwil ?",/salade/,/6 €/],
  ["Comment réduire le budget goûter des enfants ?","Koman fé lékonomi su goûters ?",/pancakes/,/104 €/],
  ["Comment économiser sur les sodas ?","Koman fé lékonomi su sodas ?",/sirop/,/156 €/]
 ]
 for(const [fr,kr,mechanism,amount] of scenarios){
   for(const [question,language] of [[fr,"fr"],[kr,"kreol"]]){
     const result=buildGroceryKnowHow({question,language})
     assert.equal(result?.source,"local_grocery_knowledge",question)
     assert.equal(result.language,language)
     assert.match(result.answer,mechanism)
     assert.match(result.answer,amount)
   }
 }
 for(const question of [
  "Combien j'ai payé mes yaourts ?",
  "Comment économiser sur les yaourts dans mes tickets ?",
  "Comment réduire mon budget huile moteur ?",
  "Comment économiser sur les yaourts sans changer de marque ?",
  "Comment économiser sur les goûters avec une allergie au lait ?",
  "Comment économiser sur les sodas et aussi sur mon assurance ?",
  "Comment économiser sur les sodas avec 10 € ?"
 ]){
   assert.equal(buildGroceryKnowHow({question}),null,question)
 }
 assert.equal(buildGroceryKnowHow({question:scenarios[0][0],mode:"trouver_aide"}),null)
 console.log("OK: practical household advice FR/KR, recorded spending, explicit constraints and topic boundaries.")
}

// RECURRING_PURCHASE_PRACTICAL_V2
{
 const {buildLocalShoppingHabitAnswer}=await import("../src/services/ai/shoppingHabitSummary.js")
 const question="Quels sont les produits que j'achète régulièrement et sur lesquels je pourrais économiser ?"
 const product=(label,days)=>({label,purchaseVisits:days,purchaseDays:days})
 const products=[product("HUILE DE TOURNESOL",8),product("SODA COLA",7),product("BISCUITS CHOCOLAT",6),product("YAOURTS NATURE",5),product("LESSIVE LIQUIDE",4)]
 const insights={shoppingHabits:{available:true,end:"2026-12-06",products,recentProducts:[product("HUILE DE TOURNESOL",2)]},dataAvailability:{shoppingItems:true}}
 for(const language of ["fr","kreol"]){
   const result=buildLocalShoppingHabitAnswer({question,insights,language})
   assert.equal(result?.source,"local_recurring_purchase_savings")
   assert.match(result.answer,/HUILE DE TOURNESOL\*\* — 8/)
   for(const pattern of [/assaisonnements/,/sirop/,/pancakes/,/yaourtière/,/par lavage/])assert.match(result.answer,pattern)
   assert.doesNotMatch(result.answer,/€/)
 }
 const excluded=[product("HUILE MOTEUR",8),product("SODA ZERO",7),product("BISCUITS CHIEN",6)]
 assert.equal(buildLocalShoppingHabitAnswer({question,insights:{...insights,shoppingHabits:{available:true,products:excluded}}}),null)
 const invalidDate={...insights,shoppingHabits:{...insights.shoppingHabits,end:"2026-99-99"}}
 assert.equal(buildLocalShoppingHabitAnswer({question,insights:invalidDate})?.source,"local_recurring_purchase_savings")
 console.log("OK: actionable recurring purchase advice, strongest evidence, product exclusions and invalid dates, FR/KR.")
}

// MULTIPLE_PROTECTED_CATEGORIES_V2
{
 const fixture={budgetAdvisorContext:{recurringCharges:[
  {id:"mobile",label:"Forfait mobile",amount:25,category:"telecom",frequency:"monthly"},
  {id:"mobile",label:"Forfait mobile",amount:25,category:"telecom",frequency:"monthly"},
  {id:"insurance",label:"Assurance auto",amount:60,category:"assurances",frequency:"monthly"},
  {id:"stream",label:"Netflix",amount:15,category:"loisirs",frequency:"monthly"},null
 ],spendingByCategory:[{category:"transport",amount:90}],period:{label:"novembre"}}}
 for(const [question,language] of [
  ["Je ne veux pas toucher à mes courses ni à mes assurances. Comment économiser ?","fr"],
  ["Je veux conserver mes courses et mes assurances. Quelles économies ?","fr"],
  ["Mi ve garde mon bann courses ek mon bann assurances. Kosa lezot solutions ?","kreol"]
 ]){
   // French and Reunion Creole use different conjunctions.
   const result=buildBudgetAlternativeAnswer({question,language,insights:fixture})
   assert.ok(result,question)
   assert.ok(result.alternativeContext.protectedGroups.includes("food"))
   assert.ok(result.alternativeContext.protectedGroups.includes("insurance"))
   assert.doesNotMatch(result.answer,/Assurance auto/)
   assert.equal((result.answer.match(/Forfait mobile/g)||[]).length,1)
 }
 const first=buildBudgetAlternativeAnswer({question:"Je veux garder mes courses. Quelles économies ?",insights:fixture})
 const next=buildBudgetAlternativeAnswer({question:"Ça ne me convient pas",history:[first],insights:fixture})
 assert.ok(next)
 assert.doesNotMatch(next.answer,/Assurance auto|Forfait mobile/)
 assert.match(next.answer,/Netflix/)
 assert.equal(buildBudgetAlternativeAnswer({question:"Autre chose ?",history:[{source:"local_smalltalk",question:"Bonjour"},first],insights:fixture}),null)
 console.log("OK: multiple protected categories, alternative continuity and duplicate contracts.")
}

// NATURAL_DIALOGUE_V2
{
 const fixture={budgetAdvisorContext:{recurringCharges:[
  {id:"mobile",label:"Forfait mobile",amount:25,category:"telecom",frequency:"monthly"},
  {id:"insurance",label:"Assurance auto",amount:60,category:"assurances",frequency:"monthly"},
  {id:"stream",label:"Netflix",amount:15,category:"loisirs",frequency:"monthly"}
 ]}}
 for(const [language,question,follow] of [
  ["fr","Je veux garder mes courses. Quelles économies ?","Autre chose ?"],
  ["kreol","Mi ve garde mon bann courses. Kosa lezot solutions ?","Kosa lezot solutions ?"]
 ]){
  const first=buildBudgetAlternativeAnswer({question,language,insights:fixture})
  assert.ok(first)
  const next=buildBudgetAlternativeAnswer({question:follow,history:[{question,...first}],language,insights:fixture})
  assert.match(next.answer,/^\*\*Netflix/)
  assert.doesNotMatch(next.answer,/D'accord|Cherchons une autre piste|Forfait mobile|Assurance auto/)
  const end=buildBudgetAlternativeAnswer({question:follow,history:[{question:follow,...next}],language,insights:fixture})
  const again=buildBudgetAlternativeAnswer({question:follow,history:[{question:follow,...end}],language,insights:fixture})
  assert.ok(end.answer.length>again.answer.length)
  assert.equal(again.actions.length,0)
 }
 console.log("OK: natural follow-ups, no repeated introduction or closing invitation, FR/KR.")
}

// CONTEXTUAL_SEMANTIC_REPEAT_V3
{
 const {selectContextualDiscovery:tip}=await import("../src/services/ai/contextualDiscoveries.js")
 const cases=[
  ["LAIT UHT","lait","milk-liter","Une petite brique évite le gaspillage.","In ti brique pé évite gaspillage."],
  ["BAGUETTE","pain","shopping-bread-frequency","Congelez votre pain en tranches.","Congèle out pain."],
  ["SIROP GRENADINE","sirop","concentrate","Diluez le sirop dans de l'eau gazeuse.","Mélange sirop ek delo gazeuse."],
  ["MOUTARDE","moutarde","condiment-servings","Préparez une vinaigrette maison.","Fé in vinaigrette la kaz."],
  ["BISCUITS CHOCOLAT","biscuits","shopping-snack-unit","Évitez les sachets individuels.","Évite bann sachets individuels."],
  ["ŒUFS FRAIS","œufs","price-per-egg","Regardez le calibre.","Gad calibre."]
 ]
 for(const [label,subject,id,fr,kr] of cases){
  const base={question:"Comment économiser sur "+subject+" ?",answer:"Une piste à explorer.",insights:{shoppingHabits:{available:true,products:[{label,purchaseDays:4,purchaseVisits:4}]}}}
  assert.equal(tip(base)?.id,id,subject)
  for(const [language,answer] of [["fr",fr],["kreol",kr]]){
   assert.equal(tip({...base,answer,language}),null,subject+" current answer "+language)
   assert.equal(tip({...base,history:[{answer}],language}),null,subject+" previous answer "+language)
  }
  assert.equal(tip({...base,history:[{contextualDiscovery:{id}}]}),null,subject+" stored tip")
 }
 const medicine={question:"Comment économiser sur le sirop ?",answer:"Une piste à explorer.",insights:{shoppingHabits:{available:true,products:[{label:"SIROP TOUX",purchaseDays:4,purchaseVisits:4}]}}}
 assert.equal(tip(medicine),null)
 const bank={question:"Comment économiser sur ma carte bancaire ?",answer:"Une piste à explorer.",insights:{dataAvailability:{recurringCharges:true},recurringCharges:[{id:1,nom:"Cotisation carte bancaire",montant:8}]}}
 assert.equal(tip(bank)?.id,"bank-package")
 assert.equal(tip({...bank,history:[{answer:"Une banque en ligne peut proposer une carte gratuite."}]}),null)
 assert.equal(tip({...bank,answer:"In bank en ligne pé propose in carte san cotisation.",language:"kreol"}),null)
 console.log("OK: semantic anti-repetition FR/KR, past answers and stored tips, ligatures and non-food exclusions.")
}

// GROCERY_ADVERSARIAL_V4
{
 const cases=[
  "Ma lessive coûte 15 € pour 30 lavages, est-ce intéressant ?",
  "Comment économiser sur le café à 12 euros le kilo ?",
  "Comment économiser sur le lait sans lactose ?",
  "Comment économiser sur la lessive avec une allergie cutanée ?",
  "Comment économiser sur le riz et les yaourts ?",
  "Comment économiser sur la lessive et le café ?",
  "Quelle lessive est en promotion cette semaine ?",
  "Quel magasin propose le meilleur prix pour le riz ?",
  "Comment économiser sur mon café chez Leclerc ?",
  "Comment économiser sur le thon pendant ma grossesse ?",
  "Comment économiser sur les légumes frais sans congélateur ?",
  "Comment réduire mon budget café et mon loyer ?",
  "Comment économiser sur le riz sans changer de marque ?",
  "Comment économiser sur les pâtes si je suis végétalien ?",
  "Comment économiser sur la lessive et combien coûte le riz ?",
  "Koman fé lékonomi su lessive ek osi mon café ?",
  "Koman fé lékonomi su café, mi ve pa sanz marque ?",
  "Le café i coûte 5 €, koman fé lékonomi ?",
  "Ki magasin i vend riz moins cher ?",
  "La promo 3 pour 2 à 7 euros vaut-elle le coup ?"
 ]
 for(const question of cases){
  for(const language of ["fr","kreol"])assert.equal(buildGroceryKnowHow({question,language}),null,question+" "+language)
 }
 for(const question of [
  "Comment économiser sur le café ?",
  "Comment réduire mon budget café sans boire moins de café ?",
  "Comment réduire le gaspillage alimentaire chez moi sans bouleverser mes habitudes ?",
  "Une offre 3 pour 2 est-elle intéressante ?",
  "Comment économiser sur les trajets de courses ?",
  "Comment comparer les promotions par lots ?"
 ])for(const language of ["fr","kreol"])assert.ok(buildGroceryKnowHow({question,language}),question+" "+language)
 console.log("OK: 52 adversarial grocery routing checks, specific amounts, medical needs, current prices, multi-topic and safe positive cases.")
}

// PROFILE_AND_REUNION_METERS_V1
{
 const {buildProfileCompletionNotice}=await import("../src/services/ai/proactiveAdvisor.js")
 const {buildReunionMeterAnswer}=await import("../src/services/ai/advisorKnowledgeConversation.js")
 const complete={id:"test-user",revenus_foyer:0,commune:"Saint-Leu",logement:"locataire",situation_familiale:"seul",nombre_enfants:0,situation_professionnelle:"sans emploi"}
 assert.equal(buildProfileCompletionNotice(complete,"test-user"),null)
 assert.equal(buildProfileCompletionNotice(null,"test-user"),null)
 assert.equal(buildProfileCompletionNotice(complete,"other-user"),null)
 for(const language of ["fr","kreol"]){
   const notice=buildProfileCompletionNotice({...complete,revenus_foyer:null,logement:""},"test-user",language)
   assert.equal(notice.destination,"profil")
   assert.match(notice.key,/revenus_foyer/)
   assert.match(notice.key,/logement/)
   assert.doesNotMatch(notice.key,/nombre_enfants/)
   const edf=buildReunionMeterAnswer({question:"Comment transmettre mon relevé EDF ?",language})
   assert.equal(edf.source,"local_reunion_meter")
   assert.match(edf.answer,/Relevé Confiance/)
   assert.match(edf.answer,/9 (?:jours|zour)/)
   assert.match(edf.answer,/reunion\.edf\.fr/)
   assert.match(edf.answer,/régularisation/)
   const water=buildReunionMeterAnswer({question:"Comment transmettre mon relevé d'eau ?",language})
   assert.match(water.answer,/runéo/)
   assert.match(water.answer,/Cise/)
   assert.match(water.answer,/3 (?:jours|zour)/)
 }
 assert.equal(buildReunionMeterAnswer({question:"Quel est le prix EDF de mon compteur numérique ?"}),null)
 assert.equal(buildReunionMeterAnswer({question:"Mon relevé EDF est de 500 kWh, combien dois-je payer ?"}),null)
 assert.equal(buildReunionMeterAnswer({question:"Comment transmettre mon relevé EDF et aussi demander une aide ?"}),null)
 console.log("OK: incomplete profile notice, explicit zero, account isolation and official local meter procedures FR/KR.")
}
