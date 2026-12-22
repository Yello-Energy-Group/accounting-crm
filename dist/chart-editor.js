import {accountNo} from './account-numbers.js';
import {entryHeads,entriesFor,applyEdits,nextSlot,readEdits,planEdit,saveEdit} from './chart-changes.js';

export function chartEditor(base,esc){
 if(typeof document!=='undefined')queueMicrotask(()=>{
   const root=document.getElementById('chart-editor');
   if(!root)return;
   let original=readEdits(),history=JSON.parse(original||'[]'),rows=applyEdits(base,history);
   const heads=entryHeads(base);
   let head=heads.find(h=>h.id==='250-252')||heads[0],stage=0,draft,action,id,query='';
   const btn=(key,label,primary=false,code='')=>'<button type="button" class="button '+(primary?'primary':'secondary')+'" data-chart="'+key+'" data-id="'+esc(code)+'">'+label+'</button>';
   const cancel=btn('cancel','Cancel');
   const message=text=>{root.querySelector('[role=alert]').textContent=text};
   const host=root.querySelector('[data-body]');
   const heading=h=>accountNo(h.id)+' · '+h.label;
   const log=()=>'<details class="chart-history"><summary>Change history</summary>'+([...history].reverse().map(e=>'<p><strong>'+esc(e.action)+' · '+e.changes.map(c=>esc(accountNo(c.key))+' '+esc(c.before&&c.before[0]!==c.after[0]?c.before[0]+' → '+c.after[0]:c.after[0])).join(' / ')+'</strong><br>'+esc(e.reason)+' · '+esc(e.reviewer)+' · '+esc(new Date(e.saved).toLocaleString('en-AU'))+'</p>').join('')||'<p>No changes recorded in this browser.</p>')+'</details>';
   function list(){
     stage=2;draft=null;
     host.innerHTML='<div class="chart-fields"><label>Account head<select data-selection>'+heads.map(h=>'<option value="'+esc(h.id)+'" '+(h===head?'selected':'')+'>'+esc(heading(h))+'</option>').join('')+'</select></label><label>Find an entry<input type="search" placeholder="Name or number" value="'+esc(query)+'"></label>'+btn('Add','Add entry',true)+btn('lock','Lock editing')+'</div><div data-entries></div>'+log();
     table();
   }
   function table(){
     const matches=r=>[accountNo(r[1]),r[0]].join(' ').toLowerCase().includes(query.toLowerCase().trim());
     const found=entriesFor(rows,head).filter(matches);
     host.querySelector('[data-entries]').innerHTML='<div class="cost-grid"><table><thead><tr><th>No.</th><th>Entry</th><th>Classification</th><th>Status</th><th>Actions</th></tr></thead><tbody>'+
       (found.map(r=>'<tr><td>'+accountNo(r[1])+'</td><td>'+esc(r[0])+'</td><td>'+esc(r[2])+'</td><td>'+(r[6]==='Archived'?'Deleted':'Active')+'</td><td>'+(r[6]==='Archived'?btn('Restore','Restore',false,r[1]):btn('Edit','Edit',false,r[1])+btn('Delete','Delete',false,r[1]))+'</td></tr>').join('')||'<tr><td colspan="5">No matching entries in this head.</td></tr>')+'</tbody></table></div>';
   }
   function lock(){
     stage=0;draft=null;
     host.innerHTML='<p>Editing is locked. Select Unlock editing and confirm to manage entries. Changes stay in this browser. Reviewer names are self-declared until sign-in is available.</p>'+btn('unlock','Unlock editing',true)+log();
   }
   function form(){
     const entry=entriesFor(rows,head).find(r=>r[1]===id);
     const edit=['Add','Edit'].includes(action);
     const n=entry?accountNo(id):nextSlot(rows,head);
     if(!n)throw Error('This head has no unused numbers.');
     stage=3;
     const type=entry?.[12]?.type||entry?.[3]?.match(/^(Fixed|Variable)\b/)?.[1]||'';
     const typeField=edit&&head.cls.startsWith('Expense')&&!head.pair?
       '<label>Cost behaviour<select name="type"><option value="">Use existing default</option>'+['Fixed','Variable'].map(v=>'<option '+(v===type?'selected':'')+'>'+v+'</option>').join('')+'</select></label>':'';
     host.innerHTML='<h3>'+action+' entry · '+esc(head.label)+' · '+n+'</h3>'+
       (head.pair?'<p>Base and extras accounts change together. Both remain variable.</p>':'')+
       (action==='Delete'?'<p>This removes the entry from active accounts and keeps its number, budgets and history. You can restore it here.</p>':'')+
       '<form><div class="chart-fields">'+(edit?'<label>Entry name<input required name="name" maxlength="120" value="'+esc(entry?.[0]||'')+'"></label>'+typeField:'<strong>'+esc(entry?.[0])+'</strong>')+
       '<label>Confirmed by<select required name="reviewer"><option value="">Choose reviewer</option><option>Vick</option><option>Admin</option></select></label><label>Reason<input name="reason" required maxlength="300"></label></div>'+
       '<p>Account numbers and headings are locked. Budget changes are made in Running Cost.</p>'+cancel+'<button class="button primary" type="submit">Review change</button></form><div data-confirm></div>';
   }
   root.onchange=e=>{if(e.target.matches('[data-selection]')){head=heads.find(h=>h.id===e.target.value);query='';message('');list()}};
   root.oninput=e=>{if(e.target.type==='search'){query=e.target.value;table()}};
   root.onsubmit=e=>{
     e.preventDefault();
     if(stage!==3)return;
     try{
       message('');
       draft=planEdit(rows,{...Object.fromEntries(new FormData(e.target)),head:head.id,action,id});
       host.querySelector('[data-confirm]').innerHTML='<h3>Review change</h3>'+draft.changes.map(c=>'<p>'+esc(heads.find(h=>h.id===c.head).label)+' · '+accountNo(c.key)+' · '+esc(c.before?.[0]||'New entry')+' → '+esc(c.after[0])+' · '+esc(c.after[6]==='Archived'?'Deleted':'Active')+' '+esc(c.after[12]?.type||'')+'</p>').join('')+'<p>'+esc(draft.reviewer)+' · '+esc(draft.reason)+'</p>'+cancel+btn('back','Back')+btn('save',action==='Delete'?'Confirm delete':'Confirm save',true);
       stage=4;e.target.hidden=true;
     }catch(e){message(e.message)}
   };
   root.onclick=e=>{
     const button=e.target.closest('[data-chart]');
     if(!button)return;
     message('');root.querySelector('[role=status]').textContent='';
     const key=button.dataset.chart;
     try{
       if(key==='unlock'&&stage===0){stage=1;host.innerHTML='<p>Unlock account entries for this visit? All headings stay locked.</p>'+cancel+btn('confirm','Confirm unlock',true)}
       else if(key==='confirm'&&stage===1)list();
       else if(key==='lock'||key==='cancel'&&stage===1)lock();
       else if(key==='cancel'&&stage>1)list();
       else if(stage===2&&['Add','Edit','Delete','Restore'].includes(key)){action=key;id=button.dataset.id;form()}
       else if(key==='back'&&stage===4){stage=3;host.querySelector('form').hidden=false;host.querySelector('[data-confirm]').innerHTML=''}
       else if(key==='save'&&stage===4){
         rows=saveEdit(base,original,draft);
         original=readEdits();history=JSON.parse(original);query='';list();
         root.querySelector('[role=status]').textContent='Saved. '+(action==='Delete'?'Use Restore to reactivate this entry.':'The chart is updated.');
       }
     }catch(error){message(error.message)}
   };
   lock();
 });
 return '<section id="chart-editor" class="panel cost-board"><h2>Editing · Account entries</h2><p>All five categories and their account heads are protected. Add, edit, delete or restore entries inside a head.</p><p role="status"></p><div data-body></div><p role="alert"></p></section>';
}
