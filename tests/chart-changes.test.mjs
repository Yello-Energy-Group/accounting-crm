import test from 'node:test';
import assert from 'node:assert/strict';
import {accountNo,numberIndex} from '../dist/account-numbers.js';
import {entryHeads,planEdit,applyEdits,currentChart,saveEdit,readEdits} from '../dist/chart-changes.js';
import {expenseAccounts} from '../dist/cost-domain.js';
import {gstDefault} from '../dist/gst-register.js';
const group=(name,code)=>[name,code,'Expense · Direct cost / COGS','','','','Group'];
const base=[group('DIRECT COST','200-349'),group('Direct Electrician Cost','250-252'),group('Direct Electrician Extra Cost','257-259'),['Suppliers','201','Expense · Direct cost / COGS','','','DIRECT COST','Entry'],group('SOFTWARE','535-569')];
const input={reviewer:'Admin',reason:'Review',action:'Add',head:'250-252',name:'Example'};
test('headings and the supplier parent cannot become editing targets',()=>{
 for(const id of ['200-349','250-252','201'])for(const action of ['Delete','Edit']){
   assert.throws(()=>planEdit(base,{...input,action,id,head:id==='201'?'suppliers':id}));
 }
 assert.equal(entryHeads(base).length,4);
 assert.throws(()=>planEdit(base,{...input,head:'expenses'}));
 assert.throws(()=>planEdit(base,{...input,reviewer:'User'}));
});
test('paired contractor entries restore under the same codes and numbers are never reused',()=>{
 const add=planEdit(base,input);
 const active=applyEdits(base,[add]);
 const [first,second]=add.changes.map(c=>c.key);
 assert.deepEqual([accountNo(first),accountNo(second)],['1104','1204']);
 assert.equal(numberIndex(active)['1104'],first);
 const remove=planEdit(active,{...input,action:'Delete',id:first});
 const deleted=applyEdits(base,[add,remove]);
 assert.equal(deleted.filter(r=>r[6]==='Archived').length,2);
 assert.equal(currentChart(base,JSON.stringify([add,remove])).length,base.length);
 assert.equal(accountNo(planEdit(deleted,{...input,name:'Another'}).changes[0].key),'1105');
 const restore=planEdit(deleted,{...input,action:'Restore',head:'257-259',id:second});
 const live=currentChart(base,JSON.stringify([add,remove,restore]));
 assert.equal(live.length,base.length+2);
 assert.throws(()=>planEdit(live,input));
 assert.equal(base.length,5);
});
test('renaming keeps prior GST decisions and a stale browser cannot overwrite a change',()=>{
 const original=globalThis.window;
 let raw=null;
 globalThis.window={localStorage:{getItem:()=>raw,setItem:(k,v)=>{raw=v}}};
 try{
   const add=planEdit(base,{...input,head:'535-569',type:'Fixed'});
   const rows=saveEdit(base,null,add);
   const id=add.changes[0].key;
   assert.throws(()=>saveEdit(base,null,add),/another tab/);
   const change=planEdit(rows,{...input,head:'535-569',action:'Edit',id,name:'Updated'});
   saveEdit(base,readEdits(),change);
   const item=currentChart(base).find(r=>r[1]===id);
   assert.equal(item[0],'Updated');
   assert.equal(gstDefault(item,[{code:id,account:'Example',value:'extra'}]),'extra');
   assert.equal(expenseAccounts(base).find(r=>r.code===id).name,'Updated');
 }finally{if(original===undefined)delete globalThis.window;else globalThis.window=original}
});
