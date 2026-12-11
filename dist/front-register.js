import {stockPosition} from './inventory-domain.js';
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
const months=Array.from({length:12},(_,i)=>new Intl.DateTimeFormat('en-AU',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2020,i,1))));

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
    const status=item?'Active':'Pending review';
    const phase=String(row.size||'').match(/(?:^|[- ])([13])P$/i);
    return {name,group,stamp:updated,active:Boolean(item),action:item?'detail':'review-product',id:item?.id||row.sourceRef,
      search:[name,sku,row.model,item?.model,row.supplier,group].join(' '),
      values:[status,group,item?.model||row.model,counted?pos.onHand:'Pending stocktake',pos?.holds,pos?.sold,counted?pos.available:'Pending stocktake',row.series,row.size,phase?phase[1]+' phase':null,money(row.price),row.centsPerWatt===''||row.centsPerWatt==null?null:Number.isFinite(Number(row.centsPerWatt))?Number(Number(row.centsPerWatt).toFixed(4)):row.centsPerWatt,sku,null,null,date(created),date(updated),item?.unit,row.supplier||w.suppliers.find(s=>s.id===item?.supplier)?.name]};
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
const inventoryCols=['Status','Category','Product model','In hand','Reserved','Sold outstanding','Balance available','Series','Size','Phase type','Supplier price','Cents per watt','SKU code','Cut cost','Approved date','Creation log','Last update','Unit','Supplier'];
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
export function renderFront(board,warehouse){
  const inventory=board==='inventoryitems',rows=inventory?inventoryRows(warehouse):costRows(),f=applied.get(board)||{},shown=filterRows(rows,f);
  const title=inventory?'Inventory Items':'Running Cost',cols=inventory?inventoryCols:costCols;
  const year=Number(dayKey.format(new Date()).slice(0,4));
  const years=new Set([year,...rows.filter(r=>r.stamp&&Number.isFinite(Date.parse(r.stamp))).map(r=>Number(dayKey.format(new Date(r.stamp)).slice(0,4)))]);
  for(let y=year+1;y<=2030;y++)years.add(y);
  const orderedYears=[year,...[...years].filter(y=>y<year).sort((a,b)=>b-a),...[...years].filter(y=>y>year).sort((a,b)=>a-b)];
  const totals=inventory?[['Register rows',shown.length],['Active SKUs',shown.filter(r=>r.active).length],['Awaiting review',shown.filter(r=>!r.active).length]]:
    [['Cost items',shown.length],...['monthly','weekly'].map(k=>{const known=shown.filter(r=>Number.isFinite(r.cost[k]));return [k==='monthly'?'Monthly budget · known amounts':'Weekly budget · known amounts',known.length?money(known.reduce((s,r)=>s+r.cost[k],0)):'Pending'];})];
  const options=[...new Set(rows.map(r=>r.group).filter(Boolean))].sort().map(x=>[x,x]);
  const cells=shown.map(r=>{
    const action=inventory?'data-inv="'+r.action+'"':'data-front-cost';
    return '<tr><td><button class="record-link" '+action+' data-id="'+text(r.id)+'">'+text(r.name)+'</button></td>'+r.values.map(v=>'<td>'+text(v==null||v===''?'—':v)+'</td>').join('')+'</tr>';
  }).join('');
  return '<section class="front-register"><div class="front-metrics">'+totals.map(([label,value])=>'<div><span>'+text(label)+'</span><strong>'+text(value)+'</strong></div>').join('')+'</div>'+
    '<form data-front-filter="'+board+'"><label>Search<input name="query" type="search" value="'+text(f.query)+'" placeholder="'+(inventory?'Product, model or SKU':'Expense or account head')+'"></label>'+
    select('group',inventory?'Category':'Account head',options,f.group)+select('month','Month',months.map((m,i)=>[i+1,m]),f.month)+select('quarter','Quarter',[1,2,3,4].map(i=>[i,'Q'+i]),f.quarter)+select('year','Year',orderedYears.map(y=>[y,y]),f.year)+
    '<button class="button primary">Submit</button><button class="button secondary" type="button" data-front-clear="'+board+'">Clear</button><small>Period uses '+(inventory?'last update':'approval date')+'. All includes undated records.</small></form>'+
    '<div class="panel"><div class="panel-header"><h2>'+title+' register</h2><div class="inv-actions">'+(inventory?'<button class="button primary" data-inv="new-product">Add product</button>':'')+'<label class="button secondary">Load register file<input type="file" accept=".json" data-front-import></label></div></div><div class="table-wrap"><table><thead><tr>'+[inventory?'Product name':'Expense name',...cols].map(c=>'<th>'+text(c)+'</th>').join('')+'</tr></thead><tbody>'+(cells||'<tr><td colspan="'+(cols.length+1)+'">'+(rows.length?'No matching records.':'No records loaded.')+'</td></tr>')+'</tbody></table></div></div></section>';
}

export function bindFront(render,toast,modal){
  document.addEventListener('submit',e=>{
    if(!e.target.matches('[data-front-filter]'))return;
    e.preventDefault();applied.set(e.target.dataset.frontFilter,Object.fromEntries(new FormData(e.target)));render();
  });
  document.addEventListener('click',e=>{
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
