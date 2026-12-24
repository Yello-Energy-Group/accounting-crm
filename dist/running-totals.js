// The annual amount is authoritative. Divide once per subtotal to avoid rounding drift.
export const divisors={Weekly:52,Fortnightly:26,Monthly:12,Annual:1};
export const cents=rows=>rows.reduce((sum,r)=>sum+(Number.isFinite(r.annual)?Math.round(r.annual*100):0),0);
export const per=(amount,period)=>Math.round(amount/divisors[period])/100;
export const label=r=>r.sourceHead||r.head||'Unassigned';
export function groupRows(rows){
 const groups=new Map();
 for(const row of rows){
   const key=label(row);
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(row);
 }
 return [...groups];
}
export function splitCosts(rows){
 const costs=[],standby=[],separate=[];
 for(const row of rows){
   if(row.status==='Standby Mode')standby.push(row);
   else if(row.separate||/^tax liability$/i.test(row.name))separate.push(row);
   else costs.push(row);
 }
 return {costs,standby,separate};
}
export function planRows(data,day,linked){
 const rows=new Map(data.runningPlan.items.map(row=>[row.ref,row]));
 if(rows.size!==data.runningPlan.items.length)throw Error('Duplicate Run Table references.');
 if(linked){
   for(const [ref,row] of rows)if(row.head==='Wages')rows.delete(ref);
   for(const row of linked)rows.set(row.ref,{...data.runningPlan.items.find(x=>x.ref===row.ref),...row});
 }
 const added=new Set();
 for(const change of data.costChanges||[]){
   if(change.effective>day)continue;
   if(change.action==='Add')added.add(change.ref);
   if(change.effective<data.runningPlan.effective&&!added.has(change.ref))continue;
   if(change.action==='Deactivate')rows.delete(change.ref);
   else if(added.has(change.ref)||rows.has(change.ref))rows.set(change.ref,{...rows.get(change.ref),...change.after});
 }
 return [...rows.values()];
}

// Apportion display cents (or basis points) by largest remainder. Annual inputs never change.
export function allocate(values,divisor,target=Math.round(values.reduce((a,b)=>a+b,0)/divisor)){
 const parts=values.map(v=>Math.floor(v/divisor));
 const left=target-parts.reduce((a,b)=>a+b,0);
 const ranked=values.map((v,i)=>({i,rest:v-parts[i]*divisor})).filter(x=>x.rest>0)
   .sort((a,b)=>b.rest-a.rest||a.i-b.i);
 if(left<0||left>ranked.length)throw Error('Check the rounding target.');
 for(const {i} of ranked.slice(0,left))parts[i]++;
 return parts;
}
export function displayAmounts(values,targets={}){
 const total=values.reduce((a,b)=>a+b,0);
 const result=values.map(()=>({}));
 for(const [period,divisor] of Object.entries(divisors)){
   allocate(values,divisor,targets[period]).forEach((v,i)=>result[i][period]=v);
 }
 if(total)allocate(values.map(v=>v*10000),total,10000).forEach((v,i)=>result[i].share=v);
 return result;
}


const sydneyDay=new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney'});
function auditDay(value){
 if(typeof value!=='string'||!/^\d{4}-\d\d-\d\d(?:T|$)/.test(value)||!Number.isFinite(Date.parse(value)))return '';
 return value.length===10?value:sydneyDay.format(new Date(value));
}
// Head history is independent of search results and installation previews.
export function headDates(data,rows,day){
 const history=new Map();
 const record=(row,created,updated)=>{
   if(!row)return;
   const key=label(row),d=history.get(key)||{created:'',updated:''};
   if(created&&(!d.created||created<d.created))d.created=created;
   for(const stamp of [created,updated])if(stamp>d.updated)d.updated=stamp;
   history.set(key,d);
 };
 const plan=data.runningPlan;
 if(plan&&day>=plan.effective){
   const imported=auditDay(plan.importedOn);
   for(const row of plan.items)record(row,imported,imported);
 }
 for(const row of rows)record(row,auditDay(row.created),auditDay(row.updated)||auditDay(row.approvedDate));
 for(const event of data.costChanges||[]){
   if(event.effective>day)continue;
   const stamp=auditDay(event.approved);
   record(event.before,'',stamp);
   record(event.after,event.action==='Add'?stamp:'',stamp);
 }
 return history;
}
