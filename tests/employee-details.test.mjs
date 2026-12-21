import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyEmployeeDetails,parseRow,importRows} from '../dist/wage-domain.js';

const line='Example|60000|0|2020-01-01|50000|||12|||YEG-0101|Sales Consultant|Full-time';
test('enrich legacy rows without changing salary history, current changes or dates',()=>{
 const source=importRows(line);
 const older={name:'Example',joined:'2020-01-01',base:67000,history:[{salary:70000,day:'2025-10-12'}],updated:'2026-10-10'};
 const [row]=applyEmployeeDetails([older],source);
 assert.equal(row.employeeId,'YEG-0101');
 assert.equal(row.position,'Sales Consultant');
 assert.equal(row.employment,'Full-time');
 for(const key of Object.keys(older))assert.deepEqual(row[key],older[key]);
 const changed={...row,name:'Renamed',position:'Team lead',grade:'Pending'};
 assert.deepEqual(applyEmployeeDetails([changed],source),[changed]);
});
test('duplicate IDs rejected and different joining dates do not inherit roles',()=>{
 const source=importRows(line);
 assert.throws(()=>importRows(line+'\n'+line.replace('Example','Second')));
 const [other]=applyEmployeeDetails([{name:'Example',joined:'2021-01-01'}],source);
 assert.notEqual(other.employeeId,source[0].employeeId);
 assert.equal(other.employment,'Pending');
 assert.equal(other.position,'');
 assert.throws(()=>parseRow({...source[0],employment:'invalid'}));
 assert.equal(parseRow({...source[0],employeeId:'changed'}).employeeId,undefined);
});
test('account numbers replace temporary IDs without changing local pay or identity',()=>{
 const source=importRows(line+'|381');
 const prior={...importRows(line)[0],name:'Renamed',base:67100,grade:'Level 2'};
 const [r]=applyEmployeeDetails([prior],source);
 assert.equal(r.employeeId,'YEGEMP0381');
 assert.equal(r.legacyId,prior.employeeId);
 assert.equal(r.wageAccount,'381');
 assert.equal(r.base,67100);
 assert.equal(r.grade,'Level 2');
 assert.equal(r.name,'Renamed');
 assert.deepEqual(applyEmployeeDetails([r],source),[r]);
 assert.throws(()=>importRows(line+'|38A'));
});

test('company benefits enrich existing profiles once without changing salary or fuel reimbursement',()=>{
 const [prior]=importRows(line+'|381');
 delete prior.companyCar;delete prior.companyFuel;delete prior.companyPhone;
 const source=importRows(line+'|381|Taken home|Company paid|Provided');
 const [updated]=applyEmployeeDetails([prior],source);
 assert.equal(updated.companyCar,'Taken home');
 assert.equal(updated.companyFuel,'Company paid');
 assert.equal(updated.companyPhone,'Provided');
 assert.equal(updated.fuel,prior.fuel);
 assert.equal(updated.base,prior.base);
 assert.equal(applyEmployeeDetails([{...updated,companyPhone:'No'}],source)[0].companyPhone,'No');
});

test('dated fuel entry applies once without overwriting later edits',()=>{
 const [old]=importRows(line+'|381');
 const source=[{...old,fuel:2500,fuelDate:'2027-01-05',fuelUpdate:true}];
 const [next]=applyEmployeeDetails([{...old,fuel:0,fuelDate:''}],source);
 assert.equal(next.fuel,2500);
 assert.equal(next.fuelDate,'2027-01-05');
 assert.equal(next.base,old.base);
 assert.equal(applyEmployeeDetails([{...next,fuel:0,fuelDate:''}],source)[0].fuel,0);
 assert.equal(applyEmployeeDetails([{...old,fuel:2000}],source)[0].fuel,2000);
});
