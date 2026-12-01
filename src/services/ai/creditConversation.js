import { simulateCredit, buildCreditBudgetSuggestions } from "./creditSimulator.js"
const normalize=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[’']/g," ").replace(/[\u202f\u00a0]/g," ").replace(/\s+/g," ").trim().replace(/[?!]+$/,"").trim()
const number=s=>Number(s.replace(/ /g,"").replace(",","."))
const money=n=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(n)
const token="(\\d{1,3}(?: \\d{3})+|\\d{1,8})(?:[,.](\\d{1,2}))?"
const euros=new RegExp(token+"\\s*(?:€|euros?)")
const rateRx=/(\d{1,3}(?:[,.]\d{1,4})?)\s*%/
const durationRx=/\b(\d{1,3})\s*(mois|mwa|ans?|annees?|lanne)\b/
const simpleFollow=/^(?:(?:et|ek|si|alors) )?(?:(?:sur|su|pendant|pou|a|avec(?: un taux de)?|ek in taux de) )?/
export function buildCreditConversation({question="",history=[],language="fr",mode="general",insights={}}={}){
 if(!["general","budget_depenses"].includes(mode)||question.length>240||(question.match(/\?/g)||[]).length>1)return null
 const t=normalize(question),kr=["kr","cr","kreol"].includes(language)
 const tr=(fr,k)=>kr?k:fr
 // Reject mixed tasks, TAEG as a nominal rate, variable-rate or repayment requests.
 if(/\b(taeg|variable|renouvelable|rachat|regroupement|anticipe|assurance|frais|et aussi|et pourquoi|et comment|compare|comparaison|capacite|endettement|reste a vivre)\b/.test(t))return null
 const previous=history[0]?.creditScenario
 const m=t.match(euros),r=t.match(rateRx),d=t.match(durationRx)
 const base=/\b(credit|emprunt|pret|emprunter)\b/.test(t)
 const follow=previous&&t.replace(simpleFollow,"").match(/^(?:\d{1,3}(?:[,.]\d{1,4})?\s*%|\d{1,3}\s*(?:mois|mwa|ans?|annees?|lanne)|(?:\d{1,3}(?: \d{3})+|\d{1,8})(?:[,.]\d{1,2})?\s*(?:€|euros?))$/)
 if(!base&&!follow)return null
 // Limit first-turn local routing to a straightforward simulation with one amount/rate/duration.
 if(base&&!/\b(simul|simule|simulation|cout|coute|couterait|combien|konbien|kombyin|mensualite|emprunter|rembourser|rembourse|simile)\b/.test(t))return null
 if(/\b(puis je|peux je|je peux|mi pe|supporter|accord|accepter|banque accepte)\b/.test(t))return null
 const amounts=[...t.matchAll(new RegExp(euros.source,"g"))]
 const rates=[...t.matchAll(/\d{1,3}(?:[,.]\d{1,4})?\s*%/g)]
 const durations=[...t.matchAll(/\b\d{1,3}\s*(?:mois|mwa|ans?|annees?|lanne)\b/g)]
 if(amounts.length>1||rates.length>1||durations.length>1)return null
 const principal=m?number(m[1]+(m[2]?","+m[2]:"")):follow?previous.principal:null
 const annualRate=r?number(r[1]):follow?previous.annualRate:null
 const months=d?Number(d[1])*(["mois","mwa"].includes(d[2])?1:12):follow?previous.months:null
 if([principal,annualRate,months].some(x=>x===null))return null
 const scenario={principal,annualRate,months}
 const result=simulateCredit(scenario)
 if(!result)return null
 const s=buildCreditBudgetSuggestions(insights)
 const budgetNote=s.income?tr(" Votre revenu mensuel renseigné est de "+money(s.income)+". Je ne peux pas en déduire votre capacité de remboursement sans vérifier vos charges, vos dépenses et les crédits en cours."," Out revenu mensuel renseigné lé "+money(s.income)+". Mi pé pa déduire capacité remboursement san vérifie charges, dépans ek crédits en cours."):""
 return {answer:tr("Pour **"+money(principal)+" sur "+months+" mois à "+annualRate.toLocaleString("fr-FR")+" % de taux nominal fixe**, la mensualité estimée est de **"+money(result.payment)+"**.\nIntérêts totaux : "+money(result.interest)+".\nTotal remboursé : "+money(result.total)+".\nCalcul hors assurance et frais, à mensualités constantes. Ce taux est une hypothèse saisie, pas un TAEG ni une offre bancaire.","Pou **"+money(principal)+" su "+months+" mwa à "+annualRate.toLocaleString("fr-FR")+" % taux nominal fixe**, mensualité estimée **"+money(result.payment)+"**.\nIntérêts total : "+money(result.interest)+".\nTotal remboursé : "+money(result.total)+".\nCalcul hors assurance ek frais, mensualités constantes. Taux-la sé in hypothèse renseignée, pa TAEG ni offre bancaire.")+budgetNote,creditScenario:scenario,source:"local_credit_simulation",mode:"budget_depenses",language}
}
