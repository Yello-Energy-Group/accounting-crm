import {current,today,addRaise,historyFor,columns,fields,amounts,parseRow,importRows,round} from './wage-domain.js';
const key='accounting.wages.v1';
const cash=n=>n===''?'Pending':n.toLocaleString('en-AU',{style:'currency',currency:'AUD'});
const date=s=>s?new Date(s).toLocaleDateString('en-AU',{timeZone:'Australia/Sydney',day:'numeric',month:'long',year:'numeric'}):'Pending';
const button=(action,label,primary=false)=>`<button type="button" class="button ${primary?'primary':'secondary'}" data-w="${action}">${label}</button>`;
const panel=(heading,body)=>`<section class="panel wage-panel"><h2>${heading}</h2>${body}</section>`;
export function runningView(tab,front,esc){
 const tabs=[['','Running Cost'],['wages','Wages'],['editing','Editing']];
 const nav=`<nav class="stock-board-tabs" aria-label="Running Cost views">${tabs.map(([id,label])=>`<a href="#running${id?'/'+id:''}" ${tab===id?'aria-current="page"':''}>${label}</a>`).join('')}</nav>`;
 if(!tab)return nav+front('running');
 const root=document.createElement('div');
 root.className='wage-board';
 let original,rows,selected=-1,draft,changes,step=0,raise={};
 function read(){
   original=localStorage.getItem(key);
   rows=JSON.parse(original||'[]');
   rows.forEach(parseRow);
 }
 try{read()}catch{return nav+panel('Wages unavailable','Check browser storage. No data was overwritten.')}
 function register(list,interactive=true){
   return `<div class="wage-scroll"><table><thead><tr>${columns.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>${list.map((r,i)=>{
     r=current(r);const a=amounts(r);
     return `<tr class="${interactive&&i===selected?'chosen':''}"><td>${interactive?`<button class="record-link" data-w="view" data-index="${i}">${esc(r.name)}</button>`:esc(r.name)}</td>${[r.status,r.head,r.category,r.type,cash(r.base),cash(a.superPay),cash(r.fuel),cash(a.total),date(r.created),date(r.updated)].map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`;
   }).join('')}</tbody></table></div>`;
 }
 function table(headers,body,footer=[]){
   const cells=(list,tag='td')=>`<tr>${list.map(v=>`<${tag}>${esc(v)}</${tag}>`).join('')}</tr>`;
   return `<div class="wage-scroll"><table><thead>${cells(headers,'th')}</thead><tbody>${body.map(row=>cells(row)).join('')}</tbody>${footer.length?'<tfoot>'+cells(footer)+'</tfoot>':''}</table></div>`;
 }
 const pct=v=>v===''?'Pending':v.toFixed(2)+'%';
 function comparison(list){
   const active=list.filter(r=>r.status==='Active');
   const total=k=>active.some(r=>r[k]==='')?'':round(active.reduce((s,r)=>s+r[k],0));
   const join=total('joining'),diff=total('difference');
   return panel('Joining salary & last pay increase',table(
    ['Name','Date joined','Joining salary','Last increase date','Current salary','Increase $','Increase %','Est. annual tax','Annual net incl. fuel'],
    list.map(r=>[r.name,date(r.joined),cash(r.joining),r.last?date(r.last.day):r.difference?'Pending':'—',cash(r.base),cash(r.difference),pct(r.growth),cash(r.tax),cash(r.net)]),
    ['Active total','',cash(join),'',cash(total('base')),cash(diff),pct(join?100*diff/join:''),cash(total('tax')),cash(total('net'))])+
    '<p>Changes compare annual base salaries, excluding super and fuel. Total growth uses the combined joining salary.</p>'+
    '<p>Annual estimates use Australian resident rates, the tax-free threshold, low income tax offset and Medicare levy. For low incomes, the Medicare estimate uses the 2025–26 single threshold. No HELP, surcharge, deductions or other income. Weekly and fortnightly values are averages, not payroll withholding.</p>');
 }
 function planned(list){
   const future=list.flatMap(r=>r.history.filter(h=>h.day>today()).map(h=>{
     const before=r.history.filter(x=>x.day<h.day).at(-1)?.salary??r.base;
     return [r.name,date(h.day),cash(before),cash(h.salary),cash(h.salary-before),pct(before?100*(h.salary-before)/before:''),cash(amounts(current(r,h.day)).total),cash(current(r,h.day).tax),cash(current(r,h.day).net)];
   }));
   const latest=list.flatMap(r=>r.history.map(h=>h.day)).sort().at(-1);
   const projected=list.filter(r=>r.status==='Active').map(r=>current(r,latest));
   const sum=fn=>cash(projected.reduce((s,r)=>s+fn(r),0));
   return future.length?panel('Scheduled increases',table(['Name','Effective date','Previous salary','New salary','Increase $','Increase %','New package','Est. annual tax','Est. annual net'],future)+'<p>After scheduled changes · Active annual salaries '+sum(r=>r.base)+' · Total packages '+sum(r=>amounts(r).total)+'</p>'):'';
 }
 function detail(record){
   const r=current(record);
   const {superPay}=amounts(r);
   const entries=[['Joining salary',r.joined,r.joining],...(record.base!==record.joining?[['Earlier base','',record.base]]:[]),...r.history.map(h=>[h.day>today()?'Scheduled increase':'Pay increase',h.day,h.salary])];
   return panel(esc(r.name)+' · Wage details',table(['Period','Gross','Super','Fuel','Est. tax incl. Medicare','Net incl. fuel'],
    [['Weekly',52],['Fortnightly',26],['Annual total',1]].map(([period,n])=>[period,...[r.base,superPay,r.fuel,r.tax,r.net].map(v=>cash(v/n))]))+
    '<h3>Salary history</h3>'+table(['Record','Date','Annual gross','Change from joining','Growth'],entries.map(([label,d,v])=>[label,date(d),cash(v),cash(r.joining===''?'':v-r.joining),pct(r.joining?100*(v-r.joining)/r.joining:'')]))+
    `<dl><div><dt>Super rate</dt><dd>${r.rate}%</dd></div><div><dt>Fuel in taxable income</dt><dd>${r.fuelTax==='Included'?'Included':'Excluded'}</dd></div><div><dt>Employment contracts</dt><dd>${r.contract?`<a href="${esc(r.contract)}" target="_blank" rel="noopener noreferrer">Open contract</a>`:'Pending'}</dd></div></dl>`);
 }
 function wages(){
   if(!rows.length)return panel('Wages','<p>No wage records in this browser. Open <a href="#running/editing">Editing</a> to load the register.</p>');
   const list=rows.map(r=>current(r));
   const active=list.filter(r=>r.status==='Active');
   const stats=[['Active employees',active.length],...['Annual gross','Superannuation','Fuel levy','Total package'].map((k,i)=>[k,cash(round(active.reduce((s,r)=>s+[r.base,amounts(r).superPay,r.fuel,amounts(r).total][i],0)))])];
   return `<div class="front-register"><div class="front-metrics">${stats.map(([k,v])=>`<div><span>${k}</span><strong>${v}</strong></div>`).join('')}</div></div>`+
   panel('Current wages · '+date(today()),`<p> Gross excludes super and fuel. Super is calculated on base salary. Select a name for details.</p>`+register(rows)+
   '<p>Fuel reimbursements are excluded from tax. Changes take effect on the listed date. Budget totals are separate.</p>'+
   list.filter(r=>r.provisional&&!r.last).map(r=>'<p>'+esc(r.name)+' · Current base uses joining salary pending confirmation.</p>').join(''))+
   comparison(list)+planned(rows.map(r=>({...r,history:historyFor(r)})))+(selected>=0?detail(rows[selected]):'');
 }
 function editor(){
   const cancel=button('cancel','Cancel and lock');
   if(step===0)return panel('Editing locked','<p>Two confirmations are required for each change. This local preview has no user sign-in.</p>'+button('unlock','Unlock editing',true));
   if(step===1)return panel('Confirm unlock','<p>Continue to edit private wage details in this browser? You will review the changes before saving.</p>'+cancel+button('confirm','Confirm unlock',true));
   if(step===3)return panel('Review details',register(changes,false)+(changes.length===1?detail(changes[0]):'')+`<p>${selected>=0?[...fields,['provisional','Provisional base']].filter(([k])=>draft[k]!==rows[selected][k]).map(([k,label])=>esc(label+': '+(rows[selected][k]??'—')+' → '+(draft[k]??'—'))).join('<br>'):'New records: '+changes.length}</p>`+button('back','Back to edit')+cancel+button('save','Confirm save',true));
   if(!rows.length)return panel('Load wage register',`<form><label>One employee per line · Name | Base | Fuel | Joined | Joining salary | Last increase | Increase date | Super %<textarea name="source" required rows="9" placeholder="Use YYYY-MM-DD for dates">${esc(draft||'')}</textarea></label>${cancel}<button class="button primary">Review details</button></form>`);
   if(selected<0)return panel('Select an employee',`<p>Select a name to edit one record.</p>${register(rows)}${cancel}`);
   return panel('Edit '+esc(rows[selected].name),`<form>
   <h3>Record a salary increase</h3>
   <p>Current annual salary ${cash(current(rows[selected]).base)}. Leave both fields empty for other edits. A new salary replaces the previous base on its effective date.</p>
   <div class="wage-fields"><label>Effective date<input type="date" name="raiseDay" value="${esc(raise.day)}"></label>
   <label>New annual salary excluding super<input type="number" name="raiseSalary" min="0.01" step="0.01" value="${esc(raise.salary)}"></label></div>
   <h3>Employee details</h3>${rows[selected].provisional?`<label style="display:flex;align-items:center"><input style="width:auto" type="checkbox" name="verified" ${draft.provisional?'':'checked'}> Confirm the base salary before recorded increases</label>`:''}<div class="wage-fields">${fields.map(([k,label,t])=>`<label>${label}${Array.isArray(t)?`<select name="${k}">${t.map(o=>`<option ${draft[k]===o?'selected':''}>${o}</option>`).join('')}</select>`:`<input name="${k}" type="${t==='money'?'number':t||'text'}" ${t==='money'?'min="0" step="0.01"':''} value="${esc(draft[k])}">`}</label>`).join('')}</div>${cancel}<button class="button primary">Review details</button></form>`);
 }
 function paint(){
   root.innerHTML=(tab==='editing'?editor():wages())+'<p role="alert"></p>';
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
       if(raise.day||raise.salary)updated.history=addRaise(updated,raise.day,raise.salary);
       if(updated.history.some(h=>h.day<=updated.joined))throw Error('Salary changes must follow the joining date.');
       if(input.verified||updated.base!==prior.base)updated.provisional=false;
       draft=updated;
       if(rows.some((r,i)=>i!==selected&&r.name.toLowerCase()===draft.name.toLowerCase()))throw Error('Name already exists.');
       if(!raise.day&&updated.provisional===prior.provisional&&fields.every(([k])=>draft[k]===rows[selected][k]))throw Error('No changes to review.');
       changes=[draft];
     }
     step=3;
   });
 };
 root.onclick=e=>{
   const btn=e.target.closest('[data-w]');
   if(!btn)return;
   const action=btn.dataset.w;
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
   if(action==='view')root.lastElementChild.previousElementSibling.scrollIntoView({block:'nearest'});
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
    if(rows.every(r=>r.history)&&rows.length||location.origin!=='http://127.0.0.1:4173')return;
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
      localStorage.setItem(key,JSON.stringify(merged));
      read();paint();
    }catch(error){root.textContent=error.message}
  }
  loadPrivateRegister();
 queueMicrotask(()=>document.getElementById('wage-mount')?.replaceWith(root));
 return nav+'<div id="wage-mount"></div>';
}
