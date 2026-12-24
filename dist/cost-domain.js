import {planRows} from './running-totals.js';
import {linkWages,wageSource,prepareInputs} from './running-inputs.js';
import {currentChart} from './chart-changes.js';
import {updateExpenses,datedExpenses} from './run-table.js';
import {directHeads} from './contractor-accounts.js';
// Each approved change adds a dated version. The imported costs remain the baseline.
export const financeKey='accounting-crm-finance-registers-v1';
const legacyKey='accounting-crm-register-sources-v1';
export const localDay=(at=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).format(at);
export function validDay(value){
 return /^\d{4}-\d\d-\d\d$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
}
export function budgetAt(data,day,staff=wageSource(),includeStandby=false){
 if(!validDay(day))throw Error('Choose a valid budget date.');
 if(data.runningPlan&&day>=data.runningPlan.effective){
   const linked=linkWages(data.costs,day,staff);
   const rows=planRows(data,day,linked===data.costs?null:linked.filter(r=>r.linkedWage));
   return includeStandby?rows:rows.filter(r=>r.status!=='Standby Mode');
 }
 data=datedExpenses(data,day);
 const rows=new Map(data.costs.map(c=>[c.ref,c]));
 if(rows.size!==data.costs.length)throw Error('Duplicate expense references. Review the source register.');
 for(const event of data.costChanges||[]){
   if(event.effective>day)continue;
   if(event.action==='Deactivate')rows.delete(event.ref);
   else rows.set(event.ref,event.after);
 }
 const byReference=new Map((data.accounts||[]).filter(r=>r[10]&&r[6]==='Entry').map(r=>[r[10],r]));
 const lines=[...rows.values()].map(row=>{
   const linked=byReference.get(row.ref);
   if(!row.code&&linked&&linked[0]===row.name)row={...row,code:linked[1]};
   if(row.head==='Contractors'&&row.category==='Direct Cost'&&
      (row.code?String(row.code).split(/,\s*/).every(n=>/^(25[0-24-9]|26[0-2])$/.test(n)):/electrician contractors/i.test(row.name)))
     return {...row,costType:'Variable',backend:'Variable'};
   if(data.chartRevisionDay&&day>=data.chartRevisionDay&&row.category==='Direct Cost'&&
      (row.head==='Bank Fees'&&/^65[0-6]$/.test(row.code)||row.head==='Commissions'&&/^rep commissions$/i.test(row.name)))
     return {...row,category:'Operating Cost'};
   if(row.head!=='Warehouse'||row.code)return row;
   const match=data.accounts?.filter(a=>a[5]==='WAREHOUSE EXPENSE'&&a[6]==='Entry'&&a[0]===row.name);
   return match?.length===1?{...row,code:String(match[0][1])}:row;
 });
 return linkWages(lines,day,staff);
}
export function expenseAccounts(accounts){
 accounts=currentChart(accounts);
 const options=accounts.filter(r=>r[6]==='Entry'&&/^\d+$/.test(r[1])&&/^Expense · (Direct cost|Operating$)/.test(r[2])&&!/^Employees/.test(r[5]))
 .map(r=>({code:String(r[1]),name:directHeads.includes(r[5])?r[5]+' · '+r[0]:r[0],postingHead:r[5],category:r[2].includes('Direct')?'Direct Cost':'Operating Cost',
 head:directHeads.includes(r[5])?'Contractors':({ 'Electricians and Technicians':'Contractors','Operating Cost':'Contractors','Professionals':'Contractors','Yello Contractors':'Contractors','Indirect Contractors':'Contractors','Rep Commissions':'Commissions','201 Suppliers':'Stock','DIRECT COST':'Stock',Taxation:'Government','WAREHOUSE EXPENSE':'Warehouse','BANK FEES':'Bank Fees',SOFTWARE:'Softwares',MARKETING:'Marketing',INSURANCE:'Insurance','FUEL AND TRAVEL':'Travel','STAFF AMENITIES':'Staff Amenities','TRAINING COURSE':'Training and Courses','OFFICE SUPPLIES':'Office Supplies','Cables (reserved range)':'Cables','Material (reserved range)':'Material' })[r[5]]||r[5]}));
 // A shared forecast can span individual accounts. Never create a posting code for a pool.
 for(const [name,head,codes] of [
   ['Electrician base budget','Contractors',options.filter(a=>a.postingHead===directHeads[0]||a.postingHead==='Electricians and Technicians'&&/^25[012]$/.test(a.code)).map(a=>a.code)],
   ['Roofer budget','Contractors',accounts.some(r=>r[0]==='Direct Technician Cost')?options.filter(a=>a.postingHead===directHeads[2]).map(a=>a.code):accounts.some(r=>r[3]==='Shared electrician extras')?['254','255','256']:['253','254','255']],
   ['Electrician extras budget','Contractors',options.filter(a=>a.postingHead===directHeads[1]).map(a=>a.code)],
   ['Technician extras budget','Contractors',options.filter(a=>a.postingHead===directHeads[3]).map(a=>a.code)],
   ['Rep commission budget','Commissions',options.filter(a=>a.head==='Commissions').map(a=>a.code)]
 ]){
   const category=head==='Commissions'?options.find(a=>a.head===head)?.category:'Direct Cost';
   if(codes.length>1&&codes.every(code=>options.some(a=>a.code===code&&a.head===head&&a.category===category)))
     options.unshift({name:name+' (combined)',head,category,code:codes.join(', '),poolName:name});
 }
 return options.map(o=>{
   const posting=o.postingHead||({'Electrician base budget':directHeads[0],'Electrician extras budget':directHeads[1],'Roofer budget':directHeads[2],'Technician extras budget':directHeads[3]})[o.poolName];
   const sourceHead=o.head==='Contractors'?({'Operating Cost':'Contractor - Yello Staff','Professionals':'Contractor - Professional','Direct Technician Cost':'Contractor Direct - Technician'})[posting]||posting||o.head:({'Bank Fees':'Bank Fee',Softwares:'Software'})[o.head]||o.head;
   return {...o,sourceHead};
 });
}
// Existing installation and rep totals cover multiple people, even before codes are confirmed.
function pool(row){
 if(!row||row.category!=='Direct Cost'&&row.head!=='Commissions')return '';
 if(row.code)return row.code.includes(', ')?row.code:'';
 if(row.head==='Contractors'&&/electrician contractors/i.test(row.name))return 'electricians';
 if(row.head==='Commissions'&&/rep commissions/i.test(row.name))return 'rep';
 return '';
}
export function allowedAccount(row,account){
 if(!row)return true;
 if(['Operating Cost','Professionals'].includes(row.contractorGroup)&&account.postingHead!==row.contractorGroup)return false;
 if(String(row.code)==='253'&&row.head==='Contractors')return false;
 if(row.head!==account.head||row.category!==account.category)return false;
 const required=pool(row);
 if(required==='electricians')return account.poolName==='Electrician base budget';
 return !required||(required==='rep'?account.code.includes(', '):required===account.code);
}
export const periods={Weekly:52,Fortnightly:26,Monthly:12,Yearly:1};
export function buildEvent(data,input,now=new Date()){
 const {action,ref,effective,code,frequency}=input;
 if(!['Add','Edit','Schedule increase','Deactivate'].includes(action)||!ref)throw Error('Choose an expense action.');
 if(!validDay(effective))throw Error('Choose a valid effective date.');
 const reason=input.reason?.trim(),reviewer=input.reviewer;
 if(!reason||!['Vick','Admin'].includes(reviewer))throw Error('Enter the reason and select who is confirming.');
 const prior=(data.costChanges||[]).filter(x=>x.ref===ref).at(-1);
 if(prior&&effective<=prior.effective)throw Error('Choose a date after the last change on '+prior.effective+'.');
 const rows=budgetAt(data,effective,undefined,true);
 const before=rows.find(r=>r.ref===ref)||null;
 if(action==='Add'?(prior||before||data.costs.some(c=>c.ref===ref)):!before)throw Error('Check the selected expense and effective date.');
 if(before?.head==='Wages')throw Error('Use the Wages editor.');
 const approved=now.toISOString();
 let after=null;
 if(action!=='Deactivate'){
   const unlinked=code==='budget-only'&&before?.sourceCell&&!before.code&&data.runningPlan?.items.some(r=>r.ref===ref&&!r.code);
   const account=unlinked?{head:before.head,category:before.category,postingHead:before.contractorGroup}:expenseAccounts(data.accounts).find(a=>a.code===code);
   if(unlinked&&(input.name?.trim()!==before.name||input.costType!==before.costType))throw Error('Link a numbered account before changing the name or type.');
   if(before?.sourceHead&&account?.sourceHead&&before.sourceHead!==account.sourceHead)throw Error('Choose an account in the same Run Table head.');
   if(input.costType&&!['Fixed','Variable'].includes(input.costType))throw Error('Choose a valid cost behaviour.');
   const scoped=account?.head==='Contractors'&&account.category==='Direct Cost';
   if(scoped&&input.costType==='Fixed')throw Error('Direct contractors are paid only for work completed. Choose Variable.');
   if(!account)throw Error('Select a numbered expense entry from the chart.');
   if(!unlinked&&!allowedAccount(before,account))throw Error('Select an account in the same cost category. Review unmapped categories first.');
   const name=input.name?.trim();
   if(!name||!Object.hasOwn(periods,frequency)||!/^\d+(\.\d{1,2})?$/.test(input.amount))throw Error('Check the expense name, frequency and dollar amount.');
   const cents=Math.round(Number(input.amount)*100)*periods[frequency];
   if(!Number.isSafeInteger(cents)||cents<=0)throw Error('Enter a positive amount or use Deactivate.');
   const annual=cents/100;
   if(action==='Schedule increase'&&(effective<=localDay(now)||!Number.isFinite(before.annual)||annual<=before.annual))
      throw Error('An increase needs a future date and a higher annual cost.');
   if(action==='Schedule increase'&&before.code&&before.code!==code)throw Error('Use Edit to change the account.');
   const overlap=r=>{
     if(!r||r.ref===ref)return false;
     const occupied=pool(r)||r.code;
     if(!occupied)return false;
     if(occupied==='electricians')return account.poolName==='Electrician base budget'||account.postingHead===directHeads[0]||account.postingHead==='Electricians and Technicians'&&/^25[012]$/.test(code);
     if(occupied==='rep')return account.head==='Commissions';
     return Boolean((pool(r)||code.includes(', '))&&occupied.split(', ').some(n=>code.split(', ').includes(n)));
   };
   if(!unlinked&&(rows.some(overlap)||(data.costChanges||[]).some(e=>e.effective>effective&&overlap(e.after))))throw Error('This account overlaps a combined budget. Check for double counting.');
   const duplicate=r=>r&&r.ref!==ref&&r.name.trim().toLowerCase()===name.toLowerCase()&&(!r.code||r.code===code);
   if(!unlinked&&(rows.some(duplicate)||(data.costChanges||[]).some(e=>e.effective>effective&&duplicate(e.after))))throw Error('An expense with this name already exists. Check for double counting.');
   after={...before,...(!before&&data.runningPlan?{sourceHead:account.sourceHead}:{}),ref,name,code:unlinked?before.code:code,costType:scoped?'Variable':input.costType||before?.costType||'',...(scoped||input.costType&&['Fixed','Variable'].includes(before?.backend)?{backend:scoped?'Variable':input.costType}:{}),contractorGroup:account.head==='Contractors'?(account.category==='Direct Cost'?'Direct Cost':account.postingHead):undefined,head:account.head,category:account.category,frequency,annual,
      monthly:Math.round(cents/12)/100,weekly:Math.round(cents/52)/100,
      basis:input.basis||before?.basis||'Estimate',status:before?.status==='Standby Mode'?'Standby Mode':data.runningPlan&&effective>=data.runningPlan.effective?'Active':'Confirmed',effective,approvedDate:approved,updated:approved,created:before?before.created:approved};
   if(before&&['name','annual','frequency','code','costType','basis','category','head'].every(k=>before[k]===after[k]))throw Error('Change a field before reviewing.');
 }
 return {action,ref,effective,before,after,reason,reviewer,approved};
}
let baseline;
export function storedBudget(){
 return JSON.parse(localStorage.getItem(financeKey)||'null')||baseline;
}
export async function loadBudget(){
 const saved=storedBudget();
 if(location.origin!=='http://127.0.0.1:4173'){
   if(!saved)throw Error('Load the finance register in this browser first.');
   return saved;
 }
 await prepareInputs();
 const res=await fetch('/local-accounts',{method:'POST',headers:{'X-Register':'accounts'},cache:'no-store'});
 if(!res.ok){if(saved&&res.status===404)return saved;throw Error('Chart of Accounts unavailable.');}
 const chart=await res.json();
 const {mergeContractorChart,withContractorAccounts}=await import('./contractor-accounts.js');
 const original=localStorage.getItem(financeKey);
 const current=storedBudget();
 const accounts=mergeContractorChart(current?.accounts,chart);
 if(current){
   const merged=updateExpenses(withContractorAccounts(current,accounts),chart);
   if(accounts!==current.accounts||merged.accountNumbers!==current.accountNumbers||merged.runTable!==current.runTable||merged.contractorRoster!==current.contractorRoster){
     if(original!==localStorage.getItem(financeKey))throw Error('Budget changed. Refresh before merging.');
     if(original){
       localStorage.setItem(financeKey+'-before-run-table',original);
       localStorage.setItem(financeKey,JSON.stringify(merged));
     }else baseline=merged;
   }
   return chart.runningPlan?{...merged,runningPlan:chart.runningPlan}:merged;
 }
 const legacy=JSON.parse(localStorage.getItem(legacyKey)||'null');
 const costs=legacy?.costs?.length?legacy.costs:chart.baselineCosts;
 if(!costs?.length)throw Error('Load the finance register to see Running Cost.');
 baseline=updateExpenses({format:'accounting-finance-v1',accounts,costs},chart);
 return chart.runningPlan?{...baseline,runningPlan:chart.runningPlan}:baseline;
}
export function saveChange(data,original,event){
 if(localStorage.getItem(financeKey)!==original)throw Error('The register changed. Reload and review again.');
 const updated={...data,costChanges:[...(data.costChanges||[]),event]};
 localStorage.setItem(financeKey,JSON.stringify(updated));
 return updated;
}
