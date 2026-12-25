import {batteryQuotes} from './battery-pricing.js';
import {openPVEditor} from './pv-editor.js';
import {tiers} from './pv-pricing.js';


const label=s=>s.name?s.name+' · '+s.kwh+' kWh':s.kw+' kW · '+s.phase+'P · '+s.kwh+' kWh';
export function batteryPage({root,source,work,tabs,kind,formatDate,money,safe}){
  const key='yeg.'+kind+'.jan-feb.2027.v1';
  const brand=safe(source.brand||'Pylontech Force-H3');
  let filter=sessionStorage.getItem(key+'.filter')||'';
  let saved=localStorage.getItem(key),changes=JSON.parse(saved||'{}');
  const revision=source.residentialGP?.updatedAt??0;
  const date=s=>formatDate(s.band?revision:changes.updatedAt?.[s.id]??source.createdAt);
  const head=rows=>rows[0].name?safe(rows[0].name):rows[0].kw+' kW · '+rows[0].phase+' phase';
  function selling(rows){
    return '<div class="pv-scroll"><table class="pv-table pv-retail"><thead><tr><th>Battery size</th><th>Full</th><th>Rep</th><th>Low</th><th>Creation Date</th><th>Last Updated</th></tr></thead><tbody>'+
      rows.map(s=>'<tr><th>'+s.kwh+' kWh</th>'+s.quotes.map(q=>'<td>'+money(q.price)+'</td>').join('')+'<td>'+formatDate(source.createdAt)+'</td><td>'+date(s)+'</td></tr>').join('')+'</tbody></table></div>';
  }
  function working(rows){
    const line=(name,show,style='')=>'<tr class="'+style+'"><th scope="row">'+name+'</th>'+rows.map(s=>'<td>'+show(s)+'</td>').join('')+'</tr>';
    const costs=(title,prop)=>line(title,s=>money(s[prop],2));
    const group=t=>'<tr class="pv-band"><th colspan="5">'+t+'</th></tr>';
    const tier=(name,prop,fmt=x=>money(x,2))=>tiers.map((t,i)=>line(t+' '+name,s=>fmt(s.quotes[i][prop]),'pv-t'+i+' pv-'+prop)).join('');
    return '<div class="pv-scroll bat-grid"><table class="pv-table"><thead><tr><th>Battery size</th>'+rows.map(s=>s.band?'<th>'+s.kwh+' kWh</th>':'<th><button data-pack="'+s.id+'" aria-label="Edit '+label(s)+' GP targets">'+s.kwh+' kWh &#9998;</button></th>').join('')+'</tr></thead><tbody>'+
      tier('price','price',x=>money(x))+line('Break-even',s=>money(s.breakEven),'pv-total')+
      line('GP category',s=>s.band?s.band+' kWh':'Per kWh')+tier('GP target','target',x=>money(x,2))+
      line('20% floor applied',s=>s.quotes.map((q,i)=>q.raised?tiers[i]:'').filter(Boolean).join(', ')||'—')+tier('GP','gp')+tier('GP %','margin',x=>(100*x).toFixed(2)+'%')+
      tier('GP / kWh','perKW')+tier('commission','fee')+
      group('Stock & installation')+line('Battery modules',s=>s.modules)+line('Battery cost per module',()=>money(source.modulePrice))+
      line('Buy per kW Cost',s=>money(s.batteries/s.kwh,2))+costs('Battery modules cost','batteries')+costs('Inverter','inverter')+
      costs('Total stock cost','stock')+costs('Electrician incl. extras','electrician')+
      line('Accessories included',()=>money(source.accessories))+line('Cable included · '+source.metres+' m',()=>money(source.metres*source.cableRate))+
      costs('Total direct cost','direct')+group('STC · 1 Jan – 28 Feb 2027')+line('Usable capacity',s=>s.usable.toFixed(2)+' kWh')+
      line('STC count',s=>s.count)+line('STC rate',()=>money(source.stcRate))+costs('Total STC credit','credit')+
      costs('Project cost','cost')+line('Cost per kWh',s=>money(s.cost/s.kwh,2))+
      line('Validation',s=>s.review?'Design review':'<span class="pv-pass">Pass</span>')+line('Last updated',date)+'</tbody></table></div>';
  }
  function render(){
    const rows=batteryQuotes(source,changes);
    const eligible=rows.filter(s=>work||!s.review);
    const group=s=>s.model||String(s.kw);
    const groups=[...new Set(eligible.map(group))].map(id=>eligible.filter(s=>group(s)===id));
    if(!groups.some(p=>group(p[0])===filter))filter='';
    const picker=groups.length>1?'<div class="pv-line"><h2>'+brand+'</h2><label>Inverter <select data-inverter><option value="">All inverters</option>'+groups.map(p=>'<option value="'+safe(group(p[0]))+'" '+(filter===group(p[0])?'selected':'')+'>'+head(p)+(p[0].model?' · '+safe(p[0].model):'')+'</option>').join('')+'</select></label></div>':'';
    const pending=work?(source.pending||[]).map(p=>'<p class="pv-card bat-warning">'+brand+' · '+safe(p.name)+' · '+safe(p.model)+' supplier price pending for '+p.sizes.map(v=>Number(v)+' kWh').join(', ')+'.</p>').join(''):'';
    root.innerHTML='<div class="pv-line">'+tabs+'<div class="pv-dates"><span>Pricelist approval date <b>'+ (changes.approved>=revision&&changes.approved?formatDate(changes.approved):'Pending')+'</b></span><span>Last updated <b>'+formatDate(Math.max(revision,source.createdAt,...Object.values(changes.updatedAt||{})))+'</b></span><strong>1 Jan – 28 Feb 2027 · AUD</strong>'+
      (work&&(!changes.approved||changes.approved<revision)?'<button data-bat-approve>Record approval</button>':'')+'</div></div>'+
      (work?'<div class="pv-line"><span>'+(revision?'Fixed GP by battery size through 50 kWh · Larger batteries retain their existing rates.':'Select a battery size to edit GP targets.')+'</span><span>Commission <b>'+source.commission+'%</b> · Minimum GP <b>'+source.floor+'%</b></span></div>':'')+
      picker+(work&&source.exclusions?'<p class="bat-warning">'+safe(source.exclusions)+'</p>':'')+pending+groups.filter(pack=>!filter||group(pack[0])===filter).map(pack=>'<section class="pv-card bat-card"><div class="pv-line"><h2>'+brand+' · '+head(pack)+'</h2>'+
        (work?'<span>'+safe(pack[0].model||('FH3X-'+pack[0].kw+'K-HY-'+pack[0].phase+'P'))+'</span>':'')+'</div>'+
        (pack[0].review?'<p class="bat-warning">Design review required · Excluded from the sales pricelist.</p>':'')+(work?working(pack):selling(pack))+'</section>').join('');
    const pickerField=root.querySelector('[data-inverter]');
    if(pickerField)pickerField.onchange=()=>{filter=pickerField.value;sessionStorage.setItem(key+'.filter',filter);render()};
    if(!work)return;
    function commit(next){
      if(localStorage.getItem(key)!==saved)throw Error();
      const value=JSON.stringify(next);
      localStorage.setItem(key,value);saved=value;changes=next;
      const scroll=[...root.querySelectorAll('.bat-grid')].map(x=>[x.scrollTop,x.scrollLeft]);
      render();
      root.querySelectorAll('.bat-grid').forEach((x,i)=>[x.scrollTop,x.scrollLeft]=scroll[i]);
    }
    const approve=root.querySelector('[data-bat-approve]');
    if(approve)approve.onclick=()=>{
      if(!confirm('Record approval for the listed '+brand+' sales prices only for 1 January to 28 February 2027?')||!confirm('Confirm approval in this browser?'))return;
      try{commit({...changes,approved:Date.now()})}catch{alert('Refresh to check the latest prices.')}
    };
    root.querySelectorAll('[data-pack]').forEach(b=>b.onclick=()=>openPVEditor({
      root,rows,selected:rows.find(s=>s.id===b.dataset.pack),source,changes,label,safe,money,battery:true,calculate:batteryQuotes,
      save(draft,changed){
        draft.updatedAt={...changes.updatedAt};
        for(const row of changed)draft.updatedAt[row.id]=Date.now();
        delete draft.approved;
        commit(draft);
      }
    }));
  }
  render();
}
