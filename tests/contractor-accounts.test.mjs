import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeContractorChart} from '../dist/contractor-accounts.js';
const group='Electricians and Technicians';
const head=['Head','No'],parent=[group,'250-269','','','','DIRECT COST','Group'];
const entry=(n,i)=>[n,String(i+250),'','','',group,'Entry'];
const previous=['A','B','C'].map(entry);
const accounts=[head,parent,...['AA','D','B','E','F','G'].map(entry)];
test('updates contractor chart once and keeps unrelated browser entries',()=>{
 const extra=['Other','311'];
 const old=[head,parent,...previous,extra];
 const updated=mergeContractorChart(old,{previous,accounts});
 assert.deepEqual(updated,[...accounts,extra]);
 assert.equal(mergeContractorChart(updated,{previous,accounts}),updated);
 assert.equal(old.length,6);
 assert.throws(()=>mergeContractorChart([...old,['Other','255']],{previous,accounts}));
 assert.throws(()=>mergeContractorChart([...old,entry('New',8)],{previous,accounts}));
});

import {directContractors} from '../dist/contractors.js';
test('direct contractor folder follows the chart, sorted by code and without operating costs',()=>{
 const html=directContractors([...accounts,['Other','350','','','','CONTRACTOR','Entry']].reverse(),String);
 assert.match(html,/250.*251.*252.*253.*254.*255/);
 assert.doesNotMatch(html,/Other/);
 assert.throws(()=>directContractors(accounts.slice(0,-1),String));
});

import {contractorFolder} from '../dist/contractors.js';
test('operating folders migrate once, preserve conflicts and display separately',()=>{
 const op=['CONTRACTOR','350-369','','','','','Group'];
 const subgroup=['Yello Contractors','350-359','','','','CONTRACTOR','Group'];
 const item=['Sample','350','','','','Yello Contractors','Entry'];
 const reserve=['Reserved','353','','','','Yello Contractors','Reserved'];
 const other=['Indirect Contractors','360-369','','','','CONTRACTOR','Group'];
 const saved=[...accounts,op];
 const chart={previous,accounts:[...saved,subgroup,item,reserve,other]};
 const a=mergeContractorChart(saved,chart);
 assert.deepEqual(a,chart.accounts);
 assert.equal(mergeContractorChart(a,chart),a);
 assert.throws(()=>mergeContractorChart([...saved,['Unrelated','350']],chart));
 assert.match(contractorFolder('yello',a,String),/Sample.*353.*Awaiting name/);
 assert.doesNotMatch(contractorFolder('indirect',a,String),/Sample|353/);
});

test('a renamed technician updates the prior roster without replacing manual edits',()=>{
 const updated=accounts.map(r=>r[1]==='255'?['Replacement',...r.slice(1)]:r);
 const chart={accounts:updated,previous,previousDirect:accounts.slice(2)};
 assert.deepEqual(mergeContractorChart(accounts,chart),updated);
 assert.throws(()=>mergeContractorChart([...accounts.slice(0,-1),entry('Manual',5)],chart));
});

import {resolveRoute} from '../dist/shell-routes.js';
import {chartContractors} from '../dist/contractors.js';
test('contractor folders live in the chart and old links resolve there',()=>{
 const html=chartContractors('contractors',accounts,String);
 for(const id of ['direct','operating','professionals']){
   const path='contractors/'+id;
   assert.ok(html.includes('#accounts/'+path));
   for(const root of ['accounts','running']){
     const route=resolveRoute('#'+root+'/'+path);
     assert.equal(route.file,id==='direct'?'accounts':root);
     assert.equal(route.detail,path);
   }
 }
 assert.equal(resolveRoute('#running/contractors').file,'running');
});

test('previous contractor bookmarks reach the new categories',()=>{
 for(const [alias,title] of [['yello','Operating Cost'],['indirect','Professionals']]){
   const route=resolveRoute('#accounts/contractors/'+alias);
   assert.ok(chartContractors(route.detail,accounts,String).includes('Contractors · '+title));
 }
});
