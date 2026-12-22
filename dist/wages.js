import {costBoard} from './cost-board.js';
import {accountNo} from './account-numbers.js';
import {warehouseView} from './warehouse.js';
import {editingTabs,expenseEditor} from './cost-editor.js';
import {contractors,mountElectricianNotes} from './contractors.js';
import {runningNavigation} from './running-notes.js';
import {applyEmployeeDetails,salaryYears,annualInputs,payPeriods,current,today,addRaise,historyFor,columns,fields,amounts,parseRow,importRows,round} from './wage-domain.js';
const key='accounting.wages.v1';
const cash=n=>n===''?'Pending':n.toLocaleString('en-AU',{style:'currency',currency:'AUD'});
const date=s=>s?new Date(s).toLocaleDateString('en-AU',{timeZone:'Australia/Sydney',day:'numeric',month:'long',year:'numeric'}):'Pending';
const button=(action,label,primary=false)=>`<button type="button" class="button ${primary?'primary':'secondary'}" data-w="${action}">${label}</button>`;
const panel=(heading,body)=>`<section class="panel wage-panel"><h2>${heading}</h2>${body}</section>`;
let showToday=false;
const january='2027-01-05';
export function runningView(tab,front,esc,accounts){
 let nav=runningNavigation(tab);
 const [view,sub]=tab.split('/');
 if(['fixed','variable','review','direct','operating'].includes(view))return nav+costBoard(view,sub,esc);
 if(tab==='editing'){
   const expenses=typeof location!=='undefined'&&location.hash?.split('/')[1]==='editing'&&location.hash.split('/')[2]!=='wages';
   if(location.hash==='#running/editing/gst')return nav+editingTabs(false,true)+accounts('gst-edit');
   nav+=editingTabs(expenses);
   if(expenses)return nav+expenseEditor(esc);
 }
 if(tab==='notes/contractors'&&typeof document!=='undefined')mountElectricianNotes(esc);
 if(tab.split('/')[0]==='notes')return nav;
 if(tab==='bank-fees')return nav+warehouseView(esc,'Bank Fees');
 if(tab==='warehouse')return nav+warehouseView(esc);
 if(tab.split('/')[0]==='contractors')return nav+contractors(esc,tab.split('/')[1]);
 if(!tab)return nav+front('running');
 const root=document.createElement('div');
 root.className='wage-board';
 let original,rows,selected=-1,draft,changes,step=0,raise={};
 function asOf(){
   return tab==='wages'&&!showToday&&today()<january?january:today();
 }
 function periodSwitch(){
   if(today()>=january)return '';
   return '<div class="employee-nav"><strong>'+ (showToday?'Current wages · ':'Wages preview · ')+date(asOf())+'</strong>'+
     button('period',showToday?'5 January 2027':'Today')+'</div>';
 }
 function read(){
   original=localStorage.getItem(key);
   rows=JSON.parse(original||'[]');
   rows.forEach(parseRow);
 }
 try{read()}catch{return nav+panel('Wages unavailable','Check browser storage. No data was overwritten.')}
 const requested=(location.hash||'').split('/')[2]||'';
 const profileIndex=()=>/^\d+$/.test(requested)?Number(requested)-1:rows.findIndex(r=>requested&&(r.employeeId===requested||r.legacyId===requested));
 function nameLink(i,name){
   return '<a class="record-link" href="#running/wages/'+encodeURIComponent(rows[i]?.employeeId||i+1)+'">'+esc(name)+'</a>';
 }
 function register(list,interactive=true){
   return `<div class="wage-scroll"><table><thead><tr>${columns.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>${list.map((r,i)=>{
     r=current(r,asOf());const a=amounts(r);
     return `<tr class="${interactive&&i===selected?'chosen':''}"><td>${interactive?tab==='wages'?nameLink(i,r.name):`<button class="record-link" data-w="view" data-index="${i}">${esc(r.name)}</button>`:esc(r.name)}</td>${[r.employeeId||'Pending',r.position||'Pending',r.employment||'Pending',r.status,r.head,r.category,r.type,cash(r.base),cash(a.superPay),cash(r.fuel),cash(a.total),date(r.created),date(r.updated)].map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`;
   }).join('')}</tbody></table></div>`;
 }
 function table(headers,body,footer=[]){
   const cells=(list,tag='td')=>`<tr>${list.map((v,i)=>`<${tag}>${tag==='td'&&headers[0]==='Name'&&!i&&list!==footer?nameLink(rows.findIndex(r=>r.name===v),v):esc(v)}</${tag}>`).join('')}</tr>`;
   return `<div class="wage-scroll"><table><thead>${cells(headers,'th')}</thead><tbody>${body.map(row=>cells(row)).join('')}</tbody>${footer.length?'<tfoot>'+cells(footer)+'</tfoot>':''}</table></div>`;
 }
 const pct=v=>v===''?'Pending':v.toFixed(2)+'%';
 function comparison(list){
   const active=list.filter(r=>r.status==='Active');
   const total=k=>active.some(r=>r[k]==='')?'':round(active.reduce((s,r)=>s+r[k],0));
   const join=total('joining'),diff=total('difference');
   return panel('Joining salary & last pay increase',table(
    ['Name','Date joined','Joining salary','Last increase date',asOf()>today()?'Planned salary':'Current salary','Increase $','Increase %','Est. annual tax','Annual net incl. fuel'],
    list.map(r=>[r.name,date(r.joined),cash(r.joining),r.last?date(r.last.day):r.difference?'Pending':'—',cash(r.base),cash(r.difference),pct(r.growth),cash(r.tax),cash(r.net)]),
    ['Active total','',cash(join),'',cash(total('base')),cash(diff),pct(join?100*diff/join:''),cash(total('tax')),cash(total('net'))])+
    '<p>Changes compare annual base salaries, excluding super and fuel. Total growth uses the combined joining salary.</p>'+
    '<p>Annual estimates use Australian resident rates, the tax-free threshold, low income tax offset and Medicare levy. For low incomes, the Medicare estimate uses the 2025–26 single threshold. Assumes the $1,000 standard deduction, no HELP, surcharge or other income. Period pay uses 2026–27 weekly withholding. Annual pay uses estimated final tax at a constant salary. Fuel is separate from salary.</p>');
 }
 function planned(list){
   const future=list.flatMap(r=>r.history.filter(h=>h.day>asOf()).map(h=>{
     const before=r.history.filter(x=>x.day<h.day).at(-1)?.salary??r.base;
     return [r.name,date(h.day),cash(before),cash(h.salary),cash(h.salary-before),pct(before?100*(h.salary-before)/before:''),cash(amounts(current(r,h.day)).total),cash(current(r,h.day).tax),cash(current(r,h.day).net)];
   }));
   const latest=list.flatMap(r=>r.history.map(h=>h.day)).sort().at(-1);
   const projected=list.filter(r=>r.status==='Active').map(r=>current(r,latest));
   const sum=fn=>cash(projected.reduce((s,r)=>s+fn(r),0));
   return future.length?panel('Scheduled increases',table(['Name','Effective date','Previous salary','New salary','Increase $','Increase %','New package','Est. annual tax','Est. annual net'],future)+'<p>After scheduled changes · Active annual salaries '+sum(r=>r.base)+' · Total packages '+sum(r=>amounts(r).total)+'</p>'):'';
 }
 function payTable(r){
   return table(['Period','Gross salary','Super','Fuel reimbursement','Tax incl. Medicare','Take-home excl. fuel'],
    payPeriods(r).map(p=>[p.period,cash(p.gross),cash(p.superPay),cash(p.fuel),p.tax===null?'Pending':cash(p.tax),p.pay===null?'Pending':cash(p.pay)]))+
    '<p>Annual deduction '+cash(r.deduction)+' · Taxable income '+cash(r.taxable)+' · Income tax '+cash(r.incomeTax)+' · Medicare '+cash(r.medicare)+'</p>';
 }
 function detail(record){
   const r=current(record,asOf());

   const entries=[['Joining salary',r.joined,r.joining],...(record.base!==record.joining?[['Opening base','',record.base]]:[]),...r.history.map(h=>[h.day>asOf()?'Scheduled increase':'Pay increase',h.day,h.salary])];
   return panel(esc(r.name)+' · Wage details',payTable(r)+
    historyFor(record).filter(h=>h.day>asOf()).map(h=>'<h3>From '+date(h.day)+' · full-year estimate</h3>'+payTable(current(record,h.day))).join('')+
    '<h3>Recorded salary changes</h3>'+table(['Record','Date','Annual gross','Change from joining','Growth'],entries.map(([label,d,v])=>[label,date(d),cash(v),cash(r.joining===''?'':v-r.joining),pct(r.joining?100*(v-r.joining)/r.joining:'')]))+
    `<dl><div><dt>Super rate</dt><dd>${r.rate}%</dd></div><div><dt>Fuel in taxable income</dt><dd>${r.fuelTax==='Included'?'Included':'Excluded'}</dd></div><div><dt>Employment contracts</dt><dd>${r.contract?`<a href="${esc(r.contract)}" target="_blank" rel="noopener noreferrer">Open contract</a>`:'Pending'}</dd></div></dl>`);
 }
 function annualTable(record){
   const years=salaryYears(record,asOf());
   if(asOf()>today()&&years.length)years.at(-1).basis=record.history?.some(h=>h.day>today()&&h.day<=asOf())?'Scheduled':'Preview';
   if(!years.length)return '<p>Enter a joining date in Editing to see annual history.</p>';
   const change=(v,p)=>v===''?'Pending':cash(v)+(p===''?'':' · '+pct(p));
   const model=years.filter(y=>y.estimate!==undefined);
   const estimate=model.length?'<details class="prior-years" open><summary>Estimated salary path · planning only</summary>'+
    '<p>Even steps divide the gap between known salaries equally. With verified minimums for every year, the model applies them first and puts any remaining increase in the last year. Neither method changes recorded pay.</p>'+
    table(['Year','Model salary','Model increase','Method'],model.map(y=>[y.year,cash(y.estimate),change(y.estimateDelta,y.estimatePercent),y.method]))+'</details>':'';
   const coverage=record.coverage||'Unconfirmed';
   const warning=years.some(y=>y.shortfall>0)?'<p class="salary-warning">Check salary against the entered minimum. Review the affected pay periods separately.</p>':'';
   return '<p>Coverage · '+esc(coverage)+' · Classification / level · '+esc(record.grade||'Pending')+(record.instrument?' · '+esc(record.instrument):'')+'</p>'+
    '<div class="annual-rates">'+table(['Year','Annual base','Minimum base','Required rise','Actual rise','Basis'],
     years.map((y,i)=>[y.year,cash(y.salary),cash(y.floor),!i&&y.minimum===''?'—':change(y.minimum,y.minimumPct),!i&&y.delta===''?'—':change(y.delta,y.percent),y.shortfall>0?'Below by '+cash(y.shortfall):y.basis]))+'</div>'+warning+
    '<p>Annual rates at year end or the selected date. Increases compare consecutive known rates. Pending means the salary or applicable minimum still needs evidence.</p>'+
    estimate+(coverage!=='Award'?'':`<details class="prior-years"><summary>Illustrative award comparison · planning only</summary>
    <p>General award movements applied to the joining salary, with any excess assigned to the final year. This is an illustration, not an individual minimum or payroll history. Award dates and exceptions vary. The 2022 full-time example uses the greater of 4.6% and $40 per week.</p>`+
    table(['Year','Award movement','Model salary','Model rise','Recorded base'],years.map(y=>[y.year,y.review,cash(y.scenario),y.scenarioPct===''?'—':pct(y.scenarioPct),cash(y.salary)]))+'</details>');
 }
 function identity(r){
   return 'Employee ID · '+esc(r.employeeId||'Pending')+' &nbsp; | &nbsp; Wages account · '+esc(accountNo(r.wageAccount)||'Pending');
 }
 function benefits(r){
   const review=r.companyCar==='Taken home'?'<p class="salary-warning">FBT review needed · Taken home. Private use has not been measured.</p>':'';
   return panel('Company benefits',table(['Vehicle','Vehicle fuel','Phone'],[[r.companyCar||'Pending',r.companyFuel||'Pending',r.companyPhone||'Pending']])+review+
     '<p>Company costs are separate from salary and employee fuel reimbursements. No benefit values have been added to the package.</p>');
 }
 function employeeProfile(index){
   const record=rows[index],r=current(record,asOf());
   const stats=[['Joining salary',cash(r.joining)],[asOf()>today()?'Planned salary':'Current salary',cash(r.base)],['Increase since joining',cash(r.difference)],['Growth since joining',pct(r.growth)]];
   return `<nav class="employee-nav" aria-label="Employee navigation">
     <a href="#running/wages">← Back to Wages</a>
     <label>Employee <select data-employee>${rows.map((item,i)=>`<option value="${esc(item.employeeId||i+1)}" ${i===index?'selected':''}>${esc(item.name)}</option>`).join('')}</select></label>
   </nav>`+
   panel(esc(r.name)+' · Salary history',
     `<p>${identity(r)}</p><p><strong>${esc(r.position||'Position pending')}</strong> · ${esc(r.employment||'Pending')}</p><p>Joined ${date(r.joined)} · ${esc(r.status)} · Annual base salary excluding super and fuel</p>
     <div class="front-register"><div class="front-metrics">${stats.map(([k,v])=>`<div><span>${k}</span><strong>${v}</strong></div>`).join('')}</div></div>
     <h3>Yearly increases</h3>`+annualTable(record)+
     (r.next?`<div class="next-raise">Next scheduled salary <strong>${cash(r.next.salary)}</strong> from ${date(r.next.day)} · Increase ${cash(r.next.salary-r.base)}${r.base?' ('+pct(100*(r.next.salary-r.base)/r.base)+')':''}</div>`:''))+
   benefits(record)+detail(record);
 }
 function earlierFields(record){
   const years=salaryYears(record);
   return `<details class="prior-years"><summary>Yearly salaries & minimums</summary>
    <div class="wage-fields"><label>Coverage<select name="coverage">${['Unconfirmed','Award','Agreement','Award-free'].map(v=>`<option ${record.coverage===v?'selected':''}>${v}</option>`).join('')}</select></label>
    <label>Agreement, grade, hours or reference<input name="instrument" maxlength="150" value="${esc(record.instrument)}"></label></div>
    <p>Enter actual annual base rates and independently verified minimums for the employee’s hours. Leave unknowns blank. Include any contractual increase in the applicable minimum. Check changes during the year separately.</p>
    ${years.map(y=>`<div class="annual-entry"><strong>${y.year}</strong>
    ${y.editable?`<label>Year-end base<input type="number" min="0.01" step="0.01" name="year${y.year}" value="${y.salary}"></label>`:`<span>${cash(y.salary)}</span>`}
    <label>Minimum base<input type="number" min="0.01" step="0.01" name="floor${y.year}" value="${y.floor}"></label></div>`).join('')}</details>`;
 }
 function wages(){
   const index=profileIndex();
   if(rows[index])return employeeProfile(index);
   if(!rows.length)return panel('Wages','<p>No wage records in this browser. Open <a href="#running/editing/wages">Editing</a> to load the register.</p>');
   const list=rows.map(r=>current(r,asOf()));
   const active=list.filter(r=>r.status==='Active');
   const stats=[['Active employees',active.length],...['Annual gross','Superannuation','Fuel levy','Total package'].map((k,i)=>[k,cash(round(active.reduce((s,r)=>s+[r.base,amounts(r).superPay,r.fuel,amounts(r).total][i],0)))])];
   return `<div class="front-register"><div class="front-metrics">${stats.map(([k,v])=>`<div><span>${k}</span><strong>${v}</strong></div>`).join('')}</div></div>`+
   panel((asOf()>today()?'Planned wages · ':'Current wages · ')+date(asOf()),`<p> Gross excludes super and fuel. Super is calculated on base salary. Select a name for details.</p>`+register(rows)+
   '<p>Package totals exclude company vehicles, company-paid fuel and phones. Fuel reimbursements are excluded from tax. Changes take effect on the listed date. Budget totals are separate.</p>'+
   list.filter(r=>r.provisional&&!r.last).map(r=>'<p>'+esc(r.name)+' · Current base uses joining salary pending confirmation.</p>').join(''))+
   comparison(list)+planned(rows.map(r=>({...r,history:historyFor(r)})));
 }
 function editor(){
   const cancel=button('cancel','Cancel and lock');
   if(step===0)return panel('Editing locked','<p>Two confirmations are required for each change. This local preview has no user sign-in.</p>'+button('unlock','Unlock editing',true));
   if(step===1)return panel('Confirm unlock','<p>Continue to edit private wage details in this browser? You will review the changes before saving.</p>'+cancel+button('confirm','Confirm unlock',true));
   if(step===3)return panel('Review details',register(changes,false)+(changes.length===1?annualTable(changes[0])+benefits(changes[0])+detail(changes[0]):'')+`<p>${selected>=0?[...fields,['provisional','Provisional base']].filter(([k])=>draft[k]!==rows[selected][k]).map(([k,label])=>esc(label+': '+(rows[selected][k]??'—')+' → '+(draft[k]??'—'))).join('<br>'):'New records: '+changes.length}</p>`+button('back','Back to edit')+cancel+button('save','Confirm save',true));
   if(!rows.length)return panel('Load wage register',`<form><label>One employee per line · Name | Base | Fuel | Joined | Joining salary | Last increase | Increase date | Super %<textarea name="source" required rows="9" placeholder="Use YYYY-MM-DD for dates">${esc(draft||'')}</textarea></label>${cancel}<button class="button primary">Review details</button></form>`);
   if(selected<0)return panel('Select an employee',`<p>Select a name to edit one record.</p>${register(rows)}${cancel}`);
   return panel('Edit '+esc(rows[selected].name),`<form>
   <h3>Record a salary increase</h3>
   <p>Current annual salary ${cash(current(rows[selected]).base)}. Leave both fields empty for other edits. A new salary replaces the previous base on its effective date.</p>
   <div class="wage-fields"><label>Effective date<input type="date" name="raiseDay" value="${esc(raise.day)}"></label>
   <label>New annual salary excluding super<input type="number" name="raiseSalary" min="0.01" step="0.01" value="${esc(raise.salary)}"></label></div>
   ${earlierFields(draft)}<h3>Employee details</h3><p>${identity(draft)}</p>${rows[selected].provisional?`<label style="display:flex;align-items:center"><input style="width:auto" type="checkbox" name="verified" ${draft.provisional?'':'checked'}> Confirm the base salary before recorded increases</label>`:''}<div class="wage-fields">${fields.map(([k,label,t])=>`<label>${label}${Array.isArray(t)?`<select name="${k}">${t.map(o=>`<option ${draft[k]===o?'selected':''}>${o}</option>`).join('')}</select>`:`<input name="${k}" type="${t==='money'?'number':t||'text'}" ${t==='money'?'min="0" step="0.01"':''} value="${esc(draft[k])}">`}</label>`).join('')}</div>${cancel}<button class="button primary">Review details</button></form>`);
 }
 function paint(){
   root.innerHTML=(tab==='editing'?editor():periodSwitch()+wages())+'<p role="alert"></p>';
 }
 function attempt(fn){
   try{fn();paint()}catch(e){root.querySelector('[role=alert]').textContent=e.message}
 }
 root.onsubmit=e=>{
   e.preventDefault();
   if(step!==2)return;
   attempt(()=>{
     const input=Object.fromEntries(new FormData(e.target));
     if(!rows.length){draft=input.source;changes=importRows(draft)}
     else{
       const prior=rows[selected];
       raise={day:input.raiseDay||'',salary:input.raiseSalary||''};
       const updated={...prior,...parseRow(input),history:historyFor(prior),fuelTax:'Excluded'};
       Object.assign(updated,annualInputs(updated,input));
       updated.coverage=input.coverage||prior.coverage||'Unconfirmed';
       updated.instrument=String(input.instrument??prior.instrument??'').trim();
       const annualChanged=JSON.stringify([updated.pastYears,updated.floors,updated.coverage,updated.instrument])!==JSON.stringify([prior.pastYears||{},prior.floors||{},prior.coverage||'Unconfirmed',prior.instrument||'']);
       if(raise.day||raise.salary)updated.history=addRaise(updated,raise.day,raise.salary);
       if(updated.history.some(h=>h.day<=updated.joined))throw Error('Salary changes must follow the joining date.');
       if(input.verified||updated.base!==prior.base)updated.provisional=false;
       draft=updated;
       if(rows.some((r,i)=>i!==selected&&r.name.toLowerCase()===draft.name.toLowerCase()))throw Error('Name already exists.');
       if(!annualChanged&&!raise.day&&updated.provisional===prior.provisional&&fields.every(([k])=>draft[k]===rows[selected][k]))throw Error('No changes to review.');
       changes=[draft];
     }
     step=3;root.scrollIntoView?.({block:'start'});
   });
 };
 root.onchange=e=>{
   if(e.target.matches('[data-employee]'))location.hash='running/wages/'+e.target.value;
 };
 root.onclick=e=>{
   const btn=e.target.closest('[data-w]');
   if(!btn)return;
   const action=btn.dataset.w;
   if(action==='period'&&tab==='wages'){showToday=!showToday;paint();return}
   attempt(()=>{
     if(action==='view'){
       selected=Number(btn.dataset.index);draft=rows[selected];raise={};
     }else if(action==='unlock'&&step===0)step=1;
     else if(action==='confirm'&&step===1)step=2;
     else if(action==='back'&&step===3)step=2;
     else if(action==='cancel'){step=0;selected=-1;draft=changes=null}
     else if(action==='save'&&step===3){
       if(localStorage.getItem(key)!==original)throw Error('Wages changed in another tab. Reload before editing.');
       const now=new Date().toISOString();
       const next=rows.length?rows.map((r,i)=>i===selected?{...draft,updated:now}:r):changes.map(r=>({...r,created:now,updated:now}));
       localStorage.setItem(key,JSON.stringify(next));
       step=0;location.hash='running/wages';
     }
   });
   if(tab==='editing')root.scrollIntoView?.({block:'start'});
 };
 paint();
 if(tab==='wages'&&typeof window!=='undefined'){
   let shown=today();
   const timer=setInterval(()=>{
     if(!root.isConnected){clearInterval(timer);return}
     if(shown!==today()||localStorage.getItem(key)!==original){
       shown=today();read();paint();
     }
   },30000);
 }
  async function loadPrivateRegister(){
    if(rows.every(r=>r.fuelChecked&&r.history&&r.employeeId&&r.companyCar&&r.companyFuel&&r.companyPhone&&!/^YEG-/.test(r.employeeId))&&rows.length||location.origin!=='http://127.0.0.1:4173')return;
    root.innerHTML='<p>Loading wage register…</p>';
    try{
      const res=await fetch('/local-wages',{method:'POST',headers:{'X-Register':'wages'},cache:'no-store'});
      if(res.status===404){paint();return;}
      if(!res.ok)throw Error('Unable to load the private register.');
      const initial=importRows(await res.text());
      if(!root.isConnected)return;
      if(localStorage.getItem(key)!==original){read();paint();return;}
      const now=new Date().toISOString();
      const merged=rows.length?rows.map(r=>{
        if(r.history)return r;
        const source=initial.find(x=>x.name===r.name&&x.joined===r.joined);
        if(!source||r.updated!==r.created)return {...r,history:historyFor(r)};
        return {...r,...source};
      }):initial.map(r=>({...r,created:now,updated:now}));
      localStorage.setItem(key,JSON.stringify(applyEmployeeDetails(merged,initial)));
      read();paint();
    }catch(error){root.textContent=error.message}
  }
  loadPrivateRegister();
 queueMicrotask(()=>document.getElementById('wage-mount')?.replaceWith(root));
 return nav+'<div id="wage-mount"></div>';
}
