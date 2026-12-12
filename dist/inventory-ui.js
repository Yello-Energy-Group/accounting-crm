import {inventoryRows,renderFront,lockedItem,assignedSku,skuCategories} from './front-register.js';
import { warehouseFromLegacy, warehouseCommand, stockPosition, legacyProjection, sourcingLines, purchaseFulfilment } from './inventory-domain.js';
import { money, preciseMoney, csv } from './domain.js';
import {emptyWarehouse,parseCatalogueReview} from './inventory-workspace.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const q=n=>new Intl.NumberFormat('en-AU',{maximumFractionDigits:3}).format(n);
const stamp=d=>d?new Intl.DateTimeFormat('en-AU',{dateStyle:'medium',timeStyle:'short',timeZone:'Australia/Sydney'}).format(new Date(d)):'—';
const badge=(text,colour='neutral')=>`<span class="pill ${colour}">${esc(text)}</span>`;
const btn=(action,text,id='',primary=false)=>`<button type="button" class="button ${primary?'primary':'secondary'}" data-inv="${action}" data-id="${esc(id)}">${text}</button>`;
const input=(name,label,value='',type='text',attrs='')=>`<label class="inv-field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
const select=(name,label,options,value='')=>`<label class="inv-field"><span>${label}</span><select name="${name}">${options.map(o=>{const [v,l]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}" ${v===value?'selected':''}>${esc(l)}</option>`;}).join('')}</select></label>`;
const table=(heads,rows)=>`<div class="table-wrap"><table class="inv-table"><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows||`<tr><td colspan="${heads.length}" class="inv-empty">No records yet.</td></tr>`}</tbody></table></div>`;
const panel=(title,sub,body,actions='')=>`<section class="panel inv-panel"><div class="panel-header"><div><h2>${title}</h2><p>${sub}</p></div><div class="inv-actions">${actions}</div></div>${body}</section>`;
export function createInventoryWorkspace({getState,commit,render:rerender,toast,startEmpty=false}) {
  let tab='stock',search='',category='',brand='',catalogueSearch='',grouped=false,lastActor='',formContext=null,busy=false;
  getState().warehouse=startEmpty?(getState().warehouse||emptyWarehouse()):warehouseFromLegacy(getState());
  const w=()=>getState().warehouse;
  const p=sku=>w().products.find(x=>x.id===sku);
  const label=sku=>p(sku)?.name||sku;
  const supplier=id=>w().suppliers.find(s=>s.id===id)?.name||id;
  const tabs=[['stock','Stock & Demand'],['products','Products & Suppliers'],['orders','Sales & Dispatch'],['holds','Rep Reservations'],['purchases','Purchasing'],['receiving','Receiving'],['issues','Quick Issues'],['control','Returns & Adjustments'],['counts','Stocktakes'],['planner','Buying Planner'],['valuation','Valuation'],['history','Evidence & History']];
  const dialog=document.createElement('dialog');dialog.id='inventory-dialog';dialog.className='inv-dialog';document.body.append(dialog);
  const catalogueInput=document.createElement('input');catalogueInput.type='file';catalogueInput.accept='.json,application/json';catalogueInput.hidden=true;document.body.append(catalogueInput);
  catalogueInput.addEventListener('change',async()=>{const file=catalogueInput.files[0];if(!file)return;try{if(file.size>4*1024*1024)throw new Error('Use a catalogue review file under 4 MB.');const data=JSON.parse(await file.text()),rows=parseCatalogueReview(data);showForm('Load catalogue review',`<p class="dialog-copy">${rows.length} source rows will be added to the review queue. No products or stock quantities are created until each SKU is reviewed.</p>`,()=>({type:'catalogueReview',rows,sourceUrl:data.sourceUrl}));}catch(e){toast(e.message);}finally{catalogueInput.value='';}});
  function save(command){
    if (command.type === 'product') command.sku = assignedSku(w(),command.category,command.catalogueSource);
    const x=warehouseCommand(w(),command);commit(x.warehouse);return x.result;}
  function navigation(){return `<div class="inv-nav" role="tablist" aria-label="Inventory workspaces">${tabs.map(([id,title])=>`<button role="tab" id="inv-tab-${id}" aria-controls="inv-panel" aria-selected="${tab===id}" class="${tab===id?'active':''}" data-inv="tab" data-id="${id}">${title}</button>`).join('')}</div>`;}
  function overview(){
    const positions=w().products.map(x=>({...x,s:stockPosition(w(),x.id)}));
    const filtered=positions.filter(x=>(!category||x.category===category)&&(!brand||x.brand===brand)&&`${x.id} ${x.name} ${x.model} ${x.barcode}`.toLowerCase().includes(search.toLowerCase()));
    const filters=`<div class="inv-filters"><label class="search-field"><input id="inv-search" aria-label="Search SKU, model or barcode" value="${esc(search)}" placeholder="Search SKU, model or barcode…"></label>${select('category-filter','Product group',[['','All groups'],...Array.from(new Set(positions.map(x=>x.category)))],category)}${select('brand-filter','Brand',[['','All brands'],...Array.from(new Set(positions.map(x=>x.brand)))],brand)}${btn('group',grouped?'Show exact products':'Group by brand / category')}</div>`;
    let rows;
    if(grouped){const groups=new Map();for(const x of filtered){const key=[x.category,x.brand,x.unit].join('|');if(!groups.has(key))groups.set(key,{category:x.category,brand:x.brand,unit:x.unit,products:0,s:{onHand:0,blocked:0,sold:0,holds:0,available:0,incoming:0,shortage:0}});const g=groups.get(key);g.products++;for(const k in g.s)g.s[k]+=x.s[k];}rows=[...groups.values()].map(g=>`<tr><td><strong>${esc(g.brand)}</strong><small>${esc(g.category)} · ${g.products} SKUs · ${esc(g.unit)}</small></td>${['onHand','blocked','sold','holds','available','incoming','shortage'].map(k=>`<td class="num ${k==='available'?'inv-available':''}">${q(g.s[k])}</td>`).join('')}<td colspan="4">View exact SKUs for reorder decisions</td></tr>`).join('');}
    else rows=filtered.map(x=>`<tr><td class="inv-product"><button data-inv="detail" data-id="${esc(x.id)}">${esc(x.brand)} · ${esc(x.model)}</button><small>${esc(x.id)} · ${esc(x.category)} · ${esc(x.unit)}${x.obsolete?' · Discontinued':''}</small></td><td class="num">${q(x.s.onHand)}</td><td class="num">${q(x.s.blocked)}</td><td class="num">${q(x.s.sold)}<small>${q(x.s.allocated)} allocated</small></td><td class="num">${q(x.s.holds)}</td><td class="num inv-available">${q(x.s.available)}</td><td class="num">${q(x.s.incoming)}</td><td class="num ${x.s.shortage?'negative':''}">${q(x.s.shortage)}</td><td class="num">${q(x.min)}</td><td>${q(x.target)}</td><td>${x.s.available<x.min||x.s.shortage?badge('Reorder','amber'):badge('Covered','teal')}</td><td>${btn('buy-product','Plan purchase',x.id)}</td></tr>`).join('');
    return filters+panel('Stock & demand overview','Sold = outstanding confirmed demand. Available excludes blocked stock, sales allocations and active rep holds.',table(['Brand / model / SKU','On hand','Blocked','Sold / outstanding','Rep holds','Available','Incoming','Short','Minimum','Target','Status','Buying'],rows),btn('new-order','Add confirmed sale','',true)+btn('new-hold','Reserve stock'))+`<div class="inv-explainer"><strong>One quantity record, different commitments.</strong> Reservations do not reduce on-hand. Dispatch does. Incoming stock is shown separately and is not available until received. Group totals stay separated by stock unit.</div>`;
  }
  function activeInventory(){
    const received=new Map();
    for(const order of w().purchases){
      for(const line of order.lines){
        if(line.received>0) received.set(line.sku,(received.get(line.sku)||0)+line.received);
      }
    }
    const rows=w().products.filter(item=>received.has(item.id)).map(item=>{
      const position=stockPosition(w(),item.id);
      return `<tr><td class="inv-product"><button data-inv="detail" data-id="${esc(item.id)}">${esc(item.name)}</button></td><td>${esc(item.id)}</td><td>${esc(item.category)}</td><td>${esc(item.unit)}</td><td class="num">${q(received.get(item.id))}</td><td class="num">${q(position.onHand)}</td><td class="num">${q(position.available)}</td></tr>`;
    }).join('');
    return panel('Active Inventory','Products appear after the first purchase receipt. Quantities are shown in each product’s stock unit.',
      table(['Product name','SKU','Category','Unit','Total received','On hand','Available'],rows||'<tr><td colspan="7" class="inv-empty">No purchases received yet. Record a receipt in <a href="#receiving">Purchasing &amp; Receiving</a> to see the product here.</td></tr>'));
  }
  function products(){return renderFront('inventoryitems',w());}
  function orders(){return panel('Sales orders & warehouse dispatch','Manual orders now; Sales CRM connection pending. Each order can contain several product groups.',table(['Order / customer','Product requirements','State','Documents & next step'],[...w().orders].reverse().map(o=>`<tr><td><strong>${esc(o.reference)}</strong><small>${esc(o.customer)} · ${esc(o.rep)}<br>${stamp(o.created)}${o.requiredDate?'<br>Required '+esc(o.requiredDate):''}</small></td><td>${orderSummary(o)}</td><td>${badge(o.status,o.status==='Ready for dispatch'?'teal':o.status==='Cancelled'?'neutral':'amber')}</td><td><div class="inv-actions">${['Confirmed','Part dispatched'].includes(o.status)?btn('prepare','Prepare / packing slip',o.id):''}${o.prepared?btn('slips','Packing & dispatch slips',o.id):''}${btn('order-history','Evidence / handovers',o.id)}${['Confirmed','Part dispatched'].includes(o.status)&&o.lines.some(l=>l.quantity-l.dispatched-l.allocations.reduce((n,a)=>n+a.quantity,0)>0)?btn('buy-shortages','Buy shortages',o.id):''}${o.status==='Ready for dispatch'?btn('dispatch','Record pickup / dispatch',o.id,true):''}${['Collected','Dispatched'].includes(o.status)?btn('delivered','Confirm delivered',o.id):''}${['Confirmed','Ready for dispatch'].includes(o.status)&&!o.lines.some(l=>l.dispatched)?btn('cancel-order','Cancel',o.id):''}</div></td></tr>`).join('')),btn('new-order','Add confirmed sale','',true));}
  function holds(){return panel('Rep reservations','Unsold opportunity holds are separate from confirmed sales. Expired holds do not consume availability.',table(['Product / opportunity','Rep / reason','Quantity','Expiry / status','Actions'],[...w().holds].reverse().map(h=>{const active=h.status==='Active'&&new Date(h.expires)>new Date();return `<tr><td>${esc(label(h.sku))}<small>${esc(h.opportunity)}</small></td><td>${esc(h.rep)}<small>${esc(h.reason)}${h.approver?'<br>Approved: '+esc(h.approver):''}</small></td><td>${q(h.quantity)}</td><td>${stamp(h.expires)}<small>${active?'Active':h.status==='Active'?'Expired':h.status}</small></td><td>${active?btn('convert-hold','Convert to sale',h.id,true)+btn('release-hold','Release',h.id):''}</td></tr>`;}).join('')),btn('new-hold','New rep reservation','',true)+btn('refresh','Refresh allocations'));}
  const purchaseById=id=>w().purchases.find(po=>po.id===id);
  const purchaseUrl=(id,view='')=>`#purchaseandreceive/${encodeURIComponent(id)}${view?'/'+view:''}`;
  function purchaseName(po) {
    const client=po.client||po.job||'Bulk replenishment';
    return `${client} PO - ${po.reference.replace(/^PO\s*[-#:]\s*/i,'')}`;
  }
  const receivableStatuses=['Awaiting receipt','In transit','Part received'];
  const purchaseDate=new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'short',year:'numeric',timeZone:'Australia/Sydney'});
  let purchaseQuery='', purchaseFilter='all';
  const purchaseFilters=[['all','All orders'],['sourcing','Sourcing'],['review','Supplier confirmation'],['incoming','Incoming'],['late','Late'],['received','Received']];
  const purchaseDateLabel=value=>value?purchaseDate.format(new Date(`${value.slice(0,10)}T12:00:00+10:00`)):'—';
  function purchaseSummary(po) {
    const children=w().purchases.filter(order=>order.sourcePurchase===po.id);
    const childIds=new Set([po.id,...children.map(order=>order.id)]);
    const receipts=w().receipts.filter(rec=>childIds.has(rec.purchase));
    const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).format();
    return {children,receipts,...purchaseFulfilment(po,children,today,receipts)};
  }
  function receiptStorage(line, receipt) {
    const batches=w().batches.filter(batch=>line.batches?.includes(batch.id)||(!line.batches&&batch.source===receipt.reference&&batch.sku===line.sku));
    if(line.locations?.length)return line.locations.map(place=>{
      const good=place.quantity-place.damaged, locations=[];
      if(good)locations.push(`${q(good)} at ${place.location}`);
      if(place.damaged)locations.push(`${q(place.damaged)} at ${place.location} / damaged hold`);
      return locations.join(' · ');
    }).join(' · ');
    return batches.map(batch=>`${batch.id}: ${batch.location}`).join(' · ');
  }
  function receiptRegister(receipts) {
    return table(['Receipt / arrival','Documents','Material / storage','Receiver'],receipts.slice().reverse().map(rec=>`<tr>
      <td>${esc(rec.reference)}<small>${stamp(rec.arrivedAt||rec.at)} · ${esc([rec.driver,rec.plate].filter(Boolean).join(' · '))}</small></td>
      <td>${esc(rec.invoice||'—')}<small>Packing ${esc(rec.packingSlip)} · Delivery ${esc(rec.deliverySlip||'—')}</small></td>
      <td>${rec.lines.map(line=>`<div>${esc(label(line.sku))} · ${q(line.quantity)}<small>${esc(receiptStorage(line,rec)||rec.locationNote||'—')}</small></div>`).join('')}</td>
      <td>${esc(rec.actor)} ${btn('receipt-evidence','Evidence',rec.id)}</td></tr>`).join(''));
  }
  function purchaseActions(po, inDetail=false) {
    if(po.availability) {
      if(po.status!=='Sourcing')return '';
      return btn('source-availability','Record availability',po.id,true)+btn('release-supplier','Release supplier purchase',po.id);
    }
    if(po.status==='Cancelled')return '';
    const awaitingConfirmation=['PO sent','Quote review'].includes(po.status);
    const review=awaitingConfirmation?btn('quote',po.quote?'Update supplier Sales Order':'Record supplier Sales Order',po.id):'';
    return review+(po.status==='Quote review'?btn('approve-quote','Review & confirm',po.id,true):'')+
      (po.status==='Confirmed to supplier'?btn('supplier-order','Supplier order & slip',po.id):'')+
      (['Awaiting receipt','Part received'].includes(po.status)?btn('supplier-collection','Record dispatch or pickup',po.id):'')+
      (receivableStatuses.includes(po.status)?btn('receive','Accept delivery',po.id,true):'')+
      (inDetail?btn('follow-up','Record follow-up',po.id)+btn('payment','Record payment',po.id)+
        (awaitingConfirmation&&po.sourcePurchase&&!po.payments?.length?btn('return-to-sourcing','Return to sourcing',po.id):''):'');
  }
  function purchaseRegister() {
    const orders=w().purchases.filter(po=>!po.sourcePurchase).slice().reverse().map(po=>({po,...purchaseSummary(po)}));
    function matches(order, filter) {
      if(filter==='sourcing')return order.status==='Sourcing';
      if(filter==='review')return ['Awaiting Sales Order','Sales Order review'].includes(order.status);
      if(filter==='incoming')return ['Awaiting arrival','In transit','Part received'].includes(order.status);
      if(filter==='late')return order.late;
      if(filter==='received')return order.status==='Received';
      return true;
    }
    const dashboard=`<section class="purchase-dashboard" aria-label="Order dashboard">${purchaseFilters.map(([key,title])=>`<button type="button" data-inv="purchase-filter" data-id="${key}" aria-pressed="${purchaseFilter===key}"><span>${title}</span><strong>${orders.filter(order=>matches(order,key)).length}</strong></button>`).join('')}</section>`;
    const search=`<form data-purchase-search role="search" aria-label="Search purchase orders"><label><span>Search orders</span><input name="query" type="search" value="${esc(purchaseQuery)}" placeholder="PO, supplier, job, SKU or product"></label>${select('stage','Status',purchaseFilters,purchaseFilter)}<button class="button primary" type="submit">Search</button>${btn('purchase-clear','Clear')}</form>`;
    const terms=purchaseQuery.toLowerCase().split(/\s+/).filter(Boolean);
    const filtered=orders.filter(order=>{
      if(!matches(order,purchaseFilter))return false;
      const {po,children,lines}=order;
      const text=[purchaseName(po),po.reference,po.job,supplier(po.supplier),...children.flatMap(child=>[child.reference,supplier(child.supplier),child.supplierOrder]),...lines.flatMap(line=>[line.sku,label(line.sku)])].join(' ').toLowerCase();
      return terms.every(term=>text.includes(term));
    });
    const rows=filtered.map(({po,children,lines,status,completed,expected,late})=>{
      const names=[...new Set((children.some(child=>child.status!=='Cancelled')?children.filter(child=>child.status!=='Cancelled').map(child=>child.supplier):[po.supplier]).map(supplier))].join(', ');
      return `<tr><td><a class="record-link purchase-truncated" href="${purchaseUrl(po.id)}" title="${esc(purchaseName(po))}">${esc(purchaseName(po))}</a></td>
        <td><span class="purchase-truncated" title="${esc(po.job)}">${esc(po.job)}</span></td><td><span class="purchase-truncated" title="${esc(names)}">${esc(names)}</span></td>
        <td>${badge(status,status==='Received'?'teal':status==='Cancelled'?'neutral':'amber')}</td><td>${completed} of ${lines.length} lines${lines.some(line=>line.damaged)?' · Damage recorded':''}</td>
        <td>${esc(purchaseDateLabel(expected))}${late?' '+badge('Late','amber'):''}</td></tr>`;
    }).join('');
    const register=table(['Client / PO number','Job / purpose','Supplier','Fulfilment status','Received in full','Next expected arrival'],rows||'<tr><td colspan="6" class="inv-empty">No purchase orders match.</td></tr>');
    return `<div class="front-register purchase-register">${dashboard}${search}${panel('Purchase orders',`${filtered.length} of ${orders.length} orders`,register,btn('new-purchase','Record approved PO','',true))}</div>`;
  }
  function purchases(receiving=false){
    if(!receiving)return purchaseRegister();
    const list=w().purchases.filter(po=>[...receivableStatuses,'Received'].includes(po.status));
    const rows=list.slice().reverse().map(po=>{
      const source=po.sourcePurchase&&purchaseById(po.sourcePurchase);
      const items=po.lines.map(line=>`<div>${esc(label(line.sku))} · ${q(line.received)} of ${q(line.quantity)} received</div>`).join('');
      return `<tr><td><a href="${purchaseUrl(po.id,'orders')}">${esc(po.reference)}</a><small>${esc(supplier(po.supplier))}${source?' · '+esc(source.reference):''}</small></td><td>${items}</td><td>${esc(purchaseDateLabel(po.expected))}</td><td>${badge(po.status,po.status==='Received'?'teal':'amber')}</td><td><a href="${purchaseUrl(po.id,'orders')}">Open order</a></td></tr>`;
    }).join('');
    return panel('Warehouse receiving','',table(['Supplier purchase','Material','Expected arrival','Status','Order'],rows))+
      panel('Accepted deliveries','',receiptRegister(w().receipts));
  }
  function purchaseDetail(detail) {
    const [id,section]=detail.split('/');
    const po=purchaseById(id);
    const back='<a class="purchase-back" href="#purchaseandreceive">‹ Back to purchase orders</a>';
    if(!po)return `${back}<p>Purchase order unavailable in this browser.</p>`;
    const {children,receipts,lines,status}=purchaseSummary(po);
    const source=po.sourcePurchase&&purchaseById(po.sourcePurchase);
    const orders=[po,...children];
    const events=orders.flatMap(order=>(order.activity||[]).filter(event=>order===po||event.action!=='Supplier purchase released').map(event=>({...event,order:order.reference})));
    const timeline=table(['When / by','Material / quantity','Activity','Reference / details'],events.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)).map(event=>event.lines.map(line=>`<tr>
      <td>${stamp(event.at)}<small>${esc(event.actor)}</small></td><td>${esc(label(line.sku))} · ${q(line.quantity)}</td>
      <td>${esc(event.action)}<small>${esc(event.order)}</small></td><td>${esc(event.reference||'—')}<small>${esc(event.note)}</small></td></tr>`).join('')).join(''));
    const sourcing=po.availability?'<h3>Material sourcing</h3>'+table(['Material / requested','Released / to source','Supplier availability'],sourcingLines(w(),po).map(line=>{
      const reports=new Map(po.availability.filter(entry=>entry.sku===line.sku).map(entry=>[entry.supplier,entry]));
      const details=[...reports.values()].map(entry=>`<div>${esc(supplier(entry.supplier))} · ${esc(entry.status)} · ${q(entry.quantity)}<small>${esc(entry.contact)} · ${esc(entry.method)} · ${esc(entry.reference)} · ${stamp(entry.contactedAt||entry.at)}${entry.expected?' · Expected '+esc(entry.expected):''}</small></div>`).join('');
      return `<tr><td>${esc(label(line.sku))} · ${q(line.quantity)}</td><td>${q(line.released)} released · ${q(line.remaining)} to source</td><td>${details||'No supplier contact recorded'}</td></tr>`;
    }).join('')):'';
    const linked=children.length?table(['Supplier purchase','Supplier','Status','Expected arrival'],children.map(order=>`<tr>`+
      `<td><a href="${purchaseUrl(order.id,'orders')}">${esc(order.reference)}</a></td>`+
      `<td>${esc(supplier(order.supplier))}</td><td>${esc(order.status)}</td><td>${esc(purchaseDateLabel(order.expected))}</td></tr>`).join('')):'<p>No supplier purchases released.</p>';
    const documents=po.quote?`<h3>${esc(po.quote.documentType||'Supplier quote')} ${esc(po.quote.reference)}</h3>${showEvidence(po.quote.evidence)}`:'';
    const followUps=(po.followUps||[]).map(f=>`<tr><td>${stamp(f.at)} · ${esc(f.kind)}</td><td>${esc(label(f.sku))} · ${q(f.quantity)}</td><td>${esc(f.owner)} · ${esc(f.due)}</td><td>${esc(f.status)}</td><td>${esc(f.note)} ${showEvidence(f.evidence)}</td></tr>`).join('');
    const progress=table(['Material','Released','Warehouse receipt progress','Outstanding'],lines.map(line=>{
      const labelText=label(line.sku), received=`${q(line.received)} of ${q(line.quantity)} ${p(line.sku)?.unit||''}`.trim();
      return `<tr><td>${esc(labelText)}<small>${esc(line.sku)}</small></td><td>${q(line.released)}</td><td class="purchase-progress-cell">`+
        `<progress value="${line.received}" max="${line.quantity}" aria-label="Warehouse receipt progress for ${esc(labelText)}"></progress>`+
        `<small>${esc(received)} received${line.damaged?' · '+q(line.damaged)+' recorded damaged':''}</small></td><td>${q(line.remaining)}</td></tr>`;
    }).join(''));
    const transport=po.collection?`<h3>Latest dispatch or pickup</h3><p>${esc([po.collection.mode,po.collection.organiser,po.collection.carrier,po.collection.collector,po.collection.expected].filter(Boolean).join(' · '))}</p>`+showEvidence(po.collection.evidence):'';
    const tabs=[['progress','Item progress'],...(po.availability?[['sourcing','Sourcing']]:[]),['orders','Supplier orders'],['activity','Activity'],['receipts','Receipts']];
    const active=tabs.some(([key])=>key===section)?section:'progress';
    const nav=`<nav class="purchase-detail-tabs" aria-label="Purchase order views">${tabs.map(([key,title])=>`<a href="${purchaseUrl(po.id,key==='progress'?'':key)}" ${active===key?'aria-current="page"':''}>${title}</a>`).join('')}</nav>`;
    const sections={progress,sourcing:`<div class="inv-actions">${purchaseActions(po)}</div>${sourcing}`,
      orders:po.availability?linked:`<div class="inv-actions">${purchaseActions(po,true)}<a class="button secondary" href="#inventoryfunding">Prepaid &amp; credit inventory</a></div>${documents}${po.shippingEvidence?showEvidence(po.shippingEvidence):''}${transport}`,
      activity:timeline+(followUps?'<h3>Follow-ups</h3>'+table(['Follow-up','Material','Owner / due','Status','Update'],followUps):''),
      receipts:receiptRegister(receipts)};
    return `<section class="purchase-order-page">${back}<div class="purchase-detail-summary">${badge(status)}<span>${esc(po.job)}</span>${po.sourceApproval?`<span>Approval ${esc(po.sourceApproval)}</span>`:''}${source?`<a href="${purchaseUrl(source.id,'orders')}">${esc('Source PO '+source.reference)}</a>`:''}</div>`+
      nav+`<div class="purchase-detail-content">${sections[active]}</div></section>`;
  }
  function issues(){return `<div class="inv-explainer"><strong>Fast morning pickups.</strong> Record known stock immediately; assign the job later if needed. Unknown material requires a photo and remains visibly unresolved until identified. Assigning a job never deducts stock a second time.</div>`+panel('Quick material issues','Use this handover record whenever there is no prepared dispatch order.',table(['Issue / date','Material','Taken by / released by','Job / status','Action'],[...w().quickIssues].reverse().map(x=>`<tr><td>${esc(x.reference)}<small>${stamp(x.at)}</small></td><td>${esc(x.sku?label(x.sku):x.description)}<small>${q(x.quantity)} ${x.sku?esc(p(x.sku).unit):'unidentified units'}</small></td><td>${esc(x.taker)}<small>Released by ${esc(x.actor)}</small></td><td>${esc(x.job||'Job not assigned')}<small>${badge(x.status,x.status==='Recorded'?'teal':'amber')}</small></td><td>${x.status!=='Recorded'?btn('resolve-issue','Resolve / assign job',x.id):btn('correct-job','Correct job',x.id)}${btn('issue-evidence','Evidence',x.id)}</td></tr>`).join('')),btn('quick-issue','Quick material issue','',true));}
  function adjustments(){return panel('Returns, damage & stock movements','Stock corrections retain their source, evidence, responsible person and approval.',operationTable())+panel('Batches & locations','FIFO uses receipt date. Blocked and allocated units cannot be silently moved or written off.',table(['Batch / receipt source','Product','Location','Received','On hand / blocked','Cost reference'],w().batches.filter(b=>b.quantity>0).map(b=>`<tr><td>${esc(b.id)}<small>${esc(b.source)}</small></td><td>${esc(label(b.sku))}</td><td>${esc(b.location)}</td><td>${stamp(b.received)}</td><td>${q(b.quantity)} / ${q(b.blocked)}</td><td>${money(b.cost)} / ${esc(p(b.sku).unit)}</td></tr>`).join('')));}
  function counts(){return `<div class="inv-explainer"><strong>Opening and monthly stocktakes.</strong> Enter a count per SKU, add evidence and investigate the difference before approval. A count must be repeated if stock moves before approval. Existing allocations are protected.</div>`+panel('Stocktake counts & approvals','Use one reference for a monthly count and a separate line for each product.',table(['Count / product','Recorded','Counted','Difference','Evidence / status','Approval'],[...w().counts].reverse().map(c=>`<tr><td>${esc(c.reference)}<small>${esc(label(c.sku))}<br>${stamp(c.at)} · ${esc(c.actor)}</small></td><td>${q(c.recorded)}</td><td>${q(c.counted)}</td><td class="${c.counted!==c.recorded?'negative':''}">${q(c.counted-c.recorded)}</td><td>${esc(c.varianceType||'')+' · '+esc(c.reason)+' '+badge(c.status,c.status==='Approved'?'teal':'amber')}${btn('count-evidence','Evidence',c.id)}</td><td>${c.status==='Awaiting approval'?btn('explain-count','Explain',c.id)+btn('approve-count','Review & approve',c.id):esc(c.approval.actor)+'<small>'+esc(c.approval.reason)+'</small>'}</td></tr>`).join('')),btn('new-count','Record stocktake count','',true));}
  let salesDays='30';
  function salesActivity(){
    const cutoff=Date.now()-Number(salesDays)*86400000;
    return panel('Product sales and stock rotation','Review units dispatched and returned during the selected period.',select('sales-days','Period',['7','30','60','90','365'].map(d=>[d,d+' days']),salesDays)+table(['SKU','Dispatched','Returned','Net units','Last dispatch','On hand','Remaining cost','Specials review'],w().products.map(item=>{
      const moves=w().movements.filter(m=>m.sku===item.id);
      const sales=moves.filter(m=>m.type==='Dispatch');
      const period=moves.filter(m=>Date.parse(m.at)>=cutoff);
      const sold=-period.filter(m=>m.type==='Dispatch').reduce((s,m)=>s+m.quantity,0);
      const returned=period.filter(m=>m.type==='Customer return'&&sales.some(s=>s.id===m.original)).reduce((s,m)=>s+m.quantity,0);
      const pos=stockPosition(w(),item.id);
      return '<tr>'+[item.id,q(sold),q(returned),q(sold-returned),sales.length?stamp(sales[0].at):'—',q(pos.onHand),preciseMoney(pos.value),pos.available>0&&!sold?'No dispatch this period':'—'].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>';
    }).join('')));
  }
  function planner(){const now=Date.now();return salesActivity()+ panel('Demand & buying planner','Firm outstanding sales, possible rep demand, incoming supply and replenishment policy in one place.',table(['Brand / model','Issued last 30 / 60 / 90 days','Firm outstanding / short','Rep holds','Available / incoming','Minimum / target','Suggested purchase','Action'],w().products.map(x=>{const s=stockPosition(w(),x.id),issued=days=>-w().movements.filter(m=>m.sku===x.id&&['Dispatch','Quick issue','Quick issue identified'].includes(m.type)&&new Date(m.at).getTime()>=now-days*86400000).reduce((sum,m)=>sum+m.quantity,0);return `<tr><td>${esc(x.brand)} · ${esc(x.model)}<small>${esc(x.id)} · ${esc(x.unit)}${x.obsolete?' · Discontinued':''}</small></td><td>${q(issued(30))} / ${q(issued(60))} / ${q(issued(90))}</td><td>${q(s.sold)} / ${q(s.shortage)}</td><td>${q(s.holds)}</td><td>${q(s.available)} / ${q(s.incoming)}</td><td>${q(x.min)} / ${q(x.target)}</td><td><strong>${q(s.suggested)}</strong><small>${q(s.firmSuggested)} excluding unsold rep holds<br>${x.leadDays} days · pack ${q(x.pack)}${x.obsolete?'<br>Review obsolescence before buying':''}</small></td><td>${btn('buy-product','Draft PO',x.id)}</td></tr>`;}).join('')),btn('offer','Record supplier special'))+`<p class="help-text inv-space">Suggestion = target − (available − unallocated firm demand) − confirmed incoming, rounded up to pack size, when below minimum or short. Review incoming arrival dates and job due dates; this is not automatic purchasing. Received-not-yet-invoiced stock is separate from accounting bills.</p>`+panel('Supplier specials & negotiating history','A supplier offer never changes stock or creates a purchase automatically.',table(['Product / supplier','Price / minimum','Expiry','Notes / evidence'],[...w().offers].reverse().map(o=>`<tr><td>${esc(label(o.sku))}<small>${esc(supplier(o.supplier))}</small></td><td>${preciseMoney(o.price)} / ${q(o.minimum)}</td><td>${esc(o.expires)}</td><td>${esc(o.notes)}${btn('offer-evidence','Evidence',o.id)}</td></tr>`).join('')));}
  function history(){return panel('Stock movement history','Physical movement, reservation history and evidence stay traceable. This browser demo is not a secure multi-user audit trail.',table(['When / who','Movement / reference','Product','Quantity','Evidence'],[...w().movements].reverse().reverse().map(m=>`<tr><td>${stamp(m.at)}<small>${esc(m.actor)}</small></td><td>${esc(m.type)}<small>${esc(m.reference)}</small></td><td>${esc(label(m.sku))}</td><td>${q(m.quantity)} ${esc(p(m.sku)?.unit||'')}</td><td>${btn('movement-evidence','View evidence',m.id)}</td></tr>`).join('')),btn('export','Download stock CSV'))+panel('Inventory activity','All approvals record the entered person; production identity and permission enforcement are not connected.',table(['When','Person','Action','Reference / reason'],w().audit.slice(0,100).map(a=>`<tr><td>${stamp(a.at)}</td><td>${esc(a.actor)}</td><td>${esc(a.action)}</td><td>${esc(a.detail)}</td></tr>`).join('')));}
  function fundingBalances(){
    const rows=[];
    for(const po of w().purchases){
      const payments=po.payments||[];
      for(const pay of payments.filter(p=>!p.receipt)){
        const used=payments.filter(p=>p.advance===pay.reference).reduce((sum,p)=>sum+p.amount,0);
        if(pay.amount>used)rows.push([po.reference,supplier(po.supplier),pay.reference,'Prepayment awaiting receipt','—',preciseMoney(pay.amount-used),'—']);
      }
      for(const rec of w().receipts.filter(rec=>rec.purchase===po.id)){
        const cost=rec.lines.reduce((sum,l)=>sum+l.quantity*po.lines.find(row=>row.sku===l.sku).price,0);
        const paid=payments.filter(p=>p.receipt===rec.id).reduce((sum,p)=>sum+p.amount,0);
        const confirmed=payments.some(p=>p.receipt===rec.id);
        rows.push([po.reference,supplier(po.supplier),rec.reference,rec.funding||'Pending',preciseMoney(cost),confirmed?preciseMoney(paid):'Pending evidence',confirmed?preciseMoney(cost-paid):'Pending evidence']);
      }
    }
    return panel('Material payments','Amounts are linked to receipt costs. An advance stays separate until applied to a receipt.',table(['PO','Supplier','Reference','Original terms','Received cost','Paid / prepaid','Outstanding'],rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')));
  }
  function batchReport(){
    const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const rows=w().batches.filter(b=>b.quantity>0).sort((a,b)=>(a.funding||'Pending').localeCompare(b.funding||'Pending')).map(b=>{
      const remaining=b.expiry?(Date.parse(b.expiry)-Date.parse(today))/86400000:null;
      const orders=w().orders.filter(o=>!['Cancelled','Collected','Dispatched','Delivered'].includes(o.status)).flatMap(o=>o.lines.flatMap(l=>l.allocations));
      const holds=w().holds.filter(h=>h.status==='Active'&&Date.parse(h.expires)>Date.now()).flatMap(h=>h.allocations);
      const reserved=[...orders,...holds].filter(a=>a.batch===b.id).reduce((sum,a)=>sum+a.quantity,0);
      const eligible=remaining!==null&&remaining<0?0:Math.max(0,b.quantity-b.blocked-reserved);
      const rec=w().receipts.find(rec=>rec.reference===b.source);
      const po=rec&&w().purchases.find(po=>po.id===rec.purchase);
      let cash='Pending payment allocation';
      if(po&&rec.lines.length===1){
        const paid=(po.payments||[]).filter(p=>p.receipt===rec.id);
        if(paid.length)cash=preciseMoney(paid.reduce((sum,p)=>sum+p.amount,0)*b.quantity/rec.lines[0].quantity);
      }
      return [b.funding||'Pending',supplier(b.supplier)||'Pending',rec?.terms||'Pending',rec?.paymentMethod||'Pending',b.sku,b.id,b.location,q(b.quantity),q(eligible),preciseMoney(b.quantity*b.cost),cash,Math.floor((Date.now()-Date.parse(b.received))/86400000),b.expiry||'—',remaining===null?'—':remaining<0?'Expired':remaining];
    });
    return panel('Stock by original funding terms','Cash invested shows the paid share of units still held where payment allocation is known.',table(['Funding','Supplier','Agreed terms','Payment method','SKU','Batch','Location','On hand','Sellable','Remaining cost','Cash invested','Days held','Expiry','Days to expiry'],rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')));
  }
  function valuation(){return fundingBalances()+batchReport()+ `<div class="notice">Provisional purchase-cost reference only. Physical FIFO allocation does not set your accounting valuation policy. Landed-cost allocation, recoverable tax, inventory write-downs and accounting reconciliation must be configured before using these values for business profit.</div>`+panel('Stock cost reference','Receipt batch quantity × recorded unit purchase cost. No journal or cost-of-sales posting is made.',table(['SKU / product','On hand','Blocked','Reference stock value'],w().products.map(x=>{const s=stockPosition(w(),x.id);return `<tr><td>${esc(x.id)} · ${esc(x.brand)} ${esc(x.model)}</td><td>${q(s.onHand)} ${esc(x.unit)}</td><td>${q(s.blocked)}</td><td>${preciseMoney(s.value)}</td></tr>`;}).join('')))+panel('Month-end reconciliation checklist','Operational checks now; accounting connection pending.',`<div class="inv-explainer">Review open supplier orders, unbilled receipts, stock in transit, outstanding quick issues, damaged/returned stock, stocktake variances and accounting stock value before month close. Financial values in Business Overview continue to use the separate sample accounting figures.</div>`);}
  const boardTabs={activeinventory:'activeInventory',inventory:'stock',stock:'stock',products:'products',reservations:'holds',purchasing:'purchases',receiving:'receiving',dispatch:'orders',quickissues:'issues',returns:'control',stocktakes:'counts',buying:'planner',valuation:'valuation',evidence:'history',inventoryfunding:'funding',cataloguereview:'catalogue',supplieraccounts:'suppliers'};
  function onboarding(){return `<div class="inv-onboarding"><strong>Start your warehouse</strong><span>1. Add suppliers</span><span>2. Add / review products</span><span>3. Record and approve opening stocktake</span>${btn('new-supplier','Add supplier')}${btn('new-product','Add product')}<a class="button secondary" href="#cataloguereview">Catalogue review</a></div>`;}
  function suppliers(){return panel('Supplier directory','Suppliers, contacts and terms used by purchasing.',table(['Supplier','Product categories','Contact','Terms','Lead days'],w().suppliers.map(s=>`<tr><td>${esc(s.name)}</td><td>${esc(s.categories?.join(', ')||'—')}</td><td>${esc(s.contact||'—')}</td><td>${esc(s.terms||'—')}</td><td>${s.leadDays ?? '—'}</td></tr>`).join('')),btn('new-supplier','Add supplier','',true))+`<p class="help-text">Supplier bill balances, credits and reconciled payables remain in Gimbla / Xero. Purchase orders are not unpaid supplier bills.</p>`;}
  function catalogue(){return '<label class="button secondary">Import register data<input type="file" accept=".json" data-front-import></label><p class="help-text">Loads the prepared CRM JSON file containing SKU codes, CEC details and Running Cost references into this browser.</p>'+'<label class="search-field"><input id="inv-catalogue-search" aria-label="Search catalogue review" placeholder="Search source, brand, model or category" value="'+esc(catalogueSearch)+'"></label>'+panel('Catalogue review','Review source details, stock unit, supplier and ex-GST cost before creating a SKU. Imports never create stock quantities.',table(['Source','Group / size','Brand / description','Series / model','Supplier label','Source price · tax / unit unverified','Review'],(w().catalogueReview||[]).filter(x=>(x.sourceRef+' '+x.category+' '+x.brand+' '+x.model+' '+x.supplier).toLowerCase().includes(catalogueSearch.toLowerCase())).map(x=>`<tr><td>${esc(x.sourceRef)}</td><td>${esc(x.category)} · ${esc(x.size)}</td><td>${esc(x.brand)}</td><td>${esc(x.series)} · ${esc(x.model||'Model missing')}</td><td>${esc(x.supplier||'Supplier missing')}</td><td>${x.price===null?'Price missing':preciseMoney(x.price)}</td><td>${w().products.some(p=>p.catalogueSource===x.sourceRef)?'Product created':btn('review-product','Review / create SKU',x.sourceRef)}</td></tr>`).join('')),btn('import-catalogue','Load catalogue review file','',true))+`<p class="help-text">Source file stays unchanged. A description in the brand column must be corrected during review. Do not guess missing model numbers or units. Listed prices are not automatically used as inventory valuation costs.</p>`;}
  function render(board,detail=''){
    if(board)tab=boardTabs[board]||'stock';
    if(tab==='purchases'&&detail)return '<div class="inventory-workspace">'+purchaseDetail(detail)+'</div>';
    if(board)return '<div class="inventory-workspace" id="inv-panel">'+({stock:overview,activeInventory,products,orders,holds,purchases:()=>purchases(),receiving:()=>purchases(true),issues,control:adjustments,counts,planner,funding:()=>batchReport()+fundingBalances(),valuation,history,catalogue,suppliers}[tab])()+'</div>';
    const low=w().products.filter(p=>{const s=stockPosition(w(),p.id);return s.available<p.min||s.shortage>0;}).length,unresolved=w().quickIssues.filter(x=>x.status!=='Recorded').length;
    return `<div class="inventory-workspace"><div class="inv-context"><span>${badge('Inventory workspace','teal')} FIFO allocations · current warehouse position</span><span>Browser-local prototype · CRM/accounting sync pending</span></div><div class="stat-grid inv-stats">${[['Product SKUs',w().products.length,'Exact brand, model and stock unit'],['Open sales orders',w().orders.filter(o=>['Confirmed','Part dispatched','Ready for dispatch'].includes(o.status)).length,'Allocations remain in on-hand until dispatch'],['Reorder / shortage',low,'Review confirmed incoming before buying'],['Pending quick issues',unresolved,'Unknown items or jobs to allocate']].map(([l,v,n])=>`<article class="stat-card"><div class="stat-top">${l}</div><div class="stat-value">${v}</div><div class="stat-bottom">${n}</div></article>`).join('')}</div>${!w().products.length||!w().suppliers.length?onboarding():""}${board?"":navigation()}<div id="inv-panel">${({stock:overview,products,orders,holds,purchases:()=>purchases(),receiving:()=>purchases(true),issues,control:adjustments,counts,planner,funding:()=>batchReport()+fundingBalances(),valuation,history,catalogue,suppliers}[tab])()}</div></div>`.replaceAll('<br>',' · ');
  }
  function productOptions(){return w().products.map(p=>[p.id,`${p.id} · ${p.brand} ${p.model} (${p.unit})`]);}
  function evidenceFields(){return `<div class="inv-evidence-field"><label class="inv-field"><span>Photos / documents (up to 3, 750 KB each)</span><input type="file" name="files" accept="image/png,image/jpeg,image/webp,application/pdf" multiple></label>${input('evidenceNote','Evidence / document reference','','text','maxlength="300"')}<p class="help-text">Evidence stays in this browser with the demo record. Attachments are not uploaded to a shared server. Supply a file or an evidence reference.</p></div>`;}
  function lineEditor(lines,mode='order'){return `<div class="inv-line-editor" data-mode="${mode}">${lines.map((l,i)=>`<fieldset class="inv-line"><legend>Product line ${i+1}</legend>${select('sku-'+i,'SKU / product',productOptions(),l.sku)}<div class="inv-form-grid">${input('quantity-'+i,mode==='receipt'?'Quantity actually received':'Quantity',l.quantity||1,'number','min="0.001" step="0.001" required')}${['purchase','quote'].includes(mode)?input('price-'+i,'Unit price (AUD)',l.price??p(l.sku)?.cost??0,'number','min="0" step="0.01" required'):''}${mode==='purchase'?input('expiry-'+i,'Supplier batch expiry (if known)',l.expiry||'','date'):''}${mode==='receipt'?input('damaged-'+i,'Damaged / blocked units',0,'number','min="0" step="0.001"')+select('claim-'+i,'Replacement for supplier return',[['','Ordinary receipt'],...w().movements.filter(m=>m.type==='Supplier return'&&m.sku===l.sku).map(m=>[m.id,m.reference])])+input('expiry-'+i,'Batch expiry (if applicable)','','date')+input('serials-'+i,'Serials (optional; comma separated)','','text'):''}</div></fieldset>`).join('')}</div>`;}
  function readLines(form,mode){return [...form.querySelectorAll('.inv-line')].map((row,i)=>({sku:form.elements['sku-'+i].value,quantity:Number(form.elements['quantity-'+i].value),price:Number(form.elements['price-'+i]?.value||0),damaged:Number(form.elements['damaged-'+i]?.value||0),claim:form.elements['claim-'+i]?.value||'',expiry:form.elements['expiry-'+i]?.value||'',serials:form.elements['serials-'+i]?.value||''}));}
  function showForm(title,body,submit,options={}){
    formContext={submit,options};busy=false;
    dialog.innerHTML=`<form id="inventory-form"><div class="dialog-heading"><h2>${title}</h2><button type="button" data-inv-close class="icon-button" aria-label="Close inventory form">×</button></div><div class="inv-dialog-content">${body}${options.actor===false?'':input('actor','Recorded / released / approved by',lastActor,'text','required maxlength="80"')}${options.evidence?evidenceFields():''}</div><p class="form-error" id="inv-form-error" role="alert"></p><div class="dialog-actions">${options.view?'':`<button type="button" data-inv-close class="button secondary">Cancel</button>`}<button class="button primary" type="submit">${options.label||'Save record'}</button></div></form>`;if(!dialog.open)dialog.showModal();
  }
  function showRegisterForm(title, body, submit) {
    showForm(title, body, submit, {review:true, label:'Review details'});
  }
  function reviewRegisterForm(form, command) {
    const content=form.querySelector('.inv-dialog-content');
    const fields=[...content.querySelectorAll('input,select,textarea')].map(field=>{
      const label=field.labels?.[0];
      const name=label?.querySelector('span')?.textContent || label?.textContent.trim() || field.name;
      const value=field.type==='checkbox' ? (field.checked?'Yes':'No')
        : field.selectedOptions ? field.selectedOptions[0]?.textContent : field.value;
      return [name,value||'—'];
    });
    if(command.type==='updateProduct')fields.unshift(['SKU number',command.sku]);
    if(command.type==='editCatalogueEntry')fields.unshift(['Catalogue record',lockedItem(command.id)?.sku || command.id]);
    const review=document.createElement('section');
    review.className='inv-dialog-content';
    review.innerHTML='<h3>Review details</h3><dl class="front-detail">'+fields.map(([name,value])=>'<div><dt>'+esc(name)+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl>';
    const actions=form.querySelector('.dialog-actions');
    content.style.display='none';
    actions.style.display='none';
    content.after(review);
    const controls=document.createElement('div');
    controls.className='dialog-actions';
    controls.innerHTML='<button type="button" data-inv-close class="button secondary">Cancel</button><button type="button" class="button secondary" data-review-back>Back to edit</button><button type="submit" class="button primary" data-confirm-save>'+esc(formContext.options.confirmLabel||'Confirm save')+'</button>';
    actions.after(controls);
    formContext.pending=command;
    const back=controls.querySelector('[data-review-back]');
    back.focus();
    back.onclick=()=>{
      if(busy)return;
      formContext.pending=null;
      review.remove();
      controls.remove();
      content.style.display='';
      actions.style.display='';
      form.querySelector('#inv-form-error').textContent='';
      actions.querySelector('[type=submit]').focus();
    };
  }
  async function readEvidence(form){const files=[...form.elements.files?.files||[]];if(files.length>3)throw new Error('Attach up to three files.');return Promise.all(files.map(file=>{if(file.size>750*1024)throw new Error('Each file must be 750 KB or less.');if(!['image/png','image/jpeg','image/webp','application/pdf'].includes(file.type))throw new Error('Choose PNG, JPEG, WebP or PDF evidence.');return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({name:file.name,type:file.type,data:reader.result});reader.onerror=()=>reject(new Error('Could not read evidence.'));reader.readAsDataURL(file);});}));}
  function batchFields(){return select('batch','Receipt batch / location',w().batches.filter(b=>b.quantity>0).map(b=>[b.id,`${b.id} · ${label(b.sku)} · ${b.location} · ${q(b.quantity)} on hand / ${q(b.blocked)} blocked`]))+input('quantity','Quantity',1,'number','min="0.001" step="0.001" required')+input('reference','Reason / document reference','','text','required maxlength="180"');}
  function view(title,body){showForm(title,body,()=>{}, {actor:false,view:true,label:'Close'});}
  function showEvidence(ev){const e=Array.isArray(ev)?{files:ev}:ev||{files:[],note:''};return `<div class="inv-evidence-view"><p>${esc(e.note||'No evidence reference attached.')}</p>${(e.files||[]).map(f=>`<a download="${esc(f.name)}" href="${f.data}">${esc(f.name)}</a>${f.type.startsWith('image/')?`<img src="${f.data}" alt="${esc(f.name)}">`:''}`).join('')}</div>`;}
  function detail(id){const x=p(id),s=stockPosition(w(),id);view(`${esc(x.brand)} · ${esc(x.model)}`,btn('edit-product','Edit product',id)+btn('policy','Stock policy',id)+table(['Updated','Movement','Reference','Quantity'],w().movements.filter(m=>m.sku===id).map(m=>`<tr><td>${stamp(m.at)}</td><td>${esc(m.type)}</td><td>${esc(m.reference)}</td><td>${q(m.quantity)}</td></tr>`).join(''))+`<p class="dialog-copy">${esc(x.id)} · ${esc(x.category)} · ${esc(x.unit)} · ${esc(x.location)}</p>${table(['Position','Quantity'],Object.entries({ 'On hand':s.onHand,'Blocked':s.blocked,'Sold outstanding':s.sold,'Sales allocated':s.allocated,'Rep holds':s.holds,'Available':s.available,'Incoming':s.incoming,'Firm shortage':s.shortage }).map(([k,v])=>`<tr><td>${k}</td><td>${q(v)}</td></tr>`).join(''))}<h3 class="inv-space">Source commitments</h3>${w().orders.filter(o=>!['Cancelled','Delivered','Collected','Dispatched'].includes(o.status)).flatMap(o=>o.lines.filter(l=>l.sku===id).map(l=>`<p class="help-text">${esc(o.reference)} · ${esc(o.customer)}: ${q(l.quantity-l.dispatched)} outstanding, ${q(l.allocations.reduce((n,a)=>n+a.quantity,0))} allocated${l.allocations.map(a=>' · '+esc(a.batch)+': '+q(a.quantity)).join('')}</p>`)).join('')}<h3 class="inv-space">Receipt batches</h3>${w().batches.filter(b=>b.sku===id&&b.quantity>0).map(b=>`<p class="help-text">${esc(b.id)} · ${stamp(b.received)} · ${esc(b.location)} · ${q(b.quantity)} units · ${esc(b.source)}</p>`).join('')}`);}
  function orderForm(holdId){if(!w().products.length)throw new Error('Add a product first.');const hold=w().holds.find(h=>h.id===holdId),lines=hold?[{sku:hold.sku,quantity:hold.quantity}]:[{sku:w().products[0].id,quantity:1}];showForm(hold?'Convert rep hold to confirmed sale':'Confirmed sales order',`<p class="dialog-copy">Sales CRM sync is pending. Confirming reserves FIFO stock; shortages stay visible. ${hold?'This converts the existing hold without a second reservation.':''}</p>${input('reference','Unique sales order reference','','text','required')}${input('customer','Customer / job',hold?.opportunity||'','text','required')}${input('requiredDate','Required date','','date')}<div id="inv-lines">${lineEditor(lines)}</div>${btn('form-line','Add another product')} ${input('scan','Barcode scanning · locked','','text','disabled')}`,form=>({type:'order',reference:form.elements.reference.value,customer:form.elements.customer.value,requiredDate:form.elements.requiredDate.value,holdId,lines:readLines(form)}));}
  function purchaseForm(sku, order) {
    if(!w().products.length||!w().suppliers.length)throw new Error('Add products and suppliers before recording an approved purchase order.');
    const item=p(sku)||w().products[0], position=stockPosition(w(),item.id);
    const shortages=order?.lines.map(l=>({sku:l.sku,quantity:l.quantity-l.dispatched-l.allocations.reduce((n,a)=>n+a.quantity,0),price:p(l.sku).cost})).filter(l=>l.quantity>0);
    if(order&&!shortages.length)throw new Error('This order has no unallocated shortage.');
    showForm('Record approved Work Management PO',input('reference','Approved PO number','','text','required')+
      input('sourceApproval','Work Management approval reference','','text','required')+
      select('supplier','Original supplier',w().suppliers.map(s=>[s.id,s.name]),item.supplier)+
      input('client','Client name',order?.customer||'','text','placeholder="Leave blank for bulk replenishment"')+
      input('job','Job or bulk replenishment',order?order.reference:'Bulk replenishment')+
      select('fulfilment','Planned transport',['Supplier delivery','Supplier pickup','To be confirmed'])+
      input('expected','Required date','','date')+
      `<div id="inv-lines">${lineEditor(shortages||[{sku:item.id,quantity:position.suggested||1,price:item.cost}],'purchase')}</div>`+
      btn('form-line','Add another product')+input('approver','Management approver for near-expiry or obsolete stock'),
      form=>({type:'purchase',sourcing:true,...Object.fromEntries(new FormData(form)),lines:readLines(form)}));
  }
  function sourceAvailability(id) {
    const po=purchaseById(id), items=sourcingLines(w(),po).filter(line=>line.remaining>0);
    showForm('Record supplier availability',select('sku','Material',items.map(line=>[line.sku,`${label(line.sku)} · ${q(line.remaining)} to source`]))+
      select('supplier','Supplier contacted',w().suppliers.map(s=>[s.id,s.name]),po.supplier)+
      select('status','Availability',['Available','Partly available','Backordered','Unavailable','Awaiting supplier'])+
      input('quantity','Total quantity this supplier confirmed for this PO',0,'number','min="0" step="0.001" required')+
      select('method','Contact method',['Email','Phone','Supplier portal','Other'])+input('contact','Supplier contact or portal','','text','required')+
      input('reference','Email, quote, portal or call-note reference','','text','required')+
      input('contactedAt','Supplier contact date and time','','datetime-local','required')+input('expected','Expected pickup or delivery','','date'),
      form=>({type:'purchaseAvailability',id,...Object.fromEntries(new FormData(form)),contactedAt:new Date(form.elements.contactedAt.value).toISOString()}));
  }
  function releaseSupplier(id) {
    const po=purchaseById(id), items=sourcingLines(w(),po).filter(line=>line.remaining>0);
    const suppliers=w().suppliers.filter(s=>items.some(line=>po.availability.findLast(entry=>entry.sku===line.sku&&entry.supplier===s.id)?.quantity>0));
    if(!suppliers.length)throw new Error('Record confirmed supplier availability first.');
    showForm('Release supplier purchase',select('supplier','Selected supplier',suppliers.map(s=>[s.id,s.name]))+
      input('reference','Supplier purchase reference','','text','required')+input('approver','Approving person','','text','required')+
      input('expected','Expected arrival','','date')+items.map((line,i)=>input(`release-${i}`,`${esc(label(line.sku))} · ${q(line.remaining)} to source`,0,'number',`min="0" max="${line.remaining}" step="0.001" required`)).join(''),
      form=>({type:'releasePurchase',id,...Object.fromEntries(new FormData(form)),lines:items.map((line,i)=>({sku:line.sku,quantity:Number(form.elements[`release-${i}`].value)})).filter(line=>line.quantity>0)}));
  }
  function shipPurchase(id) {
    const po=purchaseById(id);
    showForm('Record dispatch or pickup',select('mode','Actual transport',['Supplier delivery','Supplier pickup'],po.fulfilment)+
      input('organiser','Who organised transport','','text','required')+input('carrier','Carrier or collecting company','','text','required')+
      input('collector','Driver or collector','','text','required')+input('reference','Consignment or pickup reference','','text','required')+
      input('expected','Expected warehouse arrival','','datetime-local','required'),
      form=>({type:'supplierCollection',id,...Object.fromEntries(new FormData(form))}),{evidence:true});
  }
  function receivePurchase(id) {
    const po=purchaseById(id), lines=po.lines.filter(line=>line.quantity>line.received).map(line=>({...line,quantity:line.quantity-line.received}));
    const locationFields=lines.map((line,i)=>`<label class="inv-field"><span>${esc(label(line.sku))} storage split</span><textarea name="locations-${i}" rows="2" placeholder="Rack A | 3 | 0"></textarea></label>`).join('');
    showForm('Accept supplier delivery',input('arrivedAt','Actual warehouse arrival','','datetime-local','required')+
      input('driver','Driver or collector',po.collection?.collector||'','text','required')+input('plate','Vehicle plate','','text','required')+
      input('invoice','Supplier Sales Invoice','','text','required')+input('packingSlip','Supplier packing or dispatch slip',po.packingSlip||'','text','required')+
      input('deliverySlip','Warehouse delivery slip','','text','required')+input('reference','Unique warehouse receipt reference','','text','required')+
      select('funding','Original purchase terms',[['','Choose terms'],'Prepaid','Bought outright','Bought on credit','Pending'])+
      input('terms','Agreed payment terms',w().suppliers.find(s=>s.id===po.supplier)?.terms||'','text','required')+
      select('paymentMethod','Payment method',['Pending','Bank transfer','Card','Cash','Direct debit','Other'])+
      input('location','Default warehouse location','','text','placeholder="Aisle 2, Rack B"')+input('locationNote','Location note or photo reference')+
      `<p class="help-text">Compare with the supplier slip. Enter 0 for material still outstanding.</p><div id="inv-lines">${lineEditor(lines,'receipt')}</div>`+
      `<p class="help-text">For a different location or a split, enter one location per line as location | total quantity | damaged quantity. Otherwise the default location applies.</p>${locationFields}`,
      form=>{
        if(!form.elements.funding.value)throw new Error('Choose the original purchase terms.');
        const received=readLines(form).map((line,i)=>{
          const locations=form.elements[`locations-${i}`].value.trim().split('\n').filter(row=>row.trim()).map(row=>{
            const [location,quantity,damaged,...extra]=row.split('|').map(value=>value.trim());
            if(extra.length||!location||!quantity)throw new Error('Enter storage locations as location | quantity | damaged quantity.');
            return {location,quantity:Number(quantity),damaged:damaged?Number(damaged):0};
          });
          return {...line,locations};
        }).filter(line=>line.quantity>0);
        return {type:'receipt',id,...Object.fromEntries(new FormData(form)),arrivedAt:new Date(form.elements.arrivedAt.value).toISOString(),lines:received};
      },{evidence:true,review:true,label:'Review receipt',confirmLabel:'Confirm receipt and post stock'});
    dialog.querySelectorAll('[name^="quantity-"]').forEach(field=>{field.min='0';});
    dialog.querySelectorAll('[name^="sku-"]').forEach(field=>{field.disabled=true;});
  }
  const handlers={
    'purchase-filter':key=>{
      purchaseFilter=key;rerender();
      document.querySelector('.purchase-dashboard [aria-pressed="true"]')?.focus({preventScroll:true});
    },
    'purchase-clear':()=>{purchaseQuery='';purchaseFilter='all';rerender();document.querySelector('[data-purchase-search] input')?.focus();},
    'import-catalogue':()=>catalogueInput.click(),
    'select-edit-entry':()=>{
      const entries=inventoryRows(w());
      view('Select an entry to edit',input('entrySearch','Search by product, SKU or model','','search')+'<div data-entry-results></div>');
      const search=dialog.querySelector('[name=entrySearch]');
      const results=dialog.querySelector('[data-entry-results]');
      function listEntries(){
        const query=search.value.trim().toLowerCase();
        const matches=entries.filter(row=>row.search.toLowerCase().includes(query));
        results.innerHTML=matches.length ? table(['Product','SKU','Category'],matches.map(row=>{
          const edit=row.active?'edit-product':'edit-catalogue-entry';
          const sku=row.active?row.id:lockedItem(row.id)?.sku;
          return '<tr><td>'+btn(edit,esc(row.name),row.id)+'</td><td>'+esc(sku||'—')+'</td><td>'+esc(row.group)+'</td></tr>';
        }).join('')) : '<p>No matching entries.</p>';
      }
      search.addEventListener('input',listEntries);
      search.addEventListener('keydown',event=>{if(event.key==='Enter')event.preventDefault();});
      listEntries();
      search.focus();
    },
    'edit-catalogue-entry':id=>{
      const row=w().catalogueReview.find(r=>r.sourceRef===id);
      showRegisterForm('Edit register entry',input('displayName','Product name',row.displayName||lockedItem(id)?.name||row.brand,'text','required')+input('supplier','Supplier',row.supplier)+input('series','Series',row.series)+input('size','Size',row.size),form=>({type:'editCatalogueEntry',id,...Object.fromEntries(new FormData(form))}));
    },
    'review-product':id=>{const row=w().catalogueReview.find(r=>r.sourceRef===id);const locked=lockedItem(id);handlers['new-product']();const f=dialog.querySelector('form');for(const [name,value] of Object.entries({name:[row.brand,row.series,row.model,row.size].filter(Boolean).join(' '),brand:row.brand,model:row.model,category:skuCategories.find(group=>group.toLowerCase()===row.category.toLowerCase())||''}))f.elements[name].value=value;if(locked){f.elements.sku.value=locked.sku;f.elements.sku.readOnly=true;f.elements.name.value=row.displayName||locked.name;f.elements.category.value=locked.group;f.elements.category.disabled=true;}f.dataset.sourceRef=id;f.elements.category.dispatchEvent(new Event('change'));f.elements.supplier.value=w().suppliers.find(s=>s.name.trim().toLowerCase()===row.supplier.trim().toLowerCase())?.id||'';f.elements.cost.value='';f.elements.unit.insertAdjacentHTML('afterbegin','<option value="">Choose stock unit</option>');f.elements.unit.value='';f.elements.unit.required=true;f.elements.cost.closest('label').querySelector('span').textContent='Verified unit cost (AUD ex GST)';const original=formContext.submit;formContext.submit=form=>({...original(form),catalogueSource:id,listingExpiry:locked?.cec?.expiryDate||''});dialog.querySelector('.inv-dialog-content').insertAdjacentHTML('afterbegin',`<p class="dialog-copy">Source supplier label: ${esc(row.supplier||'missing')} · Source price: ${row.price===null?'missing':preciseMoney(row.price)} (tax / unit unverified). Check description, brand, exact model, unit and cost before saving.</p>`);},
    'order-detail':id=>{const o=w().orders.find(x=>x.id===id);view('Order products & FIFO allocations',`<p class="dialog-copy">${esc(o.reference)} · ${esc(o.customer)} · ${esc(o.status)}</p>${table(['Product / SKU','Required','Dispatched','Allocated','Receipt batches'],o.lines.map(l=>`<tr><td>${esc(label(l.sku))}<small>${esc(l.sku)}</small></td><td>${q(l.quantity)}</td><td>${q(l.dispatched)}</td><td>${q(l.allocations.reduce((s,a)=>s+a.quantity,0))}</td><td>${l.allocations.map(a=>esc(a.batch)+': '+q(a.quantity)).join(' · ')||'—'}</td></tr>`).join(''))}`);},
    'edit-product':id=>{const x=p(id);showRegisterForm('Edit product profile',select('skuStatus','SKU status',['Active','Dead'],x.obsolete?'Dead':'Active')+input('name','Product description',x.name,'text','required')+input('brand','Brand',x.brand,'text','required')+input('model','Exact model',x.model,'text','required')+input('category','Product group',x.category,'text','required')+input('barcode','Barcode / scan code',x.barcode)+input('location','Default warehouse / bin',x.location,'text','required')+select('supplier','Preferred supplier',w().suppliers.map(s=>[s.id,s.name]),x.supplier)+`<p class="help-text">SKU and stock unit stay fixed to preserve movement history. Default bin changes do not transfer existing batches; use Transfer for that.</p>`,form=>({type:'updateProduct',sku:id,...Object.fromEntries(new FormData(form)),obsolete:form.elements.skuStatus.value==='Dead'}));},
    'supplier-collection':shipPurchase,
    'order-history':id=>{const o=w().orders.find(x=>x.id===id);view('Order handover evidence',`<p class="dialog-copy">${esc(o.reference)} · ${esc(o.customer)}</p>${o.prepared?'<h3>Preparation</h3>'+showEvidence(o.prepared.evidence):''}${o.history.map(h=>`<section><h3>${esc(h.status)} · ${stamp(h.at)}</h3><p>${esc(h.actor)} · Collector ${esc(h.collector||'—')} · ${esc(h.slip||'')} ${esc(h.signedSlip||'')} ${esc(h.materialPhoto||'')}</p>${showEvidence(h.evidence)}</section>`).join('')||'<p class="help-text">No handovers recorded yet.</p>'}`);},
    tab:id=>{tab=id;if(startEmpty){location.hash=Object.keys(boardTabs).find(k=>boardTabs[k]===id)||'stock';}else rerender();},group:()=>{grouped=!grouped;rerender();},detail,
    'new-product':()=>{showRegisterForm('Add product to catalogue',`<div class="inv-form-grid">${input('sku','SKU number','','text','readonly placeholder="Select a product group"')}${select('skuStatus','SKU status',['Active','Dead'],'Active')}${input('name','Product description','','text','required')}${input('brand','Brand','','text','required')}${input('model','Exact model','','text','required')}${select('category','Product group',[['','Choose product group'],...skuCategories.map(group=>[group,group==='PANELS'?'Panels':group])])}${select('unit','Stock unit',['each','metre','roll','box','pack','kg'])}${input('barcode','Barcode / scan code')}${input('location','Warehouse / bin','Main warehouse','text','required')}${select('supplier','Preferred supplier',w().suppliers.map(s=>[s.id,s.name]))}${input('min','Minimum available',0,'number','min="0" step="0.001" required')}${input('target','Target stock',0,'number','min="0" step="0.001" required')}${input('pack','Supplier order pack size',1,'number','min="0.001" step="0.001" required')}${input('leadDays','Supplier lead days',7,'number','min="0" step="1" required')}${input('cost','Opening cost reference (AUD)',0,'number','min="0" step="0.01" required')}</div><label class="form-check"><input type="checkbox" name="serialTracked"> Require serial numbers on receipts</label><p class="help-text">New products start at zero. Use an evidenced opening stocktake or purchase receipt to establish stock. Stock units are explicit; automatic carton-to-each conversion is not configured.</p>`,form=>({type:'product',...Object.fromEntries(new FormData(form)),obsolete:form.elements.skuStatus.value==='Dead',serialTracked:form.elements.serialTracked.checked,category:form.elements.category.value}));
      const form=dialog.querySelector('form');
      form.elements.category.required=true;
      form.elements.category.addEventListener('change',()=>{
        try { form.elements.sku.value=assignedSku(w(),form.elements.category.value,form.dataset.sourceRef); }
        catch(error) { form.elements.sku.value=''; form.elements.sku.placeholder=error.message; }
      });
    },
    policy:id=>{const x=p(id);showForm('Stock policy · '+esc(x.model),`${input('min','Minimum available',x.min,'number','min="0" step="0.001" required')}${input('target','Target stock',x.target,'number','min="0" step="0.001" required')}${input('pack','Supplier order pack size',x.pack,'number','min="0.001" step="0.001" required')}${input('leadDays','Lead time (days)',x.leadDays,'number','min="0" step="1" required')}<label class="form-check"><input type="checkbox" name="obsolete" ${x.obsolete?'checked':''}> Discontinued / obsolete: review before reserving or buying</label>`,form=>({type:'policy',sku:id,...Object.fromEntries(new FormData(form)),obsolete:form.elements.obsolete.checked}));},
    'new-supplier':()=>{
      const choices=['Panels','Inverters','Racking','Smart Meters'].map(category =>
        `<label class="form-check"><input type="checkbox" name="categories" value="${category}"> ${category}</label>`
      ).join('');
      showRegisterForm('Add supplier',input('name','Supplier name','','text','required')+
        `<fieldset><legend>Supplier category</legend>${choices}</fieldset>`+
        input('contact','Contact / email')+input('terms','Payment / delivery terms')+
        input('leadDays','Default lead time (days)',7,'number','min="0" step="1" required'),form=>{
          const data=new FormData(form);
          return {type:'supplier',...Object.fromEntries(data),categories:data.getAll('categories')};
        });
    },
    'new-order':()=>orderForm(), 'convert-hold':id=>orderForm(id),
    'new-hold':()=>showForm('Rep reservation',`${select('sku','Exact product',productOptions())}${input('quantity','Quantity',1,'number','min="0.001" step="0.001" required')}${input('opportunity','Opportunity / client','','text','required')}${input('reason','Reservation reason','','text','required')}${input('expires','Hold expiry (device time)','','datetime-local','required')}${input('approver','Approving person if low-stock / obsolete')}<p class="help-text">Low-stock / obsolete holds require a named approval. This demo records names; it does not authenticate managers.</p>`,form=>({type:'hold',...Object.fromEntries(new FormData(form)),expires:new Date(form.elements.expires.value).toISOString()})),
    'release-hold':id=>showForm('Release rep reservation',input('reason','Reason','','text','required'),form=>({type:'releaseHold',id,reason:form.elements.reason.value})),
    'cancel-order':id=>showForm('Cancel sales allocation',input('reason','Cancellation reason','','text','required'),form=>({type:'cancelOrder',id,reason:form.elements.reason.value})),
    'new-purchase':()=>purchaseForm(), 'buy-product':id=>purchaseForm(id), 'buy-shortages':id=>purchaseForm(undefined,w().orders.find(o=>o.id===id)),
    'source-availability':sourceAvailability,'release-supplier':releaseSupplier,
    'return-to-sourcing':id=>showForm('Return supplier purchase to sourcing',input('reason','Why the supplier purchase is being withdrawn','','text','required'),
      form=>({type:'cancelPurchaseRelease',id,reason:form.elements.reason.value}),{label:'Return to sourcing'}),
    quote:id=>{const po=w().purchases.find(x=>x.id===id);showForm('Record supplier sales order',`${input('reference','Supplier sales order number','','text','required')}<div id="inv-lines">${lineEditor(po.lines,'quote')}</div>${input('freight','Quoted freight (AUD)',0,'number','min="0" step="0.01" required')}${input('tax','Quoted tax (AUD)',0,'number','min="0" step="0.01" required')}${input('notes','Specification, units, substitution & delivery notes','','text','required')}<p class="help-text">Compare the next review screen before confirming. A substitution requires a revised purchase order.</p>`,form=>({type:'quote',salesOrder:true,id,...Object.fromEntries(new FormData(form)),lines:readLines(form)}),{evidence:true});},
    'approve-quote':id=>{const po=w().purchases.find(x=>x.id===id);showForm('Review supplier order before confirmation',table(['SKU','Our PO qty / price','Supplier qty / price'],po.lines.map(l=>{const quoted=po.quote.lines.find(q=>q.sku===l.sku);return `<tr><td>${esc(l.sku)}</td><td>${q(l.quantity)} / ${preciseMoney(l.price)}</td><td class="${l.quantity!==quoted.quantity||l.price!==quoted.price?'negative':''}">${q(quoted.quantity)} / ${preciseMoney(quoted.price)}</td></tr>`;}).join(''))+`<p class="dialog-copy">Freight: ${preciseMoney(po.quote.freight)} · Tax: ${preciseMoney(po.quote.tax)}<br>${esc(po.quote.notes)}</p>`+showEvidence(po.quote.evidence)+input('reason','Review outcome / approval of any differences','','text','required')+input('confirmationReference','Sent supplier confirmation email reference','','text',po.sourcePurchase?'required':''),form=>({type:'approveQuote',id,reason:form.elements.reason.value,confirmationReference:form.elements.confirmationReference.value}),{label:'Confirm order'});},
    'supplier-order':id=>showForm('Supplier sales order & packing slip',input('reference','Supplier sales order number','','text','required')+input('packingSlip','Supplier packing slip number','','text','required')+input('expected','Expected arrival','','date')+`<p class="help-text">This activates expected incoming stock, not physical on-hand. Receipt remains a separate action.</p>`,form=>({type:'supplierOrder',id,...Object.fromEntries(new FormData(form))}),{evidence:true}),
    receive:receivePurchase,
    prepare:id=>showForm('Prepare order & generate slips',`<p class="dialog-copy">Verify the picked items and packaging. Prepared stock remains on-hand and allocated until handover. Any shortage stays open as a backorder.</p>`,()=>({type:'prepare',id}),{evidence:true,label:'Mark ready & create slips'}),
    dispatch:id=>{const o=w().orders.find(x=>x.id===id);showForm('Record collection / dispatch',input('collector','Person collecting / driver','','text','required')+input('signedSlip','Signed dispatch slip reference','','text','required')+input('materialPhoto','Material photo reference','','text','required')+select('mode','Handover type',['Collected','Dispatched'])+o.lines.map((l,i)=>input('dispatch-'+i,`${esc(label(l.sku))} — quantity leaving`,l.allocations.reduce((s,a)=>s+a.quantity,0),'number',`min="0" max="${l.allocations.reduce((s,a)=>s+a.quantity,0)}" step="0.001" required`)).join('')+`<p class="help-text">Use 0 for an item not leaving. Warehouse release is recorded separately from customer delivery confirmation.</p>`,form=>({type:'dispatch',id,signedSlip:form.elements.signedSlip.value,materialPhoto:form.elements.materialPhoto.value,collector:form.elements.collector.value,mode:form.elements.mode.value,lines:o.lines.map((l,i)=>({sku:l.sku,quantity:Number(form.elements['dispatch-'+i].value)})).filter(l=>l.quantity>0)}),{evidence:true,label:'Confirm physical handover'});},
    delivered:id=>showForm('Confirm customer delivery',`<p class="dialog-copy">Record proof that the collected/dispatched order arrived. This does not deduct stock again.</p>`,()=>({type:'delivered',id}),{evidence:true}),
    'quick-issue':()=>showForm('Quick material issue',input('reference','Unique pickup / issue reference','ISS-'+crypto.randomUUID().slice(0,8),'text','required')+select('sku','Product',[['','Unknown item — photo required'],...productOptions()],w().products[0]?.id||'')+input('description','Description if item is unknown')+input('quantity','Quantity taken',1,'number','min="0.001" step="0.001" required')+input('taker','Person taking the material','','text','required')+input('job','Job / client (leave blank for pending allocation)'),form=>({type:'quickIssue',...Object.fromEntries(new FormData(form))}),{evidence:true,label:'Record material leaving'}),
    'correct-job':id=>showForm('Correct job allocation',input('job','Correct job reference','','text','required')+input('reason','Why the job is changing','','text','required'),form=>({type:'correctIssueJob',id,...Object.fromEntries(new FormData(form))}),{evidence:true}),
    'resolve-issue':id=>{const issue=w().quickIssues.find(x=>x.id===id);showForm('Resolve quick material issue',`${issue.sku?'<p class="dialog-copy">Quantity was already deducted. Assigning this job will not deduct it again.</p>':select('sku','Identify the exact product',productOptions())}${input('job','Job / allocation reference','','text','required')}`,form=>({type:'resolveIssue',id,sku:issue.sku||form.elements.sku.value,job:form.elements.job.value}));},
    damage:()=>batchOperation('damage','Report damaged stock',input('custodian','Person responsible for these units','','text','required')),writeoff:()=>batchOperation('writeoff','Approve write-off',input('approver','Approving person','','text','required')),
    'supplier-return':()=>batchOperation('supplierReturn','Return stock to supplier'), 'release-damage':()=>batchOperation('releaseDamage','Release inspected stock'),transfer:()=>batchOperation('transfer','Transfer stock location',input('location','Destination warehouse / bin','','text','required')),
    'customer-return':()=>{const outgoing=w().movements.filter(m=>['Dispatch','Quick issue','Quick issue identified'].includes(m.type));if(!outgoing.length)throw new Error('Record an outgoing dispatch or issue before receiving a linked return.');showForm('Customer / job material return',select('movement','Original outgoing movement',outgoing.map(m=>[m.id,`${m.id} · ${label(m.sku)} · ${q(-m.quantity)} issued · ${m.reference}`]))+input('quantity','Quantity returned',1,'number','min="0.001" step="0.001" required')+input('reference','Return reason / reference','','text','required')+input('serials','Returned serials (if tracked)'),form=>({type:'customerReturn',...Object.fromEntries(new FormData(form))}),{evidence:true});},
    'new-count':()=>showForm('Opening / monthly stocktake count',input('reference','Stocktake reference (e.g. Opening or Nov-2026)','','text','required')+select('sku','Product',productOptions())+input('quantity','Physically counted quantity',0,'number','min="0" step="0.001" required')+select('varianceType','Reason',['Opening count','Count matches','Unexplained','Missing (confirmed theft)','Broken','Human Error','System Error'])+input('originalRef','Related incident or original movement reference')+input('reason','Count notes / variance explanation','','text','required'),form=>({type:'count',...Object.fromEntries(new FormData(form))}),{evidence:true}),
    'explain-count':id=>showForm('Explain stocktake difference',select('varianceType','Reason',['Unexplained','Missing (confirmed theft)','Broken','Human Error','System Error'])+input('originalRef','Related incident or original movement reference','','text','required')+input('note','Investigation notes','','text','required'),form=>({type:'explainCount',id,...Object.fromEntries(new FormData(form))}),{evidence:true}),
    'approve-count':id=>{const c=w().counts.find(x=>x.id===id);showForm('Approve stocktake adjustment',`<p class="dialog-copy">${esc(label(c.sku))}: recorded ${q(c.recorded)}, counted ${q(c.counted)}, difference ${q(c.counted-c.recorded)}. Approval creates a movement; it never overwrites history.</p>`+showEvidence(c.evidence)+input('reason','Approval / variance explanation','','text','required'),form=>({type:'approveCount',id,reason:form.elements.reason.value}));},
    offer:()=>showForm('Record supplier special / offer',select('sku','Product',productOptions())+select('supplier','Supplier',w().suppliers.map(s=>[s.id,s.name]))+input('price','Offered unit price (AUD)',0,'number','min="0" step="0.01" required')+input('quantity','Minimum purchase quantity',1,'number','min="0.001" step="0.001" required')+input('expires','Offer expiry','','date','required')+input('notes','Terms / negotiation notes','','text','required'),form=>({type:'offer',...Object.fromEntries(new FormData(form))}),{evidence:true}),
    refresh:()=>{save({type:'refresh',actor:lastActor||'Local demo user'});rerender();toast('Expired holds released; outstanding orders reallocated.');},
    payment:id=>{
      const po=w().purchases.find(x=>x.id===id);
      showForm('Record material payment',select('receipt','Apply to',[['','Prepayment awaiting receipt'],...w().receipts.filter(r=>r.purchase===id).map(r=>[r.id,r.reference])])+select('advance','Source',[['','New payment'],...(po.payments||[]).filter(p=>!p.receipt).map(p=>[p.reference,'Use prepayment '+p.reference])])+input('reference','Unique payment or application reference','','text','required')+input('amount','Amount against material cost (AUD)',0,'number','min="0.01" step="0.01" required'),form=>({type:'purchasePayment',id,...Object.fromEntries(new FormData(form))}),{evidence:true});
    },
    'follow-up':id=>{
      const po=w().purchases.find(x=>x.id===id);
      showForm('Supplier follow-up',select('sku','Affected item',po.lines.map(l=>[l.sku,label(l.sku)]))+select('kind','Issue',['Delayed','Short delivery','Broken','Replacement'])+input('quantity','Affected quantity',1,'number','min="0.001" step="0.001" required')+input('owner','Who is chasing','','text','required')+input('due','Follow-up date','','date','required')+select('status','Status',['Open','Escalated','Resolved'])+input('note','Update or supplier reply','','text','required'),form=>({type:'followUp',id,...Object.fromEntries(new FormData(form))}),{evidence:true});
    },
    'receipt-evidence':id=>view('Receiving evidence',showEvidence(w().receipts.find(x=>x.id===id).evidence)), 'issue-evidence':id=>view('Quick issue evidence',showEvidence(w().quickIssues.find(x=>x.id===id).evidence)), 'count-evidence':id=>{const c=w().counts.find(x=>x.id===id);view('Stocktake evidence',showEvidence(c.evidence)+(c.reviews||[]).map(a=>`<p>${stamp(a.at)} · ${esc(a.actor)} · ${esc(a.reason)} · ${esc(a.originalRef)} · ${esc(a.note)}</p>`+showEvidence(a.evidence)).join(''));}, 'movement-evidence':id=>{const m=w().movements.find(x=>x.id===id);view('Movement '+esc(m.id),`<p class="dialog-copy">${esc(m.type)} · ${esc(m.reference)} · ${esc(m.actor)} · ${stamp(m.at)}</p>`+showEvidence(m.evidence));}, 'offer-evidence':id=>view('Supplier offer evidence',showEvidence(w().offers.find(x=>x.id===id).evidence)),
    slips:id=>{const o=w().orders.find(x=>x.id===id);view('Warehouse packing & dispatch slips',`<div id="inv-slip-content">${['Warehouse packing slip','Dispatch slip · pallet copy','Dispatch slip · pickup tray copy'].map((title,i)=>`<section class="inv-slip"><h2>${title}</h2><p><strong>${esc(i?o.prepared.dispatchSlip:o.prepared.packingSlip)}</strong> · ${esc(o.reference)}</p><p>${esc(o.customer)} · Prepared by ${esc(o.prepared.actor)} · ${stamp(o.prepared.at)}</p>${table(['SKU / product','Ordered','Already dispatched','Allocated for pickup'],(o.prepared.lines||o.lines).map(l=>`<tr><td>${esc(l.sku)} · ${esc(label(l.sku))}</td><td>${q(l.quantity)}</td><td>${q(l.dispatched)}</td><td>${q(l.allocated??l.allocations.reduce((s,a)=>s+a.quantity,0))}</td></tr>`).join(''))}<p>Collected by: __________________ Released by: __________________</p><p>Date / time: __________________ Signature: __________________</p><small>Current status: ${esc(o.status)}. This is a warehouse document, not a tax invoice.</small></section>`).join('')}</div><button type="button" class="button secondary" data-inv="print-slip">Print slips</button>`);},
    'print-slip':()=>window.print(),
    export:()=>{const rows=[['INVENTORY POSITION — browser-local prototype'],['SKU','Group','Brand','Model','Unit','On hand','Blocked','Sold outstanding','Sales allocated','Rep held','Available','Incoming','Shortage','Minimum','Target','Suggested purchase'],...w().products.map(x=>{const s=stockPosition(w(),x.id);return [x.id,x.category,x.brand,x.model,x.unit,s.onHand,s.blocked,s.sold,s.allocated,s.holds,s.available,s.incoming,s.shortage,x.min,x.target,s.suggested];})];const a=document.createElement('a'),url=URL.createObjectURL(new Blob(['\ufeff'+csv(rows)],{type:'text/csv'}));a.href=url;a.download='inventory-position.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  };
  document.addEventListener('submit',event=>{
    if(!event.target.matches('[data-purchase-search]'))return;
    event.preventDefault();
    const data=new FormData(event.target);
    purchaseQuery=String(data.get('query')).trim();purchaseFilter=data.get('stage');
    rerender();document.querySelector('[data-purchase-search] input')?.focus();
  });
  function batchOperation(type,title,extra=''){showForm(title,batchFields()+extra,form=>({type,...Object.fromEntries(new FormData(form))}),{evidence:true});}
  function orderSummary(o){return `<span class="inv-order-summary">${o.lines.length===1?esc(label(o.lines[0].sku))+' · '+q(o.lines[0].quantity)+' '+esc(p(o.lines[0].sku)?.unit):o.lines.length+' product lines across '+new Set(o.lines.map(l=>p(l.sku)?.category)).size+' groups'}</span> ${btn('order-detail','View lines',o.id)}`;}
  function operationTable(){return table(['Operation','Purpose','Action'],[['damage','Report damage','Block stock for inspection before deciding its outcome.'],['writeoff','Approve write-off','Remove blocked material with a named approving person.'],['customer-return','Customer / job return','Link the original issue; receive into inspection hold.'],['supplier-return','Return to supplier','Record goods leaving and credit / replacement reference.'],['release-damage','Release inspected stock','Make inspected goods available again.'],['transfer','Transfer location','Move free stock between bins without changing quantity.']].map(([a,t,n])=>`<tr><td><strong>${t}</strong></td><td>${n}</td><td>${btn(a,'Record')}</td></tr>`).join(''));}
  document.addEventListener('click',event=>{const el=event.target.closest('[data-inv]');if(!el)return;try{if(el.dataset.inv==='form-line'){const form=dialog.querySelector('form'),editor=form.querySelector('.inv-line-editor'),mode=editor.dataset.mode,lines=readLines(form,mode);lines.push({sku:w().products[0].id,quantity:1,price:w().products[0].cost});form.querySelector('#inv-lines').innerHTML=lineEditor(lines,mode);}else handlers[el.dataset.inv]?.(el.dataset.id);}catch(e){toast(e.message);}});
  dialog.addEventListener('click',e=>{if(e.target.closest('[data-inv-close]')&&!busy)dialog.close();});
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  dialog.addEventListener('submit',async event=>{event.preventDefault();if(busy)return;busy=true;const form=event.target,error=dialog.querySelector('#inv-form-error'),submit=form.querySelector('[type=submit]');submit.disabled=true;error.textContent='';try{
      if(formContext.options.review){
        if(!formContext.pending){
          reviewRegisterForm(form,formContext.submit(form));
          return;
        }
        if(!event.submitter?.hasAttribute('data-confirm-save'))return;
      }
      const command=formContext.pending || formContext.submit(form);if(command){command.actor=form.elements.actor?.value||lastActor;if(command.type==='purchase'){command.approver=form.elements.approver?.value||'';for(const line of command.lines)line.listingExpiry=lockedItem(p(line.sku)?.catalogueSource)?.cec?.expiryDate||'';}command.evidence=await readEvidence(form);command.evidenceNote=form.elements.evidenceNote?.value||'';const result=save(command);lastActor=command.actor;dialog.close();rerender();toast(`${result.id||'Inventory'} saved in this browser.`);}else dialog.close();}catch(e){error.textContent=e.message;}finally{busy=false;submit.disabled=false;}});
  document.addEventListener('change',event=>{if(event.target.name==='sales-days'){salesDays=event.target.value;rerender();}if(event.target.name==='category-filter'){category=event.target.value;rerender();}if(event.target.name==='brand-filter'){brand=event.target.value;rerender();}});
  document.addEventListener('input',event=>{if(event.target.id==='inv-search'){search=event.target.value;const pos=event.target.selectionStart;rerender();const el=document.getElementById('inv-search');el.focus();el.setSelectionRange(pos,pos);}});
  document.addEventListener('input',event=>{if(event.target.id==='inv-catalogue-search'){catalogueSearch=event.target.value;const pos=event.target.selectionStart;rerender();const el=document.getElementById('inv-catalogue-search');el.focus();el.setSelectionRange(pos,pos);}});
  dialog.addEventListener('keydown',event=>{if(event.target.id==='inv-scan'&&event.key==='Enter'){event.preventDefault();const code=event.target.value.trim(),item=w().products.find(p=>p.id===code||p.barcode===code);if(!item){toast('Barcode not found. Add the product to the catalogue first.');return;}const form=event.target.form,lines=readLines(form);if(lines.some(l=>l.sku===item.id)){toast('Product already on this order. Update its quantity.');return;}lines.push({sku:item.id,quantity:1});form.querySelector('#inv-lines').innerHTML=lineEditor(lines);event.target.value='';}});
  dialog.addEventListener('keydown',event=>{if(event.target.name?.startsWith('serials-')&&event.key==='Enter'){event.preventDefault();event.target.value=event.target.value.replace(/[,\s]+$/,'')+', ';}});
  return {render,purchaseTitle:detail=>{
    const order=purchaseById(detail.split('/')[0]);
    return order?purchaseName(order):'';
  },addProduct:handlers['new-product'],export:handlers.export,projectLegacy:()=>legacyProjection(w())};
}



