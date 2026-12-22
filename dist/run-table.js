import {applyRoster,beforeRoster} from './contractor-roster.js';
const relevant=r=>['Warehouse','Bank Fees'].includes(r.head);
const scope=r=>['WAREHOUSE EXPENSE','BANK FEES'].includes(r[5])||r[6]==='Group'&&['WAREHOUSE EXPENSE','BANK FEES'].includes(r[0]);
export function updateExpenseChart(saved,chart){
 const update=chart.runTable;
 if(!update||!saved)return saved;
 const next=chart.accounts.filter(scope);
 const existing=saved.filter(scope);
 if(JSON.stringify(existing)===JSON.stringify(next))return saved;
 for(const row of saved){
   if(scope(row)){
     if(![...update.oldAccounts,...next].some(r=>r[0]===row[0]&&String(r[1])===String(row[1])&&row[5]===r[5]))throw Error('Review existing account '+row[1]+' before importing Run Table.');
   }else if(next.some(r=>String(r[1])===String(row[1])))throw Error('Account number already used: '+row[1]);
 }
 const merged=saved.flatMap(row=>{
   if(!scope(row))return [row];
   if(row[6]!=='Group')return [];
   return next.filter(r=>r[0]===row[0]||r[5]===row[0]);
 });
 if(merged.filter(scope).length!==next.length)throw Error('Review the Warehouse and Bank Fees parent accounts.');
 return merged;
}
export function updateExpenses(data,chart){
 data=applyRoster(data,chart);
 if(chart.chartRevision&&(data.chartRevisionDay!==chart.chartRevision.day||JSON.stringify(data.accountNumbers)!==JSON.stringify(chart.accountNumbers)))data={...data,chartRevisionDay:chart.chartRevision.day,accountNumbers:chart.accountNumbers};
 const update=chart.runTable;
 if(!update||data.runTable?.version===update.version)return data;
 const old=data.costs.filter(relevant);
 const changes=(data.costChanges||[]).filter(e=>relevant(e.after||e.before));
 if(changes.some(e=>e.effective>=update.day))throw Error('Review scheduled Warehouse or Bank Fee edits before importing Run Table.');
 const originalRefs=new Set([...old,...changes.map(e=>e.after||e.before)].map(r=>r.ref));
 if(old.some(r=>![...update.oldCosts,...update.items].some(b=>b.ref===r.ref&&b.name===r.name)))throw Error('Review unfamiliar Warehouse or Bank Fee records before applying Run Table.');
 const already=old.some(r=>update.items.some(b=>b.ref===r.ref));
 return {...data,runTable:{version:update.version,day:update.day,oldCosts:already?update.oldCosts:old,oldChanges:changes},
 costs:[...update.items,...data.costs.filter(r=>!relevant(r))],
 costChanges:(data.costChanges||[]).filter(e=>!originalRefs.has(e.ref))};
}
export function datedExpenses(data,day){
 data=beforeRoster(data,day);
 const update=data.runTable;
 if(!update||day>=update.day)return data;
 return {...data,costs:[...update.oldCosts,...data.costs.filter(r=>!relevant(r))],costChanges:[...(data.costChanges||[]),...update.oldChanges]};
}
