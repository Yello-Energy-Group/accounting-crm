import test from 'node:test';
import assert from 'node:assert/strict';
import {FILES,GROUPS} from '../dist/shell-routes.js';
import {linkWages,projectJobs} from '../dist/running-inputs.js';

test('each moved file has one sidebar parent and matching breadcrumb',()=>{
 for(const [label,ids] of [['Documents',['sourcedocs','documentlibrary']],['Activity Centre',['notifications','tasks','activity']]]){
   for(const id of ids){
     assert.deepEqual(GROUPS.filter(g=>g[2].includes(id)).map(g=>g[0]),[label]);
     assert.equal(FILES[id][1],label);
   }
 }
});
test('a complete wage register replaces the old group once and respects effective dates',()=>{
 const lines=Array.from({length:7},(_,i)=>({ref:"'Running Cost'!B"+(52+i),head:'Wages'}));
 const staff=lines.map((_,i)=>({wageAccount:String(371+i),joined:'2020-01-01',status:'Active',base:50000,rate:12,
   fuel:100,fuelDate:'2027-01-05',history:[{day:'2027-01-05',salary:51000}]}));
 assert.equal(linkWages(lines,'2026-12-20',staff),lines);
 assert.equal(linkWages(lines,'2027-01-05',staff.slice(1)),lines);
 for(const [date,total] of [['2027-01-04',56000],['2027-01-05',57220]]){
   const result=linkWages(lines,date,staff);
   assert.equal(result.length,7);
   assert.ok(result.every(r=>r.annual===total&&r.linkedWage));
 }
});
test('each volume substitutes one shared budget with cable once and preserves saved costs',()=>{
 const rates={card:['T3','T4','T5','T11'].map((ref,i)=>({ref,unit:1,item:ref,rate:[900,60,500,35][i]})),
   crew:1,roofers:[{name:'A',daily:300,gst:'No'}],comparison:{jobs:8,rate:1800}};
 const lines=[{ref:"'Running Cost'!B42",name:'Electrician contractors',head:'Contractors',category:'Direct Cost',weekly:10},{ref:'other'}];
 for(let jobs=6;jobs<=15;jobs++){
   const result=projectJobs(lines,{rates,jobs});
   assert.equal(result[0].weekly,1890*jobs);
   assert.equal(result[0].annual,1890*jobs*52);
   assert.equal(result[1],lines[1]);
 }
 assert.equal(projectJobs(lines,{rates,jobs:''})[0].weekly,10);
});
