import {parseCatalogueReview} from './inventory-workspace.js';
// One warehouse ledger. Commands are atomic: failed validation never mutates the caller.
const r = n => Math.round((n + Number.EPSILON) * 1000) / 1000;
const required = (v, label) => { if (!String(v ?? '').trim()) throw new Error(`${label} is required.`); return String(v).trim(); };
const qty = (v, zero = false) => { const n = Number(v); if (!Number.isFinite(n) || (zero ? n < 0 : n <= 0)) throw new Error('Enter a valid ' + (zero ? 'non-negative' : 'positive') + ' quantity.'); return r(n); };
const list = v => String(v || '').split(/[\n,]+/).map(x => x.trim()).filter(Boolean);
const next = (w, prefix) => `${prefix}-${String(++w.sequence).padStart(5, '0')}`;
const product = (w, sku) => { const p = w.products.find(p => p.id === sku); if (!p) throw new Error('Product not found.'); return p; };
const stockQty=(w,sku,v,zero=false)=>{const p=product(w,sku),n=qty(v,zero);if(['each','box','pack','roll'].includes(p.unit)&&!Number.isInteger(n))throw new Error(`${p.unit} quantities must be whole units. Use metre or kg for fractional stock.`);return n;};
const activeHold = (h, now) => h.status === 'Active' && new Date(h.expires) > new Date(now);
const openOrder = o => !['Cancelled', 'Collected', 'Dispatched', 'Delivered'].includes(o.status);
export const purchaseOutstanding=line=>r(Math.max(0,line.quantity-line.received-(line.closed||0)));
export const purchaseRegisterStages=['New Order','Match Order','Order Locked','Packing Slip','Order in Transit','Order Received','Inventory Matched'];

