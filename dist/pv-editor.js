import {calculatePV,tiers} from './pv-pricing.js';
import {inventoryChoices,equipmentChanged,sameModel,originalEquipment} from './pv-equipment.js';

export function openPVEditor({root,rows,selected,source,changes,warehouse,label,safe,money,save,battery=false,calculate=calculatePV}){
  const dialog=document.createElement('dialog');
  dialog.className='pv-editor';
  dialog.setAttribute('aria-labelledby','pv-title');
  const find=id=>rows.find(s=>s.id===id);
  let owner=selected;
  while(owner.parent)owner=find(owner.parent);
  const original=source.systems.find(s=>s.id===selected.id);
  const eq=selected.equipment;
  const inventory=eq?inventoryChoices(source,warehouse):[];
  const fields={panel:'Panel brand & model',inverter:'Inverter brand & model',kit:'Racking brand & mounting kit',rail:'Racking rails'};
  const lists={};
  const describe=p=>[p.brand,p.series,p.size,p.model,money(p.price,2)].filter(Boolean).join(' · ');
  function field(k){
    const current=eq[k];
    const options=inventory.filter(p=>p.kind===k && (k!=='inverter'||(p.phase===selected.phase&&p.rating===current.rating)));
    lists[k]=[current,...options.filter(p=>!sameModel(p,current)||p.price!==current.price)];
    const match=options.find(p=>sameModel(p,current));
    return '<label>'+fields[k]+'<select data-item="'+k+'">'+lists[k].map((p,i)=>
      '<option value="'+i+'">'+safe(describe(p))+' · '+(!i?'Current':p.origin)+'</option>').join('')+'</select></label>'+
      (!match?'<small>Current item unavailable in inventory. Verify before ordering.</small>':
       match.price!==current.price?'<small>Updated unit cost available · '+money(match.price,2)+' · Select the new price to apply it.</small>':'');
  }
  dialog.innerHTML='<header><strong id="pv-title">Edit '+label(selected)+' · '+(battery?safe(source.brand||'Pylontech'):selected.res?'Residential PV':'Commercial PV')+'</strong><button aria-label="Close" data-close>×</button></header>'+
    '<main><div data-inputs><nav><button data-page="pricing">Pricing</button><button data-page="equipment">Equipment</button></nav>'+
    '<section data-tab="pricing">'+(owner!==selected?'<p>Rates come from '+label(owner)+'. Editing them changes that size and its linked quotes. Equipment changes apply to '+label(selected)+' only.</p>':'')+
    '<div class="pv-fields">'+tiers.map((t,i)=>'<label>'+t+(battery?' GP $/kWh':' $/kW')+'<input type="number" required step="0.01" min="0.01" value="'+owner.quotes[i].rate+'"></label>').join('')+'</div>'+
    '<p>'+source.commission+'% commission · '+source.floor+'% minimum GP · Quotes rounded to $100'+(battery?' upwards':'')+'</p></section>'+
    '<section data-tab="equipment">'+(eq?Object.keys(fields).map(field).join('')+
    '<p>Unit costs from the inventory snapshot or matching CRM records. Inverters match the original rating and phase. Check design and roof type before approval.</p>':'Inventory unavailable.')+'</section></div>'+
    '<div data-preview aria-live="polite"></div><div role="alert"></div></main>'+
    '<footer><button data-close>Cancel</button><button data-back hidden>Back</button><button data-action>Review changes</button></footer>';
  if(battery)dialog.querySelector('nav').hidden=true;
  root.append(dialog);
  const get=q=>dialog.querySelector(q);
  const all=q=>[...dialog.querySelectorAll(q)];
  const action=get('[data-action]'),back=get('[data-back]'),output=get('[data-preview]');
  const close=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  all('[data-close]').forEach(b=>b.onclick=close);
  for(const b of all('[data-page]'))b.onclick=()=>{
    all('[data-page]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
    all('[data-tab]').forEach(x=>x.hidden=x.dataset.tab!==b.dataset.page);
  };
  get('[data-page]').click();
  let reviewing=false,commit;
  function preview(){
    get('[role=alert]').textContent='';
    action.disabled=true;
    output.innerHTML='';
    try{
      const rates=all('input').map(input=>{
        if(!input.validity.valid)throw Error('Enter positive rates with up to two decimal places.');
        return input.valueAsNumber;
      });
      const draft={...changes,[owner.id]:rates};
      const notes=[];
      if(eq){
        const next={...eq};
        for(const el of all('[data-item]')){
          const k=el.dataset.item;
          next[k]=lists[k][el.value];
          if(el.value!=='0')notes.push(fields[k]+' · '+safe(describe(eq[k]))+' → '+safe(describe(next[k])));
        }
        if(next.panel.watts!==eq.panel.watts){
          const initial=originalEquipment(source,original);
          next.count=next.panel.watts===initial.panel.watts?initial.count:Math.ceil(original.actual*1000/next.panel.watts-1e-8);
        }
        if(equipmentChanged(eq,next))draft.equipment={...changes.equipment,[selected.id]:next};
      }
      const future=calculate(source,draft).filter(x=>x.res===selected.res);
      const changed=future.filter(x=>{
        const before=find(x.id);
        return x.quotes.some((q,i)=>q.price!==before.quotes[i].price||q.rate!==before.quotes[i].rate)||
          (eq&&equipmentChanged(x.equipment,before.equipment));
      });
      const s=future.find(x=>x.id===selected.id);
      const diff=(a,b,d=0)=>(a===b?'':money(a,d)+' → ')+money(b,d);
      const summary=x=>{
        const old=find(x.id);
        return '<h4>'+label(x)+' · Stock '+diff(old.stock,x.stock,2)+' · Break-even '+diff(old.breakEven,x.breakEven)+'</h4>'+
          '<table><thead><tr><th>Tier</th><th>Price</th><th>Commission</th><th>GP</th><th>GP %</th></tr></thead><tbody>'+
          x.quotes.map((q,i)=>'<tr><td>'+tiers[i]+'</td><td>'+diff(old.quotes[i].price,q.price)+'</td><td>'+money(q.fee,2)+'</td><td>'+diff(old.quotes[i].gp,q.gp,2)+'</td><td>'+(100*q.margin).toFixed(2)+'%</td></tr>').join('')+
          '</tbody></table>'+(x.flags.length?'<small>'+safe(x.flags.join(' · '))+'</small>':'');
      };
      output.innerHTML=(reviewing?'<strong>Review changes · Approval will return to Pending</strong><p>'+label(owner)+(battery?' · GP targets per kWh':' · Full / Rep / Low per kW')+' · '+rates.map(r=>money(r,2)).join(' / ')+'</p>'+notes.map(t=>'<p>'+t+'</p>').join(''):'')+
        (eq?'<p>'+s.equipment.count+' panels · '+s.actual+' kW installed · '+s.rails+' rails · '+s.kits+' kits · Racking '+money(s.rack,2)+'</p>':'')+
        summary(s)+changed.filter(x=>x!==s).map(summary).join('');
      action.disabled=!changed.length;
      commit=()=>save(draft,changed);
    }catch(err){get('[role=alert]').textContent=err.message}
  }
  function review(value){
    reviewing=value;
    get('[data-inputs]').hidden=value;
    back.hidden=!value;
    action.textContent=value?'Confirm save':'Review changes';
    preview();
    get('main').scrollTop=0;
  }
  back.onclick=()=>review(false);
  action.onclick=()=>{
    if(!reviewing)return review(true);
    try{commit()}catch{get('[role=alert]').textContent='Could not save. Refresh and check the latest prices.'}
  };
  dialog.oninput=preview;
  preview();
  dialog.showModal();
}
