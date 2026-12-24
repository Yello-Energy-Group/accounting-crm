import test from 'node:test';
import assert from 'node:assert/strict';
import {makeEvent,comparison,deadlines,monday} from '../dist/weekly-domain.js';
import {weeklyService} from '../scripts/weekly-service.mjs';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Readable} from 'node:stream';
const plan={standardJobs:8,lines:[
 {id:'a',head:'Direct Electrician Cost',annual:800*52},
 {id:'b',head:'Direct Electrician Extra Cost',annual:160*52},
 {id:'c',head:'Contractor Direct - Technician',annual:500*52},
 {id:'d',head:'Warehouse',annual:300*52},
 {id:'e',head:'Government',name:'Tax Liability',annual:900*52},
 {id:'f',head:'Software',standby:true,annual:300*52}]};
const week='2026-12-14',at=new Date('2026-12-22T02:00Z'),actor='Daniel';
const work={action:'work',week,jobs:10,days:{c:4}};
const payment={action:'submit',ref:'abc',party:'Test',service:'2026-12-20',posted:'2026-12-22',amount:1250,splits:[{line:'a',amount:1000},{line:'b',amount:250}]};
function sequence(){
 const events=[];
 return {add:input=>events.push(makeEvent(plan,events,{actor,...input},at)),report:()=>comparison(plan,events,week)};
}
test('Sydney calendar follows the previous full work week',()=>{
 assert.equal(monday('2026-12-20'),week);
 assert.deepEqual(deadlines(week,'2026-12-21'),{open:'2026-12-21',target:'2026-12-25',due:'2026-12-27',status:'Open'});
 assert.equal(deadlines(week,'2026-12-28').status,'Overdue');
});
test('volume adjusts only installers and technician days including zero',()=>{
 const {add,report}=sequence();
 assert.equal(report().adjusted,null);
 add(work);
 assert.equal(report().standard,2660);assert.equal(report().adjusted,2800);
 add({...work,jobs:0,days:{c:0}});assert.equal(report().adjusted,1200);
});
test('one approval covers both allocations, late entry reopens, reversals retain evidence',()=>{
 const {add,report}=sequence();
 add(payment);add(work);
 assert.equal(report().actual,0);assert.equal(report().pending,1250);
 const close={week,action:'close',confirmed:true};
 assert.throws(()=>add(close));
 assert.throws(()=>add(payment));
 const approve={week,action:'review',target:1,actor:'Vinita',decision:'Approved'};
 add(approve);assert.equal(report().actual,1250);assert.equal(report().groups[1].variance,50);
 assert.throws(()=>add(approve));
 add(close);assert.ok(report().closed);
 add({...payment,ref:'late'});assert.equal(report().closed,null);
 add({...approve,decision:'Reversed',reason:'Duplicate'});assert.equal(report().actual,0);
 add({...approve,target:5,decision:'Rejected',reason:'Wrong job'});assert.equal(report().waiting,0);
});
test('invalid amounts, users, allocations and incomplete activity are blocked',()=>{
 const {add}=sequence();
 for(const input of [{...payment,actor:'other'},{...payment,amount:2},{...payment,splits:[]},{...work,days:{}},{...work,jobs:-1}])assert.throws(()=>add(input));
});
test('review decisions survive restart and conflicting changes are refused',async t=>{
 const base=mkdtempSync(join(tmpdir(),'weekly-tests-'));
 t.after(()=>rmSync(base,{recursive:true,force:true}));
 writeFileSync(join(base,'Weekly budget 2027.json'),JSON.stringify(plan));
 let handler=weeklyService(base);
 async function post(data){
   let code,answer;
   await handler(Readable.from([JSON.stringify(data)]),{writeHead(n){code=n},end(v){answer=JSON.parse(v)}});
   return {code,...answer};
 }
 const info=await post({action:'read'});
 const date=info.events[0].week;
 const input={...payment,actor,posted:date,service:date,version:info.events.length};
 const match=await post(input);assert.equal(match.code,200);
 assert.equal((await post(input)).code,409);
 const result=await post({week:date,action:'review',decision:'Approved',actor:'Vick',target:match.events.at(-1).id,version:match.events.length});
 assert.equal(result.code,200);
 handler=weeklyService(base);
 assert.equal(comparison(plan,(await post({action:'read'})).events,date).actual,1250);
});

test('ATO repayment contributes once to pending and approved cash totals',()=>{
 const {add,report}=sequence();
 add({...payment,splits:[{line:'e',amount:1250}]});
 assert.equal(report().pending,1250);
 assert.equal(report().actual,0);
 add({week,action:'review',target:1,actor:'Vinita',decision:'Approved'});
 assert.equal(report().pending,0);
 assert.equal(report().actual,1250);
 assert.equal(report().tax.actual,1250);
});
