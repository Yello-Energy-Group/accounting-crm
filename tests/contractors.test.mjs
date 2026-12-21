import test from 'node:test';
import assert from 'node:assert/strict';
import {contractorPlan,roofBudget} from '../dist/contractor-domain.js';
import {resolveRoute} from '../dist/shell-routes.js';
import {rateView} from '../dist/contractors.js';
const source={
 card:Array.from({length:23},(_,i)=>({item:'Item '+i,ref:'D'+(i+5),unit:1,rate:({0:900,1:60,2:35,5:500})[i]||150})),
 crew:2,roofers:[{name:'A',daily:300,gst:'No'},{name:'B',daily:300,gst:'No'}],
 comparison:{jobs:8,rate:1800}
};
test('contractor register uses agreed rates once and keeps all ten scenarios',()=>{
 const p=contractorPlan(source);
 assert.equal(resolveRoute('#running/contractors').detail,'contractors');
 assert.equal(p.cable,350);assert.equal(p.battery,1490);assert.equal(p.dc,1990);assert.equal(p.weighted,1890);
 assert.equal(p.weeks.length,10);
 p.weeks.forEach((w,i)=>{
   assert.equal(w.jobs,i+6);
   assert.equal(w.weekly,1890*w.jobs);
   assert.equal(w.annual,w.weekly*52);
   assert.equal(w.monthly,w.annual/12);
 });
 assert.equal(p.difference,720);
 assert.match(rateView(source,String),/Roofer technicians/);
 assert.throws(()=>contractorPlan({...source,card:source.card.slice(1)}));
});
test('five-day weekly budget includes all roofers independently of installation crew size',()=>{
 const roofers=[...source.roofers,{name:'C',daily:360,gst:'No'}];
 assert.deepEqual(roofBudget(roofers),{count:3,days:5,daily:960,weekly:4800,monthly:20800,annual:249600});
 const html=rateView({...source,roofers},String);
 assert.match(html,/15 technician-days/);
 assert.doesNotMatch(html,/<input|data-days/);
});

import {electricianNotes} from '../dist/contractors.js';
test('electrician notes follow the rate card and workbook comparison',()=>{
 const html=electricianNotes(source,String);
 for(const amount of ['$1,490','$1,990','$1,890','$15,120','$720 above','$786,240','$65,520'])assert.ok(html.includes(amount),amount);
 assert.ok(electricianNotes({...source,comparison:{jobs:6,rate:1900}},String).includes('$60 below'));
});

import {inclusiveGST,electricalCost} from '../dist/contractor-domain.js';
test('GST extraction for already inclusive totals and account identification',()=>{
 assert.deepEqual(inclusiveGST(2160),{net:1963.64,gst:196.36,gross:2160});
 assert.deepEqual(inclusiveGST(17280),{net:15709.09,gst:1570.91,gross:17280});
 for(const w of contractorPlan(source).weeks)for(const total of [w.weekly,w.monthly,w.annual]){
   const {net,gst}=inclusiveGST(total);
   assert.equal(Math.round(net*100)+Math.round(gst*100),Math.round(total*100));
 }
 const row={head:'Contractors',category:'Direct Cost',name:'ELECTRICIAN CONTRACTORS'};
 for(const code of [undefined,'250','251','252','253','250, 251, 252'])assert.ok(electricalCost({...row,code}));
 for(const code of ['254','255','256','350'])assert.equal(electricalCost({...row,code}),false);
 assert.doesNotMatch(rateView(source,String),/Monthly ex GST/);
});

import {electricianItem} from '../dist/contractor-domain.js';
test('legacy card with four standard rates and nineteen extras, separate from planning quantities',()=>{
 const standard=source.card.filter(x=>electricianItem(x).standard).map(x=>x.ref);
 assert.deepEqual(standard,['D5','D10','D11','D25']);
 const html=rateView(source,String);
 assert.match(html,/Standard charges.*Extras.*Total per job/);
 assert.match(html,/DC coupled<\/td><td>\$1,400<\/td><td>\$590<\/td><td>\$1,990/);
});

test('Run Table base batteries and extra cable stay separate as the list grows',()=>{
 const card=[3,4,5,6,7,8,9,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,27,28,29,30].map(n=>({
   ref:'T'+n,type:n<=9?'base':'extra',item:'Item '+n,unit:1,rate:({3:1000,4:80,5:550,11:40,20:0})[n]??100
 }));
 const sample={...source,card};
 const p=contractorPlan(sample);
 assert.equal(p.plannedExtras,400);
 assert.equal(p.weighted-p.plannedExtras,1760);
 assert.equal(p.weighted,2160);
 assert.match(rateView(sample,String),/7 base rates · 19 extras/);
 assert.ok(electricianNotes(sample,String).includes('$2,376'));
});
