import test from 'node:test';
import assert from 'node:assert/strict';
import {workbook,command,dealProfit,balance,totals,consumed,range,coverage} from '../dist/performance-domain.js';
const now='2026-11-05T00:00:00Z';
const apply=(w,type,p,id=type)=>command(w,type,p,id,now);
const fresh=()=>apply(workbook({}),'deal',{client:'Client A',ref:'SALE-1'},'d');
const income=(w,source,total,id=source)=>apply(w,'income',{dealId:'d',source,ref:id,payer:'Client A',total,due:'2026-11-10',earned:'2026-11-05'},id);
const expense=(w,p,id='e')=>apply(w,'expense',{ref:id,kind:'Operating',head:'Insurance',basis:'Recorded',frequency:'Annual / prepaid',total:3650,paid:3650,paidDate:'2026-01-01',start:'2026-01-01',end:'2026-12-31',...p},id);
test('three income sources feed client GP; the five direct heads stay separate',()=>{
  let w=income(income(income(fresh(),'OFP',6000),'STC',2000),'Extras',500);
  ['Supplier','Wages','Comms','Electrician','Material'].forEach((head,n)=>{w=expense(w,{kind:'Direct',dealId:'d',head,total:(n+1)*100,paid:0},head);});
  const p=dealProfit(w,w.deals[0]);assert.equal(p.income,8500);assert.equal(p.direct,1500);assert.equal(p.gp,7000);assert.equal(p.costs.Material,500);assert.equal(p.reviewed,false);
});
test('partial receipts reduce the same balance, never add revenue; duplicate/over receipts rejected atomically',()=>{
  let w=income(fresh(),'OFP',1000);w=apply(w,'receipt',{incomeId:'OFP',ref:'R1',total:400,date:'2026-11-06'},'r');
  assert.equal(balance(w,w.income[0]),600);assert.equal(totals(w,range('2026-11-05','month')).earned,1000);
  assert.throws(()=>apply(w,'receipt',{incomeId:'OFP',ref:'R1',total:100,date:'2026-11-06'}),/already/);
  assert.throws(()=>apply(w,'receipt',{incomeId:'OFP',ref:'R2',total:601,date:'2026-11-06'}),/outstanding/);assert.equal(w.receipts.length,1);
});
test('annual prepaid consumption follows coverage, not payment date',()=>{
  const w=expense(fresh(),{}),e=w.expenses[0];
  assert.equal(consumed(e,range('2026-11-05','week')),70);assert.equal(consumed(e,range('2026-11-05','month')),300);
  assert.equal(consumed(e,range('2026-11-05','year')),3650);assert.equal(consumed(e,{start:'2027-01-01',end:'2027-12-31'}),0);
});
test('adjacent allocations conserve cents over a leap year and crossing year end',()=>{
  const e={total:100,start:'2027-12-20',end:'2028-02-20'};
  const values=[{start:'2027-12-01',end:'2027-12-31'},{start:'2028-01-01',end:'2028-01-31'},{start:'2028-02-01',end:'2028-02-29'}].map(r=>consumed(e,r));
  assert.equal(Math.round(values.reduce((a,b)=>a+b,0)*100),10000);
});
test('Final Margin excludes owner equity, unearned income and estimated costs',()=>{
  let w=income(fresh(),'OFP',1000);w=income(w,'STC',300);w.income.find(i=>i.source==='STC').earned='';
  w=expense(w,{kind:'Direct',dealId:'d',head:'Supplier',total:400,start:'2026-11-05',end:'2026-11-05',paid:0},'direct');
  w=expense(w,{total:300,start:'2026-11-01',end:'2026-11-30',paid:0},'operating');
  w=expense(w,{basis:'Estimated',total:9000,paid:0},'estimate');
  w=apply(w,'equity',{owner:'Owner',kind:'Contribution',total:10000,ref:'CAP-1',date:'2026-11-05'});
  const t=totals(w,range('2026-11-05','month'));assert.equal(t.earned,1000);assert.equal(t.direct,400);assert.equal(t.operating,300);assert.equal(t.net,300);
});
test('weekly expense edits replace totals rather than duplicating and invalidate deal review',()=>{
  let w=expense(income(fresh(),'OFP',1000),{kind:'Direct',dealId:'d',head:'Wages',total:100,paid:0});
  w=apply(w,'review',{dealId:'d'});assert.equal(w.deals[0].reviewed,true);
  w=apply(w,'updateExpense',{recordId:'e',total:200});assert.equal(w.expenses.length,1);assert.equal(dealProfit(w,w.deals[0]).gp,800);assert.equal(w.deals[0].reviewed,false);
});
test('income revisions preserve receipts and cannot lower income below collected amounts',()=>{
  let w=income(fresh(),'OFP',1000);w=apply(w,'receipt',{incomeId:'OFP',ref:'R1',total:400,date:'2026-11-06'});
  assert.throws(()=>apply(w,'updateIncome',{recordId:'OFP',total:399}),/below receipts/);
  w=apply(w,'updateIncome',{recordId:'OFP',total:1100});assert.equal(w.income.length,1);assert.equal(balance(w,w.income[0]),700);
});
test('expense validation rejects invalid coverage and duplicate references',()=>{
  const w=expense(fresh(),{});assert.throws(()=>expense(w,{}),/already/);
  assert.throws(()=>expense(fresh(),{start:'2026-02-30'}),/valid date/);
  assert.throws(()=>expense(fresh(),{end:'2025-01-01'}),/Coverage/);
  assert.equal(coverage('2026-11-01','Fortnightly'),'2026-11-14');assert.equal(coverage('2026-11-01','Monthly'),'2026-11-30');
});

