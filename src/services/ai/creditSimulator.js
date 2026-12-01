// Fixed nominal annual rate, constant monthly payments; no lender eligibility claim.
const finite=(n,min,max)=>typeof n==="number"&&Number.isFinite(n)&&n>=min&&n<=max
const round=n=>Math.round((n+Number.EPSILON)*100)/100
export function simulateCredit({principal,annualRate,months,monthlyInsurance=0,upfrontFees=0}={}){
 if(!finite(principal,1,10000000)||!finite(annualRate,0,100)||!Number.isInteger(months)||!finite(months,1,480)||!finite(monthlyInsurance,0,100000)||!finite(upfrontFees,0,1000000))return null
 const r=annualRate/1200
 const payment=r===0?principal/months:principal*r/(-Math.expm1(-months*Math.log1p(r)))
 const interest=payment*months-principal
 return {payment:round(payment),monthlyTotal:round(payment+monthlyInsurance),interest:round(Math.max(0,interest)),insuranceTotal:round(monthlyInsurance*months),upfrontFees,total:round(payment*months+monthlyInsurance*months+upfrontFees),creditCost:round(Math.max(0,interest)+monthlyInsurance*months+upfrontFees)}
}
export function simulateRepaymentCapacity({income,fixed,essentials,existingCredit,reserve,newPayment,stressPercent=10,extraMonthlyCost=0}={}){
 if(![income,fixed,essentials,existingCredit,reserve,newPayment,extraMonthlyCost].every(n=>finite(n,0,1000000))||income<=0||!finite(stressPercent,0,100))return null
 const committed=fixed+essentials+existingCredit+reserve
 const margin=income-committed
 const after=margin-newPayment-extraMonthlyCost
 const stress=income*(1-stressPercent/100)-committed-newPayment-extraMonthlyCost
 return {margin:round(margin),theoreticalCapacity:round(Math.max(0,margin-extraMonthlyCost)),after:round(after),stress:round(stress),creditRatio:round((existingCredit+newPayment)/income*100)}
}

// A budget ceiling, not a predicted lender rate. Round down to avoid exceeding it.
export function calculateAffordableRate({principal,months,monthlyInsurance=0,upfrontFees=0,budget,protectStress=true}={}){
 const capacity=simulateRepaymentCapacity({...budget,newPayment:0})
 const zero=simulateCredit({principal,months,monthlyInsurance,upfrontFees,annualRate:0})
 if(!capacity||!zero)return null
 const ceiling=Math.min(capacity.after,protectStress?capacity.stress:capacity.after)
 const result={ceiling:round(Math.max(0,ceiling)),maxRate:null,zeroRateFits:zero.monthlyTotal<=ceiling}
 if(!result.zeroRateFits)return result
 let lo=0,hi=100
 for(let i=0;i<60;i++){
  const mid=(lo+hi)/2
  if(simulateCredit({principal,months,monthlyInsurance,upfrontFees,annualRate:mid}).monthlyTotal<=ceiling)lo=mid
  else hi=mid
 }
 return {...result,maxRate:Math.floor(lo*100)/100,aboveModelRange:lo>=99.999}
}
export function buildCreditBudgetSuggestions(insights={}){
 const income=insights.budgetInputs?.income
 const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
 const items=insights.dataAvailability?.recurringCharges===true&&Array.isArray(insights.recurringCharges)?insights.recurringCharges:[]
 const rows=items.map(x=>{
  const raw=x.montant??x.amount
  const amount=raw==null||raw===""?NaN:Number(raw)
  const frequency=norm(x.frequency||x.frequence||"")
  const factor=({monthly:1,mensuel:1,mensuelle:1,annual:1/12,yearly:1/12,annuel:1/12,annuelle:1/12,quarterly:1/3,trimestriel:1/3,weekly:52/12,hebdomadaire:52/12})[frequency]
  const label=String(x.nom||x.label||"")
  const category=norm(x.categorie||x.category||x.categoryKey)
  const credit=/^(credit|credits|emprunt|pret|loan)$/.test(category)||/\b(credit|emprunt|pret immobilier|pret auto|pret personnel)\b/.test(norm(label))
  return {label,amount:Number.isFinite(amount)&&amount>=0&&factor?round(amount*factor):null,credit}
 })
 return {income:finite(income,1,1000000)?income:null,rows,creditEstimate:rows.some(r=>r.credit&&r.amount!==null)?round(rows.filter(r=>r.credit&&r.amount!==null).reduce((s,r)=>s+r.amount,0)):null,fixedEstimate:rows.some(r=>!r.credit&&r.amount!==null)?round(rows.filter(r=>!r.credit&&r.amount!==null).reduce((s,r)=>s+r.amount,0)):null,unknownFrequencyCount:rows.filter(r=>r.amount===null).length,observedExpenses:insights.dataAvailability?.transactions===true&&insights.previousMonth?.expenseTransactionsCount>0?insights.previousMonth.expenses:null}
}
