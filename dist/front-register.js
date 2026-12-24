import {chartEditor} from './chart-editor.js';
import {currentChart} from './chart-changes.js';
import {accountNo,accountNote} from './account-numbers.js';
import {updateExpenses} from './run-table.js';
import {accountPath,expenseDirectory,expenseOverview} from './expense-directory.js';
import {accountNav,registerList,directClass} from './account-register.js';

import {gstRegister} from './gst-register.js';
import {financeKey,budgetAt,localDay,storedBudget,loadBudget,validDay} from './cost-domain.js';

import {expiryWindow,initialRegisterDate,stockPosition} from './inventory-domain.js';
import {mergeContractorChart,withContractorAccounts} from './contractor-accounts.js';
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

let finance;
try { finance=JSON.parse(localStorage.getItem(financeKey)); } catch {}
function accountGuide(columns,rows){
  const [head,number,classification,description,type]=['Head','No','Classification','Category description','Type'].map(label=>columns.indexOf(label));
  const lookup=rows.slice().sort((a,b)=>(parseInt(accountNo(a[number]))||Infinity)-(parseInt(accountNo(b[number]))||Infinity)).map(row=>{
    const subtotal=row[type]==='Subtotal';
    return '<tr>'+[row[head],accountNo(row[number])||(subtotal?'Subtotal':'Unassigned'),row[10]||row[12]?.local?'—':row[number]||'—',row[classification]||'—',accountNote(row[description])].map(v=>'<td>'+text(v)+'</td>').join('')+'</tr>';
  }).join('');
  return `<section class="panel account-guide"><div class="panel-header"><h2>Account numbers · New and previous</h2></div>
    <div class="panel-body"><p>Each head has 100 numbers. Larger folders combine several heads. Only individual accounts have posting numbers. Suppliers use 1001–1100. Search the register for “old 250” to find the former account 250. Vick approves new heads and changes.</p><p>The preparer records each entry. A second person checks it. Vick approves payments and exceptions. Gimbla remains the official ledger.</p></div>
    ${lookup?'<div class="table-wrap"><table><thead><tr><th>Head</th><th>New number</th><th>Previous number</th><th>Classification</th><th>What goes here</th></tr></thead><tbody>'+lookup+'</tbody></table></div>':'<p class="panel-body">Load the finance register to see the approved head numbers.</p>'}</section>
    <section class="panel account-guide"><div class="panel-header"><h2>What each classification means</h2></div><dl>
    <dt>Revenue · 701–1000</dt><dd>Income earned from sales and other business activities. A customer refund reduces the income from the original sale.</dd>
    <dt>Expenses · 1001–3300 and ASIC Fees 504</dt><dd>Costs incurred to earn income or run the business. An electrician working on a customer job is a direct cost. Warehouse and Bank Fees follow the Run Table classification.</dd>
    <dt>Liabilities · 201–600 except 504</dt><dd>Money the business owes. Borrowing increases the loan balance. Repaying principal reduces it. Use the lender statement to identify interest and fees separately.</dd>
    <dt>Liability / Expense</dt><dd>The Taxation head (501–600) contains entries with different treatments. Paying a recorded tax liability reduces the amount owed. ASIC Fees (504) are an operating expense.</dd>
    <dt>Equity · 601–700</dt><dd>The owners’ interest in the business after liabilities are deducted from assets. Share capital and retained earnings form part of equity. Keep repayable director loans separate.</dd>
    <dt>Assets · 1–200</dt><dd>A resource the business controls, such as cash, warehouse stock or equipment. Accounts Receivable (4) tracks unpaid customer invoices. Accounts Payable (201) belongs under current liabilities and tracks unpaid supplier bills.</dd>
    </dl></section>
    <section class="panel account-guide"><div class="panel-header"><h2>How to read the figures</h2></div><dl>
    <dt>Cash and bank receipts</dt><dd>Total Cash adds OFP Cash and Extra Cash. Count each receipt once. Moving that cash into the bank is a transfer. A customer deposit can arrive before the job income is earned.</dd>
    <dt>Gross and net profit</dt><dd>Sales less direct costs gives gross profit. Subtract operating costs once to get management net profit before income tax. Margin is the relevant profit divided by sales, expressed as a percentage.</dd>
    <dt>Budget and actual</dt><dd>Running Cost records planned commitments. Compare the budget with actual costs for the same period. Weekly, monthly and annual budget figures are different views of the same costs.</dd>
    <dt>Management codes and ledger codes</dt><dd>These numbers organise the CRM reports. Gimbla holds the official ledger. Match each supplier payment to its bill so the job cost is counted once.</dd>
    </dl></section>`;
}
export function renderAccounts(detail=''){
  if(typeof location==='undefined'||location.origin!=='http://127.0.0.1:4173')return accountTable(detail,finance?.accounts);
  const mount=document.createElement('div');
  mount.textContent='Loading chart of accounts…';
  queueMicrotask(async()=>{
    document.getElementById('account-mount')?.replaceWith(mount);
    try{
      const res=await fetch('/local-accounts',{method:'POST',headers:{'X-Register':'accounts'},cache:'no-store'});
      if(res.status===404){mount.innerHTML=accountTable(detail,finance?.accounts);return;}
      if(!res.ok)throw Error('Local account register is unavailable.');
      const chart=await res.json();
      if(!mount.isConnected)return;
      const saved=JSON.parse(localStorage.getItem(financeKey)||'null');
      const accounts=mergeContractorChart(saved?.accounts,chart);
      if(saved?.accounts&&(accounts!==saved.accounts||saved.runTable?.version!==chart.runTable?.version||saved.contractorRoster?.version!==chart.contractorRoster?.version)){
        localStorage.setItem(financeKey+'-before-contractor-roster',JSON.stringify(saved));
        const updated=updateExpenses(withContractorAccounts(saved,accounts),chart);
        localStorage.setItem(financeKey,JSON.stringify(updated));
        finance=updated;
      }
      mount.innerHTML=accountTable(detail,accounts,chart);
    }catch(error){
      mount.innerHTML='<p role="alert">'+text(error.message)+'</p>'+accountTable(detail,finance?.accounts);
    }
  });
  return '<div id="account-mount"></div>';
}
export function accountTable(detail,accounts,chart){
  if(detail==='editing')return '<section class="front-register">'+accountNav(detail)+(accounts?.length?chartEditor(accounts,text):'<p>Load your local chart before editing.</p>')+'</section>';
  const [columns=[],...rows]=currentChart(accounts||[]);
  const view=accountPath(detail).split('/')[0];
  const classification=columns.indexOf('Classification');
  const types=[...new Set(rows.map(row=>row[classification]).filter(Boolean))];
  const selected=detail==='direct-register'?directClass:types.find(type=>encodeURIComponent(type)===detail)||'';
  const navigation=accountNav(detail);
  if(view==='expenses')return '<section class="front-register">'+navigation+expenseOverview(rows)+'</section>';
  if(['direct','operating','other-expenses'].includes(view)){
    const saved=typeof localStorage==='undefined'?null:storedBudget();
    const metadata=[...(chart?.contractorRoster?.items||[]),...(saved?.costs?budgetAt(saved,localDay()):[])].map(({code,costType})=>({code,costType}));
    const history=typeof localStorage==='undefined'?[]:JSON.parse(localStorage.getItem('accounting.crm.gst.v1')||'[]');
    return '<section class="front-register">'+navigation+expenseDirectory(detail,rows,text,metadata,history)+'</section>';
  }
  if(detail==='gst'||detail==='gst-edit'){
    const editing=detail==='gst-edit'&&location.hash==='#running/editing/gst';
    return '<section class="front-register">'+(editing?'':navigation)+gstRegister(rows,text,editing)+'</section>';
  }

  if(detail==='guide')return '<section class="front-register">'+navigation+accountGuide(columns,rows)+'</section>';
  return '<section class="front-register">'+navigation+registerList(rows,selected,text,detail)+'</section>';
}
// First and last assigned numbers in the original locked register.
const skuRanges = new Map([
  ['PANELS', [1001, 1007]], ['Hybrid Inverters', [1501, 1567]],
  ['Grid Tied Inverter', [2001, 2052]], ['Battery', [3001, 3019]],
  ['Cabinet Storage', [3501, 3512]], ['EV Charger', [4001, 4014]],
  ['Gateway & Smart Meters', [4501, 4515]], ['Racking', [5501, 5524]],
  ['Electricals', [6001, 6033]], ['Roofing Material', [6501, 6519]],
  ['Battery Accessories', [7001, 7003]], ['Inverter Accessories', [7501, 7510]]
]);
export const skuCategories = [...skuRanges.keys()];

