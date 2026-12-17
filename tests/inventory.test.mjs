import test from 'node:test';
import assert from 'node:assert/strict';
import { seed } from '../dist/domain.js';
import { warehouseFromLegacy, warehouseCommand as cmd, stockPosition as pos, sourcingLines, purchaseRegisterStage } from '../dist/inventory-domain.js';
const now='2026-11-03T08:00:00Z',actor='Warehouse tester',sku='DEMO-TAL-001';
const fresh=()=>warehouseFromLegacy(seed());
const run=(w,input)=>cmd(w,{actor,...input},now);
test('the purchase register advances only when its order stage has evidence',()=>{
  const parent={availability:[],lines:[{sku,quantity:10}]};
  const supplier={status:'PO sent',lines:[{sku,quantity:10,received:0}]};
  const stage=(receipts=[])=>purchaseRegisterStage(parent,[supplier],[],receipts);
  assert.equal(stage(),'New Order');
  supplier.quote={reference:'SO'};
  assert.equal(stage(),'Match Order');
  supplier.approval={actor};
  assert.equal(stage(),'Order Locked');
  supplier.packingSlip='PACK';
  assert.equal(stage(),'Packing Slip');
  supplier.status='In transit';
  assert.equal(stage(),'Order in Transit');
  supplier.status='Part received';supplier.lines[0].received=7;
  assert.equal(stage([{id:'R-1'}]),'Order in Transit');
  supplier.status='Received';supplier.lines[0].received=10;
  assert.equal(stage([{id:'R-1'},{id:'R-2'}]),'Order Received');
  parent.inventoryMatchedAt=now;
  assert.equal(stage([{id:'R-1'},{id:'R-2'}]),'Inventory Matched');
});
test('approved PO sourcing splits confirmed supply and tracks it through an atomic located receipt',()=>{
  let warehouse=fresh();
  function post(input){const state=run(warehouse,input);warehouse=state.warehouse;return state.result;}
  const alternate=post({type:'supplier',name:'Test alternate',leadDays:0});
  const original=post({type:'purchase',sourcing:true,sourceApproval:'WM approval 1',reference:'WM-1',client:'John Smith',supplier:'SUP-001',fulfilment:'Supplier pickup',lines:[{sku,quantity:10,price:20}]});
  const availability={type:'purchaseAvailability',id:original.id,sku,method:'Email',contact:'Supplier desk'};
  post({...availability,supplier:'SUP-001',quantity:4,status:'Partly available',reference:'CONF-A'});
  post({...availability,supplier:alternate.id,quantity:6,status:'Available',reference:'CONF-B'});
  const release={type:'releasePurchase',id:original.id,approver:'Buyer'};
  assert.throws(()=>post({...release,supplier:'SUP-001',reference:'EXCESS',lines:[{sku,quantity:5}]}),/recorded availability/);
  const first=post({...release,supplier:'SUP-001',reference:'WM-1-A',lines:[{sku,quantity:4}]});
  assert.equal(first.client,'John Smith');
  assert.equal(sourcingLines(warehouse,original)[0].remaining,6);
  const second=post({...release,supplier:alternate.id,reference:'WM-1-B',lines:[{sku,quantity:6}]});
  assert.equal(warehouse.purchases.find(x=>x.id===original.id).status,'Sourced');
  post({type:'cancelPurchaseRelease',id:second.id,reason:'Supplier could no longer fill the release'});
  assert.equal(warehouse.purchases.find(x=>x.id===original.id).status,'Sourcing');
  assert.equal(sourcingLines(warehouse,original)[0].remaining,6);
  assert.equal(pos(warehouse,sku,now).incoming,0);
  const evidenceNote='Supplier reference on file';
  post({type:'quote',salesOrder:true,id:first.id,reference:'SO-A',lines:[{sku,quantity:4,price:20}],freight:0,tax:0,notes:'Matches',evidenceNote});
  post({type:'approveQuote',id:first.id,reason:'Matches',confirmationReference:'EMAIL-A'});
  const shipment=post({type:'supplierCollection',id:first.id,collector:'Test driver',reference:'COL-A',evidenceNote}).shipments[0];
  assert.equal(pos(warehouse,sku,now).onHand,300);
  const receive={type:'receipt',id:first.id,shipment:shipment.id,reference:'GRN-A',invoice:'INV-A',packingSlip:'PACK-A',deliverySlip:'DEL-A',evidenceNote};
  assert.throws(()=>post({...receive,lines:[{sku,quantity:3,locations:[{location:'Aisle 1',quantity:2}]}]}),/must match/);
  assert.equal(pos(warehouse,sku,now).onHand,300);
  const receipt=post({...receive,lines:[{sku,quantity:3,damaged:1,locations:[{location:'Aisle 1',quantity:2},{location:'Returns bay',quantity:1,damaged:1}]}]});
  assert.equal(pos(warehouse,sku,now).onHand,303);
  assert.equal(pos(warehouse,sku,now).blocked,1);
  assert.equal(pos(warehouse,sku,now).incoming,1);
  assert.deepEqual(warehouse.batches.filter(x=>receipt.lines[0].batches.includes(x.id)).map(x=>x.location),['Aisle 1','Returns bay / damaged hold']);
  const activity=warehouse.purchases.find(x=>x.id===first.id).activity;
  assert.deepEqual(activity.slice(-3).map(x=>x.reference),['INV-A','DEL-A','GRN-A']);
  assert.throws(()=>post({...receive,location:'Aisle 1',lines:[{sku,quantity:1}]}),/already/);
});
test('approved purchases record sending, distinct shipments and partial escalation resolutions',()=>{
  let warehouse=fresh();
  function post(input){const state=run(warehouse,input);warehouse=state.warehouse;return state.result;}
  const evidenceNote='Test delivery evidence';
  const parent=post({type:'purchase',sourcing:true,workflow:true,reference:'WM-TRACK',job:'JOB-4',sourceApproval:'WM-APP-4',supplier:'SUP-001',fulfilment:'Supplier delivery',lines:[{sku,quantity:8,price:10}]});
  post({type:'purchaseWarehouse',id:parent.id,sku,quantity:2});
  assert.equal(pos(warehouse,sku,now).onHand,300);
  assert.equal(sourcingLines(warehouse,parent)[0].remaining,6);
  const po=post({type:'releasePurchase',id:parent.id,supplier:'SUP-001',reference:'SUP-TRACK',enquiry:true,approver:'Buyer',approvalReference:'WM-APP-4',lines:[{sku,quantity:6}]});
  assert.equal(po.status,'PO ready');
  assert.throws(()=>post({type:'purchaseDocument',id:po.id,kind:'Supplier Invoice',reference:'BILL-4',evidenceNote}),/has been sent/);
  post({type:'purchaseSent',id:po.id,reference:'Sent email'});
  post({type:'purchaseDocument',id:po.id,kind:'Supplier Invoice',reference:'BILL-4',evidenceNote});
  post({type:'quote',id:po.id,salesOrder:true,reference:'SO-TRACK',lines:po.lines,freight:0,tax:0,notes:'Checked',evidenceNote});
  post({type:'approveQuote',id:po.id,reason:'Checked',confirmationReference:'Reply'});
  const ship={type:'supplierCollection',id:po.id,collector:'Driver',evidenceNote};
  const first=post({...ship,reference:'TRK-A',lines:[{sku,quantity:4}]}).shipments[0];
  const second=post({...ship,reference:'TRK-B',lines:[{sku,quantity:2}]}).shipments[1];
  assert.throws(()=>post({...ship,reference:'TRK-C',lines:[{sku,quantity:1}]}),/unassigned quantity/);
  post({type:'purchaseShipmentUpdate',id:po.id,shipment:first.id,status:'Arrived',owner:'Buyer',note:'At receiving dock'});
  assert.equal(pos(warehouse,sku,now).onHand,300);
  post({type:'receipt',id:po.id,shipment:first.id,reference:'TRACK-RECEIPT',packingSlip:'SLIP-A',location:'Aisle A',lines:[{sku,quantity:2}],evidenceNote});
  const escalated=post({type:'purchaseEscalation',id:po.id,sku,kind:'Missing / short delivery',quantity:2,owner:'Buyer',due:'2026-11-04',note:'Two units short',evidenceNote}).escalations[0];
  post({type:'purchaseEscalationUpdate',id:po.id,escalation:escalated.id,outcome:'Supplier credit',reference:'CREDIT-4',invoiceReference:'BILL-4',quantity:1,owner:'Buyer',due:'2026-11-04',note:'Credit received for one',evidenceNote});
  const saved=warehouse.purchases.find(item=>item.id===po.id);
  assert.equal(saved.escalations[0].remaining,1);
  assert.equal(saved.shipments.find(item=>item.id===second.id).status,'In transit');
  assert.equal(pos(warehouse,sku,now).onHand,302);
  assert.equal(pos(warehouse,sku,now).incoming,3);
  assert.equal(sourcingLines(warehouse,parent)[0].remaining,1);
});
test('supplier order review, advance and part payment preserve the physical receipt',()=>{
  const lines=[{sku,quantity:4,price:20}];
  let w=fresh();
  function apply(input){const x=run(w,input);w=x.warehouse;return x.result;}
  const po=apply({type:'purchase',reference:'PO-A',supplier:'SUP-001',lines});
  const id=po.id,evidenceNote='Warehouse document';
  apply({type:'quote',id,reference:'SO-A',salesOrder:true,lines,freight:0,tax:0,notes:'Matched PO',evidenceNote});
  assert.equal(pos(w,sku,now).incoming,0);
  apply({type:'approveQuote',id,reason:'Confirmed quantities'});
  assert.equal(pos(w,sku,now).incoming,4);
  apply({type:'purchasePayment',id,reference:'P1',amount:40,evidenceNote});
  const receipt={type:'receipt',id,reference:'R1',packingSlip:'PS',invoice:'INV',deliverySlip:'DEL',location:'Rack A',funding:'Bought on credit',lines:[{sku,quantity:3,expiry:'2026-11-02'}],evidenceNote};
  const before=pos(w,sku,now);
  const rec=apply(receipt);
  assert.equal(pos(w,sku,now).onHand,before.onHand+3);
  assert.equal(pos(w,sku,now).available,before.available);
  assert.throws(()=>apply({...receipt,reference:'R2'}),/already received/);
  apply({type:'purchasePayment',id,receipt:rec.id,advance:'P1',reference:'A1',amount:30,evidenceNote});
  assert.throws(()=>apply({type:'purchasePayment',id,receipt:rec.id,advance:'P1',reference:'A2',amount:11,evidenceNote}),/prepayment/);
  assert.equal(rec.funding,'Bought on credit');
  apply({type:'followUp',id,sku,kind:'Short delivery',quantity:1,owner:'Buyer',due:'2026-11-06',status:'Open',note:'Awaiting balance'});
  assert.equal(pos(w,sku,now).incoming,1);
});
function purchase(w,quantity=50){
 let x=run(w,{type:'purchase',reference:'PO-TEST',supplier:'SUP-001',lines:[{sku,quantity,price:90}]}),id=x.result.id;
 x=run(x.warehouse,{type:'quote',id,reference:'SQ-1',lines:[{sku,quantity,price:92}],freight:50,tax:0,notes:'Prices, specification and delivery reviewed',evidenceNote:'Supplier quote document Q1'});
 x=run(x.warehouse,{type:'approveQuote',id,reason:'Price difference approved'});
 x=run(x.warehouse,{type:'supplierOrder',id,reference:'SUP-SO-1',packingSlip:'SUP-PACK-1',evidenceNote:'Supplier documents on file'});
 return {w:x.warehouse,id};
}
test('migration preserves existing stock and separates the illustrative Talesun example',()=>{
 const root=seed(),w=warehouseFromLegacy(root);assert.equal(pos(w,'SKU-001',now).onHand,86);assert.equal(pos(w,'SKU-001',now).allocated,12);assert.equal(pos(w,sku,now).available,200);assert.equal(warehouseFromLegacy({...root,warehouse:w}),w);
});
test('new 30-unit sale reserves FIFO without changing 300 on-hand: 170 available',()=>{
 const w=fresh(),x=run(w,{type:'order',reference:'SALE-30',customer:'Client A',lines:[{sku,quantity:30}]});
 assert.equal(pos(x.warehouse,sku,now).onHand,300);assert.equal(pos(x.warehouse,sku,now).sold,130);assert.equal(pos(x.warehouse,sku,now).available,170);assert.equal(x.result.lines[0].allocations[0].batch,w.batches.find(b=>b.sku===sku).id);assert.equal(pos(w,sku,now).sold,100);
});
test('short sales show backorders and incoming does not become physical stock',()=>{
 const x=run(fresh(),{type:'order',reference:'SALE-250',customer:'Client B',lines:[{sku,quantity:250}]});assert.equal(pos(x.warehouse,sku,now).shortage,50);assert.equal(pos(x.warehouse,sku,now).available,0);
 const p=purchase(x.warehouse);assert.equal(pos(p.w,sku,now).incoming,50);assert.equal(pos(p.w,sku,now).onHand,300);
});
test('holds need approval when reducing stock below the minimum and convert once',()=>{
 const w=fresh(),hold={type:'hold',sku,quantity:30,opportunity:'Opportunity A',reason:'Low-stock customer proposal',expires:'2026-11-10T00:00:00Z'};
 assert.throws(()=>run(w,hold),/approving/);
 const h=run(w,{...hold,approver:'Manager'}),o=run(h.warehouse,{type:'order',reference:'CONVERT',customer:'Customer',holdId:h.result.id,lines:[{sku,quantity:30}]});
 assert.equal(pos(o.warehouse,sku,now).holds,0);assert.equal(pos(o.warehouse,sku,now).available,170);assert.throws(()=>run(o.warehouse,{type:'order',reference:'CONVERT-AGAIN',customer:'Customer',holdId:h.result.id,lines:[{sku,quantity:30}]}),/active/);
});
test('expired rep holds stop consuming availability',()=>{
 const h=run(fresh(),{type:'hold',sku,quantity:10,opportunity:'Expiring',reason:'Proposal',approver:'Manager',expires:'2026-11-04T00:00:00Z'});
 assert.equal(pos(h.warehouse,sku,'2026-11-05T00:00:00Z').holds,0);
});
test('partial receipt, damaged units and duplicate receipt prevention are atomic',()=>{
 const p=purchase(fresh()),x=run(p.w,{type:'receipt',id:p.id,reference:'GRN-1',location:'Main / A2',evidenceNote:'Packing slip and delivery photo checked',lines:[{sku,quantity:20,damaged:5}]});
 assert.equal(pos(x.warehouse,sku,now).onHand,320);assert.equal(pos(x.warehouse,sku,now).blocked,5);assert.equal(pos(x.warehouse,sku,now).incoming,30);assert.equal(x.warehouse.purchases[0].status,'Part received');
 assert.throws(()=>run(x.warehouse,{type:'receipt',id:p.id,reference:'GRN-1',location:'A2',evidenceNote:'Ref',lines:[{sku,quantity:1}]}),/already/);
 assert.throws(()=>run(x.warehouse,{type:'receipt',id:p.id,reference:'GRN-2',location:'A2',evidenceNote:'Ref',lines:[{sku,quantity:31}]}),/exceeds/);
});
test('serial duplicate detection includes earlier receipts',()=>{
 const p=purchase(fresh(),3),x=run(p.w,{type:'receipt',id:p.id,reference:'SER-1',location:'A',evidenceNote:'Ref',lines:[{sku,quantity:1,serials:'SERIAL-A'}]});
 assert.throws(()=>run(x.warehouse,{type:'receipt',id:p.id,reference:'SER-2',location:'A',evidenceNote:'Ref',lines:[{sku,quantity:1,serials:'SERIAL-A'}]}),/Duplicate serial/);
});
test('prepared order produces separate slips and dispatch deducts exactly once',()=>{
 let x=run(fresh(),{type:'order',reference:'DISPATCH-30',customer:'Client',lines:[{sku,quantity:30}]});const id=x.result.id;
 x=run(x.warehouse,{type:'prepare',id,evidenceNote:'Packing checked'});assert.ok(x.result.prepared.packingSlip.startsWith('PACK-'));assert.ok(x.result.prepared.dispatchSlip.startsWith('DSP-'));
 x=run(x.warehouse,{type:'dispatch',id,collector:'Driver',mode:'Collected',evidenceNote:'Signed handover'});
 assert.equal(pos(x.warehouse,sku,now).onHand,270);assert.equal(pos(x.warehouse,sku,now).available,170);assert.equal(x.result.status,'Collected');
 assert.throws(()=>run(x.warehouse,{type:'dispatch',id,collector:'Driver',evidenceNote:'Ref'}),/prepared/);
});
test('quick issue is deducted once even when the job is assigned later',()=>{
 const x=run(fresh(),{type:'quickIssue',reference:'ISS-QA',sku,quantity:5,taker:'Installer',evidenceNote:'Morning pickup'}),y=run(x.warehouse,{type:'resolveIssue',id:x.result.id,job:'JOB-22'});
 assert.equal(pos(y.warehouse,sku,now).onHand,295);assert.equal(y.result.status,'Recorded');assert.equal(y.warehouse.movements.filter(m=>m.type==='Quick issue').length,1);
});
test('damage blocks unallocated stock before approved writeoff',()=>{
 const w=fresh(),b=w.batches.find(b=>b.sku===sku);let x=run(w,{type:'damage',batch:b.id,quantity:5,reference:'Damaged pallet',evidenceNote:'Photo reference'});
 assert.equal(pos(x.warehouse,sku,now).onHand,300);assert.equal(pos(x.warehouse,sku,now).blocked,5);
 x=run(x.warehouse,{type:'writeoff',batch:b.id,quantity:5,approver:'Manager',reference:'Approved damage',evidenceNote:'Photo reference'});assert.equal(pos(x.warehouse,sku,now).onHand,295);assert.equal(pos(x.warehouse,sku,now).blocked,0);
});
test('stocktake approval cannot consume allocations and cannot follow intervening movements',()=>{
 const w=fresh(),c=run(w,{type:'count',sku,quantity:50,reference:'NOV-COUNT',reason:'Opening count',evidenceNote:'Signed sheet'});
 assert.throws(()=>run(c.warehouse,{type:'approveCount',id:c.result.id,reason:'Review'}),/Insufficient/);
 const c2=run(w,{type:'count',sku,quantity:290,reference:'NOV-COUNT',reason:'Count',evidenceNote:'Sheet'}),issue=run(c2.warehouse,{type:'quickIssue',reference:'AFTER-COUNT',sku,quantity:1,taker:'Team',evidenceNote:'Slip'});
 assert.throws(()=>run(issue.warehouse,{type:'approveCount',id:c2.result.id,reason:'Review'}),/fresh count/);
 const approved=run(c2.warehouse,{type:'approveCount',id:c2.result.id,reason:'Approved variance'});assert.equal(pos(approved.warehouse,sku,now).onHand,290);
});
test('reorder suggestion respects incoming, shortages, target and supplier pack size',()=>{
 let x=run(fresh(),{type:'order',reference:'LOW',customer:'Client',lines:[{sku,quantity:30}]});assert.equal(pos(x.warehouse,sku,now).suggested,230);
 const p=purchase(x.warehouse,50);assert.equal(pos(p.w,sku,now).suggested,180);
});
test('customer return cannot exceed original issued quantity and remains blocked',()=>{
 const issue=run(fresh(),{type:'quickIssue',sku,quantity:5,reference:'ORIG',taker:'Team',evidenceNote:'Issue slip'}),m=issue.warehouse.movements[0];
 const back=run(issue.warehouse,{type:'customerReturn',movement:m.id,quantity:3,reference:'Unused items',evidenceNote:'Return receipt'});assert.equal(pos(back.warehouse,sku,now).onHand,298);assert.equal(pos(back.warehouse,sku,now).blocked,3);
 assert.throws(()=>run(back.warehouse,{type:'customerReturn',movement:m.id,quantity:3,reference:'Again',evidenceNote:'Return'}),/exceeds/);
});
test('partial dispatch leaves a backorder and keeps the prepared slip snapshot',()=>{
 let x=run(fresh(),{type:'order',reference:'PARTIAL',customer:'Client',lines:[{sku,quantity:250}]});const id=x.result.id;
 x=run(x.warehouse,{type:'prepare',id,evidenceNote:'Partial packing checked'});assert.equal(x.result.prepared.lines[0].allocated,200);
 x=run(x.warehouse,{type:'dispatch',id,collector:'Driver',mode:'Collected',evidenceNote:'Partial handover',lines:[{sku,quantity:150}]});
 assert.equal(x.result.status,'Part dispatched');assert.equal(x.result.history[0].prepared.lines[0].allocated,200);assert.equal(pos(x.warehouse,sku,now).onHand,150);assert.equal(pos(x.warehouse,sku,now).shortage,50);
});
test('supplier collection creates in-transit incoming, never warehouse on-hand',()=>{
 const po=purchase(fresh(),50),x=run(po.w,{type:'supplierCollection',id:po.id,collector:'Driver',evidenceNote:'Supplier pickup docket'});
 assert.equal(x.result.status,'In transit');assert.equal(pos(x.warehouse,sku,now).onHand,300);assert.equal(pos(x.warehouse,sku,now).incoming,50);
});
test('whole-unit products reject fractional sales and duplicate barcodes are blocked',()=>{
 assert.throws(()=>run(fresh(),{type:'order',reference:'HALF',customer:'Client',lines:[{sku,quantity:0.5}]}),/whole units/);
 assert.throws(()=>run(fresh(),{type:'updateProduct',sku:'SKU-001',brand:'Brand',model:'Model',name:'Changed',category:'Category',location:'Main',barcode:sku}),/Barcode/);
});

test('purchase expiry stop includes the two-month boundary and retains management approval',()=>{
  const w=fresh(), base={type:'purchase',reference:'Expiry test',supplier:'SUP-001'};
  const order=expiry=>({...base,lines:[{sku,quantity:1,price:10,expiry}]});
  assert.throws(()=>run(w,order('2027-01-03')),/Management approval/);
  assert.equal(run(w,order('2027-01-04')).result.lines.length,1);
  assert.equal(run(w,{...order('2027-01-03'),approver:'Manager'}).result.approver,'Manager');
  w.products.find(p=>p.id===sku).listingExpiry='03 Jan 2027';
  assert.throws(()=>run(w,order('')),/Management approval/);
});
