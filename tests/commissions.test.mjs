import test from 'node:test';
import assert from 'node:assert/strict';
import {registryMonths,coverage,approvalDate,approveMonth,approvedMonth,defaults,eligible,rateAt,monthPlan,changePlan,estimates,estimateCommission} from '../dist/commissions.js';

test('monthly exclusions apply per rep even at target, with Rep6 exempt and Owner target only',()=>{
  for(const name of ['Rep0','Rep2','Rep1']){
    assert.deepEqual([0,1,2,3,5,10].map(n=>eligible(n,name)),[0,0,0,1,3,8]);
  }
  for(const name of ['Rep4']){
    assert.deepEqual([0,1,2,5].map(n=>eligible(n,name,defaults(1))),[0,1,2,5]);
  }
});
test('commission rates follow the selected rep and effective month',()=>{
  const rates=[{name:'Rep3',month:'2027-04',base:4},{name:'Rep3',month:'2027-01',base:3}];
  assert.equal(rateAt(rates,'Rep3','2027-03').base,3);
  assert.equal(rateAt(rates,'Rep3','2027-04').base,4);
  assert.equal(rateAt(rates,'Owner','2027-04').base,undefined);
});

const base=[{commissionRules:{'Rep3':{tier:2,cutsByTarget:{5:1,10:2}},'Rep4':{tier:1},Owner:{tier:3}},start:'2027-01',groups:[{names:['Rep0','Rep2','Rep1'],orders:10,gp:80000},{names:['Rep3','Rep4','Owner'],orders:5,gp:50000}]}];
const data={edits:[],events:[],legacy:[]};
test('all months balance with 33 commissionable sales and Owner excluded',()=>{
  for(let i=1;i<=12;i++){
    const p=monthPlan(base,data,'2027-'+String(i).padStart(2,'0'));
    assert.deepEqual([p.orders,p.gp,p.count],[45,390000,33]);
    assert.deepEqual(p.reps.map(r=>r.count),[8,8,8,4,5,0]);
    for(let k=0;k<3;k++)assert.deepEqual(p.reps.map(r=>estimates(r,k,14000)),[[448000,560000],[448000,560000],[448000,560000],[112000,168000],[560000,560000],[0,0]]);
  }
});
test('edits retain previous months and same-month revisions, with independent company goals',()=>{
  const rule={tier:2,cuts:2,lag:2,rates:[[1,2],[2,3],[3,4]]};
  const event={name:'New rep',month:'2027-04',after:{orders:4,gp:25000},rule};
  let d=changePlan(base,data,event);
  d=changePlan(base,d,{...event,before:event.after,after:{orders:6,gp:26000},rule:{...rule,cuts:1}});
  d=changePlan(base,d,{name:'Company',month:'2027-05',company:{orders:55,gp:420000}});
  assert.equal(monthPlan(base,d,'2027-03').orders,45);
  assert.equal(monthPlan(base,d,'2027-04').goal.orders,45);
  const p=monthPlan(base,d,'2027-05');
  assert.deepEqual([p.orders,p.count,p.gp,p.goal.orders],[51,38,416000,55]);
  assert.deepEqual(estimates(p.reps.at(-1),2,10000),[150000,200000]);
});
test('base and higher estimates are alternatives and missing rates are not zero',()=>{
  assert.equal(estimateCommission(8,14000,3),336000);
  assert.equal(estimateCommission(8,14000,5),560000);
  assert.equal(estimateCommission(8,14000,null),null);
  assert.equal(estimateCommission(8,null,5),null);
  assert.equal(estimateCommission(0,14000,5),0);
});
test('tier rates automatically apply to every product',()=>{
  for(const [id,rate] of [[0,[4,5]],[1,[8,8]],[2,[2,3]],[3,[0,0]]])
    assert.deepEqual(defaults(id).rates,[rate,rate,rate]);
});
test('month-specific targets and custom brackets expire together at year end',()=>{
  const event={name:'Rep3',month:'2027-12',once:true,before:{orders:5,gp:50000},after:{orders:7,gp:64000},rule:{...defaults(2),bracket:'Seasonal',rates:[[3,6],[4,6],[5,7]]}};
  const updated=changePlan(base,data,event);
  const revised=changePlan(base,updated,{name:'Company',month:'2027-12',once:true,company:{orders:47,gp:404000}});
  for(const m of ['2027-11','2027-12','2028-01']){
    const plan=monthPlan(base,revised,m),special=m==='2027-12';
    assert.equal(plan.orders,special?47:45);
    assert.equal(plan.goal.orders,plan.orders);
    assert.equal(plan.goal.gp,plan.gp);
    assert.deepEqual(plan.reps.find(r=>r.name===event.name).rates[2],special?[5,7]:[2,3]);
  }
});
test('a one month allocation preserves an existing scheduled target',()=>{
  const later=changePlan(base,data,{month:'2027-03',name:'Rep0',before:{orders:10,gp:80000},after:{orders:14,gp:90000}});
  const updated=changePlan(base,later,{month:'2027-02',name:'Rep0',once:true,before:{orders:10,gp:80000},after:{orders:9,gp:74000}});
  assert.deepEqual(['01','02','03','04'].map(m=>monthPlan(base,updated,'2027-'+m).orders),[45,44,49,49]);
});
test('Rep7’s cuts follow the assigned monthly target independently of rate changes',()=>{
  const d=changePlan(base,data,{name:'Rep3',month:'2027-04',once:true,before:{orders:5,gp:50000},after:{orders:10,gp:50000}});
  for(const [month,orders,cuts,count] of [['03',5,1,4],['04',10,2,8],['05',5,1,4]]){
    const sam=monthPlan(base,d,'2027-'+month).reps.find(r=>r.name==='Rep3');
    assert.deepEqual([sam.orders,sam.cuts,sam.count],[orders,cuts,count]);
  }
});
test('month-end approvals stay local to the reviewed month and plan',()=>{
  const p=monthPlan(base,data,'2027-01');
  assert.equal(approvalDate('2028-02'),'2028-02-29');
  assert.throws(()=>approveMonth(data,p,'2027-01-30'));
  const saved=approveMonth(data,p,'2027-01-31');
  assert.ok(approvedMonth(JSON.parse(JSON.stringify(saved)),p));
  assert.equal(approvedMonth(saved,monthPlan(base,saved,'2027-02')),null);
  const changed=changePlan(base,saved,{name:'Company',month:p.month,company:{orders:55,gp:430000}});
  assert.equal(approvedMonth(changed,monthPlan(base,changed,p.month)),null);
});
test('full budget includes ATO and distinguishes forecasts from actuals',()=>{
  const rows=[{annual:3123812.91},{annual:77904.84,name:'Tax Liability'},{annual:null}];
  const plan={goal:{gp:390000}};
  const v=coverage(plan,rows);
  assert.deepEqual([v.budget,v.forecast,v.missing,v.result],[26680981,12319019,1,null]);
  assert.equal(coverage(plan,rows,{gp:20000,cost:25000}).result,-5000);
  assert.equal(coverage(plan,rows,{gp:0,cost:0}).result,0);
});
test('only approved months appear, and cost changes require approval again',()=>{
  const plans=['01','02','03'].map(m=>monthPlan(base,data,'2027-'+m));
  const saved=approveMonth(data,plans[0],'2027-01-31');
  assert.deepEqual(registryMonths(saved,plans),[plans[0]]);
  const changed={...saved,events:[{month:'2027-01',costInput:{estimate:100,cost:null}}]};
  assert.deepEqual(registryMonths(changed,plans),[]);
  assert.equal(coverage(plans[0],[],null,{estimate:100}).forecast,38999900);
  assert.equal(coverage(plans[0],[{annual:120}],null,{cost:0}).forecast,39000000);
  assert.equal(coverage(plans[0],[],{gp:1,cost:23},{estimate:100}).result,-22);
});
test('multiple allocations stay in the selected month and do not alter brackets',()=>{
  let d=data;
  for(const [name,before,orders] of [['Rep3',5,10],['Rep0',10,5]]){
    d=changePlan(base,d,{month:'2027-03',name,once:true,before:{orders:before,gp:before===5?50000:80000},after:{orders,gp:67000}});
  }
  const march=monthPlan(base,d,'2027-03');
  assert.equal(march.orders,45);
  assert.equal(march.gp,394000);
  assert.equal(march.reps.find(r=>r.name==='Rep3').cuts,2);
  for(const m of ['2027-02','2027-04'])assert.deepEqual(monthPlan(base,d,m),monthPlan(base,data,m));
});
test('new reps await allocation and cannot be approved without targets',()=>{
  const name='New person',month='2027-02';
  const pending=changePlan(base,data,{name,month,newRep:true,after:{orders:0,gp:0},rule:defaults(1)});
  const plan=monthPlan(base,pending,month);
  assert.deepEqual([plan.orders,plan.gp,plan.reps.length],[45,390000,7]);
  assert.throws(()=>approveMonth(pending,plan,'2027-02-28'),/Allocate/);
  const d=changePlan(base,pending,{name,month,before:{orders:0,gp:0},after:{orders:5,gp:50000}});
  assert.equal(monthPlan(base,d,month).orders,50);
  assert.equal(monthPlan(base,d,'2027-01').orders,45);
  assert.equal(monthPlan(base,d,'2027-03').orders,50);
});
test('rate-only changes preserve sales allocations',()=>{
  const m='2027-01',p=monthPlan(base,data,m);
  const approved=approveMonth(data,p,'2027-01-31');
  const d=changePlan(base,approved,{month:m,name:'Rep0',rule:defaults(1),once:true});
  assert.deepEqual(d.edits,data.edits);
  assert.equal(approvedMonth(d,monthPlan(base,d,m)),null);
  assert.equal(monthPlan(base,d,'2027-02').reps[0].tier,0);
});
