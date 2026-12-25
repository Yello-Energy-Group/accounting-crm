import {commercialRows} from './commercial-combo.js';
import {calculatePV} from './pv-pricing.js';
import {batteryQuotes} from './battery-pricing.js';

export function comboRows(source,brand,battery,pvChanges={},batChanges={}){
  const solar=calculatePV(source,pvChanges).filter(s=>s.res&&s.phase===3);
  const banks=batteryQuotes({...battery,residentialGP:source.residentialGP??battery.residentialGP},batChanges);
  const rows=[];
  for(const [id,inv,sizes,options] of source.combos.rules){
    if(id!==brand)continue;
    const phase=id==='pylontech'&&inv===8?1:3;
    for(const kw of sizes)for(const [kwh,capacity] of options){
      const p=solar.filter(s=>s.bill===kw);
      const b=banks.filter(s=>s.phase===phase&&Math.round(s.kw)===inv&&Math.abs(s.kwh-capacity)<0.001);
      if(p.length!==1||b.length!==1)throw Error('Check the linked package.');
      const [pv]=p,[bat]=b;
      const cost=Math.round((pv.cost+bat.cost)*100)/100;
      const quotes=pv.quotes.map((q,t)=>{
        const price=q.price+bat.quotes[t].price;
        const fee=Math.round((q.fee+bat.quotes[t].fee)*100)/100;
        const gp=Math.round((price-cost-fee)*100)/100;
        return {price,fee,gp,margin:gp/price};
      });
      if(source.commission!==battery.commission||!quotes.every(q=>Number.isFinite(q.price)&&q.price>0&&Number.isFinite(q.margin)))throw Error('Check the source pricing.');
      const flags=[...pv.flags,...bat.flags];
      if(quotes.some(q=>q.margin<0.2))flags.push('GP below 20%');
      const dates=[source.combos.createdAt,bat.band?source.residentialGP?.updatedAt:batChanges.updatedAt?.[bat.id],pvChanges.updatedAt?.[pv.id],pvChanges.updatedAt?.[pv.parent]].filter(Number.isFinite);
      rows.push({inv,kw,kwh,cost,quotes,flags,updated:Math.max(...dates),breakEven:Math.ceil(cost/(100-source.commission)-1e-9)*100});
    }
  }
  if(!rows.length)throw Error('No linked packages.');
  return rows;
}

