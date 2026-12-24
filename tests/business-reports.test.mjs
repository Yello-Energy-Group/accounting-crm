import {test} from 'node:test';
import assert from 'node:assert/strict';
import {statementIds,reportShell,reportingDates} from '../dist/business-reports.js';
import {FILES,GROUPS,resolveRoute} from '../dist/shell-routes.js';
test('Reports keeps all four statements off the sidebar',()=>{
 const sidebar=GROUPS.find(g=>g[0]==='Business Overview')[2];
 assert.equal(statementIds.length,4);
 for(const id of statementIds){
   assert.equal(resolveRoute('#'+id).file,id);
   assert.ok(sidebar.includes('reports'));
   assert.ok(!sidebar.includes(id));
   assert.equal(FILES[id][1],'Business Overview');
   assert.ok(reportShell('reports').includes('href="#'+id+'"'));
   assert.match(reportShell(id),/Gimbla/);
   assert.doesNotMatch(reportShell(id),/\$[0-9]/);
 }
 assert.equal(FILES.profitloss[1],'Forecast Control');
 assert.equal(resolveRoute('#salesperformance/installed').file,'profitloss');
});
test('month, quarter and July to June financial year include the correct last day',()=>{
 assert.deepEqual(reportingDates('2028-02','month'),['1 Feb 2028','29 Feb 2028']);
 assert.deepEqual(reportingDates('2026-11','quarter'),['1 Oct 2026','31 Dec 2026']);
 assert.deepEqual(reportingDates('2027-06','year'),['1 July 2026','30 June 2027']);
 assert.deepEqual(reportingDates('2027-07','year'),['1 July 2027','30 June 2028']);
});
