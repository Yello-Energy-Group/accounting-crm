import test from 'node:test';
import assert from 'node:assert/strict';
import {batteryQuotes} from '../dist/battery-pricing.js';

const source={modulePrice:500,base:900,additional:60,metres:10,cableRate:30,accessories:400,commission:5,floor:20,stcRate:35,factor:5.7,
  systems:[20,35].map((kwh,i)=>({id:'s'+i,kwh,inverter:1200,usable:i?34:19.5,rates:[180,150,120]}))};

test('Battery pricing separates advertised capacity, usable capacity and installation extras',()=>{
  const [a,b]=batteryQuotes(source);
  assert.equal(a.stock,3200);
  assert.equal(a.electrician,1660);
  assert.equal(a.count,98);
  assert.equal(a.cost,1430);
  assert.equal(a.breakEven,1600);
  assert.equal(a.quotes[0].price,5300);
  assert.equal(a.quotes[0].gp,3605);
  assert.equal(b.count,132);
  assert.equal(b.electrician,1840);
});
test('Battery edits respect the floor, reject reversed rates and stay with one package',()=>{
  const [a,b]=batteryQuotes(source,{s0:[3,2,1]});
  assert.ok(a.quotes.every(q=>q.margin>=.2));
  assert.deepEqual(b,batteryQuotes(source)[1]);
  assert.throws(()=>batteryQuotes(source,{s0:[1,2,3]}));
});

test('Small stacks keep the base fee and the STC calculation caps usable capacity at 50 kWh',()=>{
  const offer={...source,minModules:2,maxModules:6,systems:[2,3,4,6].map(modules=>({...source.systems[0],modules,kwh:9*modules,usable:8.85*modules}))};
  const rows=batteryQuotes(offer);
  assert.deepEqual(rows.map(r=>r.electrician),[1600,1600,1660,1780]);
  assert.equal(rows[3].count,146);
  assert.equal(rows[0].batteries,1000);
  assert.throws(()=>batteryQuotes({...offer,systems:[{...offer.systems[0],modules:1}]}));
});

test('Fixed GP schedule uses advertised battery size and supersedes prior per-kWh overrides',()=>{
  const plan={...source,residentialGP:{targets:{20:[4000,3000,2000],35:[5000,4000,2500]}}};
  const [a,b]=batteryQuotes(plan,{s0:[120,100,90]});
  assert.deepEqual(a.quotes.map(q=>q.price),[5800,4700,3700]);
  assert.deepEqual(b.quotes.map(q=>q.target),[5000,4000,2500]);
  assert.equal(a.cost,1430);
  assert.throws(()=>batteryQuotes({...plan,residentialGP:{targets:{}}}));
});
test('Fixed targets use the nearest five, keep the floor and leave larger rates alone',()=>{
  const pack={...source.systems[0],modules:4,inverter:13000};
  const plan={...source,systems:[{...pack,kwh:32.61},{...pack,kwh:54}],residentialGP:{targets:{35:[5000,4000,2500]}}};
  const [a,b]=batteryQuotes(plan);
  assert.equal(a.band,35);
  assert.equal(a.quotes[2].raised,true);
  assert.ok(a.quotes[2].margin>=.20);
  assert.equal(b.band,null);
  assert.deepEqual(b.quotes,batteryQuotes({...plan,residentialGP:undefined})[1].quotes);
});
