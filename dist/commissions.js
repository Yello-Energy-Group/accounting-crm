import {cents,per} from './running-totals.js';
import {budgetAt,loadBudget,localDay} from './cost-domain.js';
import {readPlan,savePlan} from './sales-plan.js';
import {applyIndividual,targetsFor,withChanges,targetVersions} from './sales-targets.js';

const tiers=['Australian base + commission','Commission only','Overseas','Target only'];
const products=['PV','Battery','Combo'];
const initialRules=plans=>plans[0]?.commissionRules??{};
const cash=n=>n.toLocaleString('en-AU',{style:'currency',currency:'AUD',minimumFractionDigits:0,maximumFractionDigits:2});
const pair=([base,high])=>base+'% / '+high+'%';
const namedMonth=(month,lag=0)=>new Date(Date.UTC(+month.slice(0,4),+month.slice(5)-1+lag,1)).toLocaleString('en-AU',{month:'short',year:'numeric',timeZone:'UTC'});
export const defaults=tier=>({tier,cuts:[2,0,2,0][tier],lag:2,rates:products.map(()=>[[4,5],[8,8],[2,3],[0,0]][tier])});
function targetCuts(name,orders,rules){
  return rules[name]?.cutsByTarget?.[orders]??null;
}
export function eligible(orders,name,rule=defaults(0)){
  return rule.tier===3?0:Math.max(0,orders-rule.cuts);
}
export function rateAt(history,name,month){
  return [...history].reverse().filter(r=>r.name===name&&r.month<=month).sort((a,b)=>b.month.localeCompare(a.month))[0]||{};
}

export function estimateCommission(count,amount,rate){
  if(!Number.isSafeInteger(count)||count<0)return null;
  if(count===0)return 0;
  if(!Number.isFinite(amount)||amount<=0||!Number.isFinite(rate)||rate<0||rate>100)return null;
  return Math.round(Math.round(amount*100)*count*Math.round(rate*100)/10000);
}


export function ruleAt(data,name,month,rules={}){
  const history=data.events.filter(e=>e.rule&&e.name===name&&(!e.once||e.month===month));
  const rule=rateAt(history,name,month);
  if(rule.rule)return rule.rule;
  const tier=rules[name]?.tier??0;
  const legacy=rateAt(data.legacy,name,month);
  const base=defaults(tier);
  if(tier!==3&&legacy.month&&legacy.month>'2027-01'&&[legacy.base,legacy.target].every(Number.isFinite))
    base.rates=products.map(()=>[legacy.base,legacy.target]);
  return base;
}
export function monthPlan(base,data,month){
  const team=targetsFor(withChanges(base,data.edits),month);
  const initial=targetsFor(base,base[0].start);
  const goal=rateAt(data.events.filter(e=>e.company&&(!e.once||e.month===month)),'Company',month).company||{orders:initial.orders,gp:initial.total};
  const reps=team.rows.map(r=>{
    const rule={...ruleAt(data,r.name,month,initialRules(base))};
    rule.cuts=rule.tier===3?0:targetCuts(r.name,r.orders,initialRules(base))??rule.cuts;
    return {...r,...rule,cuts:Math.min(r.orders,rule.cuts),configuredCuts:rule.cuts,count:eligible(r.orders,r.name,rule)};
  });
  return {month,goal,reps,orders:team.orders,gp:team.total,count:reps.reduce((sum,r)=>sum+r.count,0)};
}
// Apply individual allocations to the shared Sales Targets plan. Keep scheduled versions intact.
export function changePlan(base,data,event){
  let edits=data.edits;
  if(event.after&&(!event.before||event.before.orders!==event.after.orders||event.before.gp!==event.after.gp)){
    const {month,name,after}=event;
    const plans=withChanges(base,edits);
    const current=plans.filter(p=>p.start<=month).at(-1);
    const updates=[];
    for(const plan of [current,...plans.filter(p=>p.start>month)]){
      if(plan!==current&&event.once)break;
      const prev=targetsFor([plan],plan.start).rows.find(r=>r.name===name);
      if(plan!==current&&(prev?.orders!==event.before?.orders||prev?.gp!==event.before?.gp))break;
      const groups=plan.groups.map(g=>g.names.includes(name)?applyIndividual(g,new Map([[name,after]])):g);
      if(!prev)groups.push({names:[name],orders:after.orders,gp:after.gp,...(event.newRep?{awaitingTargets:true}:{})});
      updates.push({start:plan===current?month:plan.start,groups});
    }
    edits=withChanges(edits,event.once?targetVersions(plans,updates[0],true):updates);
  }
  return {...data,edits,events:[...data.events,event]};
}
export function estimates(r,product,amount){
  return r.rates[product].map(rate=>rate===0?0:estimateCommission(r.count,amount,rate));
}
export function approvalDate(month){
  const [year,m]=month.split('-').map(Number);
  return new Date(Date.UTC(year,m,0)).toISOString().slice(0,10);
}
const costFor=(data,month)=>data.events.findLast(e=>e.month===month&&e.costInput)?.costInput??null;
export function approvedMonth(data,plan){
  const last=data.approvals?.findLast(a=>a.plan.month===plan.month);
  return last&&JSON.stringify(last.costInput??null)===JSON.stringify(costFor(data,plan.month))&&JSON.stringify(last.plan)===JSON.stringify(plan)?last:null;
}
export function approveMonth(data,plan,day){
  if(plan.reps.some(r=>!r.orders||!r.gp))throw Error('Allocate targets to all reps before approval.');
  if(plan.month<'2027-01'||day<approvalDate(plan.month))throw Error('Approval opens at month-end.');
  return {...data,approvals:[...(data.approvals||[]),{day,plan,costInput:costFor(data,plan.month)}]};
}
export function registryMonths(data,plans){
  return plans.filter(p=>approvedMonth(data,p));
}
export function coverage(plan,rows,actual,input){
  const annual=cents(rows),budget=Math.round(per(annual,'Monthly')*100);
  const target=Math.round(plan.goal.gp*100);
  const estimate=input?.estimate??budget;
  const spent=actual?.cost??input?.cost;
  const used=spent??estimate;
  return {annual,budget,estimate,spent,used,target,forecast:target-used,actual,
    result:actual?actual.gp-actual.cost:null,
    missing:rows.filter(r=>!Number.isFinite(r.annual)).length};
}
const dollars=n=>n==null?'Pending':cash(n/100);
const balance=n=>n==null?'Pending':n===0?'Break-even':
  '<span class="'+(n<0?'cm-gap':'cm-ok')+'">'+dollars(Math.abs(n))+(n<0?' shortfall':' surplus')+'</span>';
