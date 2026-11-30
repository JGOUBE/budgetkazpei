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