// Private supplier quotes supplement the browser catalogue without creating receipts or stock.
export async function loadPrivateInventory(warehouse){
  if(location.origin!=='http://127.0.0.1:4173')return;
  try{
    const res=await fetch('/local-accounts',{method:'POST',headers:{'X-Register':'accounts'},cache:'no-store',signal:AbortSignal.timeout(3500)});
    if(!res.ok)return;
    const {inventoryPrices=[]}=await res.json();
    const catalogue=warehouse.catalogueReview??=[];
    const norm=x=>String(x||'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'');
    for(const {row,code} of inventoryPrices){
      const unquoted=row?.quoteStatus==='Not quoted'&&row.price===null;
      if(!row?.model||!code?.sku||(!unquoted&&(!Number.isFinite(row.price)||row.price<=0)))continue;
      const matches=x=>norm(x.model)===norm(row.model);
      const product=warehouse.products.find(x=>x.id===code.sku||matches(x));
      if(product&&!matches(product))continue;
      const existing=catalogue.find(x=>x.sourceRef===row.sourceRef||matches(x));
      if(existing&&!matches(existing))continue;
      if(existing&&existing.sourceRef!==row.sourceRef)continue;
      const locked=lockedItem(row.sourceRef);
      if(locked&&locked.sku!==code.sku)continue;
      source.codes[row.sourceRef]??=code;
      if(!existing)catalogue.push({...row});
      else if(!unquoted&&existing.price==null&&(!existing.supplier||existing.supplier===row.supplier)){
        delete existing.quoteStatus;
        Object.assign(existing,{price:row.price,supplier:row.supplier,series:existing.series||row.series,updated:row.updated,centsPerWatt:row.centsPerWatt});
      }
    }
  }catch{ /* The browser catalogue remains available offline. */ }
}
export function assignedSku(warehouse, category, sourceRef) {
  const locked = lockedItem(sourceRef);
  if (locked) {
    if (category !== locked.group) throw new Error('Use the locked SKU category.');
    return locked.sku;
  }
  const range = skuRanges.get(category);
  if (!range) throw new Error('Choose a product group.');
  const [first, lastAssigned] = range;
  const reserved = new Set([...Object.values(source.codes).map(row=>row.sku), ...warehouse.products.map(row=>row.id)]);
  for (let code = lastAssigned + 1; code < first + 500; code++) {
    if (!reserved.has(String(code))) return String(code);
  }
  throw new Error('This SKU range is full. Review the category range before adding a product.');
}
const applied=new Map();
if(typeof location!=='undefined'&&location.hash==='#running'&&new URLSearchParams(location.search).get('view')==='direct-commissions'){
  applied.set('running',{costCategory:'Direct Cost',group:'Commissions'});
}
function filtersFor(board) {
  return applied.get(board)||{};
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
function registerName(name) {
  const words = value => value.toLowerCase().match(/[a-z]+|\d+(?:\.\d+)?/g) || [];
  const parts = [];
  for (const raw of String(name || '').split('·')) {
    const part = raw.trim().replace(/\s*-?\s*\bseries$/i, '').trim()
      .replace(/\bEV[ -]?DC\b/gi, 'EV-DC').replace(/(\d)\s*kw\b/gi, '$1 kW');
    if (!part || (parts.length && /^per (unit|kit|pair)$/i.test(part))) continue;
    const tokens = words(part);
    if (parts.some(previous => {
      const existing = words(previous);
      return existing.some((_, start) => tokens.length && tokens.every((word, i) => existing[start + i] === word));
    })) continue;
    parts.push(part);
  }
  return parts.join(' ') || name;
}
export function inventoryRows(w){
  const sources=new Map((w.catalogueReview||[]).map(c=>[c.sourceRef,c]));
  const linked=new Set(w.products.map(p=>p.catalogueSource));
  function record(item,row={}){
    const code=lockedItem(row.sourceRef);
    const pos=item&&stockPosition(w,item.id);
    const events=item?w.audit.filter(a=>a.detail===item.id):[];
    const created=events.find(a=>a.action==='product')?.at || row.createdAt || initialRegisterDate;
    const updated=events[0]?.at||row.updated;
    const counted=item&&(w.batches.some(b=>b.sku===item.id)||w.movements.some(m=>m.sku===item.id)||w.counts.some(c=>c.sku===item.id&&c.status==='Approved'));
    const name=item?.name||row.displayName||code?.name||[row.brand,row.series,row.model].filter(Boolean).join(' ')||row.size||row.category;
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
    return {name:registerName(name),group,stamp:updated,active:Boolean(item),action:item?'detail':'review-product',id:item?.id||row.sourceRef,
      search:[name,registerName(name),sku,code?.cec?.exactModel,row.model,item?.model,row.supplier,group].join(' '),
      values:[status,group,item?.model||row.model,counted?pos.onHand:'Pending stocktake',pos?.holds,pos?.sold,counted?pos.available:'Pending stocktake',row.series,row.size,phase?phase[1]+' phase':null,money(row.price),row.centsPerWatt===''||row.centsPerWatt==null?null:Number.isFinite(Number(row.centsPerWatt))?Number(Number(row.centsPerWatt).toFixed(4)):row.centsPerWatt,sku,null,null,date(created),date(updated),item?.unit,supplier,item ? (item.obsolete ? 'Dead' : 'Active') : null,code?.cec?.manufacturer,code?.cec?.exactModel||item?.model||row.model,code?.cec?.expiryDate,originalSupplier]};
  }
  const result=w.products.map(p=>record(p,sources.get(p.catalogueSource)||sources.get("SKU Code:"+p.id)));
  const seen=new Set(w.products.flatMap(p=>[p.id,lockedItem(p.catalogueSource)?.sku]).filter(Boolean));
  for(const row of sources.values()){
    const sku=lockedItem(row.sourceRef)?.sku;
    if(linked.has(row.sourceRef)||(sku&&seen.has(sku)))continue;
    if(sku)seen.add(sku);
    result.push(record(null,row));
  }
  return result;
}
const inventoryCols=['Status','Category','Product model','In hand','Reserved','Sold outstanding','Balance available','Series','Size','Phase type','Supplier price','Cents per watt','SKU code','Cut cost','Approved date','Creation date','Last update','Unit','Supplier','SKU status','Manufacturer','Exact model','Expiry date','Original supplier'];
const inventoryGroups = [
  ['Product details', ['Product name', 'Status', 'Category']],
  ['Specifications', ['Series', 'Size', 'Phase type', 'SKU code', 'Unit']],
  ['Supplier and pricing', ['Supplier', 'Original supplier', 'Supplier price', 'Cents per watt', 'Cut cost']],
  ['Stock position', ['In hand', 'Reserved', 'Sold outstanding', 'Balance available']],
  ['CEC details', ['Manufacturer', 'Exact model', 'Expiry date']],
  ['Record history', ['SKU status', 'Approved date', 'Creation date', 'Last update']]
];
const highlightedFields = new Set(['Status', 'Category', 'Product model', 'Series', 'Size', 'Phase type', 'Supplier', 'SKU status']);
const inventoryFields = inventoryGroups.flatMap(([, fields]) => fields).slice(1);
function categoryLabel(group) {
  return (group.charAt(0).toUpperCase() + group.slice(1).toLowerCase()).replace(/\bev\b/gi, 'EV');
}
function inventoryCell(field, values) {
  let value = values[inventoryCols.indexOf(field)];
  if (field === 'Expiry date') value = date(value);
  if (field === 'Category' && value) value = categoryLabel(value);
  const label = text(value == null || value === '' ? '—' : value);
  if (!highlightedFields.has(field)) return '<td' + cellClass(field) + '>' + label + '</td>';
  const model = field === 'Product model' ? ' item-model' : '';
  return '<td><span class="item-field' + model + '">' + label + '</span></td>';
}
const costCols=['Status','Account no.','Cost behaviour','Effective','Annual cost','Monthly cost','Weekly cost','Account head','Cost category','Cost basis','Pay frequency','Cut cost','Approved date','Creation log','Last update'];
const installCostHeads = new Set(['wages','employee','employees','contractor','contractors','electrician','electricians']);
let warehouseLoaded=false;
import {scenario,projectJobs,jobControl,wageNote} from './running-inputs.js';
function costRows(){
  const data=storedBudget()||source;
  return projectJobs(budgetAt(data,scenario.day||localDay())).map(c=>({name:c.business?c.name+' · '+c.business:c.name,group:c.head,stamp:c.approvedDate,id:c.ref,action:'cost',search:[c.name,c.contractorGroup,c.role,c.business,accountNo(c.code),c.costType,c.head,c.category,c.frequency,c.status].join(' '),
    values:[c.status,accountNo(c.code)||"Unlinked",c.costType||"Unclassified",date(c.effective),money(c.annual),money(c.monthly),money(c.weekly),c.head,c.category,c.basis,c.frequency,c.cut,date(c.approvedDate),date(c.created),date(c.updated)],cost:c}));
}
function filterRows(rows,filter){
  return rows.filter(row=>{
    const key=row.stamp&&Number.isFinite(Date.parse(row.stamp))?dayKey.format(new Date(row.stamp)):'';
    const month=Number(key.slice(5,7));
    return (!filter.query||row.search.toLowerCase().includes(filter.query.trim().toLowerCase()))&&
      (!filter.costCategory||(row.cost?.category||'Unclassified')===filter.costCategory)&&
      (!filter.link||filter.link===(row.cost?.code?'linked':'unlinked'))&&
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
  const inventory=board==='inventoryitems',installCosts=board==='install-costs';
  if(!inventory&&!warehouseLoaded&&typeof location!=='undefined'&&location.origin==='http://127.0.0.1:4173'){
    queueMicrotask(async()=>{
      const slot=document.getElementById('budget-mount');
      if(!slot)return;
      try{await loadBudget();warehouseLoaded=true;slot.innerHTML=renderFront(board,warehouse)}catch(e){slot.textContent=e.message}
    });
    return '<div id="budget-mount">Loading running costs…</div>';
  }
  const rows=inventory?inventoryRows(warehouse):costRows().filter(row=>!installCosts||
    (row.cost.category?.trim().toLowerCase()==='direct cost'&&installCostHeads.has(row.group?.trim().toLowerCase())));
  const f=filtersFor(board),shown=filterRows(rows,f);
  const title=inventory?'Inventory Items':installCosts?'Direct Cost - install':'Running Cost',cols=inventory?inventoryFields:costCols;
  const year=Number(dayKey.format(new Date()).slice(0,4));
  const years=new Set([year,...rows.filter(r=>r.stamp&&Number.isFinite(Date.parse(r.stamp))).map(r=>Number(dayKey.format(new Date(r.stamp)).slice(0,4)))]);
  for(let y=year+1;y<=2030;y++)years.add(y);
  const orderedYears=[year,...[...years].filter(y=>y<year).sort((a,b)=>b-a),...[...years].filter(y=>y>year).sort((a,b)=>a-b)];
  const totals=inventory?[]:[['Cost items',shown.length],...['annual','monthly','weekly'].map(k=>{const known=shown.filter(r=>Number.isFinite(r.cost[k]));return [k==='annual'?'Annual budget · known amounts':k==='monthly'?'Monthly budget · known amounts':'Weekly budget · known amounts',known.length?money(known.reduce((s,r)=>s+Math.round(r.cost[k]*100),0)/100):'Pending'];})];
  const options=[...new Set(rows.map(r=>r.group).filter(Boolean))].sort(inventory ? inventoryCategoryOrder() : undefined).map(x=>[x,inventory?categoryLabel(x):x]);
  const cells=shown.map(r=>{
    const action=inventory?'data-inv="'+r.action+'"':'data-front-cost';
    return '<tr><td><button class="record-link" '+action+' data-id="'+text(r.id)+'">'+text(r.name)+'</button>'+'</td>'+(inventory?inventoryFields.map(field=>inventoryCell(field,r.values)).join(''):r.values.map(v=>'<td>'+text(v==null||v===''?'—':v)+'</td>').join(''))+'</tr>';
  }).join('');
  return '<section class="front-register">'+(inventory?warehouseAlerts(warehouse):'')+(inventory?categoryDashboard(rows,f,options):'<div class="front-metrics">'+totals.map(([label,value])=>'<div><span>'+text(label)+'</span><strong>'+text(value)+'</strong></div>').join('')+'</div>')+
    (inventory?'':'<div class="budget-date"><label>Budget as at <input type="date" data-budget-day value="'+(scenario.day||localDay())+'"></label><button class="button secondary" type="button" data-budget-today>Today</button><a href="#running/editing">Edit expenses or view history →</a><span>'+shown.filter(r=>!r.cost.code).length+' unlinked · '+shown.filter(r=>!Number.isFinite(r.cost.annual)).length+' without annual amounts</span></div>'+jobControl(rows.map(r=>r.cost))+'<p>Period filters use approval dates.'+wageNote(shown.map(r=>r.cost))+'</p>')+
    '<form data-front-filter="'+board+'"><label>Search<input name="query" type="search" value="'+text(f.query)+'" placeholder="'+(inventory?'Product, model or SKU':'Expense, account number or head')+'"></label>'+
    (inventory?'':select('costCategory','Cost category',[...new Set(rows.map(r=>r.cost.category||'Unclassified'))].map(v=>[v,v]),f.costCategory)+
      select('link','Chart link',[['linked','Linked'],['unlinked','Unlinked']],f.link))+
    select('group',inventory?'Category':'Account head',options,f.group)+select('month','Month',months.map((m,i)=>[i+1,m]),f.month)+select('quarter','Quarter',[1,2,3,4].map(i=>[i,'Q'+i]),f.quarter)+select('year','Year',orderedYears.map(y=>[y,y]),f.year)+
    '<button class="button primary">Submit</button><button class="button secondary" type="button" data-front-clear="'+board+'">Clear</button><small>Period uses '+(inventory?'last update':'approval date')+'. All includes undated records.</small></form>'+
    '<div class="panel"><div class="panel-header"><h2>'+title+' register</h2>'+
    (inventory?'<div class="inv-actions"><button class="button secondary" data-inv="select-edit-entry">Edit entry</button><button class="button secondary" data-inv="new-supplier">Add supplier</button><button class="button primary" data-inv="new-product">Add product</button></div>':'')+
    '</div>'+(inventory?'<inventory-scroll-bar tabindex="0" role="region" aria-label="Scroll inventory columns horizontally"><span></span></inventory-scroll-bar>':'')+'<div class="table-wrap"><table><thead>'+(inventory?'<tr class="inventory-groups">'+inventoryGroups.map(([group,fields])=>'<th scope="colgroup" colspan="'+fields.length+'">'+text(group)+'</th>').join('')+'</tr>':'')+'<tr>'+[inventory?'Product name':'Expense name',...cols].map(c=>'<th scope="col"'+cellClass(c)+'>'+text(c)+'</th>').join('')+'</tr></thead><tbody>'+(cells||'<tr><td colspan="'+(cols.length+1)+'">'+(rows.length?'No matching records.':'No records loaded.')+'</td></tr>')+'</tbody></table></div></div></section>';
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
    if(e.target.closest('[data-budget-today]')){scenario.day='';render();return;}
    const button=e.target.closest('[data-front-cost]');
    if(button){const row=costRows().find(r=>r.id===button.dataset.id);if(row)modal(row.name,'<dl class="front-detail">'+costCols.map((c,i)=>'<div><dt>'+text(c)+'</dt><dd>'+text(row.values[i]??'—')+'</dd></div>').join('')+'</dl>',()=>{},'Close');}
  });
  document.addEventListener('change',async e=>{
    if(e.target.matches('[data-week-jobs]')&&!e.target.closest('[data-cost-board]')){scenario.jobs=e.target.value;render();return;}
    if(e.target.matches('[data-budget-day]')){
      scenario.day=validDay(e.target.value)?e.target.value:'';render();return;
    }
    if(!e.target.matches('[data-front-import]'))return;
    try{const file=e.target.files[0];if(!file)return;if(file.size>4194304)throw Error('Choose a register file under 4 MB.');
      const data=JSON.parse(await file.text());
      if(data.format==='accounting-finance-v1'){
        if(storedBudget()?.costChanges?.length)throw Error('Finance import would overwrite saved budget history. Reconcile the files first.');
        if(!validSource({format:'accounting-registers-v1',costs:data.costs,codes:{}})||!Array.isArray(data.accounts)||!data.accounts.length||!data.accounts.every(Array.isArray))throw Error('Invalid finance register file.');
        localStorage.setItem(financeKey,JSON.stringify(data));finance=data;render();toast('Finance registers loaded.');return;
      }
      if(!validSource(data))throw Error('Choose an Accounting CRM register source file.');
      localStorage.setItem(storageKey,JSON.stringify(data));source=data;render();toast('Register source loaded in this browser.');
    }catch(error){toast(error.message);}
  });
}
