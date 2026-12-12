import {expiryWindow,stockPosition} from './inventory-domain.js';
import {preciseMoney} from './domain.js';

const storageKey='accounting-crm-register-sources-v1';
const text=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=value=>Number.isFinite(value)?preciseMoney(value):'Pending';
const formatDate=new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'long',year:'numeric',timeZone:'Australia/Sydney'});
const dayKey=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Australia/Sydney'});
function date(value){
  if(!value)return '—';
  const parsed=new Date(value);
  return Number.isFinite(parsed.getTime())?formatDate.format(parsed):'—';
}
function validSource(data){
  return data?.format==='accounting-registers-v1'&&Array.isArray(data.costs)&&data.costs.every(c=>typeof c.name==='string'&&typeof c.ref==='string')&&
    data.codes&&typeof data.codes==='object'&&Object.values(data.codes).every(c=>typeof c.sku==='string'&&typeof c.name==='string'&&typeof c.group==='string');
}
let source={codes:{},costs:[]};
try{const saved=JSON.parse(localStorage.getItem(storageKey));if(validSource(saved))source=saved;}catch{}
export function lockedItem(ref){return source.codes[ref];}
const applied=new Map();
function filtersFor(board) {
  const today = dayKey.format(new Date());
  if (applied.has(board)) return applied.get(board);
  if (board === 'inventoryitems') return {};
  return {month:String(Number(today.slice(5,7))), year:today.slice(0,4)};
}
function cellClass(field) {
  return ['Manufacturer','Exact model'].includes(field) ? ' class="register-right"' : '';
}
const months=Array.from({length:12},(_,i)=>new Intl.DateTimeFormat('en-AU',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2020,i,1))));

