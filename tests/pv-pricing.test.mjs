import test from 'node:test';
import assert from 'node:assert/strict';
import {calculatePV} from '../dist/pv-pricing.js';

const system={id:'single',res:true,actual:8.1,bill:8,panels:1400,rack:400,inverter:600,techDays:1,elecDays:1,rates:[740,660,580],target:0};
const source={commission:5,floor:20,crew:3,techRate:350,electricRate:800,materialRate:30,stcRate:40,zone:1.382,years:4,midYears:5,lift:1000,grid:500,gridLarge:2500,gridThreshold:80,commercialMin:2000,upgrade:500,systems:[system]};
test('PV costs use installed capacity and quotes use the selling size',()=>{
  const [s]=calculatePV(source);
  assert.equal(s.material,243);
  assert.equal(s.count,44);
  assert.equal(s.cost,2733);
  assert.deepEqual(s.quotes.map(q=>q.price),[5900,5300,4600]);
  assert.equal(s.quotes[0].fee,295);
  assert.equal(s.quotes[0].gp,2872);
  assert.equal(s.breakEven,2900);
});
test('linked PV rates follow the inverter difference and size upgrade once',()=>{
  const three={...system,id:'three',parent:'single',rule:'inverter',inverter:970};
  const larger={...three,id:'large',parent:'three',rule:'upgrade'};
  const rows=calculatePV({...source,systems:[system,three,larger]},{single:[750,650,550]});
  assert.deepEqual(rows.map(s=>s.quotes[0].price),[6000,6400,6900]);
  assert.throws(()=>calculatePV(source,{single:[100,200,300]}));
  assert.throws(()=>calculatePV({...source,systems:[three]}));
});
test('commercial GP minimum and grid threshold survive rounding',()=>{
  const commercial={...system,res:false,actual:10,bill:10,rates:[5,4,3]};
  const [row]=calculatePV({...source,systems:[commercial]});
  assert.ok(row.quotes.every(q=>q.raised&&q.gp>=2000&&q.margin>=0.2));
  for(const size of [79,80,100,110]){
    const [s]=calculatePV({...source,systems:[{...commercial,actual:size,bill:size,panels:40000}]});
    assert.equal(s.grid,size<80?500:2500);
    assert.equal(s.lift,1000);
    assert.equal(s.count,Math.floor(size*1.382*(size>100?5:4)));
    assert.ok(s.quotes.every(q=>q.margin>=.2&&q.price%100===0));
  }
});
