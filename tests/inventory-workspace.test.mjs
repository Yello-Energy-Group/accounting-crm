import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyWarehouse,inventoryWorkspace,parseCatalogueReview} from '../dist/inventory-workspace.js';
import {warehouseFromLegacy,warehouseCommand,stockPosition} from '../dist/inventory-domain.js';
test('new inventory starts empty while old demo data remains untouched',()=>{
 const old=warehouseFromLegacy({inventory:[]}),before=structuredClone(old),w=inventoryWorkspace(null,old);
 assert.equal(w.products.length,0);assert.equal(w.suppliers.length,0);assert.deepEqual(old,before);
});
test('earlier manually entered inventory and existing dedicated storage are preserved',()=>{
 const old=warehouseFromLegacy({inventory:[]});old.audit.push({actor:'Warehouse operator',action:'Product added'});
 assert.equal(inventoryWorkspace(null,old).products.length,old.products.length);
 const saved=emptyWarehouse();saved.suppliers.push({id:'S',name:'Supplier'});assert.deepEqual(inventoryWorkspace(saved,old),saved);
});
test('catalogue review stages incomplete rows, creates no stock, and reimport is idempotent',()=>{
 const rows=parseCatalogueReview({format:'inventory-catalogue-review-v1',rows:[{sourceRef:'source:226',category:'Electricals',brand:'Cable',model:'',supplier:'',price:null}]});
 let w=warehouseCommand(emptyWarehouse(),{type:'catalogueReview',rows,actor:'Reviewer'}).warehouse;
 w=warehouseCommand(w,{type:'catalogueReview',rows,actor:'Reviewer'}).warehouse;
 assert.equal(w.catalogueReview.length,1);assert.equal(w.products.length,0);assert.equal(w.batches.length,0);assert.equal(w.catalogueReview[0].price,null);
});
test('reviewed products retain source link, cannot duplicate it, and still start at zero',()=>{
 const p={type:'product',actor:'Reviewer',sku:'MAT-001',name:'Material',brand:'Brand',model:'Model',category:'Materials',unit:'each',supplier:'',min:0,target:10,pack:1,leadDays:0,cost:1,location:'A1',catalogueSource:'source:3'};
 const w=warehouseCommand(emptyWarehouse(),p).warehouse;assert.equal(stockPosition(w,'MAT-001').onHand,0);
 assert.throws(()=>warehouseCommand(w,{...p,sku:'MAT-002',model:'Another model'}),/source row/);
 assert.throws(()=>warehouseCommand(emptyWarehouse(),{...p,unit:''}),/Stock unit/);
});
