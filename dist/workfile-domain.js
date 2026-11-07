import {amount,consumed,day,totals} from './performance-domain.js';
import {monthlyCost} from './domain.js';
export function clientComparison(w,id) {
  const income=w.income.filter(i=>i.dealId===id),costs=w.expenses.filter(e=>e.dealId===id&&e.kind==='Direct');
  const complete=w.deals.find(d=>d.id===id)?.reviewed===true;
  const estimatedIncome=income.length&&income.every(i=>i.estimateTotal!==null)?amount(income.reduce((n,i)=>n+(i.estimateTotal??i.total),0)):null;
  const actualIncome=income.length&&income.every(i=>i.earned)?amount(income.reduce((n,i)=>n+i.total,0)):null;
  const estimatedDirect=(costs.length||complete)&&costs.every(e=>e.estimateTotal!==null&&(e.estimateTotal!==undefined||e.basis==='Estimated'))?amount(costs.reduce((n,e)=>n+(e.estimateTotal??e.total),0)):null;
  const actualDirect=complete&&costs.every(e=>e.basis==='Recorded')?amount(costs.reduce((n,e)=>n+e.total,0)):null;
  const estimated=estimatedIncome===null||estimatedDirect===null?null:amount(estimatedIncome-estimatedDirect);
  const actual=actualIncome===null||actualDirect===null?null:amount(actualIncome-actualDirect);
  return {estimatedIncome,actualIncome,estimatedDirect,actualDirect,estimated,actual,difference:estimated===null||actual===null?null:amount(actual-estimated),complete};
}
export function budgetForWindow(costs,r) {
  let n=0;
  for(let t=day(r.start);t<=day(r.end);t+=86400000){const d=new Date(t),days=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();n+=costs.reduce((s,c)=>s+monthlyCost(c.amount,c.frequency),0)/days;}
  return amount(n);
}
export function costComparison(root,w,r,runningOnly=false) {
  const recurring=new Set(root.runningCosts.map(c=>c.id));
  const costs=w.expenses.filter(e=>e.kind==='Operating'&&(!runningOnly||recurring.has(e.runningCostId)));
  const inScope=costs.filter(e=>e.start<=r.end&&e.end>=r.start);
  const actualRows=inScope.filter(e=>e.basis==='Recorded');
  const actual=actualRows.length?amount(actualRows.reduce((n,e)=>n+consumed(e,r),0)):null;
  const extra=runningOnly?0:inScope.filter(e=>!recurring.has(e.runningCostId)&&e.basis==='Estimated').reduce((n,e)=>n+consumed(e,r),0);
  const estimated=amount(budgetForWindow(root.runningCosts,r)+extra);
  return {estimated,actual,difference:actual===null?null:amount(actual-estimated),rows:costs};
}
export function paymentStatus(w,id) {
  const rows=w.income.filter(i=>i.dealId===id),total=amount(rows.reduce((n,i)=>n+i.total,0));
  const ids=new Set(rows.map(i=>i.id)),received=amount(w.receipts.filter(r=>ids.has(r.incomeId)).reduce((n,r)=>n+r.total,0));
  return {total,received,outstanding:amount(total-received),status:!rows.length?'Not entered':received>=total?'Paid':received>0?'Partially Paid':'Awaiting'};
}
export function periodComparison(root,w,r) {
  const income=w.income.filter(i=>(i.earned||i.due)>=r.start&&(i.earned||i.due)<=r.end);
  const direct=w.expenses.filter(e=>e.kind==='Direct'&&e.start<=r.end&&e.end>=r.start);
  const zeroReviewed=income.length&&income.every(i=>w.deals.find(d=>d.id===i.dealId)?.reviewed);
  const projectedIncome=income.length&&income.every(i=>i.estimateTotal!==null)?amount(income.reduce((n,i)=>n+(i.estimateTotal??i.total),0)):null;
  const projectedDirect=(direct.length||zeroReviewed)&&direct.every(e=>e.estimateTotal!=null||e.basis==='Estimated')?amount(direct.reduce((n,e)=>n+consumed({...e,total:e.estimateTotal??e.total},r),0)):null;
  const overhead=costComparison(root,w,r),recorded=totals(w,r);
  const estimated=projectedIncome===null||projectedDirect===null?null:amount(projectedIncome-projectedDirect-overhead.estimated);
  const actual=income.length&&income.every(i=>i.earned)&&zeroReviewed&&direct.every(e=>e.basis==='Recorded')&&overhead.actual!==null?recorded.net:null;
  return {estimated,actual,difference:estimated===null||actual===null?null:amount(actual-estimated)};
}
export function documentStatus(doc,all,today) {
  if(doc.effective>today)return 'Upcoming';
  if(doc.expiry&&doc.expiry<today)return 'Expired';
  if(doc.kind!=='Price List')return 'Valid';
  const current=all.filter(d=>d.supplierId===doc.supplierId&&d.kind===doc.kind&&d.effective<=today&&(!d.expiry||d.expiry>=today)).sort((a,b)=>b.effective.localeCompare(a.effective)||b.at.localeCompare(a.at)||b.id.localeCompare(a.id));
  return current[0]?.id===doc.id?'Latest valid':'Superseded';
}
