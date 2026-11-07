// Management workbook only. No accounting postings or external synchronisation.
export const SOURCES = ['OFP', 'STC', 'Extras'];
export const DIRECT_HEADS = ['Supplier', 'Wages', 'Comms', 'Electrician', 'Material'];
export const OPERATING_HEADS = ['Warehouse Expense', 'Rent & Premises', 'Insurance', 'Administration', 'Marketing', 'Vehicles & Travel', 'Software', 'Utilities', 'Finance Costs', 'Other Operating Cost'];
export const cents = n => Math.round((n + Number.EPSILON) * 100);
export const amount = n => cents(n) / 100;
const DAY = 86400000;
export function day(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) throw new Error('Enter a valid date.');
  const n = Date.parse(value + 'T00:00:00Z');
  if (!Number.isFinite(n) || new Date(n).toISOString().slice(0,10) !== value) throw new Error('Enter a valid date.');
  return n;
}
export const iso = n => new Date(n).toISOString().slice(0,10);
export function range(anchor, view) {
  const d = new Date(day(anchor));
  if (view === 'week') { const start = d.getTime() - ((d.getUTCDay()+6)%7)*DAY; return {start:iso(start),end:iso(start+6*DAY)}; }
  if (view === 'year') return {start:`${d.getUTCFullYear()}-01-01`,end:`${d.getUTCFullYear()}-12-31`};
  if (view !== 'month') throw new Error('Choose week, month or year.');
  return {start:iso(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)),end:iso(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0))};
}
export function coverage(start, frequency) {
  const n=day(start),d=new Date(n);
  if(frequency==='Weekly')return iso(n+6*DAY);
  if(frequency==='Fortnightly')return iso(n+13*DAY);
  if(frequency==='Monthly') {const next=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1)); const last=new Date(Date.UTC(next.getUTCFullYear(),next.getUTCMonth()+1,0)).getUTCDate(); return iso(Date.UTC(next.getUTCFullYear(),next.getUTCMonth(),Math.min(d.getUTCDate(),last))-DAY);}
  if(frequency==='Annual / prepaid') {const y=d.getUTCFullYear()+1,m=d.getUTCMonth(),last=new Date(Date.UTC(y,m+1,0)).getUTCDate();return iso(Date.UTC(y,m,Math.min(d.getUTCDate(),last))-DAY);}
  return start;
}
// Cumulative rounded allocations ensure adjacent periods sum to exactly the bill total.
export function consumed(expense, window) {
  const start=day(expense.start),end=day(expense.end),a=Math.max(start,day(window.start)),b=Math.min(end,day(window.end));
  if(b<a)return 0;
  const days=(end-start)/DAY+1,total=cents(expense.total);
  return (Math.round(total*((b-start)/DAY+1)/days)-Math.round(total*((a-start)/DAY)/days))/100;
}
export function workbook(root) {
  return root.performance ?? {version:1,deals:[],income:[],expenses:[],receipts:[],equity:[],chases:[],revision:0};
}
export const balance = (w,i) => amount(i.total-w.receipts.filter(r=>r.incomeId===i.id).reduce((s,r)=>s+r.total,0));
export function dealProfit(w,deal) {
  const income=amount(w.income.filter(i=>i.dealId===deal.id).reduce((s,i)=>s+i.total,0));
  const costs=Object.fromEntries(DIRECT_HEADS.map(h=>[h,amount(w.expenses.filter(e=>e.dealId===deal.id&&e.kind==='Direct'&&e.head===h).reduce((s,e)=>s+e.total,0))]));
  const direct=amount(Object.values(costs).reduce((s,n)=>s+n,0)),gp=amount(income-direct);
  return {income,costs,direct,gp,margin:income?gp/income*100:null,reviewed:deal.reviewed};
}
export function totals(w,window) {
  const within=d=>d&&day(d)>=day(window.start)&&day(d)<=day(window.end);
  const earned=amount(w.income.filter(i=>within(i.earned)).reduce((s,i)=>s+i.total,0));
  const received=amount(w.receipts.filter(r=>within(r.date)).reduce((s,r)=>s+r.total,0));
  const direct=amount(w.expenses.filter(e=>e.kind==='Direct'&&e.basis==='Recorded').reduce((s,e)=>s+consumed(e,window),0));
  const operating=amount(w.expenses.filter(e=>e.kind==='Operating'&&e.basis==='Recorded').reduce((s,e)=>s+consumed(e,window),0));
  const gp=amount(earned-direct),net=amount(gp-operating);
  const heads=Object.fromEntries([...new Set(w.expenses.filter(e=>e.kind==='Operating').map(e=>e.head))].map(h=>[h,amount(w.expenses.filter(e=>e.kind==='Operating'&&e.basis==='Recorded'&&e.head===h).reduce((s,e)=>s+consumed(e,window),0))]));
  return {earned,received,direct,operating,gp,net,margin:earned?net/earned*100:null,heads};
}
function text(v,label) {if(typeof v!=='string'||!v.trim()||v.length>240)throw new Error(`Enter ${label} (up to 240 characters).`);return v.trim();}
function number(v) {const n=Number(v);if(v===''||!Number.isFinite(n)||n<0||n>1e9)throw new Error('Amounts must be between zero and 1 billion.');return amount(n);}
export function command(current,type,input,id,now) {
  const w=structuredClone(current),p={...input};
  w.tasks??=[];
  w.supplierDocuments??=[];
  if(!id)throw new Error('A unique record ID is required.');
  if(type==='updateIncome'||type==='updateExpense') {
    const list=type==='updateIncome'?'income':'expenses',old=w[list].find(r=>r.id===p.recordId);
    if(!old)throw new Error('Record not found.');
    if(list==='income'&&number(p.total)<amount(w.receipts.filter(r=>r.incomeId===old.id).reduce((s,r)=>s+r.total,0)))throw new Error('Income cannot be reduced below receipts already recorded.');
    w[list]=w[list].filter(r=>r.id!==old.id);
    if(p.estimateTotal===undefined)p.estimateTotal=old.estimateTotal??(list==='income'||old.basis==='Estimated'?old.total:null);
    if(old.dealId)w.deals.find(d=>d.id===old.dealId).reviewed=false;
    return command(w,list==='income'?'income':'expense',{...old,...p},old.id,now);
  }
  const deal=()=>{if(!w.deals.some(d=>d.id===p.dealId))throw new Error('Choose a client / sales order first.');};
  const unique=(list,ref)=>{if(list.some(r=>r.ref.toLowerCase()===ref.toLowerCase()))throw new Error('That reference is already recorded.');};
  if(type==='deal') {p.client=text(p.client,'client name');p.ref=text(p.ref,'sales reference');unique(w.deals,p.ref);w.deals.push({id,client:p.client,ref:p.ref,reviewed:false});}
  else if(type==='profile') {
    deal();const d=w.deals.find(d=>d.id===p.dealId);
    if(!['Upcoming','Partially Installed','Installed'].includes(p.installation))throw new Error('Choose installation status.');
    if(!['Normal','Chase Payment','Debt Collection'].includes(p.collection))throw new Error('Choose collection status.');
    if(p.installDate)day(p.installDate);
    d.installation=p.installation;d.collection=p.collection;d.paymode=text(p.paymode,'payment method');d.installDate=p.installDate||'';
  }
  else if(type==='supplierDocument') {
    p.supplierId=text(p.supplierId,'supplier');p.ref=text(p.ref,'document reference');p.version=text(p.version,'version');
    if(!['Price List','Quote','Packing Slip','Statement','Terms / Contract','Other'].includes(p.kind))throw new Error('Choose document type.');
    if(w.supplierDocuments.some(d=>d.supplierId===p.supplierId&&d.ref.toLowerCase()===p.ref.toLowerCase()&&d.version.toLowerCase()===p.version.toLowerCase()))throw new Error('This supplier document version is already recorded.');
    day(p.effective);if(p.expiry){day(p.expiry);if(p.expiry<p.effective)throw new Error('Expiry cannot be before the effective date.');}
    if(p.file){if(!/\.(pdf|csv|xlsx?|png|jpe?g|webp)$/i.test(p.file.name)||p.file.size>750000||p.file.size<=0||typeof p.file.data!=='string'||p.file.data.length>1100000||!/^data:[\w.+/-]+;base64,[A-Za-z0-9+/=]+$/.test(p.file.data))throw new Error('Use a supported file up to 750 KB.');}
    w.supplierDocuments.push({id,supplierId:p.supplierId,ref:p.ref,version:p.version,kind:p.kind,effective:p.effective,expiry:p.expiry||'',file:p.file||null,at:now});
  }
  else if(type==='task') {p.title=text(p.title,'task');p.owner=text(p.owner,'responsible person');day(p.due);w.tasks.push({id,title:p.title,owner:p.owner,due:p.due,done:false});}
  else if(type==='taskDone') {const t=w.tasks.find(t=>t.id===p.taskId);if(!t)throw new Error('Task not found.');t.done=!t.done;}
  else if(type==='review') {const d=w.deals.find(d=>d.id===p.dealId);if(!d)throw new Error('Client not found.');d.reviewed=!d.reviewed;}
  else if(type==='income') {deal();if(!SOURCES.includes(p.source))throw new Error('Choose OFP, STC or Extras.');p.ref=text(p.ref,'income reference');unique(w.income,p.ref);p.total=number(p.total);if(p.total<=0)throw new Error('Income must be above zero.');day(p.due);if(p.earned)day(p.earned);p.payer=text(p.payer,'payer');w.income.push({id,dealId:p.dealId,ref:p.ref,source:p.source,total:p.total,due:p.due,earned:p.earned||'',payer:p.payer,estimateTotal:p.estimateTotal===null||p.estimateTotal===''?null:number(p.estimateTotal??p.total)});w.deals.find(d=>d.id===p.dealId).reviewed=false;}
  else if(type==='expense') {if(!['Direct','Operating'].includes(p.kind)||!['Estimated','Recorded'].includes(p.basis))throw new Error('Choose expense classification and basis.');if(p.kind==='Direct'){deal();if(!DIRECT_HEADS.includes(p.head))throw new Error('Choose one of the five direct-cost heads.');}else{p.head=text(p.head,'operating cost head');p.dealId='';}p.ref=text(p.ref,'expense reference');unique(w.expenses,p.ref);p.total=number(p.total);p.paid=number(p.paid);if(p.total<=0||p.paid>p.total)throw new Error('Expense must be above zero; paid cannot exceed its ex-GST total.');day(p.start);day(p.end);if(day(p.end)<day(p.start))throw new Error('Coverage end must follow coverage start.');if(p.paid>0)day(p.paidDate);if(p.estimateTotal!==undefined&&p.estimateTotal!==null&&p.estimateTotal!=='')p.estimateTotal=number(p.estimateTotal);else p.estimateTotal=p.basis==='Estimated'?p.total:null;w.expenses.push({id,...p});if(p.dealId)w.deals.find(d=>d.id===p.dealId).reviewed=false;}
  else if(type==='receipt') {const i=w.income.find(i=>i.id===p.incomeId);if(!i)throw new Error('Income not found.');p.ref=text(p.ref,'receipt reference');unique(w.receipts,p.ref);p.total=number(p.total);if(p.total<=0||p.total>balance(w,i))throw new Error('Receipt must be above zero and cannot exceed outstanding income.');day(p.date);w.receipts.push({id,incomeId:i.id,ref:p.ref,total:p.total,date:p.date});}
  else if(type==='earn') {const i=w.income.find(i=>i.id===p.incomeId);if(!i)throw new Error('Income not found.');day(p.earned);i.earned=p.earned;}
  else if(type==='chase') {if(!w.income.some(i=>i.id===p.incomeId))throw new Error('Income not found.');p.owner=text(p.owner,'follow-up owner');p.note=text(p.note,'follow-up note');if(!['To chase','Contacted','Promised','Disputed'].includes(p.status))throw new Error('Choose follow-up status.');day(p.next);if(p.promise)day(p.promise);w.chases.push({id,...p,at:now});}
  else if(type==='equity') {if(!['Contribution','Drawing'].includes(p.kind))throw new Error('Choose contribution or drawing.');p.owner=text(p.owner,'owner');p.ref=text(p.ref,'reference');unique(w.equity,p.ref);day(p.date);p.total=number(p.total);if(p.total<=0)throw new Error('Amount must be above zero.');w.equity.push({id,...p});}
  else throw new Error('Unknown workbook action.');
  w.revision=(w.revision||0)+1;return w;
}

