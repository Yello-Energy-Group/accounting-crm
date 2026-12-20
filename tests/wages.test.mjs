import test from 'node:test';
import assert from 'node:assert/strict';
import {amounts,importRows} from '../dist/wage-domain.js';
import {resolveRoute} from '../dist/shell-routes.js';
test('Wages and Editing routes stay under Running Cost',()=>{
 for(const detail of ['wages','editing'])assert.equal(resolveRoute('#running/'+detail).detail,detail);
});
test('annual package includes fuel once, super on base only',()=>{
 const [row]=importRows('Example|60000|4000|2024-02-29|||2027-01-05|12');
 assert.deepEqual(amounts(row),{superPay:7200,total:71200});
 assert.equal(row.tax,'');
 assert.equal(row.joining,'');
 assert.throws(()=>importRows('Example|-9|0|||||12'));
 assert.throws(()=>importRows('Example|20000|0|2025-02-29||||12'));
});
