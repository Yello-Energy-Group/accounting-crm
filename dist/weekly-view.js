import {monday,add,comparison,deadlines,reviewers,isTech,isElectric} from './weekly-domain.js';
let week='',actor='',tab='',priorRoute='';
const money=n=>n==null?'—':(n/100).toLocaleString('en-AU',{style:'currency',currency:'AUD'});
const date=d=>new Date(d).toLocaleDateString('en-AU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const period=w=>date(w)+' – '+date(add(w,6));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(s,a,id='')=>'<button type="button" data-do="'+a+'" data-id="'+id+'">'+s+'</button>';
const field=(label,name,type='text',attributes='')=>'<label>'+label+'<input required name="'+name+'" type="'+type+'" '+attributes+'></label>';
const table=(heads,body)=>'<div class="wc-scroll"><table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>';
const cents=v=>Math.round(Number(v)*100);
async function request(input){
 const res=await fetch('/local-weekly',{method:'POST',headers:{'X-Register':'weekly','Content-Type':'application/json'},body:JSON.stringify(input)});
 if(res.status===404)throw Error('Weekly budget unavailable. Open the local preview with the private Run Table budget.');
 const data=await res.json();if(!res.ok)throw Error(data.error||'Unable to load weekly costs.');return data;
}
export async function weeklyView(root,route){
 if(priorRoute!==route)tab=route==='bankreview'?'match':'report';
 priorRoute=route;
 let data,busy=false;
 const showError=e=>{const box=root.querySelector('[role=alert]');if(box){box.textContent=e.message;box.scrollIntoView({block:'nearest'})}else root.textContent=e.message};
 try{data=await request({action:'read'})}catch(e){showError(e);return}
 if(!root.isConnected)return;
 week=week||add(monday(data.now),-7);
 function allocation(){
   return '<div class="wc-line"><label>Run Table entry<select name="line" required><option value="">Choose an expense</option>'+
    data.plan.lines.map(l=>'<option value="'+l.id+'">'+esc(l.head+' · '+l.name+' · '+l.id+(l.standby?' · Standby':'')+(isElectric(l)?' · ex GST':l.gst==='Yes'?' · GST included':''))+'</option>').join('')+'</select></label>'+
    field('Cost ($)','split','number','step="0.01"')+btn('Remove','remove')+'</div>';
 }
 function paint(message=''){
   const {plan,events,now}=data,c=comparison(plan,events,week),d=deadlines(week,now);
   const complete=c.closed,work=c.work;
   const active=tab==='report',lines=plan.lines;
   const groupRow=g=>{
     const tone=g.variance==null?'':g.variance>0?'over':g.variance<0?'under':'';
     const reason=g.unknown?'Activity needed':g.waiting?g.waiting+' pending':g.count?g.count+' approved':complete?'Checked':g.adjusted?'Estimate only':'No entries';
     return '<tr><td><details><summary>'+esc(g.head)+(g.missing?' · '+g.missing+' unpriced':'')+'</summary>'+
       g.items.map(i=>'<p>'+esc(i.name)+' · '+i.id+(i.standby?' · standby':'')+'<br>Plan '+money(i.annual==null?null:i.standard)+' · Approved '+money(i.actual)+'</p>').join('')+'</details></td>'+
       [money(g.standard),money(g.adjusted),money(g.pending),money(g.actual)].map(x=>'<td>'+x+'</td>').join('')+
       '<td class="'+tone+'">'+money(g.variance)+'</td><td class="'+tone+'">'+(g.percent==null?'—':g.percent.toFixed(1)+'%')+'</td><td>'+reason+'</td></tr>';
   };
   const cols=['Expense head','Standard','Adjusted','Pending','Approved','Over / under','Variance','Review'];
   const transactions=c.tx.slice().reverse().map(t=>{
      const review=t.review;
      return '<article><div><strong>'+esc(t.ref)+' · '+esc(t.party)+' · '+money(t.amount)+'</strong><p>Work '+date(t.service)+' · Bank '+date(t.posted)+' · Added by '+esc(t.actor)+'</p>'+
       t.splits.map(s=>{const l=lines.find(x=>x.id===s.line);return '<div>'+esc(l.head+' / '+l.name)+' · '+money(s.amount)+'</div>'}).join('')+
       '<p>'+esc(t.reason)+'</p></div><div><b>'+t.status+'</b>'+
       (review?'<p>'+esc(review.actor)+' · '+new Date(review.at).toLocaleString('en-AU',{timeZone:'Australia/Sydney'})+'<br>'+esc(review.reason)+'</p>':'')+
       (t.status==='Pending'?btn('Approve','Approved',t.id)+btn('Reject','Rejected',t.id):t.status==='Approved'?btn('Reverse','Reversed',t.id):'')+'</div></article>';
   }).join('');
   const trends=[4,13].map(n=>{
     const recent=Array.from({length:n},(_,i)=>comparison(plan,events,add(week,-7*i))).filter(x=>x.closed);
     const avg=key=>recent.length?recent.reduce((sum,x)=>sum+x[key],0)/recent.length:null;
     return '<tr><td>'+n+' weeks</td><td>'+recent.length+' / '+n+'</td><td>'+money(avg('adjusted'))+'</td><td>'+money(avg('actual'))+'</td><td>'+money(recent.length?avg('actual')-avg('adjusted'):null)+'</td></tr>';
   }).join('');
   const rolling='<h3>Rolling weekly averages</h3><p>Completed reviews only, through the selected Sunday. Missing weeks are excluded.</p>'+table(['Window','Reviewed','Adjusted','Approved','Over / under'],trends);
   const activity='<form data-form="work"><h3>Completed work</h3><div class="wc-flex">'+
     field('Installs','jobs','number','min="0" step="1" value="'+(work?.jobs??'')+'"')+
     lines.filter(isTech).map(t=>field(esc(t.name)+' · days',t.id,'number','min="0" max="7" step="0.25" value="'+(work?.days[t.id]??'')+'"')).join('')+
     '<button>Save activity</button></div><p>Enter actual counts, including zero. The standard assumes '+plan.standardJobs+' installs and five days per technician. Other budgets stay fixed for comparison.</p></form>';
   const match='<form data-form="submit"><h3>Match a bank transaction</h3><p>Use a unique statement reference. The work date selects the reporting week, even for late invoices. Record refunds as negative costs.</p><div class="wc-flex">'+
     field('Bank reference','ref','text','maxlength="100"')+field('Payee','party','text','maxlength="100"')+
     field('Bank date','posted','date','max="'+now+'"')+field('Work date','service','date','max="'+now+'"')+
     field('Cost to compare ($)','amount','number','step="0.01"')+'</div><p>Use each budget line’s GST basis. For electricians enter the amount before GST and split base from extras. Exclude GST from both allocations.</p>'+
     '<div class="wc-alloc">'+allocation()+'</div>'+btn('+ Split cost','more')+
     '<label>Invoice or explanation<input name="reason" maxlength="400"></label><button>Submit for approval</button></form>';
   const summary=[['Standard · '+plan.standardJobs+' installs',money(c.standard)],['Adjusted · '+(work?work.jobs+' installs':'awaiting activity'),money(c.adjusted)],['Pending · '+c.waiting+' transactions',money(c.pending)],['Approved costs',money(c.actual)],['Final over / under',complete?money(c.actual-c.adjusted):'Open']];
   const weeks=[...new Set([monday(now),...events.map(e=>e.week)])].sort().reverse();
   root.innerHTML='<div class="wc-flex wc-toolbar">'+btn('‹ Week','prev')+field('Week of','week','date','value="'+week+'" max="'+now+'"')+btn('Next ›','next')+btn('Previous full week','recent')+
     '<label>Working as<select name="actor"><option value="">Select name</option>'+reviewers.map(n=>'<option '+(actor===n?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'+btn('Refresh','refresh')+'</div>'+
     '<div role="alert"></div><div role="status">'+esc(message)+'</div><div class="wc-dates"><strong>'+period(week)+' · '+(complete?'Completed by '+esc(complete.actor):d.status)+'</strong><p>Report Monday '+date(d.open)+' · Target Friday '+date(d.target)+' · Deadline Sunday '+date(d.due)+'</p></div>'+
     '<nav>'+[['report','Weekly comparison'],['match','Bank matching'],['queue','Approvals ('+c.waiting+')'],['history','Weekly history']].map(([key,name])=>'<button data-do="'+key+'" aria-pressed="'+(key===tab)+'">'+name+'</button>').join('')+'</nav>'+
     '<div class="wc-metrics">'+summary.map(([label,val])=>'<div><span>'+label+'</span><strong>'+val+'</strong></div>').join('')+'</div>'+
     '<p>'+esc(plan.basis)+' · Totals include ATO debt payments. A missing cost is unconfirmed until the week is closed. Names are self-selected on this computer.</p>'+
     (active?(complete?btn('Reopen week','reopen'):activity)+
      '<h3>Costs by head</h3><p>Expand a head for its Run Table entries. Positive differences are over budget. Open weeks show provisional differences where costs have been approved.</p>'+
      table(cols,c.groups.map(groupRow).join(''))+rolling+(c.tax?'<h3>ATO debt payment · included in totals</h3>'+table(cols,groupRow(c.tax)):'')+
      '<p>Approved cash outflow per installation including ATO debt · '+(work?.jobs?money(c.actual/work.jobs):'—')+'</p>'+
      (!complete&&week<monday(now)?btn('Complete weekly review','close'):''):
     tab==='history'?table(['Work week','Status','Installs','Adjusted','Approved','Final difference',''],weeks.map(w=>{
       const x=comparison(plan,events,w);return '<tr><td>'+period(w)+'</td><td>'+(x.closed?'Completed':deadlines(w,now).status)+'</td><td>'+(x.work?.jobs??'—')+'</td><td>'+money(x.adjusted)+'</td><td>'+money(x.actual)+'</td><td>'+money(x.closed?x.actual-x.adjusted:null)+'</td><td>'+btn('View','view',w)+'</td></tr>';
      }).join(''))+'<h3>Review history · selected week</h3>'+events.filter(e=>e.week===week).reverse().map(e=>'<p>'+esc([new Date(e.at).toLocaleString('en-AU',{timeZone:'Australia/Sydney'}),e.actor||'Automatic',e.decision||e.action,e.ref||c.tx.find(t=>t.id===e.target)?.ref,e.reason].filter(Boolean).join(' · '))+'</p>').join(''):
      (tab==='match'?match:'')+'<h3>Transaction review</h3>'+(transactions||'<p>No transactions matched to this week.</p>'))+
      '<p><a href="#weeklycost">Forecast Control · Weekly Cost Performance</a> &nbsp; <a href="#bankreview">Bank Reconciliation</a> &nbsp; <a href="#running">Running Cost</a></p>';
 }
 async function send(input,notice){
   if(busy)return;
   if(input.action!=='read'&&!actor){showError(Error('Select your name under Working as.'));return}
   busy=true;
   try{
     data=await request({...input,actor,version:data.events.length,week});
     if(input.action==='submit'){week=monday(input.service);tab='queue'}
     paint(notice);
   }catch(e){showError(e)}finally{busy=false}
 }
 root.onchange=e=>{
   const el=e.target;
   if(el.name==='actor')actor=el.value;
   if(el.name==='week'&&el.value&&el.value<=data.now){week=monday(el.value);paint()}
   if(el.name==='amount'&&root.querySelectorAll('[name=split]').length===1)root.querySelector('[name=split]').value=el.value;
 };
 root.onsubmit=e=>{
   e.preventDefault();
   const form=e.target,fd=new FormData(form),obj=Object.fromEntries(fd);
   if(form.dataset.form==='work')return send({action:'work',jobs:Number(obj.jobs),days:Object.fromEntries(data.plan.lines.filter(isTech).map(l=>[l.id,Number(obj[l.id])]))},'Weekly activity updated.');
   const amounts=fd.getAll('split');
   send({...obj,action:'submit',amount:cents(obj.amount),splits:fd.getAll('line').map((line,i)=>({line,amount:cents(amounts[i])}))},'Matched to the work week. Awaiting approval.');
 };
 root.onclick=e=>{
   const b=e.target.closest('[data-do]');if(!b||busy)return;
   const {do:a,id}=b.dataset;
   if(a==='more'){root.querySelector('.wc-alloc').insertAdjacentHTML('beforeend',allocation());return}
   if(a==='remove'){if(root.querySelectorAll('.wc-line').length>1)b.closest('.wc-line').remove();return}
   if(a==='refresh')return send({action:'read'},'Updated.');
   if(['Approved','Rejected','Reversed'].includes(a)){
     if(!actor)return showError(Error('Select a reviewer under Working as.'));
     const item=data.events.find(t=>t.id===Number(id));
     const reason=a==='Approved'?'':prompt('Reason for this decision');
     if(reason===null||a==='Approved'&&!confirm('Approve '+item.ref+' for '+money(item.amount)+' as '+actor+'?'))return;
     return send({action:'review',target:item.id,decision:a,reason},'Decision recorded.');
   }
   if(a==='close'){
     if(confirm('All costs and missing entries checked? Unmatched lines will count as zero. Late transactions will reopen this report.'))send({action:'close',confirmed:true},'Review completed.');
     return;
   }
   if(a==='reopen'){const reason=prompt('Reason for reopening');if(reason)send({action:'reopen',reason});return}
   if(a==='prev')week=add(week,-7);
   else if(a==='next'&&week<monday(data.now))week=add(week,7);
   else if(a==='recent')week=add(monday(data.now),-7);
   else if(a==='view'){week=id;tab='report'}
   else if(a!=='next')tab=a;
   paint();
 };
 paint();
}
