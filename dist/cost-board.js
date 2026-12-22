import {currentChart} from './chart-changes.js';
import {accountNo} from './account-numbers.js';
import {budgetAt,localDay,loadBudget,validDay} from './cost-domain.js';
import {directGroups} from './contractor-accounts.js';
import {contractorPlan,electricianItem,electricalCost} from './contractor-domain.js';
import {scenario,projectJobs,jobControl,wageNote} from './running-inputs.js';
import {gstDefault} from './gst-register.js';

const money=n=>Number.isFinite(n)?n.toLocaleString('en-AU',{style:'currency',currency:'AUD'}):'Pending';
const types={fixed:'Fixed',variable:'Variable',review:'Unclassified'};
const categories={direct:'Direct Cost',operating:'Operating Cost'};
const labels={Softwares:'Software',Travel:'Fuel & Travel',Contractors:'Contractors',Electricians:'Electrician Contractors',Technicians:'Technician Contractors'};
const title=h=>labels[h]||h;
const lineType=r=>['Fixed','Variable'].includes(r.costType)?r.costType:'Unclassified';
export function costHead(r){
 if(r.head!=='Contractors')return r.head||'Unassigned';
 if(r.contractorGroup==='Operating Cost')return 'Operating Contractors';
 if(r.contractorGroup==='Professionals'||r.ref==='professional-unallocated')return 'Professionals';
 if(r.category==='Direct Cost'){
   const block=Math.ceil(Number(accountNo(r.code)?.split(',')[0])/100);
   if(block===12)return 'Electricians';
   if(block===14)return 'Technicians';
   if(block===13||block===15)return 'Extras';
   if(/^(257|258|259|260|261|262)$/.test(r.code?.split(',')[0]))return 'Extras';
   if(electricalCost(r))return 'Electricians';
   if(/^25[456]$/.test(r.code?.split(',')[0])||r.role==='Roofer technician')return 'Technicians';
 }
 return 'Contractors';
}
export function totals(rows){
 const total={count:rows.length,pending:rows.filter(r=>!Number.isFinite(r.annual)).length};
 for(const key of ['annual','monthly','weekly']){
   const values=rows.map(r=>Number.isFinite(r[key])?r[key]:Number.isFinite(r.annual)?r.annual/(key==='weekly'?52:12):null).filter(Number.isFinite);
   total[key]=values.length?values.reduce((v,n)=>v+Math.round(n*100),0)/100:null;
 }
 return total;
}
export function partition(rows,view){
 const selected=rows.filter(r=>types[view]?lineType(r)===types[view]:r.category===categories[view]);
 const groups=new Map();
 for(const r of selected){
    const key=costHead(r);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(r);
 }
 return {groups,selected};
}
const scope='Only agreed work is paid. No minimum, rain-day pay, public holiday pay, annual leave or sick leave. No work means $0 for these contractors.';
const info={fixed:'Planning estimate for a week with no work. Includes fixed commitments such as loan payments. Check ongoing contracts, wages and outstanding bills before using this as a cash requirement.',
 variable:'Electricians are paid per job and technicians per day worked. The normal plan allows five technician days per person each week. Other variable costs may still be payable.',
 review:'These lines have no fixed or variable classification. They are excluded from both totals.',
 direct:'Direct costs relate to installations and the work that supports them.',
 operating:'Operating costs cover management, sales and overheads. Open a head to see the individual entries.'};
const slug=s=>(s==='Softwares'?'software':s).toLowerCase().replace(/[^a-z0-9]+/g,'-');

