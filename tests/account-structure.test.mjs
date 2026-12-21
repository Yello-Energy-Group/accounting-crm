import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeStructure} from '../dist/account-structure.js';
import {registerList} from '../dist/account-register.js';
const header=['Head','No'];
const assets=['Current Assets','001-049','Asset · Current','','','','Group'];
const ar=['Accounts Receivable','010','Asset · Current','Invoices','','Current Assets','Entry'];
const ap=['Accounts Payable','700','Liability · Current','Bills','','Current Liabilities','Entry'];
const chart={accounts:[header,assets,ar],structureCodes:['001-049','010']};
test('chart upgrade preserves local descriptions and runs only once',()=>{
 const saved=[header];
 const upgraded=mergeStructure(saved,chart);
 assert.deepEqual(upgraded,chart.accounts);
 assert.deepEqual(saved,[header]);
 const edited=[header,assets,[...ar]];
 edited[2][3]='My note';
 assert.equal(mergeStructure(edited,chart),edited);
 assert.throws(()=>mergeStructure([header,['Other',10]],chart),/Review account 010/);
});
test('account shortcuts show only the matching entry and its parent',()=>{
 const rows=[assets,ar,['Current Liabilities','700-799','Liability · Current','','','','Group'],ap];
 const view=id=>registerList(rows,'',String,id).split('data-list>')[1];
 assert.match(view('receivables'),/Current Assets.*Accounts Receivable/);
 assert.doesNotMatch(view('receivables'),/Accounts Payable/);
 assert.match(view('payables'),/Current Liabilities.*Accounts Payable/);
 assert.doesNotMatch(view('payables'),/Accounts Receivable/);
});
test('fees with a tax parent are still expenses and appear only once',()=>{
 const rows=[['Taxation','870-894','Liability · Tax payable / Expense · ASIC fee','','','','Group'],['ASIC Fees','874','Expense · Operating','','Taxation','Entry']];
 const view=id=>registerList(rows,'',String,id).split('data-list>')[1];
 assert.equal(view('').match(/ASIC Fees/g).length,1);
 assert.doesNotMatch(view('liabilities'),/ASIC Fees/);
 assert.match(view('expenses'),/ASIC Fees/);
});
