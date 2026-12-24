import test from 'node:test';
import assert from 'node:assert/strict';
import {cents,per,splitCosts,groupRows} from '../dist/running-totals.js';
import {budgetAt} from '../dist/cost-domain.js';

test('Calculate each period after aggregating annual cents',()=>{
 const rows=[{annual:1},{annual:1},{annual:1},{annual:null}];
 assert.equal(per(cents(rows),'Weekly'),0.06);
 assert.equal(per(cents(rows),'Monthly'),0.25);
 assert.equal(per(cents(rows),'Fortnightly'),0.12);
 assert.equal(per(cents(rows),'Annual'),3);
 assert.equal(per(cents([{annual:0.15},{annual:0.11}]),'Weekly'),0.01);
});
test('Separate standby and tax, preserve pending rows and independent heads',()=>{
 const rows=[{sourceHead:'Base',annual:520},{sourceHead:'Extras',annual:260},{sourceHead:'Base',annual:null},{separate:true,annual:100},{status:'Standby Mode',annual:400}];
 const {costs,standby,separate}=splitCosts(rows);
 assert.deepEqual(groupRows(costs).map(([head,items])=>[head,items.length]),[['Base',2],['Extras',1]]);
 assert.equal(cents(costs),78000);
 assert.equal(cents(standby),40000);
 assert.equal(cents(separate),10000);
});
test('Version boundary respects dated edits and keeps the previous register',()=>{
 const data={costs:[{ref:'a',annual:100}],runningPlan:{effective:'2027-01-01',items:[{ref:'a',annual:200},{ref:'b',annual:75,status:'Standby Mode'}]},costChanges:[
 {ref:'a',effective:'2027-03-10',action:'Edit',after:{ref:'a',annual:210}},
 {ref:'a',effective:'2027-05-10',action:'Deactivate'}]};
 assert.equal(cents(budgetAt(data,'2026-12-31',[])),10000);
 assert.equal(cents(budgetAt(data,'2027-01-31',[])),20000);
 assert.equal(cents(budgetAt(data,'2027-03-31',[])),21000);
 assert.equal(budgetAt(data,'2027-05-31',[]).length,0);
 assert.equal(budgetAt(data,'2027-05-31',[],true).length,1);
});


import {headDates} from '../dist/running-totals.js';
test('Imported head dates track Sydney approvals, including removals, independently of start dates',()=>{
 const row={head:'Fees',startDate:'2020-01-01'};
 const data={runningPlan:{effective:'2027-01-01',importedOn:'2026-12-22',items:[row]},costChanges:[
 {before:row,action:'Deactivate',effective:'2027-02-01',approved:'2027-02-01T18:00:00Z'}]};
 assert.deepEqual(headDates(data,[row],'2027-01-31').get('Fees'),{created:'2026-12-22',updated:'2026-12-22'});
 assert.equal(headDates(data,[row],'2027-02-28').get('Fees').updated,'2027-02-02');
 assert.equal(headDates(data,[row],'2026-12-31').get('Fees').created,'');
});

import {buildEvent} from '../dist/cost-domain.js';
test('Unlinked budget changes preserve standby and cannot create a posting or rename the entry',()=>{
 const item={ref:'test',head:'Loans',sourceHead:'Loans',sourceCell:'K1',status:'Standby Mode',name:'Example',annual:150,costType:'Fixed',category:'Operating Cost'};
 const data={accounts:[],costs:[],runningPlan:{effective:'2027-01-01',items:[item]}};
 const input={action:'Edit',ref:item.ref,name:item.name,effective:'2027-01-01',costType:'Fixed',frequency:'Yearly',amount:'160',reviewer:'Admin',reason:'Test',code:'budget-only'};
 const event=buildEvent(data,input);
 assert.equal(event.after.code,undefined);
 assert.equal(event.after.annual,160);
 assert.equal(event.after.status,'Standby Mode');
 assert.equal(budgetAt({...data,costChanges:[event]},'2027-02-01',[]).length,0);
 assert.throws(()=>buildEvent(data,{...input,name:'Different'}));
 assert.throws(()=>buildEvent(data,{...input,action:'Add',ref:'other'}));
});
