import test from 'node:test';
import assert from 'node:assert/strict';
import {batteryTargets, nearest, panelChange, extraList} from '../dist/sales-tools.js';
test('closest battery per range with matching phase, rating and 15% limit',()=>{
  const pack=(range,kwh,price,kw=10,phase=1)=>({range,kwh,kw,phase,quotes:[{}, {price}]});
  const rows=[pack('A',18,10),pack('A',21,40),pack('B',23,30,9.99),pack('C',24,10),pack('D',20,15,8),pack('E',20,15,10,3)];
  assert.deepEqual(nearest(rows,20,10,1).map(r=>r.kwh),[23,21]);
});
test('round panel quantities up to preserve installed output',()=>{
  assert.deepEqual(panelChange({actual:8.1,panels:1400},{watts:475,price:90}),[18,8.55,1620,220]);
});
test('extras keep zero cost, deduplicate repeated lines and omit base charges',()=>{
 const rows=extraList([['Base rate',500],['EXTRA COST BELOW'],['Removal',0],['Cable',40],['Cable',40]]);
 assert.deepEqual([...rows],[['Removal','$0'],['Cable','$40']]);
});

test('rounded battery targets preserve actual capacities and combine similar sizes',()=>{
  const rows=[54,18,18.08,20,23.3,27.84,32.61,38.22,45.2,48.72].map(kwh=>({kwh}));
  assert.deepEqual(batteryTargets(rows),[20,25,30,35,40,45,50]);
  assert.equal(rows[1].kwh,18);
  assert.deepEqual(batteryTargets([{kwh:18},{kwh:54}]),[20,50]);
});
test('larger commercial targets follow stocked sizes',()=>{
  assert.deepEqual(batteryTargets([60,69.6,80.38,83.52,97.44,100.48,120.57,160.76].map(kwh=>({kwh}))),[60,70,80,100,120,160]);
});

test('10 kW single-phase FoxESS ranges stay visible separately beyond 20 kWh tolerance',()=>{
  const pack=(range,kwh,phase=1)=>({range,kwh,kw:10,phase,quotes:[{}, {price:1}]});
  const rows=[pack('EQ',23.3),pack('EQ',27.96),pack('CQ7',27.84),pack('CQ7',34.8),pack('EQ',20,3)];
  assert.equal(nearest(rows,20,10,1).length,0);
  assert.deepEqual(nearest(rows,20,10,1,true).map(x=>x.kwh),[23.3,27.84]);
});
