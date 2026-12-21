import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveRoute} from '../dist/shell-routes.js';
import {runningView} from '../dist/wages.js';
import {runningTabs,runningNavigation} from '../dist/running-notes.js';

for(const t of runningTabs){
 test('Important Notes stays with '+t.label,()=>{
   const url='#running/notes/'+t.slug;
   assert.ok(runningNavigation(t.id).includes('href="'+url+'">Important Notes'));
   const route=resolveRoute(url);
   assert.equal(route.file,'running');
   const html=runningView(route.detail);
   assert.ok(html.includes('<h3>'+t.label+'</h3>'));
   assert.ok(html.includes('Back to '+t.label));
   assert.ok(html.includes(t.pending[0]));
   assert.doesNotMatch(html,/<input|<form|data-w=/);
   for(const other of runningTabs.filter(x=>x!==t))assert.ok(!html.includes(other.pending[0]));
 });
}
