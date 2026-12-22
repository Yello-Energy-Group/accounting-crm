import {accountNo} from './account-numbers.js';
import {directHeads} from './contractor-accounts.js';
import {allowedAccount,budgetAt,buildEvent,expenseAccounts,financeKey,loadBudget,localDay,periods,saveChange} from './cost-domain.js';
const cash=n=>Number.isFinite(n)?n.toLocaleString('en-AU',{style:'currency',currency:'AUD'}):'—';
const button=(id,label,primary=false)=>'<button type="button" class="button '+(primary?'primary':'secondary')+'" data-budget="'+id+'">'+label+'</button>';
export function editingTabs(expenses,gst=false){
 return '<nav class="section-buttons secondary-sections" aria-label="Editing sections"><a href="#running/editing" '+(expenses?'aria-current="page"':'')+'>Expenses</a><a href="#running/editing/wages" '+(!expenses&&!gst?'aria-current="page"':'')+'>Wages</a><a href="#running/editing/gst" '+(gst?'aria-current="page"':'')+'>GST</a></nav>';
}
export function expenseEditor(esc){
 const root=document.createElement('div');
 root.className='wage-board cost-editor';
 root.textContent='Loading expense register…';
 queueMicrotask(async()=>{
   document.getElementById('expense-mount')?.replaceWith(root);
   try{
     const data=await loadBudget();
     const original=localStorage.getItem(financeKey);
     const options=expenseAccounts(data.accounts);
     const events=data.costChanges||[],today=localDay();
     const rows=budgetAt(data,'9999-12-31').filter(c=>c.head!=='Wages');
     const contractorHeads=[...directHeads,'Operating Cost','Professionals'];
     const groups=[...new Set([...rows.map(r=>r.head),...options.map(o=>o.head),...contractorHeads.filter(h=>options.some(o=>o.postingHead===h))].filter(Boolean))].sort();
     let group='',action='Edit',ref='',draft,stage=0;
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
       const specific=contractorHeads.includes(group);
       const list=rows.filter(r=>!group||r.head===group||r.contractorGroup===group||(specific&&options.some(o=>o.postingHead===group&&o.code===r.code))).sort((a,b)=>Number(options.some(o=>o.head===b.head&&o.category===b.category))-Number(options.some(o=>o.head===a.head&&o.category===a.category)));
       const row=list.find(r=>r.ref===ref)||list[0];
       ref=add?'':row?.ref||'';
       const codes=options.filter(o=>(!specific||o.postingHead===group)&&(add?(!group||specific||o.head===group):allowedAccount(row,o)));
       const frequency=row?.frequency==='Fornightly'?'Fortnightly':row?.frequency;
       const freq=!add&&Object.hasOwn(periods,frequency)&&Number.isInteger(Math.round(row?.annual*100)/periods[frequency])?frequency:'Yearly';
       const amount=!add&&Number.isFinite(row?.annual)?(row.annual/periods[freq]).toFixed(2):'';
       const fields=label('Action',select('action',choices(['Add','Edit','Schedule increase','Deactivate'],action)))+
         label('Account head','<select name="group">'+opt('','All heads',group)+choices(groups,group)+'</select>')+
         (add?'':label('Expense',select('ref',list.map(r=>opt(r.ref,r.name+' · '+cash(r.annual)+'/yr',ref)).join(''))));
       const missing=!add&&!row||!stop&&!codes.length;
       const details=missing?'':(stop?'':label('Expense name','<input required name="name" maxlength="140" value="'+esc(add?'':row.name)+'">')+
         label('Chart account',select('code',opt('','Choose a numbered account','')+codes.map(o=>opt(o.code,accountNo(o.code)+' · '+o.name+' · '+o.category,add?'':row.code)).join('')))+
         label('Cost behaviour',select('costType',opt('','Choose fixed or variable','')+choices(['Fixed','Variable'],add?'':row.costType)))+
         label('Amount per payment (AUD)','<input required type="number" min="0.01" step="0.01" name="amount" value="'+amount+'">')+
         label('Frequency',select('frequency',choices(Object.keys(periods),freq)))+
         label('Cost basis',select('basis',choices([...new Set(['Estimate','Accurate',...rows.map(r=>r.basis).filter(Boolean)])],add?'Estimate':row.basis||'Estimate'))))+
         label('Effective date','<input required type="date" name="effective" value="'+(action==='Schedule increase'?'':today)+'">')+
         label('Reason','<input required name="reason" maxlength="300">')+
         label('Confirmed by',select('reviewer',opt('','Choose reviewer','')+choices(['Vick','Admin'])));
       return '<h2>Change an expense</h2><p>Choose the matching account. Combined budgets list all covered codes. Post invoices to individual accounts. Its classification sets the cost category. Enter a payment amount for the selected frequency. Weekly × 52, fortnightly × 26, monthly × 12.</p>'+
        '<form><div class="cost-fields">'+fields+details+'</div>'+
        (missing?'<p>No matching expense or numbered account. Choose an account head or review the chart.</p>':'<p data-preview></p>')+
        cancel+(missing?'':'<button class="button primary">Review change</button>')+'</form>';
     }
     function render(message=''){
       const body=stage===0?'<h2>Expense editing locked</h2><p>Add, edit, schedule an increase or deactivate an expense. Changes stay in this browser. Two confirmations are required. Reviewer names are self-declared until sign-in is available.</p>'+button('unlock','Unlock editing',true):
         stage===1?'<h2>Confirm unlock</h2><p>Continue to edit the running cost budget? You will review the change before saving.</p>'+cancel+button('confirm','Confirm unlock',true):form();
       root.innerHTML='<section class="panel wage-panel">'+(message?'<p role="status">'+esc(message)+'</p>':'')+body+
         '<div data-review></div><p role="alert"></p><p><a href="#accounts">Chart of Accounts</a> · <a href="#running">View running cost</a></p></section>'+history();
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
       if(!['group','ref','action'].includes(e.target.name))return;
       const f=e.target.form.elements;
       group=f.group.value;action=f.action.value;ref=f.ref?.value||'';render();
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
         if(id==='cancel'){stage=0;action='Edit';group=ref='';draft=null}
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