function warehouseAlerts(w) {
  const messages = [];
  for (const p of w.products) {
    const batches = w.batches.filter(b => b.sku === p.id);
    const counted = batches.length || w.counts.some(c => c.sku === p.id && c.status === 'Approved') || w.movements.some(m => m.sku === p.id);
    const position = stockPosition(w,p.id);
    if (counted && position.available < p.min) messages.push(p.id + ' · Low stock: ' + position.available + ' available, minimum ' + p.min);
    if (!position.onHand) continue;
    const dates = [['CEC listing', lockedItem(p.catalogueSource)?.cec?.expiryDate || p.listingExpiry], ...batches.filter(b => b.quantity > 0 && b.expiry).map(b => ['Batch ' + b.id,b.expiry])];
    for (const [label, expiry] of dates) {
      const status = expiryWindow(expiry, 3);
      if (status) messages.push(p.id + ' · ' + label + ' · ' + status + ' · ' + expiry + (status === 'Expired' ? ' · Review before use' : ' · Plan installation or dispatch'));
    }
  }
  return messages.length ? '<section class="panel" role="status"><h2>Warehouse alerts</h2><ul>' + messages.map(m=>'<li>'+text(m)+'</li>').join('') + '</ul></section>' : '';
}
function inventoryRows(w){
  const sources=new Map((w.catalogueReview||[]).map(c=>[c.sourceRef,c]));
  const linked=new Set(w.products.map(p=>p.catalogueSource));
  function record(item,row={}){
    const code=lockedItem(row.sourceRef);
    const pos=item&&stockPosition(w,item.id);
    const events=item?w.audit.filter(a=>a.detail===item.id):[];
    const created=events.find(a=>a.action==='product')?.at;
    const updated=events[0]?.at||row.updated;
    const counted=item&&(w.batches.some(b=>b.sku===item.id)||w.movements.some(m=>m.sku===item.id)||w.counts.some(c=>c.sku===item.id&&c.status==='Approved'));
    const name=item?.name||code?.name||[row.brand,row.series,row.model].filter(Boolean).join(' ')||row.size||row.category;
    const group=item?.category||code?.group||row.category;
    const sku=item?.id||code?.sku;
    const origins = new Set();
    if (pos?.onHand > 0) {
      for (const batch of w.batches.filter(b=>b.sku===item.id && b.quantity>0)) {
        const receipt = w.receipts.find(r=>r.reference===batch.source);
        const po = receipt && w.purchases.find(p=>p.id===receipt.purchase);
        const origin = w.suppliers.find(s=>s.id===(batch.supplier || po?.supplier));
        if (origin) origins.add(origin.name);
      }
    }
    const originalSupplier = origins.size ? [...origins].join(', ') : row.supplier || w.suppliers.find(s=>s.id===item?.supplier)?.name;
    const supplier=pos?.onHand>0 ? 'Yello Energy Group' : originalSupplier;
    const status=item?'Active':'Pending review';
    const phase=String(row.size||'').match(/(?:^|[- ])([13])P$/i);
    return {name,group,stamp:updated,active:Boolean(item),action:item?'detail':'review-product',id:item?.id||row.sourceRef,
      search:[name,sku,code?.cec?.exactModel,row.model,item?.model,row.supplier,group].join(' '),
      values:[status,group,item?.model||row.model,counted?pos.onHand:'Pending stocktake',pos?.holds,pos?.sold,counted?pos.available:'Pending stocktake',row.series,row.size,phase?phase[1]+' phase':null,money(row.price),row.centsPerWatt===''||row.centsPerWatt==null?null:Number.isFinite(Number(row.centsPerWatt))?Number(Number(row.centsPerWatt).toFixed(4)):row.centsPerWatt,sku,null,null,date(created),date(updated),item?.unit,supplier,item ? (item.obsolete ? 'Dead' : 'Active') : null,code?.cec?.manufacturer,code?.cec?.exactModel||item?.model||row.model,code?.cec?.expiryDate,originalSupplier]};
  }
  const result=w.products.map(p=>record(p,sources.get(p.catalogueSource)));
  const seen=new Set(w.products.flatMap(p=>[p.id,lockedItem(p.catalogueSource)?.sku]).filter(Boolean));
  for(const row of sources.values()){
    const sku=lockedItem(row.sourceRef)?.sku;
    if(linked.has(row.sourceRef)||(sku&&seen.has(sku)))continue;
    if(sku)seen.add(sku);
    result.push(record(null,row));
  }
  return result;
}
const inventoryCols=['Status','Category','Product model','In hand','Reserved','Sold outstanding','Balance available','Series','Size','Phase type','Supplier price','Cents per watt','SKU code','Cut cost','Approved date','Creation log','Last update','Unit','Supplier','SKU status','Manufacturer','Exact model','Expiry date','Original supplier'];
const inventoryGroups = [
  ['Product details', ['Product name', 'Status', 'Category']],
  ['Specifications', ['Series', 'Size', 'Phase type', 'SKU code', 'Unit']],
  ['Supplier and pricing', ['Supplier', 'Original supplier', 'Supplier price', 'Cents per watt', 'Cut cost']],
  ['Stock position', ['In hand', 'Reserved', 'Sold outstanding', 'Balance available']],
  ['CEC details', ['Manufacturer', 'Exact model', 'Expiry date']],
  ['Record history', ['SKU status', 'Approved date', 'Creation log', 'Last update']]
];
const highlightedFields = new Set(['Status', 'Category', 'Product model', 'Series', 'Size', 'Phase type', 'Supplier', 'SKU status']);
const inventoryFields = inventoryGroups.flatMap(([, fields]) => fields).slice(1);
function categoryLabel(group) {
  return (group.charAt(0).toUpperCase() + group.slice(1).toLowerCase()).replace(/\bev\b/gi, 'EV');
}
function inventoryCell(field, values) {
  let value = values[inventoryCols.indexOf(field)];
  if (field === 'Category' && value) value = categoryLabel(value);
  const label = text(value == null || value === '' ? '—' : value);
  if (!highlightedFields.has(field)) return '<td' + cellClass(field) + '>' + label + '</td>';
  const model = field === 'Product model' ? ' item-model' : '';
  return '<td><span class="item-field' + model + '">' + label + '</span></td>';
}
const costCols=['Status','Annual cost','Monthly cost','Weekly cost','Account head','Account category','Cost basis','Pay frequency','Cut cost','Approved date','Creation log','Last update'];
function costRows(){
  return source.costs.map(c=>({name:c.name,group:c.head,stamp:c.approvedDate,id:c.ref,action:'cost',search:[c.name,c.head,c.category,c.frequency,c.status].join(' '),
    values:[c.status,money(c.annual),money(c.monthly),money(c.weekly),c.head,c.category,c.basis,c.frequency,c.cut,date(c.approvedDate),date(c.created),date(c.updated)],cost:c}));
}
function filterRows(rows,filter){
  return rows.filter(row=>{
    const key=row.stamp&&Number.isFinite(Date.parse(row.stamp))?dayKey.format(new Date(row.stamp)):'';
    const month=Number(key.slice(5,7));
    return (!filter.query||row.search.toLowerCase().includes(filter.query.trim().toLowerCase()))&&
      (!filter.group||row.group===filter.group)&&(!filter.year||key.slice(0,4)===filter.year)&&
      (!filter.month||month===Number(filter.month))&&(!filter.quarter||Math.ceil(month/3)===Number(filter.quarter));
  });
}
function select(name,title,options,selected){
  return '<label>'+text(title)+'<select name="'+name+'"><option value="">All</option>'+options.map(([v,l])=>'<option value="'+text(v)+'" '+(String(v)===selected?'selected':'')+'>'+text(l)+'</option>').join('')+'</select></label>';
}
class InventoryScrollBar extends HTMLElement {
  connectedCallback() {
    queueMicrotask(() => {
      if (!this.isConnected) return;
      const viewport = this.nextElementSibling;
      const table = viewport.querySelector('table');
      const headers = table.tHead.rows[1].cells;
      const resize = () => {
        this.hidden = viewport.scrollWidth <= viewport.clientWidth;
        this.style.width = viewport.clientWidth + 'px';
        this.firstElementChild.style.width = viewport.scrollWidth + 'px';
        this.scrollLeft = viewport.scrollLeft;
        table.style.setProperty('--group-height', table.tHead.rows[0].getBoundingClientRect().height + 'px');
        let left = 0;
        for (let index = 0; index < 3; index++) {
          table.style.setProperty('--frozen-' + index, left + 'px');
          left += headers[index].getBoundingClientRect().width;
        }
      };
      this.events = new AbortController();
      const options = { signal: this.events.signal, passive: true };
      this.addEventListener('scroll', () => { viewport.scrollLeft = this.scrollLeft; }, options);
      viewport.addEventListener('scroll', () => { this.scrollLeft = viewport.scrollLeft; }, options);
      this.observer = new ResizeObserver(resize);
      [viewport, table, ...Array.from(headers).slice(0, 3)].forEach(el => this.observer.observe(el));
      resize();
    });
  }

