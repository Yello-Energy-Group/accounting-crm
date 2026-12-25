import {calculatePV} from './pv-pricing.js';
import {inventoryChoices} from './pv-equipment.js';
import {batteryQuotes,residentialBatteries} from './battery-pricing.js';
import {storageRows} from './ci-view.js';

const money=n=>Number.isFinite(n)?n.toLocaleString('en-AU',{style:'currency',currency:'AUD',minimumFractionDigits:Number.isInteger(n)?0:2}):'Pending';
const unique=a=>[...new Set(a)].sort((a,b)=>a-b);
const cents=n=>Math.round(n*100)/100;
export function batteryTargets(rows){
  return unique(rows.map(({kwh})=>kwh<=55
    ? Math.max(20,Math.min(50,Math.round(kwh/5)*5))
    : Math.round(kwh/10)*10
  ).filter(target=>rows.some(r=>Math.abs(r.kwh-target)<=target*.15)));
}
export function nearest(rows,target,power,phase,includeOutside=false){
  const best=new Map();
  for(const r of rows){
    if(Math.abs(r.kw-power)>.101 || (phase && r.phase!==phase))continue;
    const gap=Math.abs(r.kwh-target);
    if(!includeOutside && gap>target*.15)continue;
    const old=best.get(r.range);
    if(!old||gap<old.gap||(gap===old.gap&&r.kwh<old.kwh))best.set(r.range,{...r,gap});
  }
  return [...best.values()].sort((a,b)=>a.quotes[1].price-b.quotes[1].price);
}
export function panelChange(s,p){
  const qty=Math.ceil(Math.round(s.actual*1000)/p.watts);
  return [qty,qty*p.watts/1000,cents(qty*p.price),cents(qty*p.price-s.panels)];
}
export function extraList(card){
  const result=new Map();
  let extras=false;
  for(const [name,...rates] of card){
    if(/^extra cost/i.test(name)){extras=true;continue}
    if(!name||!rates.some(Number.isFinite)||(!extras&&!/second day|cancellation|each additional/i.test(name)))continue;
    const amounts=unique(rates.filter(Number.isFinite));
    result.set(name,amounts.length===1?money(amounts[0]):money(amounts[0])+' – '+money(amounts.at(-1)));
  }
  return result;
}
export async function salesTools(root,warehouse,esc){
  try{
    if(location.origin!=='http://127.0.0.1:4173')throw Error();
    const response=await fetch('/local-accounts',{method:'POST',headers:{'X-Register':'accounts'},cache:'no-store'});
    if(!response.ok)throw Error();
    const data=await response.json(), p=data.pvPricing;
    const read=k=>JSON.parse(localStorage.getItem(k)||'{}');
    const pv=calculatePV(p,read('yeg.pv.rates.2027.v1'));
    const panels=inventoryChoices(p,warehouse).filter(x=>x.kind==='panel'&&x.watts>0);
    const packs=[],hybrids=new Map();
    const sources=residentialBatteries(p);
    for(const [id,b] of Object.entries(sources)){
      if(!b)continue;
      for(const r of batteryQuotes(b,read('yeg.'+id+'.jan-feb.2027.v1'))){
        const range=b.brand||'Pylontech Force-H3';
        packs.push({...r,range});
        const model=r.model||range+' '+r.kw+' kW';
        hybrids.set(model,{...r,model,range});
      }
    }
    const state={tab:location.hash==='#salestools/extras'?'2':location.hash==='#salestools/battery'?'1':'0',base:pv.find(x=>x.res&&x.bill===8)?.id||pv[0].id,market:'',phase:'',power:'',size:''};
    const key='yeg.customer.extras.2027.v1';
    const extras=data.customerExtras??Array.from(extraList(data.runningPlan.rateCard),([name,legacy])=>({category:'Other',name,legacy}));
    const select=(name,title,options)=>'<label>'+title+'<select data-pick="'+name+'">'+options.map(([v,t])=>'<option value="'+esc(v)+'" '+(String(v)===state[name]?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>';
    const table=(titles,rows)=>rows.length?'<div class="pv-scroll"><table class="pv-table pv-retail"><thead><tr>'+titles.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((v,i)=>i?'<td>'+esc(v)+'</td>':'<th>'+esc(v)+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p>No matching prices. Try another size or phase.</p>';
    const card=(title,note,body)=>'<section class="pv-card"><div class="pv-line"><h2>'+title+'</h2><span>'+note+'</span></div>'+body+'</section>';
    function upgrades(){
      const s=pv.find(x=>x.id===state.base),eq=s.equipment;
      const systems=pv.filter(x=>x.phase===s.phase&&x.res===s.res&&x.bill>s.bill);
      const options=[...hybrids.values()].filter(x=>x.phase===s.phase&&x.kw>=eq.inverter.rating).sort((a,b)=>a.kw-b.kw);
      return '<div class="qt-controls">'+select('base','Starting PV system',pv.map(x=>[x.id,(x.res?'Residential':'Commercial')+' · '+x.bill+' kW · '+x.phase+'P']))+
        '<div>Grid inverter<strong>'+esc(eq.inverter.model)+' · '+money(s.inverter)+'</strong></div><div>Current panels<strong>'+eq.count+' × '+esc(eq.panel.brand)+' '+eq.panel.watts+' W · '+money(s.panels)+'</strong></div></div>'+
        card('Grid to hybrid','Battery package inverter costs only · check design and labour before quoting',
          table(['Range','Hybrid inverter','Rating','Buy cost','Change vs grid'],options.map(x=>[x.range,x.model,x.kw+' kW',money(x.inverter),money(cents(x.inverter-s.inverter))])))+
        card('Panel upgrades','Maintains at least '+s.actual+' kW installed · panel costs only',
          table(['Panel','Model','Quantity','Installed','Buy cost','Change vs current'],panels.filter(x=>x.model!==eq.panel.model).map(x=>{
            const [qty,kw,total,diff]=panelChange(s,x);
            return [x.brand+' '+x.watts+' W',x.model,qty,kw+' kW',money(total),money(diff)];
          })))+
        card('Larger PV systems','Selling price difference for the same phase · includes the standard grid inverter',
          table(['New size','Full change','Rep change','Low change'],systems.map(x=>[x.bill+' kW',...x.quotes.map((q,i)=>money(q.price-s.quotes[i].price))])));
    }
    function compare(){
      const list=state.market==='ci'?[]:packs.map(x=>({...x,market:'Residential'}));
      if(state.market!=='home')for(const id of ['ci-cq7','ci-lynx','ci-kstar']){
        list.push(...storageRows(p.storage,id).map(x=>({...x,range:x.name,market:'C&I',phase:0})));
      }
      const power=x=>Math.abs(x.kw-Math.round(x.kw))<=.101?Math.round(x.kw):x.kw;
      const pool=list.filter(x=>!state.phase||x.phase===+state.phase);
      const powers=unique(pool.map(power));
      if(!powers.includes(+state.power))state.power='';
      const available=pool.filter(x=>!state.power||power(x)===+state.power);
      const sizes=batteryTargets(available);
      if(!sizes.includes(+state.size))state.size='';
      const matches=state.size?[]:available, outside=[];
      if(state.size){
        for(const kw of unique(available.map(power))){
          const group=available.filter(x=>power(x)===kw);
          for(const ph of unique(group.map(x=>x.phase))){
            for(const match of nearest(group.filter(x=>x.phase===ph),+state.size,kw,ph,true)){
              if(match.gap<=Number(state.size)*.15)matches.push(match);
              else if(match.market==='Residential')outside.push(match);
            }
          }
        }
      }
      matches.sort((a,b)=>power(a)-power(b)||a.phase-b.phase||(state.size?0:a.kwh-b.kwh)||a.quotes[1].price-b.quotes[1].price);
      const all=options=>[['','All'],...options];
      const prices=rows=>table(['Range','Inverter','Phase','Battery','Usable','Full','Rep','Low','Rep / kWh'],rows.map(x=>[x.range+(state.market?'':' · '+x.market)+(x.review?' · Review':''),x.kw+' kW',x.phase?x.phase+'P':'—',x.kwh+' kWh',Number.isFinite(x.usable)?x.usable+' kWh':'—',...x.quotes.map(q=>money(q.price)),money(cents(x.quotes[1].price/x.kwh))]));
      return '<div class="qt-controls">'+select('market','Battery range',all([['home','Residential'],['ci','C&I']]))+
        (state.market==='ci'?'':select('phase','Phase',all([[1,'Single phase'],[3,'Three phase']])))+
        select('power','Inverter class',all(powers.map(n=>[n,n+' kW'])))+select('size','Target capacity',all(sizes.map(n=>[n,n+' kWh'])))+'</div>'+
        card('Battery comparison',matches.length+' options · '+(state.size?'Closest within 15% per range, inverter class and phase':'Sorted by inverter class, phase and battery size'),
        prices(matches))+
        (outside.length?card('Other residential options','Closest per range outside ±15% of '+state.size+' kWh',prices(outside)):'')+
        '<p>January–February 2027 · Rep per kWh uses the listed battery size. Inverter classes group ratings within 0.1 kW. '+(state.market==='home'?'':'Check PRC assumptions and site eligibility before quoting.')+'</p>';
    }
    let category='',editing=null;
    const categories=['PV','Battery','Site','Electrician','Product'];
    function charges(){
      const saved=read(key),rows=extraRows(extras,saved);
      const groups=[...new Set([...categories,...rows.map(r=>r.category)])];
      const price=r=>r.unit==='% of OFP value'?r.price+'%':money(r.price);
      const unit=r=>r.unit==='% of OFP value'?'% of OFP value':r.unit||'Amount only';
      const date=(v,time=false)=>v?new Date(v).toLocaleString('en-AU',{timeZone:'Australia/Sydney',day:'2-digit',month:'short',year:'numeric',...(time?{hour:'2-digit',minute:'2-digit',second:'2-digit',timeZoneName:'short'}:{})}):'Unknown';
      const cost=r=>r.legacy??(r.cost==null?'Not given':money(r.cost));
      const options=(items,value)=>items.map(t=>'<option '+(t===value?'selected':'')+'>'+esc(t)+'</option>').join('');
      const current=rows.find(r=>r.name===editing);
      const units=[...new Set(['per item','flat','per panel','per tile','per metre','per night','per sheet','per day','% of OFP value',...rows.map(r=>r.unit).filter(Boolean)])];
      const form=editing===null?'':card(current?'Edit extra':'Add extra','',
        `<form class="qt-controls ex-form">
        <label>Category<select name="category">${options(groups,current?.category||category||'PV')}</select></label>
        <label>Extra charge<input name="service" required maxlength="120" value="${esc(editing)}" ${current?'readonly':''}></label>
        <label>Electrician cost ex GST ($)<input name="cost" type="number" step="0.01" min="0" max="999999" placeholder="Not given" value="${current?.cost??''}"></label>
        <label>Unit type<select name="unit"><option value="">Amount only</option>${options(units,current?.unit)}</select></label>
        <label><span data-price-label>Yello price ($)</span><input name="price" type="number" step="0.01" min="0" required value="${current?.price??''}"></label>
        <label>${current?'Reason for change':'Notes'}<input name="notes" maxlength="300" ${current?'required':''}></label>
        <div><button type="button" data-cancel>Cancel</button> <button class="pv-primary">Save extra</button></div></form>`);
      root.innerHTML+='<div class="pv-line ex-nav"><nav class="pv-tabs">'+['',...groups.filter(g=>rows.some(r=>r.category===g))].map(g=>'<button data-group="'+esc(g)+'" aria-pressed="'+(g===category)+'">'+esc(g||'All')+'</button>').join('')+'</nav><button class="pv-primary" data-add>Add extra</button></div>'+form+'<div data-items></div>';
      const $=q=>root.querySelector(q);
      const render=()=>{
        const filtered=rows.filter(r=>!category||r.category===category);
        $('[data-items]').innerHTML=groups.map(g=>{
          const items=filtered.filter(r=>r.category===g);
          if(!items.length)return '';
          return card(esc(g),items.length+(items.length===1?' extra':' extras'),
            '<div class="pv-scroll"><table class="pv-table ex-table"><thead><tr><th>Extra charge</th><th>Unit type</th><th>Electrician cost<br>(ex GST)</th><th>Yello price</th><th>Creation date</th><th>Last updated</th><th>Actions</th></tr></thead><tbody>'+
            items.map(r=>`<tr><th>${esc(r.name)}</th><td>${esc(unit(r))}</td><td>${esc(cost(r))}</td><td>${esc(price(r))}</td>
            <td>${date(r.createdAt)}</td><td>${date(r.updatedAt)}</td>
            <td><button data-log="${esc(r.name)}" aria-expanded="false" aria-label="Log for ${esc(r.name)}">Log</button>
            <button data-edit="${esc(r.name)}" aria-label="Edit ${esc(r.name)}">Edit</button></td></tr>
            <tr class="ex-history" hidden><td colspan="7"></td></tr>`).join('')+'</tbody></table></div>');
        }).join('')||'<p>No matching extras</p>';
        root.querySelectorAll('[data-log]').forEach(b=>b.onclick=()=>{
          const r=rows.find(item=>item.name===b.dataset.log),line=b.closest('tr').nextElementSibling;
          line.hidden=!line.hidden;
          b.setAttribute('aria-expanded',String(!line.hidden));
          if(line.hidden)return;
          const versions=extraHistory(r);
          line.cells[0].innerHTML='<strong>Price history · '+esc(r.name)+'</strong>'+
            '<table class="ex-versions"><thead><tr><th>Effective from</th><th>Until</th><th>Category</th><th>Unit type</th><th>Cost ex GST</th><th>Yello price</th><th>Notes</th></tr></thead><tbody>'+
            versions.map(v=>'<tr>'+[date(v.from,true),v.until?date(v.until,true):'Current',v.category,unit(v),cost(v),price(v),v.notes].map(val=>'<td>'+esc(val)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
        });
        root.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{editing=b.dataset.edit;draw();$('form').scrollIntoView({block:'nearest'})});
      };
      render();

      root.querySelectorAll('[data-group]').forEach(b=>b.onclick=()=>{category=b.dataset.group;editing=null;draw()});
      $('[data-add]').onclick=()=>{editing='';draw();$('[name=service]').focus()};
      if(editing===null)return;
      $('[data-cancel]').onclick=()=>{editing=null;draw()};
      const f=$('form').elements;
      f.unit.onchange=()=>{
        const pct=f.unit.value==='% of OFP value';
        f.price.max=pct?100:999999;
        $('[data-price-label]').textContent=pct?'OFP percentage (%)':'Yello price ($)';
      };
      f.unit.onchange();
      $('form').onsubmit=e=>{
        e.preventDefault();
        const name=f.service.value.trim(),entry={category:f.category.value,unit:f.unit.value,price:f.price.valueAsNumber,cost:f.cost.value===''?null:f.cost.valueAsNumber};
        if(!name||(!current&&rows.some(r=>r.name.toLowerCase()===name.toLowerCase())))return alert('Enter a unique extra charge.');
        const notes=f.notes.value.trim();
        if(current&&!notes)return alert('Enter a reason for the change.');
        if(current&&sameExtra(current,entry))return alert('No changes to save.');
        const describe=r=>r.category+' · '+cost(r)+' cost ex GST · '+price(r)+' '+unit(r);
        if(!confirm(name+'\\n'+(current?'Before: '+describe(current)+'\\n':'')+'New: '+describe(entry)+'\\n'+notes+'\\nSave in this browser?'))return;
        if(JSON.stringify(read(key))!==JSON.stringify(saved))return alert('Extras changed in another tab. Refresh before saving.');
        const next=extraRevision(current,entry,notes,new Date().toISOString());
        const records=Object.fromEntries(Object.entries(saved).filter(([k])=>k.toLowerCase()!==name.toLowerCase()));
        try{localStorage.setItem(key,JSON.stringify({...records,[name]:next}))}
        catch{return alert('Could not save. The existing price and log are unchanged.')}
        editing=null;category=entry.category;draw();
      };
    }
    function draw(){
      root.innerHTML='<nav class="pv-tabs" aria-label="Sales tools">'+['PV & inverter upgrades','Battery comparison','Extra charges'].map((t,i)=>'<button data-tab="'+i+'" aria-pressed="'+(i===+state.tab)+'">'+t+'</button>').join('')+'</nav>'+(state.tab==='2'?'':[upgrades,compare][state.tab]());
      if(state.tab==='2')charges();
      root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{editing=null;state.tab=b.dataset.tab;history.replaceState(null,'',['#salestools','#salestools/battery','#salestools/extras'][+state.tab]);draw()});
      root.querySelectorAll('[data-pick]').forEach(el=>el.onchange=()=>{
        if(el.dataset.pick==='market')state.phase=state.power=state.size='';
        state[el.dataset.pick]=el.value;draw();
      });
    }
    draw();
  }catch{root.textContent='Unable to load sales tools. Check the local pricing register and saved rates.'}
}
export function extraRows(base,saved){
  const rows=new Map(base.map(r=>[r.name.toLowerCase(),{...r}]));
  for(const [name,record] of Object.entries(saved)){
    const id=name.toLowerCase(),r=rows.get(id)||{category:'Other',name};
    rows.set(id,{...r,...record,name:r.name,...(!record.updatedAt?{updatedAt:null,notes:'Previously saved rate · date unknown'}:{}),...(Object.hasOwn(record,'cost')?{legacy:undefined}:{})});
  }
  return [...rows.values()];
}
function sameExtra(a,b){
  return a.category===b.category&&(a.cost??null)===(b.cost??null)&&a.price===b.price&&(a.unit||'')===(b.unit||'');
}
function version(r){
  return {category:r.category,unit:r.unit||'',cost:r.cost??null,legacy:r.legacy,price:r.price,
    from:r.updatedAt??null,notes:r.notes||(r.createdAt?'Imported into CRM':'Previous rate')};
}
export function extraHistory(r){
  return [version(r),...(r.history||[]).slice().reverse()];
}
export function extraRevision(current,entry,notes,at){
  if(current&&(!notes.trim()||sameExtra(current,entry)))throw Error('Provide a change and reason.');
  const history=current?[...(current.history||[]),{...version(current),until:at}]:[];
  return {...entry,createdAt:current?current.createdAt??null:at,updatedAt:at,notes:notes.trim()||'Created in CRM',history};
}
