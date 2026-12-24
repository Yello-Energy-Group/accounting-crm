import test from 'node:test';
import assert from 'node:assert/strict';
import {displayAmounts,allocate} from '../dist/running-totals.js';

test('Display cents and percentage points reconcile to the annual control total',()=>{
 const values=[217,188,997,0,293,1,1,256];
 const parts=displayAmounts(values);
 const sum=key=>parts.reduce((total,r)=>total+r[key],0);
 assert.equal(sum('share'),10000);
 for(const [period,d] of Object.entries({Weekly:52,Fortnightly:26,Monthly:12,Annual:1})){
   assert.equal(sum(period),Math.round(1953/d));
   parts.forEach((r,i)=>assert.ok(Math.abs(r[period]-values[i]/d)<1));
 }
 assert.deepEqual(parts.map(r=>r.Annual),values);
 assert.deepEqual(allocate([1,1,1],2),[1,1,0]);
 assert.equal(displayAmounts([0])[0].share,undefined);
});
test('Drilling from card to head to entries keeps every period balanced',()=>{
 const [card]=displayAmounts([137,138]);
 const groups=displayAmounts([49,88],card);
 for(const period of ['Weekly','Fortnightly','Monthly','Annual']){
   assert.equal(groups[0][period]+groups[1][period],card[period]);
   const entries=displayAmounts([14,15,20],groups[0]);
   assert.equal(entries.reduce((sum,e)=>sum+e[period],0),groups[0][period]);
 }
});