  disconnectedCallback() {
    this.events?.abort();
    this.observer?.disconnect();
  }
}
customElements.define('inventory-scroll-bar', InventoryScrollBar);

function categoryDashboard(rows, filters, options) {
  const matching = filterRows(rows, {...filters, group: ''});
  const counts = new Map();
  for (const row of matching) counts.set(row.group, (counts.get(row.group) || 0) + 1);
  const cards = [['', 'All'], ...options].map(([group, label]) => {
    const count = group ? counts.get(group) || 0 : matching.length;
    const selected = group === (filters.group || '');
    return '<button type="button" data-inventory-category="' + text(group) + '" aria-pressed="' + selected + '"><span>' + text(label) + '</span><strong>' + count + '</strong></button>';
  });
  return '<div class="category-dashboard" role="group" aria-label="Inventory by category">' + cards.join('') + '</div>';
}

function inventoryCategoryOrder() {
  const priority = ['panels', 'hybrid inverters', 'grid tied inverter'];
  const firstSku = new Map();
  for (const {group, sku} of Object.values(source.codes)) {
    const key = group.toLowerCase();
    const number = Number(sku);
    if (Number.isFinite(number)) firstSku.set(key, Math.min(firstSku.get(key) ?? Infinity, number));
  }
  function rank(group) {
    const key = group.toLowerCase();
    const index = priority.indexOf(key);
    return index >= 0 ? index - priority.length : firstSku.get(key) ?? Infinity;
  }
  return (a, b) => rank(a) - rank(b) || a.localeCompare(b);
}

