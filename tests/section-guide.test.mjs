import test from 'node:test';
import assert from 'node:assert/strict';
import {sectionGroups,resolveRoute} from '../dist/shell-routes.js';
import {sectionGuide} from '../dist/section-guide.js';

test('every visible sidebar heading has a guide with working destinations',()=>{
 assert.equal(new Set(sectionGroups.map(g=>g.guide)).size,8);
 for(const {guide,files} of sectionGroups){
   assert.equal(resolveRoute('#'+guide).file,guide);
   const html=sectionGuide(guide,()=>'',s=>s);
   for(const heading of ['Purpose','Flow','Definition','Training','Important Notes','Related work'])assert.ok(html.includes(heading));
   for(const route of files)assert.ok(html.includes('href="#'+route+'"'));
   for(const [,route] of html.matchAll(/href="#([^"]+)"/g)){
     const [id,...detail]=route.split('/');
     assert.equal(resolveRoute('#'+route).file,id);
     if(detail.length)assert.equal(resolveRoute('#'+route).detail,detail.join('/'));
   }
 }
});
