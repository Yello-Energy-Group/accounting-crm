import {accountNo} from './account-numbers.js';
import {label as headName} from './running-totals.js';
import {allowedAccount,budgetAt,buildEvent,expenseAccounts,financeKey,loadBudget,localDay,periods,saveChange} from './cost-domain.js';
const cash=n=>Number.isFinite(n)?n.toLocaleString('en-AU',{style:'currency',currency:'AUD'}):'—';
const button=(id,label,primary=false)=>'<button type="button" class="button '+(primary?'primary':'secondary')+'" data-budget="'+id+'">'+label+'</button>';
const routeFor=head=>'#running/editing/head/'+encodeURIComponent(head);
function selectedHead(heads){
 return heads.find(h=>routeFor(h)===location.hash)||'';
}
function fillHeads(data){
 const nav=document.getElementById('rr-edit-heads');
 if(!nav)return;
 const rows=budgetAt(data,'9999-12-31',undefined,true);
 const heads=[...new Set([...rows,...(data.runningPlan?.items||[])].map(headName))].filter(h=>h!=='Wages').sort((a,b)=>a.localeCompare(b));
 const links=[['All expenses','#running/editing'],...heads.map(h=>[h,routeFor(h)]),['Wages','#running/editing/wages'],['GST','#running/editing/gst']];
 nav.replaceChildren(...links.map(([title,href])=>{
   const a=document.createElement('a');
   a.setAttribute('href',href);
   a.textContent=title;
   if(location.hash===href)a.setAttribute('aria-current','page');
   return a;
 }));
}
export function editingTabs(expenses,gst=false){
 if(!expenses&&typeof document!=='undefined')queueMicrotask(async()=>{
   try{fillHeads(await loadBudget())}catch{/* Keep the basic links available without a local register. */}
 });
 return '<nav id="rr-edit-heads" aria-label="Editing sections"><a href="#running/editing">All expenses</a><a href="#running/editing/wages">Wages</a><a href="#running/editing/gst">GST</a></nav>';
}
export function expenseEditor(esc){
 const root=document.createElement('div');
 root.className='wage-board cost-editor';
 root.textContent='Loading expense register…';
 queueMicrotask(async()=>{
   document.getElementById('expense-mount')?.replaceWith(root);
   try{
     const data=await loadBudget();
     fillHeads(data);
     const original=localStorage.getItem(financeKey);
     const options=expenseAccounts(data.accounts);
     const today=data.runningPlan?.effective>localDay()?data.runningPlan.effective:localDay();
     const rows=budgetAt(data,'9999-12-31',undefined,true).filter(c=>c.head!=='Wages');
     const groups=[...new Set([...rows,...(data.runningPlan?.items||[])].map(headName))].filter(h=>h!=='Wages').sort();
     const group=selectedHead(groups);
     if(!group&&location.hash.startsWith('#running/editing/head/'))throw Error('Choose an available account head.');
     const events=(data.costChanges||[]).filter(x=>!group||[x.before,x.after].some(r=>r&&headName(r)===group));
     const list=rows.filter(r=>!group||headName(r)===group);
     let action=list.length?'Edit':'Add',ref='',draft,stage=0;
     const opt=(value,label,chosen)=>'<option value="'+esc(value)+'" '+(chosen===value?'selected':'')+'>'+esc(label)+'</option>';
     const choices=(values,chosen)=>values.map(v=>opt(v,v,chosen)).join('');
     const label=(title,control)=>'<label>'+title+control+'</label>';
     const select=(name,body)=>'<select required name="'+name+'">'+body+'</select>';
     const description=r=>r?esc(r.name)+' · '+esc(r.costType||'Unclassified')+' · '+esc(r.frequency||'—')+' · '+esc(accountNo(r.code)||'Unlinked')+' · '+cash(r.annual)+'/year':'—';
     const history=()=>'<section class="panel wage-panel"><h2>Change history · '+events.length+'</h2>'+
       (!events.length?'<p>No changes recorded. Imported costs are the starting budget.</p>':
        '<div class="wage-scroll"><table><thead><tr>'+['Effective','Action','Before','After','Reason','Confirmed by','Saved'].map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+
        [...events].reverse().map(e=>'<tr><td>'+esc(e.effective)+(e.effective>today?' · Scheduled':'')+'</td><td>'+esc(e.action)+'</td><td>'+description(e.before)+'</td><td>'+description(e.after)+'</td><td>'+esc(e.reason)+'</td><td>'+esc(e.reviewer)+'</td><td>'+esc(new Date(e.approved).toLocaleString('en-AU',{timeZone:'Australia/Sydney'}))+'</td></tr>').join('')+'</tbody></table></div>')+'</section>';
     const cancel=button('cancel','Cancel');
     function form(){
       const add=action==='Add',stop=action==='Deactivate';
       const row=list.find(r=>r.ref===ref)||list[0];
       ref=add?'':row?.ref||'';
       const codes=options.filter(o=>add?(!group||headName(o)===group):allowedAccount(row,o)&&(!group||headName(o)===group));
       const unlinked=!add&&row?.sourceCell&&!row.code;
       if(unlinked)codes.unshift({code:'budget-only',name:'Keep unlinked budget',category:row.category});
       const frequency=row?.frequency==='Fornightly'?'Fortnightly':row?.frequency;
       const freq=!add&&Object.hasOwn(periods,frequency)&&Number.isInteger(Math.round(row?.annual*100)/periods[frequency])?frequency:'Yearly';
       const amount=!add&&Number.isFinite(row?.annual)?(row.annual/periods[freq]).toFixed(2):'';
       const fields=label('Action',select('action',choices(['Add','Edit','Schedule increase','Deactivate'],action)))+

         (add?'':label('Expense',select('ref',list.map(r=>opt(r.ref,r.name+(r.sourceCell?' · '+r.sourceCell:'')+' · '+cash(r.annual)+'/yr',ref)).join(''))));
       const missing=!add&&!row||!stop&&!codes.length;
       const details=missing?'':(stop?'':label('Expense name','<input required name="name" maxlength="140" value="'+esc(add?'':row.name)+'">')+
         label('Chart account',select('code',opt('','Choose a numbered account','')+codes.map(o=>opt(o.code,(o.code==='budget-only'?'Unlinked':accountNo(o.code))+' · '+o.name+' · '+o.category,add?'':unlinked?'budget-only':row.code)).join('')))+
         label('Cost behaviour',select('costType',opt('','Choose fixed or variable','')+choices(['Fixed','Variable'],add?'':row.costType)))+
         label('Amount per payment (AUD)','<input required type="number" min="0.01" step="0.01" name="amount" value="'+amount+'">')+
         label('Frequency',select('frequency',choices(Object.keys(periods),freq)))+
         label('Cost basis',select('basis',choices([...new Set(['Estimate','Accurate',...rows.map(r=>r.basis).filter(Boolean)])],add?'Estimate':row.basis||'Estimate'))))+
         label('Effective date','<input required type="date" name="effective" value="'+(action==='Schedule increase'?'':today)+'">')+
         label('Reason','<input required name="reason" maxlength="300">')+
         label('Confirmed by',select('reviewer',opt('','Choose reviewer','')+choices(['Vick','Admin'])));
       return '<h2>'+esc(group||'All expenses')+' · Change an expense</h2><p>Choose the matching account. Combined budgets list all covered codes. Post invoices to individual accounts. Its classification sets the cost category. Enter a payment amount for the selected frequency. Weekly × 52, fortnightly × 26, monthly × 12.</p>'+
        (unlinked?'<p>This budget has no chart number. You can change the amount and frequency here. Link a chart account before changing the name or type.</p>':'')+'<form><div class="cost-fields">'+fields+details+'</div>'+
        (missing?'<p>No matching expense or numbered account. Choose an account head or review the chart.</p>':'<p data-preview></p>')+
        cancel+(missing?'':'<button class="button primary">Review change</button>')+'</form>';
     }
     function render(message=''){
       const body=stage===0?'<h2>'+esc(group||'All expenses')+' · Editing locked</h2><p>Add, edit, schedule an increase or deactivate an expense. Changes stay in this browser. Two confirmations are required. Reviewer names are self-declared until sign-in is available.</p>'+button('unlock','Unlock editing',true):
         stage===1?'<h2>Confirm unlock</h2><p>Continue to edit the running cost budget? You will review the change before saving.</p>'+cancel+button('confirm','Confirm unlock',true):form();
       root.innerHTML='<section class="panel wage-panel">'+(message?'<p role="status">'+esc(message)+'</p>':'')+body+
         '<div data-review></div><p role="alert"></p><p><a href="#accounts">Chart of Accounts</a> · <a href="#running">View running cost</a></p></section>'+history();
       if(stage===0&&group&&list.length){
         const section=document.createElement('section');
         section.className='panel wage-panel';
         section.innerHTML='<h2>'+esc(group)+' · '+list.length+'</h2><div class="wage-scroll"><table><thead><tr><th>Name</th><th>Account No.</th><th>Status</th><th>Type</th><th>Annual</th></tr></thead><tbody>'+
           list.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+esc(accountNo(r.code)||'Unlinked')+'</td><td>'+esc(r.status||'—')+'</td><td>'+esc(r.costType||'—')+'</td><td>'+cash(r.annual)+'</td></tr>').join('')+'</tbody></table></div>';
         root.firstElementChild.after(section);
       }
       preview();
     }
     function preview(){
       const el=root.querySelector('[data-preview]');
       if(!el)return;
       const f=root.querySelector('form').elements;
       const annual=f.amount?Number(f.amount.value)*periods[f.frequency.value]:0;
       el.textContent='Annual '+cash(annual)+' · Monthly '+cash(annual/12)+' · Weekly '+cash(annual/52);
     }
     const fail=e=>{root.querySelector('[role="alert"]').textContent=e.message};
     root.oninput=preview;
     root.onchange=e=>{
       if(!['ref','action'].includes(e.target.name))return;
       const f=e.target.form.elements;
       action=f.action.value;ref=f.ref?.value||'';render();
     };
     root.onsubmit=e=>{
       e.preventDefault();
       if(stage!==2)return;
       try{
         const input=Object.fromEntries(new FormData(e.target));
         if(action==='Add')input.ref=crypto.randomUUID();
         draft=buildEvent(data,input);
         const a=draft.after;
         const diff=(a?.annual||0)-(draft.before?.annual||0);
         root.querySelector('[role="alert"]').textContent='';
         root.querySelector('[data-review]').innerHTML='<h2>Review '+esc(action.toLowerCase())+' · '+esc(draft.effective)+'</h2><p>Before · '+description(draft.before)+'</p><p>After · '+(a?description(a)+' · '+esc(a.head)+' · '+esc(a.category)+' · '+esc(a.frequency)+' · '+esc(a.basis):'Inactive')+'</p><p>Annual change · '+(draft.before&&!Number.isFinite(draft.before.annual)?'Unknown':cash(diff))+'</p><p>'+esc(draft.reason)+' · '+esc(draft.reviewer)+'</p>'+button('back','Back')+cancel+button('save','Confirm save',true);
         e.target.hidden=true;stage=3;
       }catch(error){fail(error)}
     };
     root.onclick=e=>{
       const id=e.target.closest('[data-budget]')?.dataset.budget;
       if(!id)return;
       try{
         if(id==='save'&&stage===3){
           const stamp=new Date().toISOString();
           if(draft.after){
             draft.after.approvedDate=stamp;draft.after.updated=stamp;
             if(!draft.before)draft.after.created=stamp;
           }
           saveChange(data,original,{...draft,approved:stamp});
           location.hash='running';
           return;
         }
         if(id==='back'&&stage===3){
           root.querySelector('form').hidden=false;root.querySelector('[data-review]').innerHTML='';stage=2;return;
         }
         if(id==='cancel'){stage=0;action='Edit';ref='';draft=null}
         else if(id==='unlock'&&stage===0)stage=1;
         else if(id==='confirm'&&stage===1)stage=2;
         else return;
         render();
       }catch(error){fail(error)}
     };
     render();
   }catch(e){root.textContent=e.message}
 });
 return '<div id="expense-mount"></div>';
}