export function renderFront(board,warehouse){
  const inventory=board==='inventoryitems',rows=inventory?inventoryRows(warehouse):costRows(),f=filtersFor(board),shown=filterRows(rows,f);
  const title=inventory?'Inventory Items':'Running Cost',cols=inventory?inventoryFields:costCols;
  const year=Number(dayKey.format(new Date()).slice(0,4));
  const years=new Set([year,...rows.filter(r=>r.stamp&&Number.isFinite(Date.parse(r.stamp))).map(r=>Number(dayKey.format(new Date(r.stamp)).slice(0,4)))]);
  for(let y=year+1;y<=2030;y++)years.add(y);
  const orderedYears=[year,...[...years].filter(y=>y<year).sort((a,b)=>b-a),...[...years].filter(y=>y>year).sort((a,b)=>a-b)];
  const totals=inventory?[]:[['Cost items',shown.length],...['monthly','weekly'].map(k=>{const known=shown.filter(r=>Number.isFinite(r.cost[k]));return [k==='monthly'?'Monthly budget · known amounts':'Weekly budget · known amounts',known.length?money(known.reduce((s,r)=>s+r.cost[k],0)):'Pending'];})];
  const options=[...new Set(rows.map(r=>r.group).filter(Boolean))].sort(inventory ? inventoryCategoryOrder() : undefined).map(x=>[x,inventory?categoryLabel(x):x]);
  const cells=shown.map(r=>{
    const action=inventory?'data-inv="'+r.action+'"':'data-front-cost';
    return '<tr><td><button class="record-link" '+action+' data-id="'+text(r.id)+'">'+text(r.name)+'</button></td>'+(inventory?inventoryFields.map(field=>inventoryCell(field,r.values)).join(''):r.values.map(v=>'<td>'+text(v==null||v===''?'—':v)+'</td>').join(''))+'</tr>';
  }).join('');
  return '<section class="front-register">'+(inventory?warehouseAlerts(warehouse):'')+(inventory?categoryDashboard(rows,f,options):'<div class="front-metrics">'+totals.map(([label,value])=>'<div><span>'+text(label)+'</span><strong>'+text(value)+'</strong></div>').join('')+'</div>')+
    '<form data-front-filter="'+board+'"><label>Search<input name="query" type="search" value="'+text(f.query)+'" placeholder="'+(inventory?'Product, model or SKU':'Expense or account head')+'"></label>'+
    select('group',inventory?'Category':'Account head',options,f.group)+select('month','Month',months.map((m,i)=>[i+1,m]),f.month)+select('quarter','Quarter',[1,2,3,4].map(i=>[i,'Q'+i]),f.quarter)+select('year','Year',orderedYears.map(y=>[y,y]),f.year)+
    '<button class="button primary">Submit</button><button class="button secondary" type="button" data-front-clear="'+board+'">Clear</button><small>Period uses '+(inventory?'last update':'approval date')+'. All includes undated records.</small></form>'+
    '<div class="panel"><div class="panel-header"><h2>'+title+' register</h2><div class="inv-actions">'+(inventory?'<button class="button primary" data-inv="new-product">Add product</button>':'')+'<label class="button secondary">Load register file<input type="file" accept=".json" data-front-import></label></div></div>'+(inventory?'<inventory-scroll-bar tabindex="0" role="region" aria-label="Scroll inventory columns horizontally"><span></span></inventory-scroll-bar>':'')+'<div class="table-wrap"><table><thead>'+(inventory?'<tr class="inventory-groups">'+inventoryGroups.map(([group,fields])=>'<th scope="colgroup" colspan="'+fields.length+'">'+text(group)+'</th>').join('')+'</tr>':'')+'<tr>'+[inventory?'Product name':'Expense name',...cols].map(c=>'<th scope="col"'+cellClass(c)+'>'+text(c)+'</th>').join('')+'</tr></thead><tbody>'+(cells||'<tr><td colspan="'+(cols.length+1)+'">'+(rows.length?'No matching records.':'No records loaded.')+'</td></tr>')+'</tbody></table></div></div></section>';
}

export function bindFront(render,toast,modal){
  document.addEventListener('submit',e=>{
    if(!e.target.matches('[data-front-filter]'))return;
    e.preventDefault();applied.set(e.target.dataset.frontFilter,Object.fromEntries(new FormData(e.target)));render();
  });
  document.addEventListener('click',e=>{
    const category = e.target.closest('[data-inventory-category]');
    if (category) {
      applied.set('inventoryitems', {...filtersFor('inventoryitems'), group: category.dataset.inventoryCategory});
      render();
      document.querySelector('.category-dashboard [aria-pressed="true"]')?.focus({preventScroll:true});
      return;
    }
    const clear=e.target.closest('[data-front-clear]');
    if(clear){applied.delete(clear.dataset.frontClear);render();}
    const button=e.target.closest('[data-front-cost]');
    if(button){const row=costRows().find(r=>r.id===button.dataset.id);if(row)modal(row.name,'<dl class="front-detail">'+costCols.map((c,i)=>'<div><dt>'+text(c)+'</dt><dd>'+text(row.values[i]??'—')+'</dd></div>').join('')+'</dl>',()=>{},'Close');}
  });
  document.addEventListener('change',async e=>{
    if(!e.target.matches('[data-front-import]'))return;
    try{const file=e.target.files[0];if(!file)return;if(file.size>4194304)throw Error('Choose a register file under 4 MB.');
      const data=JSON.parse(await file.text());if(!validSource(data))throw Error('Choose an Accounting CRM register source file.');
      localStorage.setItem(storageKey,JSON.stringify(data));source=data;render();toast('Register source loaded in this browser.');
    }catch(error){toast(error.message);}
  });
}
