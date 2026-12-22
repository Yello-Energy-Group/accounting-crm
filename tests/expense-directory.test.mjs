import test from 'node:test';
import assert from 'node:assert/strict';
// The inventory scrollbar shares this module with the account table.
globalThis.HTMLElement=class {};
globalThis.customElements={define(){}};
const {accountTable}=await import('../dist/front-register.js');
import {resolveRoute} from '../dist/shell-routes.js';
import {renderCosts} from '../dist/cost-board.js';
const chart=[['Head','No','Classification','Category description','Examples','Parent','Type'],
 ['Example','250','Expense · Direct cost / COGS','Electrician','','Direct Electrician Cost','Entry'],
 ['Power','418','Expense · Direct cost / COGS','Fixed · Run Table','','WAREHOUSE EXPENSE','Entry'],
 ['Merchant','653','Expense · Operating','Fixed · Run Table','','BANK FEES','Entry'],
 ['Example extras','257','Expense · Direct cost / COGS','Electrician extras','','Direct Electrician Extra Cost','Entry']];
test('chart shortcuts and legacy views keep money and rate tables out of the directory',()=>{
 for(const id of ['','expenses','direct','direct/electricians','direct/extras','operating','bank-fees','warehouse','contractors/direct','guide']){
   const html=accountTable(id,chart);
   assert.equal(html.match(/<b>/g)?.length,5);
   assert.doesNotMatch(html,/\$|data-cost-board|warehouse-view|<th>(Annual|Monthly|Weekly|Rate)<|Budget lines/);
 }
 assert.match(accountTable('warehouse',chart),/2304.*Power.*Direct Cost.*Fixed/);
 assert.match(accountTable('bank-fees',chart),/3104.*Merchant.*Operating Cost/);
 assert.match(accountTable('direct/electricians',chart),/1101.*Example.*Variable.*Added on top/);
 assert.doesNotMatch(accountTable('direct/electricians',chart),/Example extras/);
});
test('expenses maps the heads and budget links stay in Running Cost',()=>{
 const html=accountTable('expenses',chart);
 assert.match(html,/accounts\/direct\/electricians.*accounts\/direct\/warehouse.*accounts\/operating\/bank-fees/);
 const link=accountTable('direct/electricians',chart).match(/href="(#running\/[^"]+)"/)[1];
 assert.equal(resolveRoute(link).detail,'direct/electricians');
 const budget=renderCosts('direct','all',{accounts:chart,costs:[{ref:'x',head:'Warehouse',category:'Direct Cost',annual:120}]},'2027-01-05',String);
 assert.match(budget,/\$120.00/);
 assert.match(budget,/#running\/direct\/warehouse/);
});

test('cost directories separate class, category and behaviour and expose the class tab',()=>{
 for(const [view,name,category] of [['direct','Power','Direct Cost'],['operating','Merchant','Operating Cost']]){
   const html=accountTable(view,chart);
   assert.ok(html.includes('<th>Account Class</th><th>Cost Category</th><th>Cost Behaviour</th>'));
   assert.ok(html.includes(name+'</td><td>Expense</td><td>'+category+'</td><td>Fixed</td>'));
   const path='#accounts/'+view+'/account-class';
   assert.ok(html.includes('href="'+path+'"'));
   const groups=accountTable(resolveRoute(path).detail,chart);
   assert.equal(groups.match(/class="coa-class"/g).length,5);
   assert.ok(groups.includes('<summary>Expenses<small>'+category));
   assert.ok(groups.includes(' · '+name));
   assert.doesNotMatch(groups,/\$|data-cost-board/);
 }
});
