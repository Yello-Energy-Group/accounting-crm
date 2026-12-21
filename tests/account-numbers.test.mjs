import test from 'node:test';
import assert from 'node:assert/strict';
import {accountNo,accountId,numberIndex} from '../dist/account-numbers.js';
import {refreshChartRows} from '../dist/contractor-accounts.js';
import {budgetAt,expenseAccounts,allowedAccount} from '../dist/cost-domain.js';
import {gstDefault} from '../dist/gst-register.js';
const entry=(name,key)=>[name,key,'Expense · Operating','','','Rep Commissions','Entry'];
test('public numbers use separate hundred blocks with reversible links',()=>{
 for(const [key,n] of [['001','1'],['050','101'],['700','201'],['201','1001'],['250','1101'],['257','1201'],['254','1301'],['260','1401'],['371','2101'],['386','2201'],['650','3101']]){
   assert.equal(accountNo(key),n);
   assert.equal(accountId(n),key);
 }
 assert.equal(accountNo('250, 251, 252'),'1101, 1102, 1103');
 assert.equal(accountNo('250-252'),'1101–1200');
 assert.equal(accountNo('253'),'Retired');
 assert.throws(()=>numberIndex([entry('One','250'),entry('Two','250')]));
 assert.throws(()=>numberIndex([entry('New','999')]));
});
test('source revisions protect edits and GST history on name changes',()=>{
 const old=entry('Earlier','270'),next=[...entry('Updated','270'),'No','Run Table','Earlier'];
 const chart={accounts:[next],chartRevision:{previous:[old]}};
 const saved=[old.slice()];saved[0][4]='Local example';
 const updated=refreshChartRows(saved,chart);
 assert.equal(updated[0][4],'Local example');
 assert.equal(refreshChartRows(updated,chart),updated);
 assert.throws(()=>refreshChartRows([entry('Conflict','270')],chart));
 assert.equal(gstDefault(next,[{account:'Earlier',code:'270',value:'extra'}]),'extra');
});
test('dated reclassification keeps amounts and combined commission links',()=>{
 const data={chartRevisionDay:'2026-12-21',costs:[
 {ref:'a',category:'Direct Cost',name:'REP COMMISSIONS',head:'Commissions',annual:15},
 {ref:'b',category:'Direct Cost',head:'Bank Fees',code:'650',annual:30}]};
 assert.deepEqual(budgetAt(data,'2026-12-20'),data.costs);
 const rows=budgetAt(data,'2026-12-21');
 assert.deepEqual(rows.map(r=>[r.category,r.annual]),[['Operating Cost',15],['Operating Cost',30]]);
 const options=expenseAccounts([entry('One','271'),entry('Two','270')]);
 assert.equal(allowedAccount(rows[0],options.find(o=>o.code.includes(','))),true);
 assert.equal(allowedAccount(rows[0],options.find(o=>o.code==='270')),false);
});
