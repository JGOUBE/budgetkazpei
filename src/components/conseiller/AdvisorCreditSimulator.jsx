import { useState } from "react"
import { ArrowLeft, Calculator } from "lucide-react"
import { simulateCredit, simulateRepaymentCapacity, calculateAffordableRate, buildCreditBudgetSuggestions } from "../../services/ai/creditSimulator.js"
const money=n=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(n)
const number=s=>String(s).trim()===""?NaN:Number(String(s).replace(",","."))
export default function AdvisorCreditSimulator({isKreol,onClose,configuredIncome,insights,preset}){
 const tr=(fr,kr)=>isKreol?kr:fr
 const [form,setForm]=useState({principal:String(preset?.principal??10000),annualRate:String(preset?.annualRate??6),months:String(preset?.months??36),monthlyInsurance:"0",upfrontFees:"0",income:"",fixed:"",essentials:"",existingCredit:"",reserve:"",extraMonthlyCost:"0",stressPercent:"10"})
 const [confirmed,setConfirmed]=useState(false)
 const n=Object.fromEntries(Object.entries(form).map(([k,v])=>[k,number(v)]))
 const credit=simulateCredit(n)
 const capacity=credit&&confirmed?simulateRepaymentCapacity({...n,newPayment:credit.monthlyTotal}):null
 const suggestions=buildCreditBudgetSuggestions(insights)
 const safeRate=capacity?calculateAffordableRate({...n,budget:n}):null
 const rateScenarios=credit?[Math.max(0,n.annualRate-2),n.annualRate,n.annualRate+2].filter((v,i,a)=>v<=100&&a.indexOf(v)===i).map(annualRate=>({annualRate,...simulateCredit({...n,annualRate})})): []
 const alternatives=credit?[12,24,36,48,60,84,120].filter(m=>m!==n.months).map(months=>({months,...simulateCredit({...n,months})})): []
 const field=(key,fr,kr,step="0.01")=><label key={key}>{tr(fr,kr)}<input type="number" inputMode="decimal" min="0" step={step} value={form[key]} onChange={e=>{setForm(v=>({...v,[key]:e.target.value}));setConfirmed(false)}}/></label>
 const line=(fr,kr,value)=><div className="bkp-credit-line"><span>{tr(fr,kr)}</span><strong>{money(value)}</strong></div>
 return <section className="bkp-discovery-library bkp-credit-simulator" aria-label={tr("Simulateur de crédit","Similatèr crédit")}>
 <header><button type="button" onClick={onClose}><ArrowLeft size={18}/>{tr("Retour au Conseiller","Retour Konseyé")}</button><h3><Calculator size={22}/>{tr("Simuler un crédit","Simile in crédit")}</h3><p>{tr("Comparez le coût réel avant de vous engager.","Compare coût réel avan engage aou.")}</p></header>
 <div className="bkp-credit-fields">
 {field("principal","Montant emprunté (€)","Montant emprunté (€)")}
 {field("annualRate","Taux nominal annuel fixe (%)","Taux nominal annuel fixe (%)")}
 {field("months","Durée (mois)","Durée (mwa)","1")}
 {field("monthlyInsurance","Assurance mensuelle (€)","Assurance par mwa (€)")}
 {field("upfrontFees","Frais payés au départ (€)","Frais payé au départ (€)")}
 </div>
 {credit?<article className="bkp-credit-result"><h4>{tr("Votre simulation","Out simulation")}</h4>
 {line("Mensualité avec assurance","Mensualité ek assurance",credit.monthlyTotal)}
 {line("Intérêts","Intérêts",credit.interest)}
 {line("Assurance totale","Assurance totale",credit.insuranceTotal)}
 {line("Frais","Frais",credit.upfrontFees)}
 {line("Coût du financement","Coût financement",credit.creditCost)}
 {line("Total payé","Total payé",credit.total)}
 <p>{tr("Calcul indicatif à taux fixe et mensualités constantes. Assurance constante et frais non financés. Le taux nominal n’est pas le TAEG.","Calcul indicatif taux fixe ek mensualités constantes. Assurance constante ek frais pas financés. Taux nominal lé pa TAEG.")}</p>
 </article>:<p role="status">{tr("Vérifiez les montants, le taux et la durée (1 à 480 mois).","Vérifie montants, taux ek durée (1 à 480 mwa).")}</p>}
 {credit&&<details><summary>{tr("Comparer d'autres durées","Compare lezot durées")}</summary><div className="bkp-credit-compare">{alternatives.map(a=><div key={a.months}><strong>{a.months} {tr("mois","mwa")}</strong><span>{money(a.monthlyTotal)} / {tr("mois","mwa")}</span><small>{tr("Coût :","Coût :")} {money(a.creditCost)}</small></div>)}</div></details>}
 {credit&&<details><summary>{tr("Et si le taux change ?","Si taux i sanz ?")}</summary><div className="bkp-credit-compare">{rateScenarios.map(a=><div key={a.annualRate}><strong>{a.annualRate.toLocaleString("fr-FR")} %</strong><span>{money(a.monthlyTotal)} / {tr("mois","mwa")}</span><small>{tr("Coût :","Coût :")} {money(a.creditCost)}</small></div>)}</div><p>{tr("Taux hypothétiques autour de votre saisie, pas des offres bancaires.","Taux hypothétiques otour sak ou la renseigne, pa offres bancaires.")}</p></details>}
 <h4>{tr("Puis-je supporter cette mensualité ?","Mi pé supporte sa mensualité-la ?")}</h4>
 <p>{tr("Confirmez votre budget mensuel complet. Ne comptez pas deux fois les mêmes charges ou crédits. Un champ vide ne signifie pas zéro.","Confirme out bidzé mensuel complet. Compte pa dé fois minm charges ou crédits. In champ vide i veut pa dire zéro.")}</p>
 {Number.isFinite(configuredIncome)&&configuredIncome>0&&<button type="button" onClick={()=>{setForm(v=>({...v,income:String(configuredIncome)}));setConfirmed(false)}}>{tr("Reprendre mon revenu renseigné : ","Repran mon revenu renseigné : ")}{money(configuredIncome)}</button>}
 {suggestions.rows.length>0&&<details><summary>{tr("Mes charges et crédits enregistrés","Mon bann charges ek crédits anrezistré")}</summary><p>{tr("Suggestions à vérifier : les crédits sont repérés par leur intitulé ou catégorie. Aucun montant non reconnu n’est supposé nul.","Suggestions pou vérifié : crédits repéré selon intitulé ou catégorie. Montant pas reconnu lé pa supposé zéro.")}</p><div className="bkp-credit-compare">{suggestions.rows.map((r,i)=><div key={i}><strong>{r.label}</strong><span>{r.amount===null?tr("À vérifier","Pou vérifié"):money(r.amount)}</span><small>{r.credit?tr("Crédit possible","Crédit possible"):tr("Autre charge","Lezot charge")}</small></div>)}</div>
 {suggestions.fixedEstimate!==null&&<button type="button" onClick={()=>{setForm(v=>({...v,fixed:String(suggestions.fixedEstimate)}));setConfirmed(false)}}>{tr("Reprendre les autres charges estimées : ","Repran lezot charges estimées : ")}{money(suggestions.fixedEstimate)}</button>}
 {suggestions.creditEstimate!==null&&<button type="button" onClick={()=>{setForm(v=>({...v,existingCredit:String(suggestions.creditEstimate)}));setConfirmed(false)}}>{tr("Reprendre les crédits repérés : ","Repran crédits repérés : ")}{money(suggestions.creditEstimate)}</button>}
 </details>}
 {Number.isFinite(suggestions.observedExpenses)&&<p>{tr("Dépenses enregistrées sur la période précédente : ","Dépans anrezistré su période précédente : ")}{money(suggestions.observedExpenses)}. {tr("Ce relevé peut inclure des charges et crédits déjà comptés ; ne le reportez pas automatiquement.","Sa relevé pé inclut charges ek crédits déjà comptés ; reporte pa automatiquement.")}</p>}
 <div className="bkp-credit-fields">
 {field("income","Revenus nets mensuels (€)","Revenus nets par mwa (€)")}
 {field("fixed","Charges fixes hors crédits (€)","Charges fixes hors crédits (€)")}
 {field("essentials","Autres dépenses mensuelles (€)","Lezot dépans par mwa (€)")}
 {field("existingCredit","Crédits existants (€ / mois)","Crédits existants (€ / mwa)")}
 {field("reserve","Réserve mensuelle pour imprévus (€)","Réserve imprévus par mwa (€)")}
 {field("extraMonthlyCost","Coûts supplémentaires liés au projet (€ / mois)","Coûts supplémentaires projet (€ / mwa)")}
 {field("stressPercent","Baisse de revenus simulée (%)","Baisse revenus simulée (%)")}
 </div>
 <label className="bkp-credit-confirm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{tr("J’ai vérifié que ces montants représentent mon budget mensuel complet.","Mi la vérifié que bann montants i représente mon bidzé mensuel complet.")}</label>
 {confirmed&&!capacity&&<p role="status">{tr("Complétez tous les champs et vérifiez les valeurs.","Complète tout champs ek vérifie valeurs.")}</p>}
 {capacity&&<article className="bkp-credit-result">
 {line("Marge avant le projet","Marge avan projet",capacity.margin)}
 {line("Capacité théorique maximale après coûts du projet","Capacité théorique max après coûts projet",capacity.theoreticalCapacity)}
 {line("Marge après le crédit et le projet","Marge apré crédit ek projet",capacity.after)}
 {line("Marge après baisse de revenus simulée","Marge apré baisse revenus simulée",capacity.stress)}
 <div className="bkp-credit-line"><span>{tr("Part des revenus consacrée aux crédits","Part revenus pou crédits")}</span><strong>{capacity.creditRatio.toLocaleString("fr-FR")} %</strong></div>
 {safeRate&&<div className="bkp-credit-result"><h4>{tr("Taux maximal compatible avec votre scénario prudent","Taux maximal compatible ek out scénario prudent")}</h4>{line("Mensualité maximale après baisse simulée","Mensualité max après baisse simulée",safeRate.ceiling)}<p>{safeRate.maxRate===null?tr("Même à 0 %, ce montant et cette durée ne rentrent pas dans la marge prudente.","Minm à 0 %, montant ek durée i rentre pa dann marge prudente."):safeRate.aboveModelRange?tr("Le plafond dépasse la plage de simulation : comparez uniquement les offres réelles.","Plafond i dépasse plage simulation : compare zis offres réelles."):tr("Taux nominal maximal théorique : ","Taux nominal maximal théorique : ")+safeRate.maxRate.toLocaleString("fr-FR")+" %"}</p><p>{tr("Ce plafond n’est ni un taux de marché ni un taux que la banque vous accordera. Il suppose vos dépenses confirmées, l’assurance constante et les frais payés séparément.","Plafond-la lé pa taux marché ni taux banque garanti. Li suppose dépans confirmées, assurance constante ek frais payé séparément.")}</p></div>}
 <p>{capacity.after<0?tr("Ce projet crée un déficit dans votre scénario.","Projet-la i crée déficit dann out scénario."):capacity.stress<0?tr("Votre budget devient déficitaire si vos revenus baissent comme simulé.","Out bidzé i devien déficitaire si revenus i baisse komsa."):tr("La marge reste positive dans ce scénario. Vérifiez aussi les dépenses irrégulières et les imprévus.","Marge i reste positive dann scénario-la. Vérifie osi dépans irrégulières ek imprévus.")}</p>
 <p>{tr("Cette estimation n'est ni un accord de crédit ni une recommandation d'emprunter. Aucun montant n'est enregistré dans votre budget.","Estimation-la lé pa accord crédit ni konsey emprunté. Aucun montant lé anrezistré dann out bidzé.")}</p></article>}
 </section>
}