function summary(t,heading,value=t.count){
 return '<div class="cost-metrics">'+[[heading,value],['Annual',money(t.annual)],['Monthly',money(t.monthly)],['Weekly',money(t.weekly)]].map(([k,v])=>'<div><span>'+k+'</span><b>'+v+'</b></div>').join('')+'</div>';
}
function table(headers,values,esc,foot=''){
 const cells=(list,tag)=>list.map(v=>'<'+tag+'>'+esc(v??'Pending')+'</'+tag+'>').join('');
 return '<div class="cost-grid"><table><thead><tr>'+cells(headers,'th')+'</tr></thead><tbody>'+values.map(r=>'<tr>'+cells(r,'td')+'</tr>').join('')+'</tbody>'+ (foot?'<tfoot><tr>'+cells(foot,'td')+'</tr></tfoot>':'')+'</table></div>';
}
const periods=r=>[money(r.annual),money(r.monthly),money(r.weekly)];
const periodLabels=['Annual','Monthly','Weekly'];
const gstLabels={included:'Yes',extra:'Added on top',none:'No GST',pending:'Pending'};
function register(rows,accounts,esc,history,head){
 const isContractor=['Operating Contractors','Professionals','Technicians','Electricians','Extras','Contractors'].includes(head);
 const headers=['Status',isContractor?'Contractor Name':head==='Wages'?'Employee Name':head==='Commissions'?'Rep Name':'Expense Name','Cost Category','Cost Behaviour','No.',...periodLabels,'Account Head',head==='Technicians'?'Planned days & rate':isContractor?'Role':'Business Name','GST Included','Start Date','Agreement Status','Starting Annual Rate','Basis'];
 const body=rows.map(r=>{
   const account=accounts.find(a=>a[6]==='Entry'&&a[1]===r.code);
   const gst=account?gstLabels[gstDefault(account,history)]:r.gstIncluded;
   return [r.status||'Pending',r.name,r.category||'Pending',lineType(r),accountNo(r.code)||(head==='Electricians'||head==='Commissions'?'Shared':'Unlinked'),...periods(r),title(costHead(r)),head==='Technicians'?r.basis:r.role||r.business||'—',gst||'Pending',r.startDate||'Pending',r.agreement||r.contracts||'Pending',money(r.startingAnnual),r.basis||'—'];
 });
 return table(headers,body,esc,['Total','','','','',...periods(totals(rows)),...Array(headers.length-8).fill('')]);
}
function accountsTable(entries,head,esc,history,rate){
 return table(['Status','Contractor Name','Cost Category','Cost Behaviour','No.','Basis','Rate','Account Head','GST Included','Start Date','Agreement Status','Starting Annual Rate','Role','Annual','Monthly','Weekly'],entries.map(a=>[
   'Active',a[0],'Direct Cost','Variable',accountNo(a[1]),head==='Extras'?'As approved':'Per job',a[5].includes('Technician')?'Pending':rate,a[5],gstLabels[gstDefault(a,history)],'Pending','Pending','Not applicable',a[5].includes('Technician')?'Technician':'Electrician',...Array(3).fill(head==='Extras'?'By job':'Shared')
 ]),esc);
}
function contractorsView(head,accounts,rows,source,esc,history){
 const groups=directGroups(accounts);
 const entries=head==='Extras'?[...groups[1].entries,...groups[3].entries]:groups[0].entries;
 const extra=head==='Extras';
 const plan=source?contractorPlan(source):null;
 let html='<p>'+scope+'</p>';
 if(head==='Technicians'){
   const team=rows.map(r=>({...r,agreement:r.agreement||source?.agreements?.[r.code]}));
   return html+'<p>Standard plan · Five days per person each week. Monthly amounts are rounded per person.</p>'+register(team,accounts,esc,history,head);
 }
 html+=accountsTable(entries,head,esc,history,extra?'Rate card':plan?money(plan.weighted-plan.plannedExtras)+' avg. base ex GST':'Pending');
 if(rows.length)html+='<details class="cost-breakdown"><summary>View budget · '+money(totals(rows).weekly)+' per week</summary>'+register(rows,accounts,esc,history,head)+'</details>';
 if(!plan)return html+'<p>Private rates unavailable. No estimate added.</p>';
 const charges=source.card.map(electricianItem).filter(item=>item.standard!==extra);
 const volume=plan.weeks.find(w=>w.jobs===Number(scenario.jobs))||plan.baseline;
 const per=extra?plan.plannedExtras:plan.weighted-plan.plannedExtras;
 if(!extra)html+='<p class="cost-example"><strong>'+volume.jobs+' jobs per week · '+money(volume.weekly)+' ex GST</strong> on the rate card, including '+money(plan.plannedExtras*volume.jobs)+' of extras. '+(rows.some(r=>r.jobs)?'Included once in this preview.':'The budget above is separate from this estimate.')+'</p>';
 html+='<h3>Electrician '+(extra?'extras':'base charges')+' · ex GST</h3><p>'+money(per)+' per job on average · '+money(per*volume.jobs)+' at '+volume.jobs+' jobs per week. '+(extra?'Includes the planned cable once. Other extras need approval. Technician extras have no separate rate supplied.':'The three electricians share one budget. Individual work volumes are unallocated. No cancellation charge is included in this plan.')+' <a href="#running/contractors">View job scenarios →</a></p>';
 return html+table(['Work / service','Rate ex GST'],charges.map(item=>[item.name,money(item.rate)]),esc);
}
const heads={direct:['Electricians','Technicians','Extras','Warehouse','Wages','Stock','Equipment Hire','Cables','Material'],operating:['Operating Contractors','Professionals','Commissions','Bank Fees','Insurance','Marketing','Softwares','Travel','Staff Amenities','Training and Courses','Office Supplies','Government','Charity']};
export function renderCosts(view,sub,data,asOf,esc,source,history=[]){
 const all=projectJobs(budgetAt(data,asOf));
 data={...data,accounts:currentChart(data.accounts||[])};
 const {groups,selected}=partition(all,view);
 const options=[...new Set([...(heads[view]||[]),...groups.keys(),...(view==='variable'?['Extras']:[])])];
 const head=options.find(k=>slug(k)===sub||k.toLowerCase()===sub)||(!sub&&view==='direct'?'Electricians':'');
 const rows=head?groups.get(head)||[]:selected;
 const name=categories[view]||types[view]+(view==='review'?'':' Cost');
 const url='#running/'+view+'/';
 const tab=(id,text,active)=>'<a href="'+url+id+'" '+(active?'aria-current="page"':'')+'>'+esc(text)+'</a>';
 const total=totals(rows);
 const direct=['direct','variable'].includes(view)&&['Electricians','Technicians','Extras'].includes(head);
 const nav='<nav class="cost-heads" aria-label="Account heads">'+tab('all','All heads',!head)+options.map(k=>tab(slug(k),title(k),head===k)).join('')+'</nav>';
 let content='';
 if(!head){
   const body=[...groups].map(([key,list])=>{
     const s=totals(list);
     return [title(key),s.count,s.pending,...periods(s)];
   });
   content=table(['Account head','Lines','Pending',...periodLabels],body,esc,['Total',total.count,total.pending,...periods(total)]);
 }else if(direct)content=contractorsView(head,data.accounts,rows,source,esc,history);
 else if(rows.length)content=register(rows,data.accounts,esc,history,head);
 else content='<p>No separate budget entries for this head on the selected date.</p>';
 if(head==='Commissions'||head==='Professionals'||head==='Stock'&&view==='direct'){
   const parent={Commissions:'Rep Commissions',Professionals:'Professionals',Stock:'201 Suppliers'}[head];
   const list=data.accounts.filter(a=>a[5]===parent&&a[6]==='Entry').sort((a,b)=>Number(accountNo(a[1]))-Number(accountNo(b[1])));
   content+='<h3>Account list · no extra amounts added</h3>'+table(['Status',head==='Commissions'?'Rep Name':'Expense Name','Cost Category','Cost Behaviour','No.','GST Included'],list.map(a=>['Active',a[0],categories[view]||rows[0]?.category,rows[0]?.costType||'Pending',accountNo(a[1]),gstLabels[gstDefault(a,history)]]),esc);
 }
 const unknown=totals(partition(all,'review').selected);
 const note=types[view]&&view!=='review'&&unknown.count?'<a href="#running/review/all">'+unknown.count+' unclassified · '+money(unknown.annual)+' known →</a>':'';
 const pending=total.pending?'Missing amounts excluded · '+esc(rows.filter(r=>!Number.isFinite(r.annual)).map(r=>r.head+' / '+r.name).join(', '))+'. ':'';
 const wages=wageNote(rows);
 const caption=direct?(head==='Extras'&&!rows.length?'The rate card includes cable once. No separate extras budget has been added.':''):info[view];
 return nav+jobControl(head==='Extras'?all:rows)+'<div class="cost-heading"><h2>'+esc(head?title(head):name)+'</h2><label>Budget as at <input type="date" value="'+asOf+'"></label></div>'+
 (direct&&head==='Extras'&&!rows.length?'':direct?summary(total,'Contractors',head==='Electricians'?directGroups(data.accounts)[0].entries.length:rows.length):summary(total,'Budget lines'))+
 (view==='fixed'&&!head?'<p class="cost-example"><strong>No work · '+money(total.weekly)+' per week in known fixed costs.</strong> Electricians and technicians contribute $0 without work. Includes loan payments. Check which other contracts and bills continue.</p>':'')+
 (pending||caption||wages||note?'<p class="cost-help">'+pending+(view==='fixed'&&!head?'':caption)+wages+' '+note+'</p>':'')+content+
 '<p class="cost-links"><a href="#running/editing">Edit budgets →</a> <a href="#accounts/guide">Account guide →</a></p>';
}
export function costBoard(view,sub,esc){
 if(typeof document!=='undefined')queueMicrotask(async()=>{
   const root=document.querySelector('[data-cost-board]');
   if(!root)return;
   try{
     const data=await loadBudget(),source=scenario.rates;
     const history=JSON.parse(localStorage.getItem('accounting.crm.gst.v1')||'[]');
     const paint=()=>{root.innerHTML=renderCosts(view,sub,data,scenario.day||localDay(),esc,source,history)};
     paint();
     root.onchange=e=>{if(e.target.matches('[data-week-jobs]')){scenario.jobs=e.target.value;paint()}else if(e.target.type==='date'){scenario.day=validDay(e.target.value)?e.target.value:'';paint()}};
   }catch(e){root.textContent=e.message}
 });
 return '<section class="panel cost-board" data-cost-board>Loading cost heads…</section>';
}