export function purchaseRegisterStage(po, supplierOrders, warehouseOrders, receipts) {
  const orders=(po.availability?supplierOrders:[po]).filter(order=>order.status!=='Cancelled');
  const supplierComplete=orders.length>0&&orders.every(order=>order.status==='Received');
  const warehouseComplete=warehouseOrders.every(order=>order.lines.every(line=>line.dispatched>=line.quantity));
  const fullyReceived=supplierComplete&&warehouseComplete&&po.lines.every(line=>{
    const received=orders.flatMap(order=>order.lines).filter(item=>item.sku===line.sku).reduce((sum,item)=>sum+item.received,0);
    const handedOver=warehouseOrders.flatMap(order=>order.lines).filter(item=>item.sku===line.sku).reduce((sum,item)=>sum+item.dispatched,0);
    return r(received+handedOver)>=line.quantity;
  });
  if(fullyReceived)return po.inventoryMatchedAt?'Inventory Matched':'Order Received';
  if(receipts.length||orders.some(order=>['In transit','Part received'].includes(order.status)||order.shipments?.some(shipment=>['In transit','Arrived','Part received'].includes(shipment.status))))return 'Order in Transit';
  if(orders.some(order=>order.packingSlip||order.shipments?.some(shipment=>shipment.packingSlip))||warehouseOrders.some(order=>order.prepared))return 'Packing Slip';
  if(orders.some(order=>order.approval||['Confirmed to supplier','Awaiting receipt'].includes(order.status))||warehouseOrders.length)return 'Order Locked';
  if(orders.some(order=>order.quote||order.supplierOrder||order.documents?.some(document=>['Supplier Invoice','Supplier reply'].includes(document.kind))))return 'Match Order';
  return 'New Order';
}
export function warehouseFromLegacy(root) {
  if (root.warehouse?.version === 1) return root.warehouse;
  const w = { version: 1, sequence: 100, products: [], suppliers: [{ id: 'SUP-001', name: 'Sample supplier', contact: '', terms: 'To be agreed', leadDays: 7 }], batches: [], orders: [], holds: [], purchases: [], receipts: [], movements: [], quickIssues: [], counts: [], offers: [], audit: [] };
  for (const item of root.inventory || []) {
    w.products.push({ id: item.id, name: item.name, brand: 'Unspecified', model: item.name, category: item.category, unit: 'each', barcode: '', location: item.location || 'Main warehouse', supplier: 'SUP-001', min: item.reorder || 0, target: (item.reorder || 0) * 3, pack: 1, leadDays: 7, cost: item.cost || 0, obsolete: false, serialTracked: false });
    if (item.onHand) w.batches.push({ id: next(w,'BAT'), sku: item.id, quantity: item.onHand, blocked: 0, received: '2026-10-01T00:00:00Z', cost: item.cost || 0, location: item.location || 'Main warehouse', source: 'Migrated opening balance', serials: [] });
    if (item.reserved) w.orders.push({ id: next(w,'SO'), reference: 'Migrated reservation · ' + item.id, customer: 'Existing demo allocation', rep: 'Migration', created: '2026-10-01T01:00:00Z', requiredDate: '', status: 'Confirmed', lines: [{ sku: item.id, quantity: item.reserved, dispatched: 0, allocations: [] }], evidence: [], history: [] });
  }
  // Explicitly illustrative examples from the user's allocation discussion, not imported business stock.
  const sample = { id: 'DEMO-TAL-001', name: 'Talesun panel · sample model', brand: 'Talesun', model: 'Sample model', category: 'Panels', unit: 'each', barcode: 'DEMO-TAL-001', location: 'Main warehouse / A1', supplier: 'SUP-001', min: 200, target: 400, pack: 10, leadDays: 7, cost: 90, obsolete: false, serialTracked: false };
  w.products.push(sample);
  w.batches.push({ id: next(w,'BAT'), sku: sample.id, quantity: 180, blocked: 0, received: '2026-09-01T00:00:00Z', cost: 90, location: sample.location, source: 'Sample opening stock · older batch', serials: [] }, { id: next(w,'BAT'), sku: sample.id, quantity: 120, blocked: 0, received: '2026-10-01T00:00:00Z', cost: 95, location: sample.location, source: 'Sample opening stock · newer batch', serials: [] });
  w.orders.push({ id: next(w,'SO'), reference: 'Sample existing 100-unit sale', customer: 'Sample customer', rep: 'Sample rep', created: '2026-10-02T00:00:00Z', requiredDate: '', status: 'Confirmed', lines: [{ sku: sample.id, quantity: 100, dispatched: 0, allocations: [] }], evidence: [], history: [] });
  allocateOutstanding(w, '2026-11-03T00:00:00Z');
  w.audit.push({ id: next(w,'LOG'), at: '2026-11-03T00:00:00Z', actor: 'Migration', action: 'Inventory ledger initialised', detail: 'Existing stock and reservations retained. Talesun example is additional illustrative demo data.' });
  return w;
}
function reservedByBatch(w, now) {
  const amounts = {};
  const add = a => { amounts[a.batch] = r((amounts[a.batch] || 0) + a.quantity); };
  w.orders.filter(openOrder).forEach(o => o.lines.forEach(l => l.allocations.forEach(add)));
  w.holds.filter(h => activeHold(h, now)).forEach(h => h.allocations.forEach(add));
  return amounts;
}
const sydneyDay = new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'});
function expired(batch,now){return batch.expiry && batch.expiry < sydneyDay.format(new Date(now));}
export function expiryWindow(value, months, now = new Date()) {
  if (!value) return '';
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
  const time = Date.parse(iso ? iso + 'T00:00:00Z' : value + ' 00:00:00 GMT');
  if (!Number.isFinite(time)) return '';
  const day = sydneyDay.format(new Date(now));
  const start = new Date(day + 'T00:00:00Z');
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months + 1, 0));
  end.setUTCDate(Math.min(start.getUTCDate(), end.getUTCDate()));
  return time < start.getTime() ? 'Expired' : time <= end.getTime() ? 'Expiring' : '';
}
function takeAllocation(w, sku, requested, now) {
  const occupied = reservedByBatch(w, now), result = [];
  let remaining = requested;
  for (const b of w.batches.filter(b => b.sku === sku && !expired(b,now)).sort((a,b) => a.received.localeCompare(b.received) || a.id.localeCompare(b.id))) {
    const n = r(Math.min(remaining, Math.max(0, b.quantity - b.blocked - (occupied[b.id] || 0))));
    if (n > 0) { result.push({ batch: b.id, quantity: n }); remaining = r(remaining - n); }
    if (remaining <= 0) break;
  }
  return result;
}
function allocateOutstanding(w, now) {
  for (const o of [...w.orders].filter(o=>['Confirmed','Part dispatched'].includes(o.status)).sort((a,b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id))) {
    for (const line of o.lines) {
      const missing = r(line.quantity - line.dispatched - line.allocations.reduce((s,a) => s + a.quantity,0));
      if (missing > 0) line.allocations.push(...takeAllocation(w,line.sku,missing,now));
    }
  }
}
export function stockPosition(w, sku, now = new Date().toISOString()) {
  const p = product(w,sku), batches = w.batches.filter(b => b.sku === sku);
  const onHand = r(batches.reduce((s,b) => s+b.quantity,0)), blocked=r(batches.reduce((s,b)=>s+b.blocked,0));
  const lines=w.orders.filter(openOrder).flatMap(o=>o.lines.filter(l=>l.sku===sku));
  const sold=r(lines.reduce((s,l)=>s+l.quantity-l.dispatched,0));
  const allocated=r(lines.reduce((s,l)=>s+l.allocations.reduce((n,a)=>n+a.quantity,0),0));
  const holds=r(w.holds.filter(h=>h.sku===sku&&activeHold(h,now)).reduce((s,h)=>s+h.quantity,0));
  const incoming=r(w.purchases.filter(p=>['Awaiting receipt','In transit','Part received'].includes(p.status)).flatMap(p=>p.lines).filter(l=>l.sku===sku).reduce((s,l)=>s+purchaseOutstanding(l),0));
  const reserved=reservedByBatch(w,now);
  const expiredFree=batches.filter(b=>expired(b,now)).reduce((sum,b)=>sum+Math.max(0,b.quantity-b.blocked-(reserved[b.id]||0)),0);
  const available=r(onHand-blocked-allocated-holds-expiredFree), shortage=r(Math.max(0,sold-allocated));
  const net=r(available-shortage);
  const suggested = available < p.min || shortage>0 ? r(Math.ceil(Math.max(0,p.target-net-incoming)/p.pack)*p.pack) : 0;
  const firmSuggested=available<p.min||shortage>0?r(Math.ceil(Math.max(0,p.target-(net+holds)-incoming)/p.pack)*p.pack):0;
  return { onHand,blocked,sold,allocated,holds,available,incoming,shortage,net,suggested,firmSuggested,value:r(batches.reduce((s,b)=>s+b.quantity*b.cost,0)) };
}
export function legacyProjection(w) {
  return w.products.map(p=>{const s=stockPosition(w,p.id);return {id:p.id,name:p.name,category:p.category,location:p.location,onHand:s.onHand,reserved:r(s.allocated+s.holds+s.blocked),reorder:p.min,cost:s.onHand?s.value/s.onHand:p.cost};});
}
export function reorderReview(w, p, now) {
  const position=stockPosition(w,p.id,now);
  if(position.available>=p.min && !position.shortage)return null;
  const counted=w.batches.some(b=>b.sku===p.id) || w.movements.some(m=>m.sku===p.id) ||
    w.counts.some(c=>c.sku===p.id && c.status==='Approved');
  const pending=w.purchases.filter(po=>['Sourcing','PO sent','Quote review'].includes(po.status) && po.lines.some(l=>l.sku===p.id));
  let status='Review purchase';
  if(!counted)status='Verify opening stock';
  else if(p.obsolete)status='Review discontinued item';
  else if(!position.suggested)status='Covered by incoming stock';
  else if(pending.length)status='Review open purchase order';
  return {position,pending,status};
}
function log(w,now,actor,action,detail) { w.audit.unshift({ id:next(w,'LOG'),at:now,actor,action,detail }); }
function movement(w,now,actor,type,sku,quantity,ref,extra={}) { const m={id:next(w,'MOV'),at:now,actor,type,sku,quantity,reference:ref,...extra};w.movements.unshift(m);return m; }
function evidence(input, mandatory=false) {
  const files=input.evidence||[];
  if(mandatory && !files.length && !String(input.evidenceNote||'').trim())throw new Error('Attach evidence or record a document / evidence reference.');
  if(files.length>3)throw new Error('Attach no more than three files.');
  for(const f of files)if(!/^data:(image\/(png|jpeg|webp)|application\/pdf);base64,/.test(f.data||'')||f.data.length>1100000)throw new Error('Evidence must be a PNG, JPEG, WebP or PDF up to 750 KB.');
  return {files,note:String(input.evidenceNote||'').trim()};
}
function validateLines(w, lines) {
  if(!Array.isArray(lines)||!lines.length)throw new Error('Add at least one product line.');
  const seen=new Set();
  return lines.map(l=>{product(w,l.sku);if(seen.has(l.sku))throw new Error('Combine duplicate SKU lines.');seen.add(l.sku);return {...l,quantity:stockQty(w,l.sku,l.quantity)};});
}
function consume(w, allocations, sku, quantity, now, actor, type, reference, ev) {
  let left=quantity;const taken=[];
  for(const a of allocations){if(left<=0)break;const b=w.batches.find(b=>b.id===a.batch);const n=r(Math.min(a.quantity,left));if(!b||(['Dispatch','Quick issue','Quick issue identified'].includes(type)&&expired(b,now))||b.quantity-b.blocked<n)throw new Error('Allocated stock is no longer available; review this order.');
    const serials=b.serials?.splice(0,Math.min(n,b.serials.length))||[];b.quantity=r(b.quantity-n);a.quantity=r(a.quantity-n);left=r(left-n);taken.push({batch:b.id,quantity:n,serials,cost:b.cost});
  }
  if(left>0)throw new Error('Insufficient available stock.');
  movement(w,now,actor,type,sku,-quantity,reference,{batches:taken,evidence:ev});return taken;
}
function find(w,collection,id){const item=w[collection].find(x=>x.id===id);if(!item)throw new Error('Record not found.');return item;}
export function sourcingLines(w, po) {
  const releases=w.purchases.filter(order=>order.sourcePurchase===po.id&&order.status!=='Cancelled');
  return po.lines.map(line=>{
    const released=r(releases.reduce((sum,order)=>{
      const ordered=(order.orderedLines||order.lines).find(x=>x.sku===line.sku);
      const closed=order.lines.find(x=>x.sku===line.sku)?.closed||0;
      return sum+(ordered?.quantity||0)-closed;
    },0));
    const warehouse=r(w.orders.filter(order=>order.purchaseSource===po.id&&order.status!=='Cancelled')
      .reduce((sum,order)=>sum+(order.lines.find(item=>item.sku===line.sku)?.quantity||0),0));
    return {...line,released,warehouse,remaining:r(line.quantity-released-warehouse)};
  });
}
export function purchaseFulfilment(po, children, today, receipts = [], warehouseOrders = []) {
  const orders=po.availability?children.filter(order=>order.status!=='Cancelled'):[po];
  const lines=po.lines.map(line=>{
    const portions=orders.flatMap(order=>order.lines.filter(item=>item.sku===line.sku));
    const warehouseLines=warehouseOrders.flatMap(order=>order.lines).filter(item=>item.sku===line.sku);
    const warehouse=r(warehouseLines.reduce((sum,item)=>sum+item.quantity,0));
    const handedOver=r(warehouseLines.reduce((sum,item)=>sum+item.dispatched,0));
    const released=po.availability?Math.min(line.quantity,r(warehouse+portions.reduce((sum,item)=>sum+item.quantity-(item.closed||0),0))):line.quantity;
    const received=Math.min(line.quantity,r(portions.reduce((sum,item)=>sum+item.received,0)));
    const damaged=r(receipts.reduce((sum,receipt)=>sum+receipt.lines.filter(item=>item.sku===line.sku).reduce((total,item)=>total+(item.damaged||0),0),0));
    return {...line,released,warehouse,handedOver,received,damaged,remaining:r(line.quantity-received-handedOver)};
  });
  const completed=lines.filter(line=>line.received===line.quantity).length;
  const outstanding=orders.filter(order=>order.lines.some(line=>purchaseOutstanding(line)>0));
  const dates=outstanding.flatMap(order=>{
    const arrivals=(order.shipments||[]).filter(shipment=>shipment.id&&!['Received','Arrived'].includes(shipment.status)).map(shipment=>shipment.expected).filter(Boolean);
    return arrivals.length?arrivals:[order.expected];
  }).filter(Boolean).sort();
  const expected=dates[0]||(!po.availability?po.expected:'')||'';
  const late=!!expected&&expected.slice(0,10)<today&&completed<lines.length;
  const states=new Set(outstanding.map(order=>order.status));
  let status=po.status;
  if(po.status!=='Cancelled') {
    if(completed===lines.length)status='Received';
    else if(lines.every(line=>!line.remaining))status='Fulfilled';
    else if(lines.some(line=>line.released<line.quantity))status='Sourcing';
    else if(lines.some(line=>line.received)&&outstanding.length)status='Part received';
    else if(states.has('PO sent'))status='Awaiting Sales Order';
    else if(states.has('Quote review'))status='Sales Order review';
    else if(states.has('In transit'))status='In transit';
    else if(states.has('Confirmed to supplier')||states.has('Awaiting receipt'))status='Awaiting arrival';
    else if(states.has('PO ready'))status='Ready to send';
    else if(warehouseOrders.length)status='Warehouse allocated';
  }
  return {lines,completed,expected,late,status};
}
function purchaseActivity(po, at, actor, action, reference, lines, note='') {
  (po.activity ||= []).push({at,actor,action,reference,note,lines:lines.map(({sku,quantity})=>({sku,quantity}))});
}
function receiptLocations(w, line, fallback) {
  if (!line.locations?.length) return [{location:required(line.location||fallback,'Warehouse location'),quantity:line.quantity,damaged:line.damaged}];
  const locations=line.locations.map(entry=>{
    const location=required(entry.location,'Warehouse location');
    const quantity=stockQty(w,line.sku,entry.quantity);
    const damaged=stockQty(w,line.sku,entry.damaged??0,true);
    if(damaged>quantity)throw new Error('Damaged quantity exceeds the quantity at this location.');
    return {location,quantity,damaged};
  });
  if(r(locations.reduce((sum,x)=>sum+x.quantity,0))!==line.quantity||r(locations.reduce((sum,x)=>sum+x.damaged,0))!==line.damaged){
    throw new Error('Location quantities and damaged quantities must match the receiving count.');
  }
  return locations;
}
export const initialRegisterDate = '2026-12-12';

