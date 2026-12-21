import test from 'node:test';
import assert from 'node:assert/strict';
import {payPeriods,residentTax,current,addRaise,importRows,amounts} from '../dist/wage-domain.js';
const sample=()=>importRows('Example|60000|5000|2024-01-01|50000|80000|2027-01-01|12')[0];
test('resident annual tax with offset and Medicare',()=>{
 assert.equal(residentTax(60000,'2026-12-31'),9620);
 assert.equal(residentTax(80000,'2027-01-01'),16120);
 assert.equal(residentTax(80000,'2027-07-01'),15852);
 assert.equal(residentTax(18000,'2027-01-01'),0);
});
test('reimbursements are separate and future increases roll forward once',()=>{
 const r=sample();
 const now=current(r,'2026-12-31');
 assert.equal(now.difference,10000);assert.equal(now.growth,20);
 assert.equal(now.tax,9285);assert.equal(now.net,55715);
 assert.equal(amounts(now).total,72200);
 r.history=addRaise(r,'2028-01-01','84000');
 assert.equal(current(r,'2027-01-01').base,80000);
 assert.equal(current(r,'2028-01-01').base,84000);
 assert.equal(current(r,'2028-01-01').growth,68);
 assert.throws(()=>addRaise(r,'2028-01-01','92000'));
 assert.throws(()=>addRaise(r,'2029-01-01','80000'));
 assert.throws(()=>addRaise(r,'2029-02-30','92000'));
});

test('weekly withholding and annual assessment match the supplied 2026-27 example',()=>{
 const r=current({...sample(),base:70000,history:[],fuel:0},'2026-12-20');
 assert.deepEqual([r.taxable,r.incomeTax,r.medicare,r.tax,r.refund],[69000,11220,1380,12600,348]);
 assert.deepEqual(payPeriods(r).map(p=>[p.tax,p.pay,p.superPay]),[
   [249,1097.15,161.54],[498,2194.31,323.08],[1079,4754.33,700],[12600,57400,8400]]);
});
