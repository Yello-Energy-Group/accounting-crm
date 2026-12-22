import {test} from 'node:test';
import assert from 'node:assert/strict';
import {budgetAt} from '../dist/cost-domain.js';
import {partition,totals,renderCosts} from '../dist/cost-board.js';
import {resolveRoute} from '../dist/shell-routes.js';
import {accountNo} from '../dist/account-numbers.js';
const costs=[
 {name:'Electrician contractors',ref:'a',head:'Contractors',category:'Direct Cost',annual:5200},
 {name:'Roofer',ref:'b',head:'Contractors',category:'Direct Cost',code:'254',annual:2600,costType:'Fixed'},
 {name:'Monthly fee',ref:'c',head:'Contractors',category:'Operating Cost',costType:'Fixed',annual:120},
 {name:'Pending',ref:'d',head:'Warehouse',costType:'Fixed',annual:null},
 {name:'Purchase',ref:'e',head:'Stock',annual:780}
];
const data={costs,accounts:[]},day='2027-01-01';
test('each budget row has exactly one cost type and no direct labour at zero work',()=>{
 const rows=budgetAt(data,day);
 const split=['fixed','variable','review'].map(v=>partition(rows,v).selected);
 assert.deepEqual(split.map(a=>totals(a).annual),[120,7800,780]);
 assert.equal(totals(split[0]).pending,1);
 assert.equal(totals(split[1]).weekly,150);
 assert.equal(new Set(split.flat().map(r=>r.ref)).size,rows.length);
 assert.equal(costs[1].costType,'Fixed');
 assert.match(renderCosts('fixed','all',data,day,String),/No work/);
});
test('scheduled classification changes move the row once on the effective date',()=>{
 const d={...data,costChanges:[{effective:day,ref:'c',after:{...costs[2],costType:'Variable'},action:'Edit'}]};
 assert.equal(partition(budgetAt(d,'2026-12-31'),'fixed').selected.length,2);
 assert.equal(partition(budgetAt(d,day),'fixed').selected.length,1);
 assert.equal(partition(budgetAt(d,day),'variable').selected.length,3);
});
test('head links survive routing and operating numbers are sequential',()=>{
 for(const path of ['accounts/direct/extras','accounts/operating/software','running/fixed/insurance','running/variable/technicians']){
   assert.equal(resolveRoute('#'+path).detail,path.slice(path.indexOf('/')+1));
 }
 assert.deepEqual(['535','536','550'].map(accountNo),['2701','2702','2716']);
});
test('direct board lists three accounts and counts a shared budget once',()=>{
 const accounts=['A','B','C'].map((v,i)=>[v,String(250+i),'','','','Direct Electrician Cost','Entry']);
 const html=renderCosts('direct','electricians',{costs,accounts},day,String);
 assert.match(html,/1101.*1102.*1103/);
 assert.match(html,/Contractors<\/span><b>3/);
 assert.match(html,/5,200.00/);
 assert.doesNotMatch(html,/15,600.00/);
});
test('imported head references do not link a renamed line by accident',()=>{
 const accounts=[['Software','535','Expense · Operating','','','SOFTWARE','Entry','','','','xy']];
 const item={ref:'xy',name:'Software',head:'Softwares'};
 assert.equal(budgetAt({costs:[item],accounts},day)[0].code,'535');
 assert.equal(budgetAt({costs:[{...item,name:'Other'}],accounts},day)[0].code,undefined);
});