export function warehouseCommand(current, input, now = new Date().toISOString()) {
  const w=structuredClone(current), actor=required(input.actor,'Responsible person');
  for(const h of w.holds)if(h.status==='Active'&&!activeHold(h,now)){h.status='Expired';h.allocations=[];log(w,now,'System','Rep hold expired',h.id);}
  const expiredIds=new Set(w.batches.filter(b=>expired(b,now)).map(b=>b.id));
  if(expiredIds.size){
    for(const order of w.orders.filter(openOrder)){
      for(const line of order.lines){
        if(!line.allocations.some(a=>expiredIds.has(a.batch)))continue;
        line.allocations=line.allocations.filter(a=>!expiredIds.has(a.batch));
        if(order.status==='Ready for dispatch')order.status='Confirmed';
      }
    }
    for(const hold of w.holds.filter(h=>activeHold(h,now)&&h.allocations.some(a=>expiredIds.has(a.batch)))){
      hold.status='Released';hold.allocations=[];log(w,now,'System','Expired batch released from hold',hold.id);
    }
  }
  allocateOutstanding(w,now);
  let result;
  switch(input.type){
    case 'product': {
      const id=required(input.sku,'SKU').toUpperCase(),barcode=String(input.barcode||'').trim();
      if(w.products.some(p=>p.id.toUpperCase()===id||barcode&&p.barcode===barcode))throw new Error('SKU or barcode already exists.');
      if(w.products.some(p=>p.brand.toLowerCase()===String(input.brand).trim().toLowerCase()&&p.model.toLowerCase()===String(input.model).trim().toLowerCase()&&p.unit===input.unit))throw new Error('That brand, model and stock unit already exists. Use its existing SKU.');
      result={id,name:required(input.name,'Product name'),brand:required(input.brand,'Brand'),model:required(input.model,'Model'),category:required(input.category,'Category'),unit:required(input.unit,'Stock unit'),barcode,location:required(input.location,'Location'),supplier:input.supplier||'',min:qty(input.min,true),target:qty(input.target,true),pack:qty(input.pack),leadDays:qty(input.leadDays,true),cost:qty(input.cost,true),listingExpiry:input.listingExpiry||'',obsolete:!!input.obsolete,serialTracked:!!input.serialTracked};
      if(!['each','metre','roll','box','pack','kg'].includes(result.unit))throw new Error('Choose a supported stock unit.');
      if(result.supplier&&!w.suppliers.some(s=>s.id===result.supplier))throw new Error('Choose a valid supplier.');
      if(input.catalogueSource){if(w.products.some(p=>p.catalogueSource===input.catalogueSource))throw new Error('This source row already has a product.');result.catalogueSource=String(input.catalogueSource);}
      if(result.target<result.min)throw new Error('Target stock must be at least the minimum.');w.products.push(result);break;
    }
    case 'editCatalogueEntry': {
      const row=w.catalogueReview.find(r=>r.sourceRef===input.id);
      if(!row)throw new Error('Choose an existing catalogue entry.');
      row.displayName=required(input.displayName,'Product name');
      for(const field of ['supplier','series','size'])row[field]=String(input[field]||'').trim();
      row.updated=now;
      result={id:row.sourceRef};break;
    }
    case 'catalogueReview': {const rows=parseCatalogueReview({format:'inventory-catalogue-review-v1',rows:input.rows,sourceUrl:input.sourceUrl});const merged=new Map((w.catalogueReview||[]).map(x=>[x.sourceRef,x]));for(const row of rows){
        const existing=merged.get(row.sourceRef);
        row.createdAt=existing ? existing.createdAt || initialRegisterDate : now;
        merged.set(row.sourceRef,row);
      }w.catalogueReview=[...merged.values()];result={id:'CATALOGUE',rows:rows.length};break;}
    case 'updateProduct': {
      const p=product(w,input.sku),barcode=String(input.barcode||'').trim(),brand=required(input.brand,'Brand'),model=required(input.model,'Model');
      if(barcode&&w.products.some(x=>x.id!==p.id&&x.barcode===barcode))throw new Error('Barcode already belongs to another SKU.');
      if(w.products.some(x=>x.id!==p.id&&x.brand.toLowerCase()===brand.toLowerCase()&&x.model.toLowerCase()===model.toLowerCase()&&x.unit===p.unit))throw new Error('Another SKU already represents this brand, model and unit.');
      if (typeof input.obsolete === 'boolean') p.obsolete = input.obsolete;
      Object.assign(p,{name:required(input.name,'Product name'),brand,model,category:required(input.category,'Category'),barcode,location:required(input.location,'Default location'),supplier:input.supplier||p.supplier});result=p;break;
    }
    case 'policy': {
      const p=product(w,input.sku);const min=qty(input.min,true),target=qty(input.target,true);if(target<min)throw new Error('Target must be at least the minimum.');Object.assign(p,{min,target,pack:qty(input.pack),leadDays:qty(input.leadDays,true),obsolete:!!input.obsolete});result=p;break;
    }
    case 'supplier': {result={id:next(w,'SUP'),name:required(input.name,'Supplier name'),categories:[...new Set(input.categories || [])],contact:String(input.contact||''),terms:String(input.terms||''),leadDays:qty(input.leadDays,true)};w.suppliers.push(result);break;}
    case 'order': {
      const reference=required(input.reference,'Sales order reference');if(w.orders.some(o=>o.reference.toLowerCase()===reference.toLowerCase()))throw new Error('That sales order reference already exists.');
      const lines=validateLines(w,input.lines).map(l=>({sku:l.sku,quantity:l.quantity,dispatched:0,allocations:[]}));
      if(input.holdId){const h=find(w,'holds',input.holdId);if(!activeHold(h,now))throw new Error('The rep hold is no longer active.');const line=lines.find(l=>l.sku===h.sku);if(!line||line.quantity!==h.quantity)throw new Error('The converted order must include the held SKU and exact held quantity.');line.allocations=structuredClone(h.allocations);h.status='Converted';h.allocations=[];}
      result={id:next(w,'SO'),reference,customer:required(input.customer,'Customer / job'),rep:actor,created:now,requiredDate:input.requiredDate||'',status:'Confirmed',lines,evidence:evidence(input),history:[]};w.orders.push(result);allocateOutstanding(w,now);break;
    }
    case 'hold': {
      const p=product(w,input.sku),quantity=stockQty(w,input.sku,input.quantity),s=stockPosition(w,p.id,now);
      if(new Date(input.expires)<=new Date(now)||!Number.isFinite(Date.parse(input.expires)))throw new Error('Choose a future reservation expiry.');
      if(quantity>s.available)throw new Error('Not enough available stock for this hold.');
      if((p.obsolete||s.available-quantity<p.min)&&!String(input.approver||'').trim())throw new Error('Low-stock / obsolete holds need a recorded approving person.');
      const allocations=takeAllocation(w,p.id,quantity,now);
      result={id:next(w,'HOLD'),sku:p.id,quantity,rep:actor,opportunity:required(input.opportunity,'Opportunity / customer'),reason:required(input.reason,'Hold reason'),expires:input.expires,status:'Active',approver:input.approver||'',created:now,allocations};w.holds.push(result);break;
    }
    case 'releaseHold': {const h=find(w,'holds',input.id);if(h.status!=='Active')throw new Error('Only active holds can be released.');h.status='Released';h.allocations=[];h.reason+=' · Released: '+required(input.reason,'Reason');allocateOutstanding(w,now);result=h;break;}
    case 'cancelOrder': {
      const order=find(w,'orders',input.id);
      if(!openOrder(order)||order.lines.some(line=>line.dispatched>0))throw new Error('This order cannot be cancelled. Use a return for dispatched material.');
      order.status='Cancelled';order.reason=required(input.reason,'Cancellation reason');order.lines.forEach(line=>line.allocations=[]);
      if(order.purchaseSource){
        const po=find(w,'purchases',order.purchaseSource);
        po.status='Sourcing';
        purchaseActivity(po,now,actor,'Yello warehouse allocation cancelled',order.reference,order.lines,order.reason);
      }
      allocateOutstanding(w,now);result=order;break;
    }
    case 'purchase': {
      find(w,'suppliers',input.supplier);const reference=required(input.reference,'Purchase order reference');
      const existing=w.purchases.find(p=>p.reference.toLowerCase()===reference.toLowerCase());
      const snapshot=input.sourcePayload;
      if(snapshot&&(!input.sourcing||snapshot.approval?.status!=='Approved'||!input.sourceApproval||!Number.isInteger(snapshot.revision)||snapshot.revision<1))throw new Error('Choose an approved Work Management export with a revision number.');
      if(existing){
        if(!snapshot||!existing.availability)throw new Error('Purchase order reference already exists.');
        const revisions=existing.sourceRevisions||=[];
        if(revisions.some(item=>item.revision>=snapshot.revision))throw new Error('This or a newer approved revision is already recorded.');
        revisions.push(snapshot);
        purchaseActivity(existing,now,actor,'Approved Work Management revision received',input.sourceApproval,existing.lines,'Revision '+snapshot.revision+' · review against the order in progress');
        result=existing;break;
      }
      const lines=validateLines(w,input.lines).map(l=>({sku:l.sku,quantity:l.quantity,price:qty(l.price,true),received:0,expiry:l.expiry||'',listingExpiry:l.listingExpiry||product(w,l.sku).listingExpiry||''}));
      const restricted = lines.filter(l => [l.expiry,l.listingExpiry].some(d => expiryWindow(d,2,now)));
      if (restricted.length && !String(input.approver || '').trim()) throw new Error('Management approval required before ordering expiring material: ' + restricted.map(l=>l.sku).join(', '));
      if(lines.some(l=>product(w,l.sku).obsolete)&&!String(input.approver||'').trim())throw new Error('Discontinued / obsolete purchases require a recorded approving person.');
      const approvalReference=input.sourceApproval ? required(input.sourceApproval,'Work Management approval reference') : '';
      if(input.sourcing&&!approvalReference)throw new Error('Record the Work Management approval reference first.');
      result={id:next(w,'PO'),reference,supplier:input.supplier,job:input.job||'Bulk replenishment',expected:input.expected||'',approver:input.approver||'',status:input.sourcing?'Sourcing':'PO sent',lines,created:now,history:[],receipts:[]};
      if(input.orderStartDate)result.orderStartDate=input.orderStartDate;
      if(input.orderEndDate)result.orderEndDate=input.orderEndDate;
      if(['Prepaid','Ordered'].includes(input.stockType))result.stockType=input.stockType;
      if(input.sourcing)Object.assign(result,{client:String(input.client||'').trim(),sourceApproval:approvalReference,fulfilment:required(input.fulfilment,'Planned pickup or delivery'),availability:[],workflow:!!input.workflow});
      if(snapshot)result.sourceRevisions=[snapshot];
      purchaseActivity(result,now,actor,input.sourcing?'Approved Work Management PO recorded':'Purchase order recorded',approvalReference||reference,lines);
      w.purchases.push(result);break;
    }
    case 'purchaseArchive': {
      const po=find(w,'purchases',input.id);
      if(po.sourcePurchase)throw new Error('Archive the original purchase order from the front register.');
      if(Boolean(po.archivedAt)===Boolean(input.archive))throw new Error('This order already has that archive status.');
      po.archivedAt=input.archive?now:'';
      purchaseActivity(po,now,actor,input.archive?'Purchase order archived':'Purchase order restored',po.reference,po.lines);
      result=po;break;
    }
    case 'purchaseAvailability': {
      const po=find(w,'purchases',input.id);
      if(po.status!=='Sourcing')throw new Error('Only open sourcing orders accept availability updates.');
      const line=sourcingLines(w,po).find(x=>x.sku===input.sku);
      if(!line||line.remaining<=0)throw new Error('Select an item that still needs sourcing.');
      const supplier=find(w,'suppliers',input.supplier);
      const quantity=stockQty(w,line.sku,input.quantity,true);
      const status=required(input.status,'Availability status');
      if(!['Available','Partly available','Backordered','Unavailable','Awaiting supplier'].includes(status))throw new Error('Choose an availability status.');
      if(['Available','Partly available'].includes(status)!==(quantity>0))throw new Error('Confirmed availability requires a positive quantity. Other statuses use zero.');
      const method=required(input.method,'Contact method');
      const contact=required(input.contact,'Supplier contact or portal');
      const reference=required(input.reference,'Availability evidence reference');
      const contactedAt=input.contactedAt||now;
      if(!Number.isFinite(Date.parse(contactedAt))||Date.parse(contactedAt)>Date.parse(now))throw new Error('Enter the actual supplier contact date and time.');
      const entry={at:now,contactedAt,actor,sku:line.sku,supplier:supplier.id,quantity,status,method,contact,reference,expected:String(input.expected||'')};
      po.availability.push(entry);
      purchaseActivity(po,now,actor,'Supplier availability recorded',reference,[entry],`${supplier.name} · ${status} · ${method} · ${contact}`);
      result=po;break;
    }
    case 'releasePurchase': {
      const po=find(w,'purchases',input.id);
      if(po.status!=='Sourcing')throw new Error('Select an open sourcing order.');
      const supplier=find(w,'suppliers',input.supplier);
      const reference=required(input.reference,'Supplier PO reference');
      if(w.purchases.some(order=>order.reference.toLowerCase()===reference.toLowerCase()))throw new Error('Purchase order reference already exists.');
      const approver=required(input.approver,'Approving person');
      const workflow=po.workflow||input.workflow;
      const approvalReference=workflow?required(input.approvalReference,'Work Management approval reference'):po.sourceApproval;
      if(workflow&&supplier.id!==po.supplier&&approvalReference===po.sourceApproval)throw new Error('Record the Work Management approval for this alternate supplier purchase.');
      const enquiry=!!input.enquiry&&supplier.id===po.supplier;
      const pending=sourcingLines(w,po);
      const lines=validateLines(w,input.lines).map(({sku,quantity})=>{
        const line=pending.find(x=>x.sku===sku);
        if(!line||quantity>line.remaining)throw new Error('Quantity exceeds the unsourced balance.');
        const availability=po.availability.findLast(entry=>entry.sku===sku&&entry.supplier===supplier.id);
        const alreadyReleased=w.purchases.filter(order=>order.sourcePurchase===po.id&&order.supplier===supplier.id&&order.status!=='Cancelled')
          .reduce((sum,order)=>sum+((order.orderedLines||order.lines).find(x=>x.sku===sku)?.quantity||0),0);
        if(!enquiry&&(!availability||quantity>r(availability.quantity-alreadyReleased)))throw new Error('Quantity exceeds the supplier’s recorded availability.');
        return {sku,quantity,price:line.price,received:0,expiry:line.expiry,listingExpiry:line.listingExpiry,availabilityReference:availability?.reference||''};
      });
      result={id:next(w,'PO'),reference,supplier:supplier.id,job:po.job,client:po.client,expected:input.expected||po.expected,fulfilment:po.fulfilment,approver,approvalReference,sourcePurchase:po.id,status:workflow?'PO ready':'PO sent',lines,created:now,history:[],receipts:[]};
      w.purchases.push(result);
      purchaseActivity(po,now,actor,'Supplier purchase released',reference,lines,`${supplier.name} · approved by ${approver}`);
      purchaseActivity(result,now,actor,'Supplier purchase released',po.reference,lines,`Approved by ${approver}`);
      if(sourcingLines(w,po).every(x=>x.remaining===0))po.status='Sourced';
      break;
    }
    case 'purchaseSent': {
      const po=find(w,'purchases',input.id);
      if(po.status!=='PO ready')throw new Error('Choose a purchase order that is ready to send.');
      const reference=required(input.reference,'Sent email or supplier portal reference');
      po.sent={at:now,actor,reference};po.status='PO sent';
      purchaseActivity(po,now,actor,'PO sent to supplier',reference,po.lines);
      result=po;break;
    }
    case 'purchaseWarehouse': {
      const po=find(w,'purchases',input.id);
      if(po.status!=='Sourcing'||po.job==='Bulk replenishment')throw new Error('Choose a sourcing order for a customer job.');
      const pending=sourcingLines(w,po).find(line=>line.sku===input.sku);
      const quantity=stockQty(w,input.sku,input.quantity);
      if(!pending||quantity>pending.remaining)throw new Error('Quantity exceeds the unsourced balance.');
      if(w.orders.some(order=>!order.purchaseSource&&openOrder(order)&&order.reference===po.job))throw new Error('This job already has an open dispatch order. Review its existing allocation before creating another.');
      if(stockPosition(w,input.sku,now).available<quantity)throw new Error('There is insufficient available warehouse stock.');
      const allocations=takeAllocation(w,input.sku,quantity,now);
      const id=next(w,'SO');
      const order={id,reference:po.reference+' / '+id,customer:po.client||po.job,rep:actor,created:now,requiredDate:po.expected,status:'Confirmed',purchaseSource:po.id,lines:[{sku:input.sku,quantity,dispatched:0,allocations}],history:[]};
      w.orders.push(order);
      purchaseActivity(po,now,actor,'Yello warehouse stock allocated',order.reference,order.lines);
      if(sourcingLines(w,po).every(line=>line.remaining===0))po.status='Sourced';
      result=po;break;
    }
    case 'purchaseDocument': {
      const po=find(w,'purchases',input.id);
      if(po.availability||['PO ready','Cancelled'].includes(po.status))throw new Error('Choose an active supplier order that has been sent.');
      const kind=required(input.kind,'Document type'),reference=required(input.reference,'Document reference');
      if(!['Supplier Invoice','Supplier Packing Slip','Supplier reply'].includes(kind))throw new Error('Choose a supported supplier document.');
      const documents=po.documents||=[];
      if(documents.some(document=>document.kind===kind&&document.reference.toLowerCase()===reference.toLowerCase()))throw new Error('This document is already recorded.');
      documents.push({kind,reference,at:now,actor,note:String(input.note||'').trim(),evidence:evidence(input,true)});
      if(kind==='Supplier Packing Slip')po.packingSlip=reference;
      purchaseActivity(po,now,actor,kind+' received',reference,po.lines);
      result=po;break;
    }
    case 'cancelPurchaseRelease': {
      const order=find(w,'purchases',input.id);
      if(!order.sourcePurchase||!['PO ready','PO sent','Quote review'].includes(order.status)||order.payments?.length)throw new Error('Only an unconfirmed supplier purchase with no payments can return to sourcing.');
      const source=find(w,'purchases',order.sourcePurchase);
      const reason=required(input.reason,'Reason for returning to sourcing');
      order.status='Cancelled';source.status='Sourcing';
      purchaseActivity(order,now,actor,'Returned to sourcing',source.reference,order.lines,reason);
      result=order;break;
    }
    case 'purchasePayment': {
      const po=find(w,'purchases',input.id), reference=required(input.reference,'Payment reference');
      if(po.availability||po.status==='Cancelled')throw new Error('Record payment against an active supplier purchase.');
      const payments=po.payments ||= [];
      const releaseInvoice=String(input.releaseInvoice||'').trim();
      if(releaseInvoice&&(input.receipt||input.advance))throw new Error('An older invoice payment cannot be applied to this purchase’s receipts.');
      if(payments.some(p=>p.reference.toLowerCase()===reference.toLowerCase()))throw new Error('Payment reference already recorded.');
      const amount=qty(input.amount);
      if(Math.abs(amount*100-Math.round(amount*100))>0.00001)throw new Error('Enter an amount in dollars and cents.');
      const receipt=input.receipt?find(w,'receipts',input.receipt):null;
      if(receipt&&receipt.purchase!==po.id)throw new Error('Choose a receipt on this purchase.');
      if(receipt){
        const total=receipt.lines.reduce((sum,l)=>sum+l.quantity*po.lines.find(row=>row.sku===l.sku).price,0);
        const paid=payments.filter(p=>p.receipt===receipt.id).reduce((sum,p)=>sum+p.amount,0);
        if(Math.round((paid+amount)*100)>Math.round(total*100))throw new Error('Amount exceeds the remaining material cost.');
      }
      const advance=input.advance?payments.find(p=>p.reference===input.advance&&!p.receipt&&!p.releaseInvoice):null;
      if(input.advance){
        if(!advance||!receipt)throw new Error('Select an existing prepayment and a receipt.');
        const used=payments.filter(p=>p.advance===advance.reference).reduce((sum,p)=>sum+p.amount,0);
        if(Math.round((used+amount)*100)>Math.round(advance.amount*100))throw new Error('Amount exceeds the remaining prepayment.');
      }
      payments.push({actor,at:now,reference,receipt:receipt?.id||'',amount,advance:advance?.reference||'',releaseInvoice,evidence:evidence(input,true)});
      purchaseActivity(po,now,actor,releaseInvoice?'Older supplier invoice paid to release order':'Payment recorded',reference,receipt?.lines||po.lines,`AUD ${amount.toFixed(2)}${releaseInvoice?' · '+releaseInvoice:''}`);
      result=po;break;
    }
    case 'followUp': {
      const po=find(w,'purchases',input.id);
      if(!po.lines.some(l=>l.sku===input.sku))throw new Error('Select a product on this order.');
      po.followUps ||= [];
      po.followUps.push({at:now,actor,sku:input.sku,kind:required(input.kind,'Issue type'),quantity:stockQty(w,input.sku,input.quantity),
        owner:required(input.owner,'Follow-up owner'),due:required(input.due,'Follow-up date'),status:required(input.status,'Status'),
        note:required(input.note,'Update or supplier reply'),evidence:evidence(input,false)});
      const followUp=po.followUps.at(-1);
      purchaseActivity(po,now,actor,followUp.kind,followUp.evidence.note,[followUp],followUp.note);
      result=po;break;
    }
    case 'quote': {
      const po=find(w,'purchases',input.id);if(!['PO sent','Quote review'].includes(po.status))throw new Error('Supplier quote can only be recorded before confirming the order.');
      const lines=validateLines(w,input.lines).map(l=>({sku:l.sku,quantity:l.quantity,price:qty(l.price,true)}));
      if(lines.length!==po.lines.length||lines.some(l=>!po.lines.some(p=>p.sku===l.sku)))throw new Error('Record substitutions as a revised PO before approving the supplier quote.');
      po.quote={reference:required(input.reference,'Supplier quote reference'),lines,freight:qty(input.freight,true),tax:qty(input.tax,true),notes:required(input.notes,'Specification, units and delivery review notes'),evidence:evidence(input,true)};if(input.salesOrder){po.supplierOrder=po.quote.reference;po.quote.documentType='Supplier Sales Order';}
      purchaseActivity(po,now,actor,`${po.quote.documentType||'Supplier quote'} recorded`,po.quote.reference,lines);
      po.status='Quote review';result=po;break;
    }
    case 'approveQuote': {
      const po=find(w,'purchases',input.id);if(po.status!=='Quote review')throw new Error('Record the supplier quote before confirming it.');
      if(po.sourcePurchase&&po.quote.lines.some(line=>line.quantity!==po.lines.find(x=>x.sku===line.sku).quantity))throw new Error('The Sales Order quantities must match this approved sourcing release. Record the corrected supplier Sales Order.');
      po.approval={actor,at:now,reason:required(input.reason,'Quote review / approval reason'),confirmationReference:String(input.confirmationReference||'').trim()};
      if(po.sourcePurchase)required(po.approval.confirmationReference,'Supplier confirmation email reference');
      po.orderedLines=structuredClone(po.lines);po.lines=po.quote.lines.map(l=>({...po.lines.find(x=>x.sku===l.sku),...l,received:0}));po.status=po.quote.documentType==='Supplier Sales Order'?'Awaiting receipt':'Confirmed to supplier';
      purchaseActivity(po,now,actor,'Yello confirmation recorded',po.approval.confirmationReference||po.quote.reference,po.lines,po.approval.reason);
      result=po;break;
    }
    case 'supplierOrder': {
      const po=find(w,'purchases',input.id);if(po.status!=='Confirmed to supplier')throw new Error('Approve the supplier quote first.');
      po.supplierOrder=required(input.reference,'Supplier sales order');po.packingSlip=required(input.packingSlip,'Supplier packing slip');po.shippingEvidence=evidence(input,true);po.expected=input.expected||po.expected;po.status='Awaiting receipt';
      purchaseActivity(po,now,actor,'Supplier order and slip recorded',po.supplierOrder,po.lines,po.packingSlip);
      result=po;break;
    }
    case 'supplierCollection': {
      const po=find(w,'purchases',input.id);
      if(!['Awaiting receipt','Part received','In transit'].includes(po.status))throw new Error('Only confirmed supplier orders can be shipped.');
      const mode=input.mode||'Supplier pickup';
      const collector=required(input.collector,'Driver or collector');
      const reference=String(input.reference||'').trim();
      const shipments=po.shipments||=[];
      if(reference&&shipments.some(shipment=>shipment.reference.toLowerCase()===reference.toLowerCase()))throw new Error('This consignment is already recorded.');
      const remaining=line=>r(purchaseOutstanding(line)-shipments.flatMap(shipment=>shipment.lines||[])
        .filter(item=>item.sku===line.sku).reduce((sum,item)=>sum+purchaseOutstanding(item),0));
      const lines=validateLines(w,input.lines||po.lines.map(line=>({...line,quantity:remaining(line)})).filter(line=>line.quantity>0))
        .map(line=>{
          const ordered=po.lines.find(item=>item.sku===line.sku);
          if(!ordered||line.quantity>remaining(ordered))throw new Error('Shipment quantity exceeds the remaining unassigned quantity.');
          return {sku:line.sku,quantity:line.quantity,received:0};
        });
      const status=input.status||'In transit';
      if(!['Ready for pickup','In transit'].includes(status))throw new Error('Choose a shipment status.');
      const shipment={id:next(w,'SHP'),at:now,actor,mode,collector,organiser:String(input.organiser||'').trim(),carrier:String(input.carrier||'').trim(),expected:String(input.expected||''),reference,tracking:String(input.tracking||'').trim(),destination:String(input.destination||'Main warehouse').trim(),owner:String(input.owner||actor).trim(),packingSlip:String(input.packingSlip||po.packingSlip||'').trim(),status,lines,updates:[],evidence:evidence(input,true)};
      po.collection=shipment;
      shipments.push(shipment);
      po.expected=shipment.expected||po.expected;
      if(status==='In transit')po.status='In transit';
      purchaseActivity(po,now,actor,status==='In transit'?'Shipment in transit':'Shipment ready for pickup',reference||shipment.evidence.note,lines,collector);
      result=po;break;
    }
    case 'purchaseShipmentUpdate': {
      const po=find(w,'purchases',input.id),shipment=(po.shipments||[]).find(item=>item.id===input.shipment);
      if(!shipment||['Received','Closed short'].includes(shipment.status))throw new Error('Choose an open shipment.');
      const status=required(input.status,'Shipment status');
      const transitions={'Ready for pickup':['Ready for pickup','In transit','Arrived'],'In transit':['In transit','Arrived'],'Arrived':['Arrived'],'Part received':['Part received']};
      if(!transitions[shipment.status]?.includes(status))throw new Error('Shipment status cannot move backwards.');
      const note=required(input.note,'Shipment update');
      shipment.status=status;shipment.expected=input.expected||shipment.expected;shipment.owner=required(input.owner,'Follow-up owner');
      shipment.updates.push({at:now,actor,status,note,expected:shipment.expected});
      if(status==='In transit'&&po.status!=='Part received')po.status='In transit';
      purchaseActivity(po,now,actor,'Shipment update',shipment.reference,shipment.lines,note);
      result=po;break;
    }
    case 'purchaseEscalation': {
      const po=find(w,'purchases',input.id);
      const line=po.lines.find(item=>item.sku===input.sku);
      if(po.availability||!line||po.status==='Cancelled')throw new Error('Choose an active supplier purchase and its affected item.');
      const kind=required(input.kind,'Escalation type');
      if(!['Missing / short delivery','Broken on arrival','Sent back to supplier','Dead on arrival (DOA)'].includes(kind))throw new Error('Choose an escalation type.');
      const quantity=stockQty(w,line.sku,input.quantity);
      const cases=po.escalations||=[];
      const receipt= input.receipt?find(w,'receipts',input.receipt):null;
      const batch=input.batch?find(w,'batches',input.batch):null;
      if(receipt&&(receipt.purchase!==po.id||!receipt.lines.some(item=>item.sku===line.sku)))throw new Error('Choose a receipt for this item and purchase.');
      if(batch&&(!receipt||batch.source!==receipt.reference||batch.sku!==line.sku))throw new Error('Choose a batch on the selected receipt.');
      const note=required(input.note,'What happened');
      const owner=required(input.owner,'Escalation owner'),due=required(input.due,'Next follow-up date');
      const ev=evidence(input,true);
      const escalation={id:next(w,'ESC'),sku:line.sku,quantity,remaining:quantity,kind,owner,due,note,at:now,actor,status:'Open',receipt:receipt?.id||'',batch:batch?.id||'',evidence:ev,updates:[]};
      if(kind==='Missing / short delivery'){
        const active=cases.filter(item=>item.sku===line.sku&&item.kind===kind).reduce((sum,item)=>sum+item.remaining,0);
        if(quantity>r(purchaseOutstanding(line)-active))throw new Error('Missing quantity exceeds the outstanding quantity without another open case.');
      }else if(kind==='Sent back to supplier'){
        const returned=find(w,'movements',input.returnMovement);
        if(!batch||returned.type!=='Supplier return'||returned.batch!==batch.id||quantity>-returned.quantity)throw new Error('Link the recorded supplier return for this batch.');
        if(cases.some(item=>item.returnMovement===returned.id))throw new Error('This return already has an escalation.');
        escalation.returnMovement=returned.id;
      }else{
        if(!batch)throw new Error('Choose the physical batch to block.');
        const existing=cases.filter(item=>item.batch===batch.id&&['Broken on arrival','Dead on arrival (DOA)'].includes(item.kind)).reduce((sum,item)=>sum+item.remaining,0);
        const blocked=r(Math.max(0,quantity+existing-batch.blocked));
        if(quantity+existing>batch.quantity-(reservedByBatch(w,now)[batch.id]||0))throw new Error('Resolve the stock allocation before blocking this quantity.');
        if(blocked){
          batch.blocked=r(batch.blocked+blocked);
          movement(w,now,actor,'Damage blocked',line.sku,0,escalation.id,{batch:batch.id,blocked,evidence:ev});
        }
      }
      cases.push(escalation);
      purchaseActivity(po,now,actor,kind,escalation.id,[escalation],note);
      result=po;break;
    }
    case 'purchaseEscalationUpdate': {
      const po=find(w,'purchases',input.id), escalation=(po.escalations||[]).find(item=>item.id===input.escalation);
      if(!escalation||!escalation.remaining)throw new Error('Choose an open escalation.');
      const outcome=required(input.outcome,'Update type'), note=required(input.note,'Supplier update or resolution');
      const reference=String(input.reference||'').trim();
      let quantity=0,invoiceReference='';
      if(outcome!=='Follow-up'){
        if(!['Replacement received','Supplier credit','Corrected / cancelled'].includes(outcome))throw new Error('Choose a resolution.');
        quantity=stockQty(w,escalation.sku,input.quantity);
        if(quantity>escalation.remaining)throw new Error('Resolved quantity exceeds the open escalation balance.');
        required(reference,'Resolution reference');
        if(outcome==='Supplier credit'){
          invoiceReference=required(input.invoiceReference,'Supplier invoice against which the credit applies');
          const invoices=[...(po.documents||[]).filter(item=>item.kind==='Supplier Invoice').map(item=>item.reference),...w.receipts.filter(item=>item.purchase===po.id).map(item=>item.invoice)];
          if(!invoices.includes(invoiceReference))throw new Error('Record the supplier invoice on this purchase before applying a credit.');
        }
        if(outcome==='Replacement received'){
          const receipt=w.receipts.find(item=>item.purchase===po.id&&item.reference===reference);
          const received=receipt?.lines.filter(line=>line.sku===escalation.sku&&(!escalation.returnMovement||line.claim===escalation.returnMovement))
            .reduce((sum,line)=>sum+line.quantity-line.damaged,0)||0;
          const used=po.escalations.filter(item=>item.sku===escalation.sku).flatMap(item=>item.updates)
            .filter(update=>update.outcome===outcome&&update.reference===reference).reduce((sum,update)=>sum+update.quantity,0);
          if(quantity>r(received-used))throw new Error('Link a posted replacement receipt with enough unapplied units.');
        }
        if(escalation.kind==='Missing / short delivery'&&['Supplier credit','Corrected / cancelled'].includes(outcome)){
          const line=po.lines.find(item=>item.sku===escalation.sku);
          if(quantity>purchaseOutstanding(line))throw new Error('The resolved quantity exceeds the remaining supplier order.');
          const assigned=(po.shipments||[]).flatMap(item=>item.lines||[]).filter(item=>item.sku===line.sku).reduce((sum,item)=>sum+purchaseOutstanding(item),0);
          const unassigned=r(Math.max(0,purchaseOutstanding(line)-assigned));
          line.closed=r((line.closed||0)+quantity);
          let balance=quantity;
          for(const shipment of (po.shipments||[]).filter(item=>['Arrived','Part received'].includes(item.status))){
            const shipped=shipment.lines?.find(item=>item.sku===line.sku);
            if(!shipped||!balance)continue;
            const closed=Math.min(balance,purchaseOutstanding(shipped));
            shipped.closed=r((shipped.closed||0)+closed);balance=r(balance-closed);
            if(shipment.lines.every(item=>!purchaseOutstanding(item)))shipment.status='Closed short';
          }
          if(balance>unassigned)throw new Error('Mark the affected shipment arrived before closing its missing quantities.');
          if(po.lines.every(item=>!purchaseOutstanding(item)))po.status='Closed short';
          if(po.sourcePurchase)find(w,'purchases',po.sourcePurchase).status='Sourcing';
        }
        escalation.remaining=r(escalation.remaining-quantity);
      }
      escalation.owner=required(input.owner,'Escalation owner');
      escalation.due=escalation.remaining?required(input.due,'Next follow-up date'):'';
      escalation.status=!escalation.remaining?'Resolved':escalation.remaining<escalation.quantity?'Part resolved':'Open';
      escalation.updates.push({at:now,actor,outcome,reference,invoiceReference,note,quantity,evidence:evidence(input,quantity>0)});
      purchaseActivity(po,now,actor,'Escalation · '+outcome,escalation.id,[{sku:escalation.sku,quantity:quantity||escalation.remaining}],note);
      result=po;break;
    }
    case 'receipt': {
      if(input.funding !== undefined && !['Pending','Prepaid','Bought outright','Bought on credit'].includes(input.funding))throw new Error('Choose the original purchase terms.');
      const po=find(w,'purchases',input.id),replacement=!!input.replacement;
      if(!['Awaiting receipt','In transit','Part received'].includes(po.status)&&!(replacement&&['Received','Closed short'].includes(po.status)))throw new Error('This purchase is not awaiting receipt.');
      const reference=required(input.reference,'Receipt / packing slip reference');if(w.receipts.some(x=>x.reference.toLowerCase()===reference.toLowerCase()))throw new Error('This receipt reference has already been processed.');
      const shipments=(po.shipments||[]).filter(item=>item.id&&!['Received','Closed short'].includes(item.status));
      const shipment=shipments.find(item=>item.id===input.shipment);
      if((input.shipment&&!shipment)||(!replacement&&!shipment&&shipments.length))throw new Error('Select the shipment this receipt belongs to.');
      if(shipment?.status==='Ready for pickup')throw new Error('Record dispatch or arrival before accepting the shipment.');
      const packingSlip=required(input.packingSlip||shipment?.packingSlip||po.packingSlip,'Supplier packing slip');
      if(w.receipts.some(rec=>rec.purchase===po.id&&input.deliverySlip&&rec.deliverySlip?.trim().toLowerCase()===input.deliverySlip.trim().toLowerCase()))throw new Error('This supplier delivery slip was already received.');
      const ev=evidence(input,true),lines=validateLines(w,input.lines);const allSerials=new Set(w.receipts.flatMap(x=>x.lines.flatMap(l=>l.serials||[])));
      const arrivedAt=input.arrivedAt||now;
      if(!Number.isFinite(Date.parse(arrivedAt))||Date.parse(arrivedAt)>Date.parse(now))throw new Error('Enter an actual warehouse arrival date and time.');
      for(const l of lines){const ordered=po.lines.find(x=>x.sku===l.sku),p=product(w,l.sku);
        if(!ordered||(!replacement&&l.quantity>purchaseOutstanding(ordered)))throw new Error('Received quantity exceeds the outstanding order. Revise and approve purchasing first.');
        if(replacement&&!l.claim)throw new Error('Link the supplier return for every replacement line.');
        const shipped=shipment?.lines.find(line=>line.sku===l.sku);
        if(shipment&&(!shipped||l.quantity>purchaseOutstanding(shipped)))throw new Error('Received quantity exceeds the outstanding shipment quantity.');
        const damaged=stockQty(w,l.sku,l.damaged||0,true);if(damaged>l.quantity)throw new Error('Damaged quantity exceeds quantity received.');const serials=list(l.serials);
        if(serials.length&&(serials.length!==l.quantity||!Number.isInteger(l.quantity)))throw new Error('Provide one unique serial per received unit, or leave serials empty for quantity-only receipt.');
        if(p.serialTracked&&serials.length!==l.quantity)throw new Error('This SKU requires serial numbers for every unit.');
        for(const serial of serials){if(allSerials.has(serial))throw new Error('Duplicate serial number: '+serial);allSerials.add(serial);}
        if(l.claim){
          const claim=find(w,'movements',l.claim);
          if(claim.type!=='Supplier return'||claim.sku!==l.sku)throw new Error('Replacement must match a returned SKU.');
          if(replacement){
            const batch=find(w,'batches',claim.batch);
            if(!w.receipts.some(received=>received.purchase===po.id&&received.reference===batch.source))throw new Error('The return belongs to another supplier purchase.');
          }
          const replaced=w.receipts.flatMap(rec=>rec.lines).filter(line=>line.claim===l.claim).reduce((sum,line)=>sum+line.quantity,0);
          if(replaced+l.quantity>-claim.quantity)throw new Error('Replacement exceeds the returned quantity.');
          claim.creditStatus=replaced+l.quantity===-claim.quantity?'Replacement received':'Part replaced';
        }
        l.serials=serials;l.damaged=damaged;l.locations=receiptLocations(w,l,input.location);
        const receiptBatches=[];
        let acceptedOffset=0,damagedOffset=r(l.quantity-damaged);
        for(const place of l.locations){
          const accepted=r(place.quantity-place.damaged);
          const base={sku:l.sku,expiry:l.expiry||'',funding:input.funding||'Pending',received:now,cost:ordered.price,supplier:po.supplier,source:reference};
          for(const [quantity,blocked,location,offset] of [[accepted,0,place.location,acceptedOffset],[place.damaged,place.damaged,place.location+' / damaged hold',damagedOffset]]){
            if(!quantity)continue;
            const batch={...base,id:next(w,'BAT'),quantity,blocked,location,serials:serials.slice(offset,offset+quantity)};
            w.batches.push(batch);receiptBatches.push(batch.id);
          }
          acceptedOffset+=accepted;damagedOffset+=place.damaged;
        }
        l.batches=receiptBatches;
        if(!replacement)ordered.received=r(ordered.received+l.quantity);
        movement(w,now,actor,'Receipt',l.sku,l.quantity,reference,{batches:receiptBatches,blocked:damaged,evidence:ev});
        if(shipped)shipped.received=r(shipped.received+l.quantity);
      }
      if(shipment)shipment.status=shipment.lines.every(line=>!purchaseOutstanding(line))?(shipment.lines.some(line=>line.closed)?'Closed short':'Received'):'Part received';
      result={id:next(w,'REC'),purchase:po.id,shipment:shipment?.id||'',reference,packingSlip,invoice:input.invoice||'',deliverySlip:input.deliverySlip||'',signatureReference:String(input.signatureReference||'').trim(),locationNote:input.locationNote||'',terms:String(input.terms||'').trim(),paymentMethod:input.paymentMethod||'Pending',funding:input.funding||'Pending',at:now,arrivedAt,driver:String(input.driver||'').trim(),plate:String(input.plate||'').trim(),actor,lines,evidence:ev};w.receipts.push(result);po.receipts.push(result.id);
      if(po.lines.every(line=>!purchaseOutstanding(line)))po.status=po.lines.some(line=>line.closed)?'Closed short':'Received';
      else po.status='Part received';
      if(result.invoice)purchaseActivity(po,now,actor,'Supplier invoice linked',result.invoice,lines);
      purchaseActivity(po,arrivedAt,actor,'Warehouse arrival recorded',result.deliverySlip||reference,lines,[result.driver,result.plate].filter(Boolean).join(' · '));
      const locationNote=lines.flatMap(line=>line.locations.map(place=>`${line.sku} · ${place.quantity} at ${place.location}`)).join('; ');
      purchaseActivity(po,now,actor,'Warehouse receipt accepted',reference,lines,locationNote);
      allocateOutstanding(w,now);break;
    }
    case 'prepare': {
      const o=find(w,'orders',input.id);if(!['Confirmed','Part dispatched'].includes(o.status))throw new Error('This order is not available for preparation.');
      if(!o.lines.some(l=>l.allocations.some(a=>a.quantity>0)))throw new Error('No stock allocated to prepare. Receive stock or resolve reservations first.');
      o.status='Ready for dispatch';o.prepared={actor,at:now,packingSlip:next(w,'PACK'),dispatchSlip:next(w,'DSP'),lines:o.lines.map(l=>({sku:l.sku,quantity:l.quantity,dispatched:l.dispatched,allocated:l.allocations.reduce((s,a)=>s+a.quantity,0)})),evidence:evidence(input,true)};result=o;break;
    }
    case 'dispatch': {
      const o=find(w,'orders',input.id);if(o.status!=='Ready for dispatch')throw new Error('Only prepared orders can be dispatched once.');
      const collector=required(input.collector,'Collector / driver'),ev=evidence(input,true);const selections=input.lines?validateLines(w,input.lines):o.lines.map(l=>({sku:l.sku,quantity:l.quantity-l.dispatched})).filter(l=>l.quantity>0);
      if(!selections.length)throw new Error('No quantities to dispatch.');
      for(const line of selections){const l=o.lines.find(l=>l.sku===line.sku);if(!l||line.quantity>r(l.quantity-l.dispatched))throw new Error('Dispatch quantity exceeds the remaining order.');consume(w,l.allocations,l.sku,line.quantity,now,actor,'Dispatch',o.id,ev);l.dispatched=r(l.dispatched+line.quantity);l.allocations=l.allocations.filter(a=>a.quantity>0);}
      o.status=o.lines.every(l=>l.dispatched===l.quantity)?(input.mode==='Collected'?'Collected':'Dispatched'):'Part dispatched';o.history.push({at:now,actor,collector,signedSlip:input.signedSlip||'',materialPhoto:input.materialPhoto||'',status:o.status,lines:selections,evidence:ev,slip:o.prepared.dispatchSlip,prepared:structuredClone(o.prepared)});result=o;break;
    }
    case 'delivered': {const o=find(w,'orders',input.id);if(!['Collected','Dispatched'].includes(o.status))throw new Error('Record collection or dispatch before delivery confirmation.');o.status='Delivered';o.history.push({at:now,actor,status:'Delivered',evidence:evidence(input,true)});result=o;break;}
    case 'quickIssue': {
      const unknown=!input.sku;const quantity=unknown?qty(input.quantity):stockQty(w,input.sku,input.quantity),taker=required(input.taker,'Person taking material'),ev=evidence(input,true);
      if(unknown){required(input.description,'Unknown item description');if(!ev.files.length)throw new Error('Attach a photo for an unidentified item.');}
      const ref=required(input.reference,'Issue reference');if(w.quickIssues.some(q=>q.reference.toLowerCase()===ref.toLowerCase()))throw new Error('Quick issue reference already exists.');
      if(!unknown){product(w,input.sku);const a=takeAllocation(w,input.sku,quantity,now);consume(w,a,input.sku,quantity,now,actor,'Quick issue',ref,ev);}
      result={id:next(w,'ISS'),reference:ref,sku:input.sku||'',description:input.description||'',quantity,taker,actor,job:input.job||'',status:unknown?'Identify item':input.job?'Recorded':'Pending allocation',at:now,evidence:ev};w.quickIssues.push(result);break;
    }
    case 'resolveIssue': {
      const issue=find(w,'quickIssues',input.id);if(!['Identify item','Pending allocation'].includes(issue.status))throw new Error('This issue has already been resolved.');
      const job=required(input.job,'Job / allocation reference');if(!issue.sku){stockQty(w,input.sku,issue.quantity);consume(w,takeAllocation(w,input.sku,issue.quantity,now),input.sku,issue.quantity,now,actor,'Quick issue identified',issue.id,issue.evidence);issue.sku=input.sku;}
      issue.job=job;issue.status='Recorded';issue.resolved={at:now,actor};result=issue;break;
    }
    case 'correctIssueJob': {
      const issue=find(w,'quickIssues',input.id);
      if(!issue.sku||issue.status!=='Recorded')throw new Error('Resolve the pending issue first.');
      const job=required(input.job,'Correct job reference');
      if(job===issue.job)throw new Error('Select a different job.');
      issue.corrections ||= [];
      issue.corrections.push({at:now,actor,previous:issue.job,job,reason:required(input.reason,'Correction reason'),evidence:evidence(input,true)});
      issue.job=job;result=issue;break;
    }
    case 'damage': {
      const b=find(w,'batches',input.batch),n=stockQty(w,b.sku,input.quantity),occupied=reservedByBatch(w,now)[b.id]||0;
      if(n>b.quantity-b.blocked-occupied)throw new Error('Damage cannot block allocated stock. Resolve allocations first.');b.blocked=r(b.blocked+n);result=movement(w,now,actor,'Damage reported',b.sku,0,required(input.reference,'Reason / incident reference'),{batch:b.id,blocked:n,custodian:input.custodian||actor,evidence:evidence(input,true)});break;
    }
    case 'writeoff': {
      const b=find(w,'batches',input.batch),n=stockQty(w,b.sku,input.quantity);if(n>b.blocked)throw new Error('Report damage / hold the stock before writing it off.');required(input.approver,'Approving person');b.quantity=r(b.quantity-n);b.blocked=r(b.blocked-n);b.serials?.splice(0,Math.min(n,b.serials.length));result=movement(w,now,actor,'Write-off',b.sku,-n,required(input.reference,'Write-off reason'),{batch:b.id,approver:input.approver,evidence:evidence(input,true)});break;
    }
    case 'customerReturn': {
      const original=find(w,'movements',input.movement);if(!['Dispatch','Quick issue','Quick issue identified'].includes(original.type))throw new Error('Select an original outgoing movement.');const n=stockQty(w,original.sku,input.quantity),returned=w.movements.filter(m=>m.type==='Customer return'&&m.original===original.id).reduce((s,m)=>s+m.quantity,0);
      if(n> -original.quantity-returned)throw new Error('Return exceeds the unreturned original issue.');const p=product(w,original.sku),ev=evidence(input,true);const cost=original.batches?.reduce((s,b)=>s+b.quantity*b.cost,0)/(-original.quantity)||p.cost;
      const serials=list(input.serials),originalSerials=original.batches?.flatMap(b=>b.serials||[])||[],previous=w.movements.filter(m=>m.type==='Customer return'&&m.original===original.id).flatMap(m=>m.serials||[]);
      if(p.serialTracked||serials.length){if(serials.length!==n||new Set(serials).size!==serials.length||serials.some(s=>!originalSerials.includes(s)||previous.includes(s)))throw new Error('Return serials must match unique units on the original outgoing movement.');}
      const b={id:next(w,'BAT'),sku:p.id,quantity:n,blocked:n,received:now,cost,location:'Returns / inspection',source:original.id,serials};w.batches.push(b);result=movement(w,now,actor,'Customer return',p.id,n,required(input.reference,'Return reason'),{original:original.id,batch:b.id,serials,evidence:ev});break;
    }
    case 'releaseDamage': {const b=find(w,'batches',input.batch),n=stockQty(w,b.sku,input.quantity);if(n>b.blocked)throw new Error('Quantity exceeds blocked stock.');b.blocked=r(b.blocked-n);result=movement(w,now,actor,'Inspection released',b.sku,0,required(input.reference,'Inspection outcome'),{batch:b.id,released:n,evidence:evidence(input,true)});allocateOutstanding(w,now);break;}
    case 'supplierReturn': {
      const b=find(w,'batches',input.batch),n=stockQty(w,b.sku,input.quantity),ev=evidence(input,true),occupied=reservedByBatch(w,now)[b.id]||0;
      if(n>b.quantity-occupied)throw new Error('Cannot return stock already allocated to an order.');const blockedUsed=Math.min(n,b.blocked);b.blocked=r(b.blocked-blockedUsed);b.quantity=r(b.quantity-n);b.serials?.splice(0,Math.min(n,b.serials.length));result=movement(w,now,actor,'Supplier return',b.sku,-n,required(input.reference,'Supplier return / credit reference'),{batch:b.id,evidence:ev,creditStatus:'Awaiting supplier credit / replacement'});break;
    }
    case 'transfer': {const b=find(w,'batches',input.batch),n=stockQty(w,b.sku,input.quantity),occupied=reservedByBatch(w,now)[b.id]||0;if(n>b.quantity-b.blocked-occupied)throw new Error('Transfer only unblocked, unallocated stock.');const dest=required(input.location,'Destination location');if(dest===b.location)throw new Error('Choose a different destination.');const serials=b.serials?.splice(0,Math.min(n,b.serials.length))||[];b.quantity=r(b.quantity-n);const moved={...b,id:next(w,'BAT'),quantity:n,blocked:0,serials,location:dest};w.batches.push(moved);result=movement(w,now,actor,'Transfer',b.sku,0,required(input.reference,'Transfer reason'),{from:b.location,to:dest,transferred:n,evidence:evidence(input,true)});break;}
    case 'count': {
      const p=product(w,input.sku),counted=stockQty(w,input.sku,input.quantity,true),reference=required(input.reference,'Stocktake reference');if(w.counts.some(c=>c.reference.toLowerCase()===reference.toLowerCase()&&c.sku===p.id))throw new Error('This product already has a count for that stocktake reference.');
      result={id:next(w,'CNT'),sku:p.id,reference,counted,originalRef:input.originalRef||'',varianceType:input.varianceType||'',recorded:stockPosition(w,p.id,now).onHand,status:'Awaiting approval',actor,at:now,reason:required(input.reason,'Count notes / variance reason'),evidence:evidence(input,true),basis:w.movements.filter(m=>m.sku===p.id).map(m=>m.id).join('|')};w.counts.push(result);break;
    }
    case 'explainCount': {
      const count=find(w,'counts',input.id);
      if(count.status!=='Awaiting approval')throw new Error('Only an open count can be explained.');
      count.reviews ||= [];
      const previous=count.varianceType||'Unexplained';
      count.varianceType=required(input.varianceType,'Reason');
      count.originalRef=required(input.originalRef,'Related record or incident');
      count.reviews.push({actor,at:now,previous,reason:count.varianceType,originalRef:count.originalRef,note:required(input.note,'Explanation'),evidence:evidence(input,true)});
      result=count;break;
    }
    case 'approveCount': {
      const count=find(w,'counts',input.id);if(count.status!=='Awaiting approval')throw new Error('This count has already been approved.');required(input.reason,'Approval / variance explanation');
      const basis=w.movements.filter(m=>m.sku===count.sku).map(m=>m.id).join('|');if(basis!==count.basis)throw new Error('Stock moved after this count. Record a fresh count before approval.');const s=stockPosition(w,count.sku,now),difference=r(count.counted-s.onHand),p=product(w,count.sku);
      if(difference && ['Human Error','System Error'].includes(count.varianceType)){
        required(count.originalRef,'Original record reference');
        if(w.counts.some(c=>c.id!==count.id&&c.sku===count.sku&&c.status==='Approved'&&c.originalRef===count.originalRef&&c.approval?.difference))throw new Error('A correction for this record was already posted.');
      }
      if(difference && ['Unexplained','Broken','Count matches'].includes(count.varianceType))throw new Error('Resolve the cause or record the damaged units on hand, then enter a fresh count.');
      if(difference<0)consume(w,takeAllocation(w,p.id,-difference,now),p.id,-difference,now,actor,'Stocktake adjustment',count.id,count.evidence);
      if(difference>0){const b={id:next(w,'BAT'),sku:p.id,quantity:difference,blocked:0,received:now,cost:p.cost,location:p.location,source:count.id,serials:[]};if(p.serialTracked)throw new Error('Serial-tracked increases require a documented receipt with serials.');w.batches.push(b);movement(w,now,actor,'Stocktake adjustment',p.id,difference,count.id,{batch:b.id,evidence:count.evidence});}
      count.status='Approved';count.approval={actor,at:now,reason:input.reason,difference};allocateOutstanding(w,now);result=count;break;
    }
    case 'offer': {product(w,input.sku);find(w,'suppliers',input.supplier);result={id:next(w,'OFFER'),sku:input.sku,supplier:input.supplier,price:qty(input.price,true),minimum:qty(input.quantity),expires:required(input.expires,'Offer expiry'),notes:required(input.notes,'Offer / negotiation notes'),at:now,actor,evidence:evidence(input,true)};w.offers.push(result);break;}
    case 'refresh': {result={id:'Inventory allocation refresh'};break;}
    default:throw new Error('Unknown inventory operation.');
  }
  log(w,now,actor,input.type,`${result.id||result.reference||''}${input.reason?' · '+input.reason:''}`);
  return {warehouse:w,result};
}
