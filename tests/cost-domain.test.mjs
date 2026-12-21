import test from 'node:test';
import assert from 'node:assert/strict';
import {buildEvent,budgetAt,expenseAccounts,saveChange,localDay} from '../dist/cost-domain.js';
const accounts=['250','251','252'].map(n=>['Example '+n,n,'Expense · Direct cost / COGS','','','Electricians and Technicians','Entry']);
accounts.push(['Reserved','353','Expense · Operating','','','Yello Contractors','Reserved'],['Example','350','Expense · Operating','','','Yello Contractors','Entry']);
const input={ref:'demo',action:'Add',name:'Test',code:'350',amount:'500',frequency:'Monthly',reason:'Test review',reviewer:'Admin',effective:'2027-01-01'};
const now=new Date('2026-12-19T15:00:00Z');
test('effective dates keep previous versions, including deactivation',()=>{
 const data={accounts,costs:[],costChanges:[]};
 const add=props=>data.costChanges.push(buildEvent(data,{...input,...props},now));
 add({});add({action:'Edit',effective:'2027-02-01',amount:'125',frequency:'Weekly'});
 add({action:'Schedule increase',effective:'2027-07-01',amount:'600'});
 add({action:'Deactivate',effective:'2028-01-01'});
 assert.equal(budgetAt(data,'2026-12-31').length,0);
 assert.equal(budgetAt(data,'2027-01-01')[0].annual,6000);
 assert.equal(budgetAt(data,'2027-06-30')[0].annual,6500);
 assert.equal(budgetAt(data,'2027-07-01')[0].annual,7200);
 assert.equal(budgetAt(data,'2028-01-01').length,0);
 assert.equal(data.costChanges[2].before.annual,6500);
 assert.deepEqual(data.costs,[]);
 assert.equal(localDay(now),'2026-12-20');
});
test('rejects invalid dates, reserved codes, missing approvals and duplicate expenses',()=>{
 const data={accounts,costs:[]};
 for(const changes of [{code:'353'},{code:'350-369'},{amount:'-5'},{amount:'1.002'},{reviewer:''},{reason:'  '},{effective:'2027-02-30'}])
   assert.throws(()=>buildEvent(data,{...input,...changes},now));
 data.costChanges=[buildEvent(data,input,now)];
 assert.throws(()=>buildEvent(data,{...input,ref:'other'},now));
 assert.throws(()=>buildEvent(data,{...input,action:'Edit'},now));
 assert.throws(()=>buildEvent(data,{...input,action:'Schedule increase',effective:'2027-06-01'},now));
 assert.throws(()=>buildEvent(data,{...input,action:'Edit',code:'250',effective:'2027-06-01'},now));
});
test('combined budget uses existing codes and rejects a second included account',()=>{
 const data={accounts,costs:[]};
 assert.equal(expenseAccounts(accounts).some(x=>x.code==='353'),false);
 data.costChanges=[buildEvent(data,{...input,code:'250, 251, 252'},now)];
 assert.throws(()=>buildEvent(data,{...input,ref:'second',name:'More',code:'251'},now),/overlaps/);
});
test('stale browser data never overwrites another change',()=>{
 const data={accounts,costs:[]};
 let value='different';
 globalThis.localStorage={getItem:()=>value,setItem:(k,v)=>value=v};
 const event=buildEvent(data,input,now);
 assert.throws(()=>saveChange(data,null,event));
 assert.equal(value,'different');
 saveChange(data,'different',event);
 assert.deepEqual(JSON.parse(value).costChanges,[event]);
 delete globalThis.localStorage;
});

test('an unlinked imported electrician budget blocks overlapping individual budgets',()=>{
 const row={name:'Electrician Contractors - 8 jobs',ref:'base',head:'Contractors',category:'Direct Cost',annual:100};
 const data={accounts,costs:[row]};
 assert.throws(()=>buildEvent(data,{...input,code:'251'},now),/overlaps/);
 assert.throws(()=>buildEvent(data,{...input,code:'250',ref:'base',action:'Edit'},now));
 const event=buildEvent(data,{...input,code:'250, 251, 252',ref:'base',action:'Edit'},now);
 assert.equal(event.before.annual,100);
 assert.equal(event.after.annual,6000);
 assert.equal(row.annual,100);
});
