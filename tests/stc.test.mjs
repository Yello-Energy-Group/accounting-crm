import test from 'node:test';
import assert from 'node:assert/strict';
import {solar,battery,estimate} from '../dist/stc-domain.js';
test('Zone boundaries, NT leading zero and full years',()=>{
 assert.deepEqual(solar('2027-01-01','2000','6.6'),{zone:3,rating:1.382,years:4,count:36});
 assert.equal(solar('2026-12-31','0870','10').zone,1);
 assert.equal(solar('2027-01-01','0853','10').zone,2);
 assert.equal(solar('2030-12-31','3000','100').count,118);
 assert.throws(()=>solar('2031-01-01','2000',10));
 assert.throws(()=>solar('2027-01-01','2000',101));
});
test('Battery tiers, cap, dates and separate proposal',()=>{
 assert.equal(battery('2026-04-30',35,35).count,294);
 assert.equal(battery('2026-05-01',35,35).count,159);
 assert.equal(battery('2027-02-28',35,35,true).count,133);
 assert.equal(battery('2027-03-01',35,35,true).count,109);
 assert.equal(battery('2027-04-01',35,35,true).count,86);
 assert.equal(battery('2027-04-01',35,35).count,133);
 assert.equal(battery('2027-07-01',70,60).count,133);
 assert.equal(battery('2030-01-01',14,14,true).count,0);
 assert.throws(()=>battery('2027-01-01',4,4));
 assert.throws(()=>battery('2027-01-01',5,6));
});
test('Counts alone until rate supplied and no PV counted for battery retrofit',()=>{
 const sample={mode:'battery',certified:'2027-01-01',nominal:35,usable:28,price:''};
 assert.equal(estimate(sample).pv,null);
 assert.equal(estimate(sample).cents,null);
 assert.equal(estimate({...sample,price:'37.55'}).cents,3755);
 assert.throws(()=>estimate({...sample,price:'-1'}));
});
import {sydneyToday,batteryOutlook} from '../dist/stc-domain.js';
test('Current year rolls over at midnight Sydney time',()=>{
 assert.equal(sydneyToday(new Date('2026-12-31T12:59:59Z')),'2026-12-31');
 assert.equal(sydneyToday(new Date('2026-12-31T13:00:00Z')),'2027-01-01');
});
test('Announced 2027 battery schedule keeps changes separate from current rules',()=>{
 assert.deepEqual(batteryOutlook(35,35).map(x=>x.count),[133,109,86,76,67]);
 assert.deepEqual(batteryOutlook(14,14).map(x=>x.count),[79,79,70,61,54]);
 assert.equal(battery('2027-03-01',35,35).count,133);
});
