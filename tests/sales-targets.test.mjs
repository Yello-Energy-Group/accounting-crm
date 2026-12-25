import test from 'node:test';
import assert from 'node:assert/strict';
import {annualTargets,targetsFor,withChanges} from '../dist/sales-targets.js';
const base=[{start:'2027-01',groups:[{names:['A','B','C'],orders:10,gp:80000},{names:['D','E','F'],orders:5,gp:50000}]}];
test('monthly groups repeat through the full calendar year',()=>{
 const a=annualTargets(base,2027);
 assert.equal(a.orders,540);
 assert.equal(a.total,4680000);
 assert.deepEqual(a.people.get('D'),{orders:60,gp:600000});
 assert.equal(targetsFor(base,'2028-02').total,390000);
});
test('annual totals retain earlier months after a target change',()=>{
 const next=structuredClone(base[0]);
 next.start='2027-07';next.groups[0].gp=90000;
 const plan=withChanges(base,[next]);
 assert.equal(targetsFor(plan,'2027-06').total,390000);
 assert.equal(annualTargets(plan,2027).total,4860000);
 assert.equal(annualTargets(plan,2028).total,5040000);
});

import {applyIndividual} from '../dist/sales-targets.js';
test('personal monthly targets change only that rep and only from the selected month',()=>{
 const group=base[0].groups[0];
 const personal=applyIndividual(group,new Map([['B',{orders:12,gp:85000}]]));
 const plans=withChanges(base,[{start:'2027-07',groups:[personal,base[0].groups[1]]}]);
 const saved=JSON.parse(JSON.stringify(plans));
 assert.equal(targetsFor(saved,'2027-06').total,390000);
 assert.equal(targetsFor(saved,'2027-07').total,395000);
 assert.equal(targetsFor(saved,'2028-01').orders,47);
 const yr=annualTargets(saved,2027);
 assert.deepEqual(yr.people.get('A'),{orders:120,gp:960000});
 assert.deepEqual(yr.people.get('B'),{orders:132,gp:990000});
 assert.deepEqual(applyIndividual(personal,new Map([['B',group]])),group);
});
test('a personal GP keeps group orders and survives later group changes',()=>{
 const g=applyIndividual(base[0].groups[0],new Map([['C',{orders:10,gp:70000}]]));
 const p=targetsFor([{start:'2027-03',groups:[{...g,orders:11,gp:90000}]}],'2027-04');
 assert.deepEqual(p.rows[2],{name:'C',orders:11,gp:70000});
 assert.equal(p.rows[1].gp,90000);
});
