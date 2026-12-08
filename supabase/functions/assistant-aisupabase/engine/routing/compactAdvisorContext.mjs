// Serialize bounded, relevant facts rather than duplicating complete purchase summaries.
// Never truncate the current question or an official document in mid-sentence.
const take=(v,n)=>Array.isArray(v)?v.slice(0,n):[]
const pick=(obj,keys)=>Object.fromEntries(keys.filter(k=>obj&&Object.hasOwn(obj,k)).map(k=>[k,obj[k]]))
export function compactShoppingFacts(s){
  if(!s||typeof s!=="object")return null
  const tr=s.trends||{},ap=s.actionPlan||{}
  const drivers=tr.drivers||ap.drivers
  const compactDrivers=drivers?{...drivers,contributions:take(drivers.contributions,3),topContributions:take(drivers.topContributions,3)}:null
  // The action plan and trends contain the same price changes and driver data.
  // Keep the plan's goal, constraints, checklist and progress; trends carry evidence.
  return {...pick(s,["available","start","end","truncated","observedVisits","distinctProducts"]),
    products:take(s.products,6),recentProducts:take(s.recentProducts,6),latestPurchases:take(s.latestPurchases,5),
    priorityProducts:take(s.priorityProducts,3),adviceFamilies:take(s.adviceFamilies,6).map(f=>pick(f,["key","label","observedSpend","purchaseDays","purchaseVisits","recent30Spend","recent30PurchaseDays","examples"])),
    trends:{comparison:tr.comparison,priceChanges:take(tr.priceChanges,4),replenishment:take(tr.replenishment,4),drivers:compactDrivers},
    actionPlan:pick(ap,["available","goal","preferences","checklist","progress"])
  }
}
// Preserve small recurring payments as well as large ones. The cap is explicit;
// internal IDs are omitted and no unknown frequency is treated as monthly.
export function compactRecurringChargeContext(b={}){
  if(!Array.isArray(b.recurringCharges))return {recurringCharges:null,recurringChargeCoverage:b.recurringChargeCoverage||null}
  const all=b.recurringCharges,cap=24,prior=b.recurringChargeCoverage||{}
  const count=Math.max(all.length,Number.isInteger(prior.totalCount)?prior.totalCount:0)
  const rows=all.slice(0,cap).map(r=>({
    label:String(r?.label||"Charge fixe").slice(0,100),
    category:String(r?.category||"").slice(0,50),
    amount:typeof r?.amount==="number"&&Number.isFinite(r.amount)?r.amount:null,
    frequency:String(r?.frequency||"").slice(0,20),
    monthlyAmount:typeof r?.monthlyAmount==="number"&&Number.isFinite(r.monthlyAmount)?r.monthlyAmount:null
  }))
  const groups=new Map()
  for(const r of all){
    const cat=String(r?.category||"divers").slice(0,50)
    const group=groups.get(cat)||{category:cat,count:0,monthlyAmount:0,unknownMonthlyCount:0}
    group.count++
    if(typeof r?.monthlyAmount==="number"&&Number.isFinite(r.monthlyAmount))group.monthlyAmount+=r.monthlyAmount
    else group.unknownMonthlyCount++
    groups.set(cat,group)
  }
  const totals=[...groups.values()].map(g=>({...g,monthlyAmount:Math.round(g.monthlyAmount*100)/100}))
  return {recurringCharges:rows,recurringChargeCoverage:{totalCount:count,listedCount:rows.length,complete:count===rows.length,categoryTotals:count>all.length&&Array.isArray(prior.categoryTotals)?prior.categoryTotals.slice(0,24):totals.slice(0,24)}}
}

export function compactBudgetContext(b){
  if(!b||typeof b!=="object")return {}
  return {...pick(b,["period","income","expenses","remainingAfterFixedExpenses","currentAvailableMargin","dataCompleteness","grocery","periodComparison","planning"]),
    spendingByCategory:take(b.spendingByCategory,6),...compactRecurringChargeContext(b),budgetTargets:take(b.budgetTargets,5),unusualExpenses:take(b.unusualExpenses,3),
    shoppingHabits:compactShoppingFacts(b.shoppingHabits)}
}
export function compactAdvisorLocalContext(local){
  if(!local||typeof local!=="object")return {}
  const financial=local.financial
  return {...local,financial:financial?{...pick(financial,["intent","dataUsed"]),budgetAdvisorContext:compactBudgetContext(financial.budgetAdvisorContext)}:null}
}