export const commissions=(root,esc)=>salesWorkspace(root,esc,false);
export async function salesWorkspace(root,esc,sales){
 root.classList.add('sales-workspace');
 try{
  const budget=await loadBudget(),base=budget.runningPlan.salesTargets;
  const finance=plan=>coverage(plan,budgetAt(budget,approvalDate(plan.month)),data.results?.findLast(v=>v.month===plan.month),costFor(data,plan.month));
  let {saved,data}=readPlan();
  const first=[base[0].start,'2027-01'].sort().at(-1);
  let month=[first,localDay().slice(0,7)].sort().at(-1),page=0,query='',product=2,average='',who='',dirty=false,actualDirty=false;
  const tabs=sales?['Dashboard','Set Targets','Monthly Register']:['Commission Rates','Editing','Monthly Register'];
  const options=(items,selected)=>items.map(([id,label])=>`<option value="${esc(String(id))}" ${String(selected)===String(id)?'selected':''}>${esc(label)}</option>`).join('');
  const select=(label,id,items,value)=>`<label>${label}<select name="${id}">${options(items,value)}</select></label>`;
  const table=(headers,body,foot='')=>`<div class="pv-scroll"><table class="pv-table"><thead><tr>${headers.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${body||'<tr><td colspan="'+headers.length+'">No matching records</td></tr>'}</tbody>${foot?'<tfoot>'+foot+'</tfoot>':''}</table></div>`;
  const row=(values,cls='')=>`<tr class="${cls}"><th scope="row">${values[0]}</th>${values.slice(1).map(v=>'<td>'+v+'</td>').join('')}</tr>`;
  const cards=values=>values.map(([title,val,annual])=>`<div><span>${title}</span><strong>${val}</strong>${annual?`<small style="display:block;padding:9px 4px;border-top:1px solid #e6d4db;color:#741f3b;font-weight:600">${annual}</small>`:''}</div>`).join('');
  const section=(title,side,body)=>`<section class="pv-card"><div class="pv-line"><h2>${title}</h2>${side}</div>${body}</section>`;
  const badge=(t,name)=>`<span class="cm-badge">${tiers[t]}</span>${name?'<br><small>'+esc(name)+'</small>':''}`;

  const $=q=>root.querySelector(q);
  function go(fn){
    if((dirty||actualDirty)&&!confirm('Discard unsaved changes?'))return false;
    dirty=actualDirty=false;fn();draw();return true;
  }
  const dateLabel=day=>day.split('-').reverse().join('/');
  const status=a=>a?'<span class="cm-ok">Approved · '+dateLabel(a.day)+'</span>':'<span class="cm-gap">Draft</span>';
  function draw(){
    const p=monthPlan(base,data,month),period=namedMonth(month),year=month.slice(0,4);
    const approval=approvedMonth(data,p);
    root.innerHTML=`<div class="pv-line cm-nav"><nav aria-label="${sales?'Sales Targets':'Commissions'}" class="pv-tabs">${tabs.map((label,i)=>`<button data-page="${i}" aria-pressed="${i===page}">${label}</button>`).join('')}</nav>
    <label>Month<input type="month" required min="${first}" max="2099-12" value="${month}"></label></div><div data-body></div>`;
    root.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>go(()=>{page=+b.dataset.page;who='';query=''}));
    $('input[type=month]').onchange=e=>{
      const el=e.target;
      if(!el.checkValidity()||!go(()=>{month=el.value}))el.value=month;
    };
    const body=$('[data-body]');
    if(sales){
      if(page===0)return dashboard(body,p,period,year,approval);
      if(page===1)return targets(body,p,period,approval);
      return salesRegister(body,p,period,year,approval);
    }
    if(page===1)return editor(p,body,tiers.map((t,i)=>[i,t]),period);
    commissionView(body,p,period,approval,page===2);
  }
  function dashboard(body,p,period,year,approval){
    const plans=Array.from({length:12},(_,i)=>monthPlan(base,data,year+'-'+String(i+1).padStart(2,'0')));
    const approved=registryMonths(data,plans);
    const costs=new Map(approved.map(m=>[m.month,finance(m)]));
    const v=costs.get(month);
    const values=[...costs.values()];
    const annualCost=Math.round(values.reduce((sum,f)=>sum+(f.spent!=null||f.estimate!==f.budget?12*f.used:f.annual),0)/12);
    const total=key=>approved.reduce((sum,m)=>sum+m.goal[key],0);
    const complete=values.length&&values.every(f=>f.actual);
    const actualGP=complete?values.reduce((sum,f)=>sum+f.actual.gp,0):null;
    const result=f=>f.result??f.forecast;
    const signed=n=>(n<0?'−':'')+dollars(Math.abs(n));
    const annual=n=>year+' approved · '+(values.length?n:'—');
    const headers=['Month','Orders','GP target','Running cost','At target','Actual GP','Month-end result'];
    const line=(m,f)=>row([namedMonth(m.month),m.goal.orders,cash(m.goal.gp),dollars(f.used)+' <small>'+(f.spent!=null?'Actual':'Est.')+'</small>',balance(f.forecast),dollars(f.actual?.gp),balance(f.result)],m.month===month?'cm-current':'');
    const blank=m=>row([namedMonth(m.month),'','','','','',''],m.month===month?'cm-current':'');
    const foot=row(['Annual total',...(values.length?[total('orders'),cash(total('gp')),dollars(annualCost),signed(total('gp')*100-annualCost),dollars(actualGP),complete?signed(actualGP-annualCost):'Pending']:['','','','','',''])]);
    body.innerHTML='<div class="st-cards">'+cards([
      ['Sales target',v?p.goal.orders:'—',annual(total('orders'))],
      ['GP target',v?cash(p.goal.gp):'—',annual(cash(total('gp')))],
      ['Running cost',v?dollars(v.used):'—',annual(dollars(annualCost))],
      [!v?'Surplus / shortfall':(v.actual?'Actual ':'Projected ')+(result(v)<0?'shortfall':result(v)>0?'surplus':'break-even'),v?dollars(Math.abs(result(v))):'—',annual(signed((complete?actualGP:total('gp')*100)-annualCost))]
    ])+'</div>'+
    section('Monthly position · '+period,approval?status(approval):'<span class="cm-gap">Awaiting approval</span>',
      table(headers,v?line(p,v):blank(p)))+
    section('GP and running cost · '+year,'<div class="cm-key">GP target <i></i> Running cost</div>',chart(plans,costs))+
    section('Monthly register · '+year,'<span>'+values.length+' of 12 approved</span>',
      table(headers,plans.map(m=>costs.has(m.month)?line(m,costs.get(m.month)):blank(m)).join(''),foot));
  }
  function chart(plans,costs){
    const max=Math.max(1,...[...costs.values()].flatMap(f=>[f.target,f.used]));
    const step=Math.max(1,Math.ceil(max/4000000))*1000000;
    const bars=plans.map((m,i)=>{
      const f=costs.get(m.month),x=104+i*72;
      const rect=(n,dx,fill)=>`<rect x="${x+dx}" y="${164-36*n/step}" width="17" height="${36*n/step}" rx="2" fill="${fill}"/>`;
      return `<g><title>${namedMonth(m.month)} · ${f?dollars(f.target)+' GP / '+dollars(f.used)+' cost':'Awaiting approval'}</title>${f?rect(f.target,-19,'#741f3b')+rect(f.used,2,'#137b80'):''}<text x="${x}" y="186" text-anchor="middle">${namedMonth(m.month).split(' ')[0]}</text></g>`;
    });
    return '<div class="cm-plot"><svg viewBox="0 0 934 198" role="img" aria-label="Approved GP targets compared with monthly running costs">'+
      [0,1,2,3,4].map(i=>`<path d="M68 ${164-i*36}H929" stroke="#ebdfe3"/>${costs.size?`<text x="60" y="${168-i*36}" text-anchor="end">$${i*step/100000}k</text>`:''}`).join('')+bars.join('')+
      (costs.size?'':'<text x="498" y="84" text-anchor="middle">No approved targets for this year</text>')+'</svg></div>';
  }
  function targets(body,p,period,approval){
    const v=finance(p),input=costFor(data,month),opens=approvalDate(month);
    const groups=withChanges(base,data.edits).filter(g=>g.start<=month).at(-1).groups.filter(g=>g.names.length>1);
    const prev=new Date(Date.parse(month+'-01')-86400000).toISOString().slice(0,7);
    const prior=prev>=first?finance(monthPlan(base,data,prev)):null;
    const number=(key,label,value,optional=false)=>`<input name="${key}" aria-label="${esc(label)}" type="number" value="${value??''}" min="${optional?0:1}" max="${key.startsWith('orders')?100000:1000000000}" step="${optional?'0.01':'1'}" ${optional?'':'required'}>`;
    const field=(key,label,value,opt)=>'<label>'+label+number(key,label,value,opt)+'</label>';
    body.innerHTML='<form data-targets>'+
      section('Company targets · '+period,status(approval),
        '<div class="cm-fields st-company">'+field('orders','Orders',p.goal.orders)+field('gp','GP target ($)',p.goal.gp)+
        (v.actual?'<label>Actual running cost<strong>'+dollars(v.spent)+'</strong></label>':
          field('estimate','Estimated cost ($)',input?.estimate==null?'':input.estimate/100,true)+field('cost','Actual cost ($)',input?.cost==null?'':input.cost/100,true))+
        '</div><div class="cm-summary" data-position aria-live="polite"></div>'+
        (prior?.actual?'<p>'+namedMonth(prev)+' result · '+balance(prior.result)+'</p>':''))+
      section('Rep allocations','<span data-gap></span>',
        (groups.length?'<details class="st-group"><summary>Set by group</summary>'+groups.map((g,k)=>'<div class="cm-fields"><label>'+g.names.map(n=>esc(n.split(' ')[0])).join(', ')+'<input type="number" min="1" step="1" name="groupOrders'+k+'" placeholder="Orders per rep"></label><label>GP per rep ($)<input type="number" min="1" step="1" name="groupGP'+k+'"></label><button type="button" data-fill="'+k+'">Apply to group</button></div>').join('')+'</details>':'')+
        table(['Sales rep','Orders','GP target ($)','GP per order','Share of GP'],
          p.reps.map((r,i)=>row([esc(r.name),number('orders'+i,r.name+' orders',r.orders||''),number('gp'+i,r.name+' GP',r.gp||''),'<output data-unit></output>','<output data-share></output>'])).join(''),
          row(['Team total',...['orders','gp','unit','share'].map(k=>'<output data-sum="'+k+'"></output>')]))+
        '<div class="cm-fields cm-actions">'+select('Apply targets','scope',[['once','This month only'],['carry','From this month onwards']],'once')+
        '<label>Reason for change<input name="reason" maxlength="160" required></label><button type="reset">Cancel</button><button class="pv-primary">Save targets</button></div><div role="alert"></div>')+'</form>'+
      section('Target approval',approval?status(approval):'<button class="pv-primary" data-approve '+(localDay()<opens?'disabled':'')+'>Approve Target</button>',
        '<span>'+(approval?'Approved locally · Sales CRM pending':localDay()<opens?'Opens '+dateLabel(opens):'Sales CRM publishing pending')+'</span>');
    const form=$('[data-targets]'),f=form.elements;
    if(f.estimate)f.estimate.placeholder=dollars(v.budget);
    form.querySelectorAll('[data-fill]').forEach(btn=>btn.onclick=()=>{
      const k=btn.dataset.fill,a=f['groupOrders'+k],b=f['groupGP'+k];
      if(!a.reportValidity()||!b.reportValidity()||(!a.value&&!b.value))return;
      p.reps.forEach((r,i)=>{
        if(!groups[k].names.includes(r.name))return;
        if(a.value)f['orders'+i].value=a.value;
        if(b.value)f['gp'+i].value=b.value;
      });
      a.value=b.value='';dirty=true;preview();
    });
    const read=field=>!field||field.value===''?null:Math.round(+field.value*100);
    function preview(){
      const estimate=read(f.estimate),cost=read(f.cost),both=estimate!=null&&cost!=null;
      const used=v.actual?.cost??cost??estimate??v.budget;
      const goal={orders:+f.orders.value,gp:+f.gp.value};
      const totals={orders:0,gp:0};
      const reps=p.reps.map((r,i)=>{
        const orders=+f['orders'+i].value,gp=+f['gp'+i].value;
        totals.orders+=orders;totals.gp+=gp;
        form.querySelectorAll('[data-unit]')[i].value=orders?cash(gp/orders):'—';
        form.querySelectorAll('[data-share]')[i].value=goal.gp?(100*gp/goal.gp).toFixed(1)+'%':'—';
        return {orders,gp};
      });
      totals.unit=totals.orders?cash(totals.gp/totals.orders):'—';
      totals.share=goal.gp?(100*totals.gp/goal.gp).toFixed(1)+'%':'—';
      for(const [key,n] of Object.entries(totals))form.querySelector('[data-sum="'+key+'"]').value=key==='gp'?cash(n):n;
      const gap=(n,label)=>!n?'':(label==='GP'?cash(Math.abs(n)):Math.abs(n))+' '+label+(n>0?' unallocated':' over');
      $('[data-gap]').textContent=[gap(goal.orders-totals.orders,'orders'),gap(goal.gp-totals.gp,'GP')].filter(Boolean).join(' · ')||'Balanced';
      $('[data-position]').innerHTML=both?'Enter either estimated or actual cost.':
        (v.actual||cost!=null?'Actual':'Estimated')+' running cost <b>'+dollars(used)+'</b> · At target '+balance(goal.gp*100-used)+(totals.gp===goal.gp?'':' · Allocated '+balance(totals.gp*100-used));
      return {goal,reps,estimate,cost,both};
    }
    preview();
    form.oninput=()=>{dirty=true;$('[role=alert]').textContent='';preview()};
    form.onreset=e=>{e.preventDefault();if(!actualDirty){dirty=false;draw()}else alert('Finish the month-end entry first.')};
    form.onsubmit=e=>{
      e.preventDefault();
      const error=msg=>$('[role=alert]').textContent=msg;
      if(actualDirty)return error('Finish the month-end entry first.');
      const {goal,reps,estimate,cost,both}=preview(),reason=f.reason.value.trim();
      if([...form.querySelectorAll('.st-group input')].some(el=>el.value))return error('Apply or clear the group values first.');
      if(both||!reason)return error(both?'Choose one cost field.':'Enter a reason.');
      const changes=[],common={month,reason,once:f.scope.value==='once',at:new Date().toISOString()};
      const changed=(a,b)=>a.orders!==b.orders||a.gp!==b.gp;
      const costChanged=!v.actual&&((input?.estimate??null)!==estimate||(input?.cost??null)!==cost);
      if(changed(goal,p.goal)||costChanged)changes.push({...common,name:'Company',before:p.goal,company:goal,once:common.once||!changed(goal,p.goal),...(costChanged?{costInput:{estimate,cost}}:{})});
      reps.forEach((after,i)=>{
        const {name,orders,gp}=p.reps[i];
        if(changed(after,{orders,gp}))changes.push({...common,name,before:{orders,gp},after});
      });
      if(!changes.length)return error('No targets changed.');
      const next=changes.reduce((d,event)=>changePlan(base,d,event),data);
      const check=monthPlan(base,next,month);
      if(changed(check.goal,goal)||check.reps.some(r=>changed(r,reps[p.reps.findIndex(x=>x.name===r.name)])))return error('Allocation mismatch. Nothing was saved.');
      if(!confirm('Save '+period+(common.once?' only':' onwards')+'?\n'+changes.map(c=>c.name+' · '+(c.company||c.after).orders+' orders · '+cash((c.company||c.after).gp)).join('\n')+(costChanged?'\n'+period+' cost · '+dollars(cost??estimate??v.budget):'')))return;
      try{saved=savePlan(saved,next)}catch(err){return error(err.message)}
      data=next;dirty=false;draw();
    };
    const approve=$('[data-approve]');
    if(approve)approve.onclick=()=>{
      if(dirty||actualDirty)return alert('Save or cancel your changes before approval.');
      if(!confirm('Approve '+period+' locally?\n'+p.goal.orders+' orders · '+cash(p.goal.gp)+' GP\n'+p.reps.map(r=>r.name+' · '+r.orders+' orders · '+cash(r.gp)).join('\n')+'\nSales CRM publishing is not connected.'))return;
      try{
        const next=approveMonth(data,p,localDay());
        saved=savePlan(saved,next);data=next;draw();
      }catch(err){alert(err.message)}
    };
    if(localDay()>=opens)monthEnd(body,v,period);
  }
  function history(filter,match){
    const events=data.events.filter(e=>e.month===month&&filter(e)&&match(e.name)).reverse();
    const describe=v=>v?v.orders+' orders · '+cash(v.gp):'—';
    const rule=r=>r?esc(r.bracket||tiers[r.tier])+'<br>'+r.rates.map(pair).join(' · ')+'<br>'+r.cuts+' cuts · '+r.lag+' mo.':'—';
    return section('Change history','',events.length?table(['Saved','Setting','Previous','New','Reason'],events.map(e=>row([
      new Date(e.at).toLocaleDateString('en-AU'),esc(e.name),sales?describe(e.before):rule(e.oldRule),
      sales?describe(e.after||e.company)+(e.costInput?'<br>'+(e.costInput.cost!=null?'Actual '+dollars(e.costInput.cost):e.costInput.estimate!=null?'Estimate '+dollars(e.costInput.estimate):'Default cost'):''):rule(e.rule),
      esc(e.reason)+(e.once?' · This month':' · Ongoing')],'cm-log')).join('')):'<p>No changes</p>');
  }
  const searchField=()=>'<label>Search rep<input type="search" placeholder="Name" value="'+esc(query)+'"></label>';
  const matches=name=>name.toLowerCase().includes(query.trim().toLowerCase());
  function salesRegister(body,p,period,year,approval){
    const annual=new Map();
    for(let m=1;m<=12;m++){
      const plan=monthPlan(base,data,year+'-'+String(m).padStart(2,'0'));
      if(!approvedMonth(data,plan))continue;
      for(const r of plan.reps){
        const a=annual.get(r.name)||{orders:0,gp:0};
        a.orders+=r.orders;a.gp+=r.gp;annual.set(r.name,a);
      }
    }
    const approvals=(data.approvals||[]).filter(a=>a.plan.month===month).reverse();
    body.innerHTML='<div class="cm-controls">'+searchField()+'</div><div data-list></div>';
    function render(){
      const list=approval?p.reps.filter(r=>matches(r.name)):[];
      const sum=(key,yr)=>list.reduce((n,r)=>n+(yr?annual.get(r.name):r)[key],0);
      $('[data-list]').innerHTML=section('Approved targets · '+period,status(approval),
        approval?table(['Sales rep','Orders','Monthly GP','GP per order',year+' orders',year+' GP'],
        list.map(r=>row([esc(r.name),r.orders,cash(r.gp),cash(r.gp/r.orders),annual.get(r.name).orders,cash(annual.get(r.name).gp)])).join(''),
        list.length?row([query?'Filtered total':'Team total',sum('orders'),cash(sum('gp')),cash(sum('gp')/sum('orders')),sum('orders',true),cash(sum('gp',true))]):''):'<p>Awaiting approval</p>')+
        section('Approval history','',approvals.length?table(['Date','Status','Orders','GP target'],approvals.map(a=>row([dateLabel(a.day),a===approval?'Approved':'Superseded',a.plan.goal.orders,cash(a.plan.goal.gp)])).join('')):'<p>No approvals</p>')+
        history(e=>e.company||(!e.newRep&&e.after&&(!e.before||e.after.gp!==e.before.gp||e.after.orders!==e.before.orders)),matches);
    }
    $('input[type=search]').oninput=e=>{query=e.target.value;render()};render();
  }
  function commissionView(body,p,period,approval,register){
    body.innerHTML='<div class="cm-controls">'+searchField()+
      (register?select('Product','product',products.map((x,i)=>[i,x]),product)+
      '<label>Avg. payment per sale ($)<input type="number" name="average" min="0.01" step="0.01" placeholder="After rebates" value="'+esc(average)+'"></label>':
      select('Tier','tierFilter',[['','All tiers'],...tiers.map((t,i)=>[i,t])],''))+'</div><div data-list></div>';
    const avg=$('[name=average]'),tier=$('[name=tierFilter]');
    function render(){
      const list=p.reps.filter(r=>matches(r.name)&&(!tier?.value||r.tier===+tier.value));
      const dest=$('[data-list]');
      if(!register){
        dest.innerHTML='<div class="st-cards">'+cards(tiers.map((t,k)=>[t,list.filter(r=>r.tier===k).length]))+'</div>'+
        section('Commission rates · '+period,'<span>Below target / At target</span>',
        table(['Sales rep','Tier','PV','Battery','Combo','Cuts','Pay month'],list.map(r=>row([esc(r.name),badge(r.tier,r.bracket),...r.rates.map(pair),r.tier===3?'—':r.configuredCuts,r.tier===3?'—':namedMonth(month,r.lag)])).join('')));
        return;
      }
      const amount=avg.validity.valid?+average:0;
      const summed=k=>list.reduce((n,r)=>n+r[k],0);
      const totals=[0,1].map(i=>amount?dollars(list.reduce((n,r)=>n+estimates(r,product,amount)[i],0)):'—');
      dest.innerHTML=section(products[product]+' commissions · '+period,status(approval),approval?
        table(['Sales rep','Orders','Cuts','Eligible','Base','Higher','Base est.','Higher est.','Pay month'],
        list.map(r=>row([esc(r.name),r.orders,r.cuts,r.count,...r.rates[product].map(n=>n+'%'),...estimates(r,product,amount).map(n=>amount?dollars(n):'—'),r.tier===3?'—':namedMonth(month,r.lag)])).join(''),
        list.length?row([query?'Filtered total':'Team total',summed('orders'),summed('cuts'),summed('count'),'','',...totals,'']):''):'<p>Awaiting target approval</p>')+
        history(e=>e.rule,matches);
    }
    $('input[type=search]').oninput=e=>{query=e.target.value;render()};
    if(tier)tier.onchange=render;
    if(avg){
      avg.oninput=()=>{average=avg.value;render()};
      $('[name=product]').onchange=e=>{product=+e.target.value;render()};
    }
    render();
  }
  function monthEnd(body,v,period){
    const records=(data.results||[]).filter(r=>r.month===month).reverse();
    const history=records.length?table(['Saved','GP','Running cost','Result','Source'],records.map(r=>row([new Date(r.at).toLocaleDateString('en-AU'),dollars(r.gp),dollars(r.cost),balance(r.gp-r.cost),esc(r.source)])).join('')):'';
    const field=(title,key,min)=>`<label>${title}<input name="${key}" type="number" min="${min}" max="1000000000" step="0.01" required value="${v.actual?v.actual[key]/100:key==='cost'&&v.spent!=null?v.spent/100:''}"></label>`;
    body.insertAdjacentHTML('beforeend',section('Month-end actuals · '+period,'<span>This month only</span>',
      (localDay()<approvalDate(month)?'<p>Actuals can be recorded from '+approvalDate(month).split('-').reverse().join('/')+'.</p>':
      `<form data-close><div class="cm-fields">
        ${field('Actual GP ($)','gp',-1000000000)}${field('Full running cost incl. ATO ($)','cost',0)}
        <label>Source or correction reason<input name="source" required maxlength="180"></label>
        <button type="reset">Reset actuals</button><button>Save actuals</button></div></form>`)+history));
    const form=$('[data-close]');
    if(!form)return;
    form.oninput=()=>{actualDirty=true};
    form.onreset=()=>{actualDirty=false};
    form.onsubmit=e=>{
      e.preventDefault();
      if(dirty)return alert('Save or cancel target edits before recording actuals.');
      const f=form.elements,source=f.source.value.trim();
      if(!source)return alert('Enter the source for these totals.');
      const gp=Math.round(+f.gp.value*100),cost=Math.round(+f.cost.value*100);
      if(!confirm('Record '+period+' actuals?\\nGP '+dollars(gp)+' · Running cost '+dollars(cost)+' · Difference '+dollars(gp-cost)))return;
      const next={...data,results:[...(data.results||[]),{month,gp,cost,source,at:new Date().toISOString()}]};
      try{saved=savePlan(saved,next)}catch(err){return alert(err.message)}
      actualDirty=false;data=next;draw();
    };
  }
  function editor(p,body,tierOptions,period){

    const person=p.reps.find(r=>r.name===who)||(!who?p.reps[0]:null);
    who=person?.name||'+';
    const add=!person;
    const initial=person||{orders:0,gp:0,...defaults(0)};
    const number=(label,id,v,max,min=0,step=1)=>`<label>${label}<input type="number" name="${id}" value="${v}" min="${min}" max="${max}" step="${step}" required></label>`;
    const fields=rule=>products.map((name,i)=>`<div class="cm-rate"><b>${name}</b>${number('Base %','base'+i,rule.rates[i][0],100,0,0.01)}${number('Higher %','high'+i,rule.rates[i][1],100,0,0.01)}</div>`).join('');
    const opts=[...p.reps.map(r=>[r.name,r.name]),['+','+ Add rep']];
    const savedBrackets=new Map();
    for(const e of data.events)if(e.rule?.bracket)savedBrackets.set(e.rule.bracket,e.rule);
    const presets=[...savedBrackets.values()];
    const bracketOptions=[['tier','Use tier rates'],['custom','Custom bracket'],...presets.map((v,i)=>[String(i),v.bracket])];
    const hasCustom=initial.bracket||(JSON.stringify(initial.rates)!==JSON.stringify(defaults(initial.tier).rates));

    const duration=add?[['carry','From this month onwards']]:[['once','This month only'],['carry','From this month onwards']];
    body.innerHTML=section((add?'Add person':'Commission settings')+' · '+period,add?'':'<button type="button" data-add>Add person</button>',
      `<form><div class="cm-controls">
        ${select('Sales rep','who',opts,who)}
        ${select('Apply to','scope',duration,add?'carry':'once')}
      </div><div class="cm-fields">
        ${add?'<label>Full name<input name="rep" required maxlength="65" placeholder="Full name"></label>':''}
        ${select('Tier','tier',tierOptions,initial.tier)}

      </div>
      <div data-commission-fields>
        <div class="cm-fields">
          ${select('Commission bracket','bracket',bracketOptions,hasCustom?'custom':'tier')}
          ${number('Lowest sales excluded','cuts',initial.configuredCuts??initial.cuts,100000)}
          ${number('Payout delay (months)','lag',initial.lag,36)}
        </div>
        <div data-summary aria-live="polite"></div>
        <div data-custom hidden>
          <div class="cm-fields"><label>Bracket name<input name="customName" maxlength="50" placeholder="Name for reuse" value="${esc(initial.bracket||'')}"></label>
          ${select('Products','mode',[['all','Same rates for all'],['split','Separate product rates']],initial.rates.every(v=>pair(v)===pair(initial.rates[0]))?'all':'split')}</div>
          <div class="cm-rates">${fields(initial)}</div>
        </div>
      </div>
      <div class="cm-fields"><label>Reason for change<input name="reason" required maxlength="160" placeholder="What changed and why?"></label></div>
      <div class="pv-line"><span></span><div><button type="reset">Cancel</button> <button class="pv-primary">Review changes</button></div></div>
      <div role="alert"></div></form>`);
    const form=$('form'),el=form.elements;
    el.who.onchange=e=>{if(!go(()=>{who=e.target.value}))e.target.value=who};
    if(!add)$('[data-add]').onclick=()=>go(()=>{who='+'});
    function currentRates(){
      return products.map((_,i)=>{
        const j=el.mode.value==='all'?0:i;
        return [+el['base'+j].value,+el['high'+j].value];
      });
    }
    let manualCuts=person?ruleAt(data,who,month,initialRules(base)).cuts:initial.cuts;
    function syncCuts(){
      const auto=targetCuts(who,initial.orders,initialRules(base));
      el.cuts.readOnly=auto!==null;
      el.cuts.value=auto??manualCuts;
    }
    function sync(rule){
      const none=el.tier.value==='3',custom=el.bracket.value==='custom';
      if(rule){
        $('.cm-rates').innerHTML=fields(rule);
        el.mode.value=rule.rates.every(v=>pair(v)===pair(rule.rates[0]))?'all':'split';
        el.customName.value=rule.bracket||'';
      }
      $('[data-commission-fields]').hidden=none;
      $('[data-custom]').hidden=!custom;
      el.customName.required=custom&&!none;
      el.cuts.disabled=el.lag.disabled=none;
      if(none){el.cuts.value=0;el.lag.value=0}else syncCuts();
      const split=el.mode.value==='split';
      form.querySelectorAll('.cm-rate').forEach((card,i)=>{
        card.hidden=!split&&i>0;
        card.querySelector('b').textContent=split?products[i]:'PV, battery and combo';
        card.querySelectorAll('input').forEach(input=>input.disabled=none||!custom||card.hidden);
      });
      const rates=currentRates();
      $('[data-summary]').innerHTML=(split?rates:[rates[0]]).map(([low,high],i)=>
        '<div class="cm-auto"><b>'+(split?products[i]:'PV, battery and combo')+'</b><span>Below target <strong>'+low+'%</strong></span><span>At target <strong>'+high+'%</strong></span></div>').join('');
    }
    {
      sync();
      el.tier.onchange=()=>{
        const preset=defaults(+el.tier.value);
        el.bracket.value='tier';manualCuts=preset.cuts;el.lag.value=preset.lag;sync(preset);
      };
      el.bracket.onchange=()=>{
        const key=el.bracket.value;
        sync(key==='custom'?null:key==='tier'?defaults(+el.tier.value):presets[+key]);
      };
      el.mode.onchange=()=>sync();
    }
    form.oninput=e=>{
      if(e.target===el.who)return;
      dirty=true;$('[role=alert]').textContent='';
      if(e.target===el.cuts)manualCuts=el.cuts.value;

      if(e.target.closest('.cm-rate'))sync();
    };
    form.onreset=e=>{e.preventDefault();dirty=actualDirty=false;draw()};
    form.onsubmit=e=>{
      e.preventDefault();
      const error=msg=>$('[role=alert]').textContent=msg;
      if(actualDirty)return error('Save or cancel month-end entries before changing targets.');
      const name=add?el.rep.value.trim().replace(/\s+/g,' '):who;
      const key=name.toLowerCase();
      if(add&&(!name||['+','company','reginald','__proto__','constructor','prototype'].includes(key)||withChanges(base,data.edits).some(v=>v.groups.some(g=>g.names.some(n=>n.toLowerCase()===key)))))return error('Choose a unique full name for the new sales rep.');
      const {orders,gp}=initial,reason=el.reason.value.trim();
      if(!reason)return error('Enter a reason for this change.');
      const event={month,once:el.scope.value==='once',name,reason,at:new Date().toISOString(),before:add?null:{orders:initial.orders,gp:initial.gp}};
      let review=name+' · '+period+(event.once?' only':' onwards');
      {
        const rates=currentRates();
        const bracket=el.bracket.value==='tier'?'':el.customName.value.trim();
        if(el.bracket.value!=='tier'&&!bracket)return error('Enter a bracket name.');
        if(rates.some(([lo,hi])=>hi<lo))return error('Higher rates must equal or exceed base rates.');
        if(add){event.after={orders:0,gp:0};event.newRep=true}
        if(!add)event.oldRule={tier:person.tier,cuts:person.configuredCuts,lag:person.lag,rates:person.rates,bracket:person.bracket||''};
        event.rule={tier:+el.tier.value,cuts:+el.cuts.value,lag:+el.lag.value,rates,bracket};
        review+='\n'+tiers[event.rule.tier]+(bracket?' · '+bracket:'')+' · '+event.rule.cuts+' cuts · '+event.rule.lag+' months delay\n'+rates.map((v,i)=>products[i]+' '+pair(v)).join(' · ');
      }
      if(!add&&orders===initial.orders&&gp===initial.gp&&(JSON.stringify(event.oldRule)===JSON.stringify(event.rule)))return error('No settings changed.');
      const next=changePlan(base,data,event);
      review+='\n'+reason;
      if(!confirm(review+'\nConfirm save?'))return;
      try{saved=savePlan(saved,next)}catch(err){return error(err.message)}
      dirty=false;data=next;who=name;draw();
    };
  }
  draw();
 }catch(err){root.textContent='Could not load commission settings. Check the local Sales Targets register.';console.error(err)}
}
