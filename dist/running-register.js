import {budgetAt,loadBudget,localDay} from './cost-domain.js';
import {accountNo} from './account-numbers.js';
import {scenario} from './running-inputs.js';
import {contractorPlan} from './contractor-domain.js';
import {headDates,displayAmounts,cents,per,label,groupRows,splitCosts} from './running-totals.js';

const periods=['Annual','Monthly','Weekly'];
const money=n=>Number.isFinite(n)?n.toLocaleString('en-AU',{style:'currency',currency:'AUD'}):'Pending';
const months=Array.from({length:12},(_,i)=>new Date(2000,i,1).toLocaleString('en-AU',{month:'long'}));
const defaults=()=>({search:'',status:'',head:'',category:'',type:'',month:'',year:'2027',jobs:'',period:'Weekly'});
const scopes={direct:'Direct Cost',operating:'Operating Cost',fixed:'Fixed',variable:'Variable',review:'Unclassified'};
const slug=h=>h.toLowerCase().replace(/[^a-z0-9]+/g,'-');
const alias={'bank-fees':'bank-fee',electricians:'direct-electrician-cost',technicians:'contractor-direct-technician',extras:'direct-electrician-extra-cost',professionals:'contractor-professional','operating-contractors':'contractor-yello-staff'};
const no=r=>accountNo(r.code)||'Pending';
const headNames=rows=>groupRows(rows).map(([name])=>name);
const reason=r=>r.sourceCell==='K24'?'Excluded':r.sourceCell==='K39'?'Shared allowance':'Pending';
const date=s=>/^\d{4}-\d\d-\d\d/.test(s)?new Date(s.slice(0,10)+'T00:00:00').toLocaleDateString('en-AU',{day:'numeric',month:'short',year:'numeric'}):s;
const fields=(r,shown)=>[
 ['Account Head',label(r)],['Name',r.name],['Description',r.description||r.basis],['Status',r.status],
 ['Account Category',r.category],['Account Type',r.costType],['GST Included',r.gst],['Contract Given',r.contract||r.agreement],
 ['Start Date',date(r.startDate)],...['Annual','Monthly','Weekly','Fortnightly'].map(p=>[p,Number.isFinite(r.annual)?money(shown?shown[p]/100:per(cents([r]),p)):reason(r)]),
 ['Starting Annual Rate',Number.isFinite(r.startingAnnualRate)?money(r.startingAnnualRate):r.startingAnnualRate],['Cut Cost',r.cut],
 ...(r.head==='Wages'?[['Gross Package',money(r.gross)],['Superannuation',money(r.superPay)],['Fuel Levy',money(r.fuel)],['Total Package',money(r.annual)],['Creation Date',date(r.created)],['Last Updated',date(r.updated)]]:[]),
 ['Account No.',no(r)],['Run Table',r.sourceCell]
];
export function runningNav(view){
 const anchor=(href,title,active)=>'<a href="#running'+href+'"'+(active?' aria-current="page"':'')+'>'+title+'</a>';
 return '<nav class="rr-nav">'+anchor('','All Costs',!scopes[view]&&view!=='editing')+anchor('/direct/all','Direct Cost',view==='direct')+anchor('/operating/all','Operating Cost',view==='operating')+anchor('/editing','Editing',view==='editing')+anchor('/notes/register','Important Notes')+'</nav>';
}
let saved=defaults();
export function runningBoard(view,sub,esc){
 const e=v=>esc(String(v??''));
 const anchor=(href,title,active)=>'<a href="#running'+href+'"'+(active?' aria-current="page"':'')+'>'+title+'</a>';
 const nav=runningNav(view);
 queueMicrotask(async()=>{
 const root=document.querySelector('#running-register');
 if(!root)return;
 try{
 const data=await loadBudget();
 let f={...saved,category:['direct','operating'].includes(view)?scopes[view]:'',type:['fixed','variable','review'].includes(view)?scopes[view]:'',head:''};
 if(saved.fromForm){f={...saved};delete f.fromForm}
 const target=['warehouse','bank-fees'].includes(view)?view:sub;
 let displayed=new Map();
 let focus='',visible=[],plan=scenario.rates?contractorPlan(scenario.rates):null;
 const pick=(key,title,list,all='All')=>'<label>'+title+'<select name="'+key+'">'+(all?'<option value="">'+all+'</option>':'')+list.map(x=>'<option'+(f[key]===x?' selected':'')+'>'+e(x)+'</option>').join('')+'</select></label>';
 const button=(action,title,active=false)=>'<button type="button" data-rr="'+e(action)+'"'+(active?' aria-pressed="true"':'')+'>'+title+'</button>';
 const table=(headers,body,summary='')=>'<div class="rr-scroll"><table><thead><tr>'+headers.map(h=>'<th>'+e(h)+'</th>').join('')+'</tr>'+summary+'</thead><tbody>'+body+'</tbody></table></div>';
 const amounts=a=>periods.map(p=>'<td class="'+(p===f.period?'rr-current':'')+'">'+money(a[p]/100)+'</td>').join('');
 const share=a=>'<td>'+(a.share==null?'—':(a.share/100).toFixed(2)+'%')+'</td>';
 const missing=r=>!Number.isFinite(r.annual)&&reason(r)==='Pending';
 const numbers=rows=>[...new Set(rows.flatMap(r=>no(r).split(/,\s*/)).filter(n=>/^\d+$/.test(n)))].sort((a,b)=>a-b);
 const first=rows=>Number(numbers(rows)[0]||Infinity);
 const range=rows=>{
   const list=numbers(rows);
   if(!list.length)return 'Pending';
   const spans=[];
   for(const n of list){
     const last=spans.at(-1);
     if(last&&Number(n)===Number(last[1])+1)last[1]=n;
     else spans.push([n,n]);
   }
   return spans.map(([a,b])=>a===b?a:a+'–'+b).join(', ')+(rows.some(r=>no(r)==='Pending')?' + pending':'');
 };
 const flag=rows=>rows.some(missing)?'<span class="rr-flag">'+rows.filter(missing).length+' pending</span>':'';
 function draw(initial=false){
 const m=months.indexOf(f.month)+1;
 const day=new Date(Date.UTC(+f.year,m||12,0)).toISOString().slice(0,10);
 const fresh=data.runningPlan&&day>=data.runningPlan.effective;
 let rows=budgetAt(data,day,undefined,true);
 rows=rows.map(r=>r.status==='Provisional'?{...r,status:'Active',description:'Provisional base · '+r.basis}:r);
 const preview=plan?.weeks.find(w=>String(w.jobs)===f.jobs);
 if(preview&&fresh)rows=rows.map(r=>['K100','K101'].includes(r.sourceCell)?{...r,description:preview.jobs+' installs/week · rate card preview',annual:r.sourceCell==='K101'?plan.cable*preview.jobs*52:preview.annual-plan.cable*preview.jobs*52}:r);
 const history=headDates(data,rows,day);
 const heads=headNames(rows);
 if(initial&&target&&target!=='all')focus=heads.find(h=>slug(h)===(alias[target]||target)||slug(h)===target)||'';
 const options=[...new Set(rows.map(r=>r.status).filter(Boolean))];
 if(!options.includes(f.status))f.status='';
 if(!heads.includes(f.head))f.head='';
 const matches=r=>(!f.search||[r.name,label(r),r.description,no(r),r.separate?'ATO debt payment':''].join(' ').toLowerCase().includes(f.search.trim().toLowerCase()))&&(!f.status||r.status===f.status);
 const scoped=r=>(!f.category||r.category===f.category)&&(!f.type||(r.costType||'Unclassified')===f.type);
 const {costs,standby,separate}=splitCosts(rows.filter(matches));
 const potential=f.status==='Standby Mode';
 const pool=potential?standby:[...costs,...separate],active=pool.filter(scoped),tax=separate.filter(scoped);

 const cards=[['Total Running Cost',pool],...['Direct Cost','Operating Cost','Fixed','Variable'].map(k=>[k+(k.includes('Cost')?'':' Cost'),pool.filter(r=>r.category===k||r.costType===k)])];
 const cardAmounts=displayAmounts([cents(pool)]);
 for(const pair of [cards.slice(1,3),cards.slice(3,5)]){
   const complete=pair[0][1].length+pair[1][1].length===pool.length;
   cardAmounts.push(...displayAmounts(pair.map(([,items])=>cents(items)),complete?cardAmounts[0]:{}));
 }
 const selected=cards.findIndex(([key])=>key===f.category||key===f.type+' Cost');
 const total=f.category&&f.type?displayAmounts([cents(active)])[0]:cardAmounts[Math.max(0,selected)];
 const scope=[f.category,f.type&&(f.type==='Unclassified'?f.type:f.type+' Cost')].filter(Boolean).join(' · ')||'Running Cost';
 const title=potential?'Standby estimates · excluded from running cost':(fresh?'Run Table budget':'Previous budget')+' · rates at '+date(day)+(fresh&&preview&&pool.some(r=>['K100','K101'].includes(r.sourceCell))?' · Preview '+preview.jobs+' installs/week':'');
 const years=Array.from({length:Math.max(2027,+localDay().slice(0,4),...(data.costChanges||[]).map(x=>+x.effective.slice(0,4)))-2025},(_,i)=>String(2026+i));
 let html='<div class="rr-line"><strong>'+e(title)+'</strong><div class="rr-cycle">'+periods.map(p=>button('period:'+p,p,p===f.period)).join('')+'</div></div>'+
 '<div class="rr-cards">'+cards.map(([k,items],i)=>button('scope:'+i,'<span>'+(potential&&i===0?'Standby total':k)+'</span><b>'+money(cardAmounts[i][f.period]/100)+'</b>',!(f.category&&f.type)&&i===Math.max(0,selected))).join('')+'</div>'+
 '<form class="rr-form"><label>Search<input name="search" placeholder="Name or number" value="'+e(f.search)+'"></label>'+
 pick('status','Status',options)+pick('head','Account Head',heads)+pick('category','Account Category',['Direct Cost','Operating Cost'])+pick('type','Account Type',['Fixed','Variable',...(rows.some(r=>!r.costType)?['Unclassified']:[])])+pick('month','Month',months)+pick('year','Year',years,'')+
 '<div><button type="submit">Submit</button>'+button('clear','Clear')+'</div></form>';
 const standbyRows=standby.filter(scoped);
 const choices=active;
 const groups=groupRows(choices).sort((a,b)=>first(a[1])-first(b[1])||a[0].localeCompare(b[0]));
 const included=groups.map(([,group])=>group);
 const allocations=displayAmounts(included.map(cents),total);
 displayed=new Map();
 included.forEach((items,i)=>{
   const parts=displayAmounts(items.map(r=>cents([r])),allocations[i]);
   items.forEach((r,j)=>displayed.set(r,parts[j]));
 });
 visible=choices;
 const detail=focus||f.head;
 const lines=detail?visible.filter(r=>label(r)===detail).sort((a,b)=>Number(standby.includes(a))-Number(standby.includes(b))||first([a])-first([b])):[];
 const excluded=standbyRows.filter(r=>!detail||label(r)===detail).length;
 const link=r=>button('row:'+visible.indexOf(r),e(r.name));
 const entries=detail?active.filter(r=>label(r)===detail):active;
 html+='<section class="rr-panel"><div class="rr-line"><h2>'+e(detail?scope+' / '+detail:scope+' by account head')+'</h2><div>'+
 (detail?button('back','← All heads'):'')+(detail==='Wages'?anchor('/wages','Wage history'):detail&&/Contractor/.test(detail)?anchor('/contractors','Contractor details'):'')+
 (fresh&&plan&&active.some(r=>['K100','K101'].includes(r.sourceCell))&&(!detail||/Electrician/.test(detail))?pick('jobs','Installs / week',plan.weeks.filter(w=>w.jobs!==8).map(w=>String(w.jobs)),'8 · budget'):'')+'</div></div>';
 if(!detail&&!groups.length)html+='<p>No matching running costs.</p>';
 else if(!detail){
 const caption=potential?'Standby total':f.search.trim()||f.status?'Filtered total':'Total '+scope;
 // Rank after allocation so changing display order never redistributes rounding cents.
 const ranked=allocations.map((_,i)=>i).sort((i,j)=>
   (allocations[j].share??0)-(allocations[i].share??0)||allocations[j].Annual-allocations[i].Annual);
 html+='<div class="rr-overview">'+table(['Account Head','Account No.','Entries','Creation Date','Last Updated',...periods,'% of view'],ranked.map(i=>{
   const [name,group]=groups[i];
   const items=included[i],a=allocations[i],dates=history.get(name);
   return '<tr><td>'+button('head:'+heads.indexOf(name),e(name))+flag(items)+'</td><td>'+e(range(items.length?items:group))+'</td><td>'+items.length+'</td><td>'+e(date(dates.created)||'—')+'</td><td>'+e(date(dates.updated)||'—')+'</td>'+
    (items.length?amounts(a)+share(a):'<td colspan="4">Standby</td>')+'</tr>';
 }).join(''),'<tr class="rr-total"><th scope="row">'+e(caption)+'</th><td></td><td>'+active.length+'</td><td colspan="2"></td>'+amounts(total)+'<td>'+(total.Annual?'100.00%':'—')+'</td></tr>')+'</div>';
 }else if(lines.length){
 const a=allocations[groups.findIndex(([name])=>name===detail)];
 html+='<div class="rr-items">'+table([detail==='Wages'?'Employee':'Name','Account No.','Status','Type',...periods],lines.map(r=>{

   const values=Number.isFinite(r.annual)?amounts(displayed.get(r)):
    '<td colspan="3" class="'+(missing(r)?'rr-pending':'')+'">'+e(reason(r))+'</td>';
   return '<tr><td>'+link(r)+'</td><td>'+e(no(r))+'</td><td>'+e(r.status)+'</td><td>'+e(r.costType||'Pending')+'</td>'+values+'</tr>';
 }).join(''),'<tr class="rr-total"><th scope="row">Head total</th><td colspan="3">'+entries.filter(r=>Number.isFinite(r.annual)).length+' priced</td>'+amounts(a)+'</tr>')+'</div>';
 }else html+='<p>No matching entries.</p>';
 if(!detail&&fresh&&data.runningPlan.importedOn)html+='<p class="rr-date-note">Imported heads use the CRM import date of '+e(date(data.runningPlan.importedOn))+' as their creation date. Last Updated includes saved changes.</p>';
 const pending=entries.filter(missing);
 html+='<div class="rr-foot">'+(pending.length?'<span class="rr-pending">Missing prices excluded · '+pending.map(link).join(', ')+'</span>':'')+
 (!potential&&excluded?'<span>'+excluded+' standby excluded</span>':'')+
 '<span>Monthly and weekly budgets use 12 months and 52 weeks. Rounding differences are distributed across rows.</span></div></section>';
 if(fresh&&detail&&/Electrician/.test(detail)&&data.runningPlan.rateCard){
   const [columns,...rates]=data.runningPlan.rateCard;
   const body=rates.map(([work,...prices],i)=>{
     if(!work)return '';
     if(!Number.isFinite(prices[0]))return '<tr><th colspan="4">'+e(work.replace(' BELOW',''))+'</th></tr>';
     return '<tr><td>'+e(work)+'</td>'+prices.map(v=>'<td>'+money(v)+'</td>').join('')+'</tr>';
   }).join('');
   html+='<details class="rr-panel rr-rates"><summary>Electrician rate card · ex GST</summary>'+
   '<p>80% PV with battery and 20% battery only. Each job includes seven batteries and 10 m of extra cable. The duplicate DC cable line is shown as supplied and adds nothing to the budget.</p>'+table(columns,body)+'</details>';
 }
 if(tax.length&&(!detail||tax.some(r=>label(r)===detail)))html+='<div class="rr-tax">'+tax.map(r=>link(r)+' · ATO debt payment included in total <strong>'+money(displayed.get(r)[f.period]/100)+' · '+f.period+'</strong>').join('')+'</div>';
 root.innerHTML=html+'<dialog class="rr-details"></dialog>';
 root._heads=heads;
 saved={...f};
 }
 function route(next){
 const hash='#running'+(next?'/'+next+'/all':'');
 if(location.hash!==hash)location.hash=hash;
 else draw();
 }
 root.onsubmit=event=>{
 event.preventDefault();
 Object.assign(f,Object.fromEntries(new FormData(event.target)));
 focus='';saved={...f};
 const next=f.category==='Direct Cost'?'direct':f.category?'operating':'';
 if(next!==view||target&&target!=='all'){saved={...f,fromForm:true};route(next)}
 else draw();
 };
 function confirmInstalls(next,apply){
   if(next===f.jobs)return;
   const box=document.createElement('dialog');
   box.className='rr-details rr-confirm';
   box.setAttribute('aria-labelledby','rr-confirm-title');
   box.setAttribute('aria-describedby','rr-confirm-note');
   box.innerHTML='<h2 id="rr-confirm-title">Change weekly installs from '+e(f.jobs||8)+' to '+e(next||8)+'?</h2>'+
     '<p id="rr-confirm-note">'+(next?'This will recalculate the preview. The saved budget stays at 8 installs per week.':'This will restore the 8-install budget view.')+'</p>'+
     '<div class="rr-line"><button type="button" autofocus>Cancel</button><button type="button" class="rr-apply">Confirm change</button></div>';
   root.append(box);
   box.querySelector('button').onclick=()=>box.close();
   box.querySelector('.rr-apply').onclick=()=>box.close('confirm');
   box.onclose=()=>{
     box.remove();
     if(box.returnValue==='confirm'&&root.isConnected)apply();
   };
   box.showModal();
 }
 root.onchange=event=>{
   const select=event.target;
   if(select.name!=='jobs')return;
   const next=select.value;
   select.value=f.jobs;
   confirmInstalls(next,()=>{
     f.jobs=next;
     draw();
     root.querySelector('[name=jobs]')?.focus({preventScroll:true});
   });
 };
 root.onclick=event=>{
 const el=event.target.closest('[data-rr]');
 if(!el)return;
 const [action,value]=el.dataset.rr.split(':');
 if(action==='row'){
 const r=visible[value],box=root.querySelector('dialog');
 box.innerHTML='<div class="rr-line"><h2>'+e(r.name)+'</h2>'+button('close','Close')+'</div><dl>'+fields(r,displayed.get(r)).map(([k,v])=>'<dt>'+e(k)+'</dt><dd>'+e(v??'—')+'</dd>').join('')+'</dl>';
 box.showModal();return;
 }
 if(action==='close'){root.querySelector('dialog').close();return}
 if(action==='period')f.period=value;
 if(action==='head')focus=root._heads[value];
 if(action==='back'){focus='';f.head='';if(target&&target!=='all'){saved={...f};route(scopes[view]?view:'');return}}
 if(action==='clear'&&f.jobs){
   confirmInstalls('',()=>{saved=defaults();f={...saved};focus='';route('')});
   return;
 }
 if(action==='clear'||action==='scope'){
 saved=action==='clear'?defaults():{...f,head:'',category:'',type:''};
 f={...saved};focus='';
 const next=['','direct','operating','fixed','variable'][value]||'';
 if(['direct','operating'].includes(next))f.category=scopes[next];
 if(['fixed','variable'].includes(next))f.type=scopes[next];
 route(next);return;
 }
 draw();
 };
 draw(true);
 }catch(err){root.textContent='Running Cost could not load. '+err.message}
 });
 return nav+'<div id="running-register">Loading running costs…</div>';
}


