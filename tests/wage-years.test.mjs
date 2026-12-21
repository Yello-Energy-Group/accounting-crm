import test from 'node:test';
import assert from 'node:assert/strict';
import {salaryYears,current,annualInputs} from '../dist/wage-domain.js';
const day='2026-12-20';
const example={joined:'2022-02-10',joining:50000,base:70000,history:[{day:'2027-01-05',salary:80000}],created:'2026-12-01T00:00:00Z',fuel:0};
test('annual planning does not create salary records or count scheduled raises',()=>{
 const rows=salaryYears(example,day);
 assert.deepEqual(rows.map(r=>r.salary),[50000,'','','',70000]);
 assert.deepEqual(rows.slice(1).map(r=>r.estimate),[55000,60000,65000,70000]);
 assert.equal(rows.at(-1).delta,'');
 assert.equal(rows.at(-1).minimum,'');
 assert.equal(current(example,day).base,70000);
 assert.equal(salaryYears(example,'2027-01-05').at(-1).delta,10000);
});
test('verified annual minimums apply before excess in final model year',()=>{
 const floors={2023:51000,2024:52000,2025:53000,2026:54000};
 const rows=salaryYears({...example,floors},day);
 assert.deepEqual(rows.slice(1).map(r=>r.estimateDelta),[1000,1000,1000,17000]);
 assert.equal(rows.at(-1).delta,'');
 assert.equal(rows[1].minimum,1000);
});
test('entered history replaces estimates and compares actual and minimum separately',()=>{
 const annual=annualInputs(example,{year2025:'60000',floor2026:'63000'});
 const last=salaryYears({...example,...annual},day).at(-1);
 assert.equal(last.delta,10000);assert.equal(last.percent,16.67);
 assert.equal(last.minimum,3000);assert.equal(last.minimumPct,5);
 assert.equal(last.estimate,undefined);
 assert.throws(()=>annualInputs(example,{year2024:'-1'}));
 assert.equal(salaryYears({...example,floors:{2026:71000}},day).at(-1).shortfall,1000);
});