export function comboPage({root,tabs,source,battery,brand,title,work,money,formatDate,safe,pvChanges,commercial=false}){
  const changes=commercial?{}:JSON.parse(localStorage.getItem('yeg.'+brand+'.jan-feb.2027.v1')||'{}');
  const all=commercial?commercialRows(source,brand,pvChanges):comboRows(source,brand,battery,pvChanges,changes);
  const rows=work?all:all.filter(r=>!r.hold);
  const held=all.filter(r=>r.hold).length;
  if(!rows.length){root.innerHTML=tabs+'<p>Prices are on hold for review.</p>';return;}
  const key='yeg.combo.filters.'+brand+(commercial&&work?'.work':'');
  const filters=[['inv','Hybrid inverter','kW'],['kw','PV size','kW'],['kwh','Battery','kWh']];
  const state={};
  try{Object.assign(state,JSON.parse(sessionStorage.getItem(key)||'{}'))}catch{}
  const distinct=(list,k)=>[...new Set(list.map(r=>r[k]))].sort((a,b)=>a-b);
  const fmt=n=>money(n,2);
  function selling(list){
    return '<div class="pv-scroll"><table class="pv-table pv-retail combo-retail"><thead><tr>'+
      ['Inverter','PV','Battery','Full','Rep','Low','Creation Date','Last Updated'].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+
      list.map(r=>'<tr><th>'+r.inv+' kW</th><td>'+r.kw+' kW</td><td>'+r.kwh+' kWh</td>'+
      r.quotes.map(q=>'<td>'+money(q.price)+'</td>').join('')+'<td>'+formatDate(commercial?source.storage.createdAt:source.combos.createdAt)+'</td><td>'+formatDate(r.updated)+'</td></tr>').join('')+'</tbody></table></div>';
  }
  function workings(list){
    return distinct(list,'inv').map(inv=>{
      const pack=list.filter(r=>r.inv===inv);
      const headers=distinct(pack,'kwh');
      return '<div class="pv-scroll pv-work bat-grid combo-grid"><table class="pv-table"><thead><tr><th>'+inv+' kW hybrid</th>'+
        headers.map(h=>'<th>'+h+' kWh</th>').join('')+'</tr></thead><tbody>'+
        distinct(pack,'kw').map(kw=>{
          const bank=pack.filter(r=>r.kw===kw);
          const line=(label,fn,cls='')=>'<tr class="'+cls+'"><th>'+label+'</th>'+bank.map(r=>'<td>'+fn(r)+'</td>').join('')+'</tr>';
          const tiers=(label,fn,cls)=>['Full','Rep','Low'].map((name,i)=>line(name+label,r=>fn(r.quotes[i]),'pv-t'+i+' '+cls)).join('');
          return '<tr class="pv-band"><th colspan="'+(headers.length+1)+'">'+kw+' kW PV</th></tr>'+
            (commercial?line('Inverter model',r=>safe(r.model)):'')+line('Project cost',r=>fmt(r.cost))+tiers(' price',q=>money(q.price),'pv-price')+
            tiers(' GP',q=>fmt(q.gp),'')+tiers(' GP %',q=>(100*q.margin).toFixed(2)+'%','pv-margin')+
            line('Full commission ('+source.commission+'%)',r=>fmt(r.quotes[0].fee))+
            line('Break-even',r=>money(r.breakEven),'pv-price')+
            line('Validation',r=>r.flags.length?'<strong class="bat-warning">'+safe(r.flags.join(', '))+'</strong>':'Pass','pv-checks');
        }).join('')+'</tbody></table></div>';
    }).join('');
  }
  function draw(focus){
    let list=rows;
    const controls=filters.map(([k,label,unit])=>{
      const values=distinct(list,k);
      if(!values.includes(state[k]))delete state[k];
      if(state[k])list=list.filter(r=>r[k]===state[k]);
      return '<label>'+label+'<select data-combo="'+k+'"><option value="">All</option>'+values.map(n=>'<option value="'+n+'"'+(state[k]===n?' selected':'')+'>'+n+' '+unit+'</option>').join('')+'</select></label>';
    }).join('');
    sessionStorage.setItem(key,JSON.stringify(state));
    root.innerHTML='<div class="pv-line">'+tabs+'<div class="pv-dates"><span>Last updated <b>'+formatDate(Math.max(...rows.map(r=>r.updated)))+'</b></span><strong>1 Jan – 28 Feb 2027 · AUD</strong></div></div>'+
      '<section class="pv-card"><div class="pv-line"><h2>'+safe(title)+' · PV + battery</h2><span>'+list.length+' of '+rows.length+' combinations</span></div>'+
      '<div class="combo-select">'+controls+'<button type="button" data-combo-clear>Clear</button></div>'+
      (commercial?'<p>Confirm site demand, charging limits and rebate eligibility before quoting. Approval fees are separate.</p>'+
      (held?'<p class="bat-warning">'+held+' packages on hold for review. '+(work?'Check flagged prices before release.':'Excluded from sales prices.')+'</p>':''):'')+
      (work?'<p>Each tier adds the two selling prices. Costs include both standalone installations. '+(commercial?'Includes existing credits once. No extra PV rebate uplift.':'Edit rates under PV Only or Battery Only.')+'</p>'+workings(list):selling(list))+'</section>';
    root.querySelectorAll('[data-combo]').forEach(el=>el.onchange=()=>{state[el.dataset.combo]=Number(el.value);draw(el.dataset.combo)});
    root.querySelector('[data-combo-clear]').onclick=()=>{for(const [k] of filters)delete state[k];draw('inv')};
    if(focus)root.querySelector('[data-combo="'+focus+'"]').focus({preventScroll:true});
  }
  draw();
}
