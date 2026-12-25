import test from 'node:test';
import assert from 'node:assert/strict';
import {extraRows,extraHistory,extraRevision} from '../dist/sales-tools.js';
test('extras preserve zero and absent prices and local additions',()=>{
 const base=[{name:'A',category:'PV',cost:null,price:0},{name:'B',cost:0,price:45,category:'Site'}];
 const a=extraRows(base,{b:{unit:'flat',price:12},C:{unit:'% of OFP value',category:'Site',price:10}});
 assert.equal(a.length,3);assert.deepEqual(a[0],base[0]);assert.equal(a[1].cost,0);assert.equal(a[1].price,12);assert.equal(a[2].unit,'% of OFP value');assert.equal(base[1].price,45);
});
test('extra log retains the original rate and consecutive periods through reloads',()=>{
 const dates=['2026-12-25T06:30:03Z','2026-12-25T08:30:00Z','2027-02-01T00:00:00Z'];
 const entry={category:'PV',cost:null,price:0,unit:'per panel'};
 const first=extraRevision(null,entry,'',dates[0]);
 const second=extraRevision(first,{...entry,cost:0,price:45},'Revised price',dates[1]);
 const third=extraRevision(second,{...entry,price:30,unit:'% of OFP value'},'Use percentage',dates[2]);
 const [r]=extraRows([],JSON.parse(JSON.stringify({item:third})));
 assert.equal(r.createdAt,dates[0]);
 assert.deepEqual(extraHistory(r).map(v=>[v.from,v.until,v.cost,v.price,v.unit,v.notes]),[
 [dates[2],undefined,null,30,'% of OFP value','Use percentage'],
 [dates[1],dates[2],0,45,'per panel','Revised price'],
 [dates[0],dates[1],null,0,'per panel','Created in CRM']]);
 assert.throws(()=>extraRevision(first,entry,'No change',dates[1]));
 assert.throws(()=>extraRevision(first,{...entry,price:3},' ',dates[1]));
});
