import {current,amounts,importRows} from './wage-domain.js';
import {contractorPlan,electricalCost} from './contractor-domain.js';

export const scenario={day:'',jobs:'',rates:null};
let initial=[];
export async function prepareInputs(){
 const read=async key=>{
   const res=await fetch('/local-'+key,{method:'POST',headers:{'X-Register':key},cache:'no-store'});
   if(!res.ok)throw Error('Unavailable');
   return key==='wages'?importRows(await res.text()):res.json();
 };
 [initial,scenario.rates]=await Promise.all([read('wages').catch(()=>[]),read('contractors').then(r=>{contractorPlan(r);return r}).catch(()=>null)]);
}
export function wageSource(){
 try{return JSON.parse(localStorage.getItem('accounting.wages.v1'))||initial}
 catch{return []}
}
const legacy=r=>r.head==='Wages'&&/^'Running Cost'!B5[2-8]$/.test(r.ref);
const periods=annual=>({annual,monthly:Math.round(annual*100/12)/100,weekly:Math.round(annual*100/52)/100});
export function linkWages(lines,day,staff){
 if(day<'2026-12-21'||lines.filter(legacy).length!==7||!Array.isArray(staff)||
   !staff.every(r=>r.wageAccount&&r.history&&r.status&&r.joined)||
   new Set(staff.map(r=>r.wageAccount)).size!==staff.length||
   !Array.from({length:7},(_,i)=>String(371+i)).every(code=>staff.some(r=>r.wageAccount===code)))return lines;
 const wages=staff.filter(r=>r.status==='Active'&&r.joined<=day).map(r=>{
   const pay=current(r,day);
   return {ref:'wage-'+r.wageAccount,name:r.name,head:'Wages',code:r.wageAccount,linkedWage:true,
    category:r.category,costType:r.type,backend:r.type,frequency:'Annual',status:r.provisional?'Provisional':r.status,
    basis:'Base + employer super + fuel',effective:pay.last?.day||r.joined,created:r.created,updated:r.updated,
    gross:pay.base,superPay:amounts(pay).superPay,fuel:pay.fuel,contract:r.contract,startDate:r.joined,startingAnnualRate:r.joining,...periods(amounts(pay).total)};
 });
 return wages.every(r=>Number.isFinite(r.annual))?[...lines.filter(r=>!legacy(r)),...wages]:lines;
}
export function wageNote(lines){
 const wages=lines.filter(r=>r.head==='Wages');
 if(!wages.length)return '';
 if(!wages.every(r=>r.linkedWage))return ' Using the imported wage budget. Check Wages before relying on these totals.';
 const pending=wages.filter(r=>r.status==='Provisional').length;
 return ' Wages include base, employer super and fuel at the selected date.'+(pending?' Provisional salaries included · '+pending+'.':'');
}
const shared=r=>r.ref==="'Running Cost'!B42"&&electricalCost(r);
export function projectJobs(lines,choice=scenario){
 if(!choice.rates||!choice.jobs)return lines;
 const plan=contractorPlan(choice.rates);
 const week=plan.weeks.find(w=>w.jobs===Number(choice.jobs));
 if(!week)return lines;
 return lines.map(r=>shared(r)?{...r,...periods(week.annual),name:'Electrician contractors · '+week.jobs+' jobs/week',
   basis:'Rate card ex GST · includes cable',status:'Scenario',jobs:week.jobs}:r);
}
export function jobControl(lines){
 const row=lines.find(shared);
 if(!row)return '';
 if(!scenario.rates)return '<p>Rate card unavailable. Using saved electrician budget.</p>';
 const plan=contractorPlan(scenario.rates);
 const dollars=n=>n.toLocaleString('en-AU',{style:'currency',currency:'AUD'});
 return '<div class="budget-date"><label>Completed jobs per week <select data-week-jobs><option value="">Saved budget</option>'+
   plan.weeks.map(w=>'<option value="'+w.jobs+'"'+(row.jobs===w.jobs?' selected':'')+'>'+w.jobs+' jobs</option>').join('')+
   '</select></label><strong>Electricians · '+(Number.isFinite(row.weekly)?dollars(row.weekly):'Pending')+' / week</strong>'+
   (row.jobs?'<span>Ex GST · 80% PV + battery, 20% battery only · 7 batteries and 10 m extra cable per job. Annualised over 52 weeks. Preview only.</span>':'<span>Select a volume to preview rate card costs across all three electricians.</span>')+'</div>';
}
