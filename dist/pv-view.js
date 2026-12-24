import {storagePage} from './ci-view.js';
import {comboPage} from './combo-view.js';
import {batteryPage} from './battery-view.js';
import {openPVEditor} from './pv-editor.js';
import {calculatePV, tiers} from './pv-pricing.js';

const money = (n,digits=0) => n.toLocaleString('en-AU',{style:'currency',currency:'AUD',minimumFractionDigits:digits,maximumFractionDigits:digits});
const percent = n => (100*n).toFixed(2)+'%';
const systemSize = s => s.res ? s.bill : s.kw;
const label = s => systemSize(s)+' kW'+(s.res?' · '+s.phase+'P':'');
const safe = str => String(str).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key = 'yeg.pv.rates.2027.v1';

const pvDate = new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'short',year:'numeric',timeZone:'Australia/Sydney'});
function formatDate(value){
  return Number.isFinite(value) ? pvDate.format(new Date(value)) : 'Unknown';
}
function updatedDate(s,created,changes,baseline){
  return changes.updatedAt?.[s.id] ??
    (s.quotes.some((q,i)=>q.rate!==baseline.get(s.id).quotes[i].rate) ? null : created);
}
function pricingBanner(rows,source,changes,baseline,work){
  const dates=rows.map(s=>updatedDate(s,source.createdAt,changes,baseline));
  const latest=dates.every(Number.isFinite)?Math.max(...dates):null;
  const approval=changes.approvals?.[rows[0].res?'residential':'commercial'];
  const approved=Number.isFinite(approval)&&Number.isFinite(latest)&&approval>=latest;
  return '<div class="pv-dates"><span>Pricelist approval date <b>'+ (approved?formatDate(approval):'Pending')+
    '</b></span><span>Last updated <b>'+formatDate(latest)+'</b></span><strong>'+source.year+' · AUD</strong>'+
    (work&&!approved?'<button type="button" data-pv-approve>Record approval</button>':'')+'</div>';
}
function retail(rows,created,changes,baseline){
  return '<div class="pv-scroll"><table class="pv-table pv-retail"><thead><tr><th>System size</th><th>Phase</th>'+
    tiers.map(t=>'<th>'+t+'</th>').join('')+'<th>Creation Date</th><th>Last Updated</th></tr></thead><tbody>'+
    rows.map(s=>'<tr><th>'+systemSize(s)+' kW</th><td>'+s.phase+' phase</td>'+
      s.quotes.map(q=>'<td>'+money(q.price)+'</td>').join('')+
      '<td>'+formatDate(created)+'</td><td>'+formatDate(updatedDate(s,created,changes,baseline))+'</td></tr>').join('')+'</tbody></table></div>';
}
function working(rows,source){
  const line=(title,show,style='')=>'<tr class="'+style+'"><th scope="row">'+title+'</th>'+rows.map(s=>'<td>'+show(s)+'</td>').join('')+'</tr>';
  const byTier=(title,prop,fmt)=>tiers.map((tier,i)=>line(tier+' '+title,s=>fmt(s.quotes[i][prop]),'pv-t'+i+' pv-'+prop)).join('');
  const cost=(name,prop)=>line(name,s=>money(s[prop],2));
  const group=(name,id)=>'<tr class="pv-band" data-section="'+id+'"><th>'+name+'</th><td colspan="'+rows.length+'"></td></tr>';
  const pen='<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4"/></svg>';
  const header=s=>{
    const caption='Edit '+label(s)+' rates and equipment';
    return '<th scope="col"><button title="'+caption+'" aria-label="'+caption+'" data-rate="'+s.id+'">'+label(s)+pen+'</button></th>';
  };
  const alerts=rows.filter(s=>s.flags.length);
  return '<div class="pv-tools"><div class="pv-jumps" aria-label="Jump to rows">'+
    [['prices','Prices'],['rates','Rates & commission'],['costs','Direct costs'],['stock','Stock & labour']].map(([id,t])=>'<button data-jump="'+id+'">'+t+'</button>').join('')+
    '</div><div class="pv-sizes">'+(alerts.length?'<button class="pv-alerts" data-alerts>'+alerts.length+' to review</button>':'')+
    '<button data-move="-1" aria-label="Previous sizes">‹</button><button data-move="1" aria-label="Next sizes">›</button></div></div>'+
    '<div class="pv-scroll pv-work" tabindex="0" aria-label="PV sizes and pricing"><table class="pv-table"><thead><tr><th scope="col">System size</th>'+
    rows.map(header).join('')+'</tr></thead><tbody>'+
    line('Validation',s=>s.flags.length?'<span class="pv-flag">'+s.flags.join(' · ')+'</span>':'<span class="pv-pass">Pass</span>','pv-checks')+
    byTier('price','price',x=>money(x))+
    group('Gross profit','profit')+byTier('GP','gp',x=>money(x,2))+byTier('GP %','margin',percent)+
    line('Break-even',s=>money(s.breakEven),'pv-total')+
    group('Rates & commission','rates')+line('Cost / installed kW',s=>money(s.cost/s.actual,2))+
    byTier('rate / kW','rate',x=>money(x,2))+byTier('GP / installed kW','perKW',x=>money(x,2))+
    byTier('commission','fee',x=>money(x,2))+
    group('Direct costs','costs')+cost('Stock','stock')+cost('Materials','material')+cost('Electrician','electrical')+cost('Technicians','tech')+
    (rows[0].res?'':cost('Scissor lift','lift')+cost('Grid application','grid'))+
    line('Total direct cost',s=>money(s.direct,2),'pv-total')+
    line('STC count',s=>s.count)+line('STC rate',()=>money(source.stcRate))+cost('STC credit','credit')+
    group('Stock & labour','stock')+
    (source.equipment?line('Panel brand',s=>safe(s.equipment.panel.brand))+line('Inverter brand',s=>safe(s.equipment.inverter.brand))+line('Racking brand',s=>safe(s.equipment.kit.brand)):'')+
    cost('Panels','panels')+cost('Inverter','inverter')+cost('Racking','rack')+
    line('Technician days',s=>s.techDays)+line('Electrician days',s=>s.elecDays)+
    line('Pricing kW',s=>s.bill)+line('Installed kW',s=>s.actual)+
    '</tbody></table></div>';
}
function bindPricingTools(root,scroller){
  const buttons=root.querySelectorAll('[data-move]');
  const head=scroller.querySelector('thead');
  const left=head.querySelector('th');
  const flags=[...scroller.querySelectorAll('.pv-flag')];
  let current=0;
  const refresh=()=>{
    buttons[0].disabled=scroller.scrollLeft<1;
    buttons[1].disabled=scroller.scrollLeft+scroller.clientWidth>=scroller.scrollWidth-1;
  };
  scroller.onscroll=refresh;
  refresh();
  buttons.forEach(btn=>btn.onclick=()=>{
    const width=head.rows[0].cells[1].offsetWidth;
    const count=Math.max(1,Math.floor((scroller.clientWidth-left.offsetWidth)/width));
    scroller.scrollLeft+=Number(btn.dataset.move)*width*count;
  });
  const review=root.querySelector('[data-alerts]');
  if(review)review.onclick=()=>{
    const cell=flags[current++%flags.length].parentElement;
    scroller.scrollTop=0;
    scroller.scrollLeft=cell.offsetLeft-left.offsetWidth;
    scroller.querySelectorAll('.pv-focus').forEach(el=>el.classList.remove('pv-focus'));
    cell.classList.add('pv-focus');
  };
  root.querySelectorAll('[data-jump]').forEach(btn=>btn.onclick=()=>{
    const row=scroller.querySelector('[data-section="'+btn.dataset.jump+'"]');
    scroller.scrollTop=row?row.offsetTop-head.offsetHeight:0;
  });
}
export async function mountPV(root,work,warehouse){
  try{
    if(location.origin!=='http://127.0.0.1:4173') throw Error();
    const response=await fetch('/local-accounts',{method:'POST',headers:{'X-Register':'accounts'},cache:'no-store'});
    if(!response.ok)throw Error();
    const source=(await response.json()).pvPricing;
    root.classList.toggle('pv-working',work);
    if(!source?.systems?.length)throw Error();
    const baseline=new Map(calculatePV(source).map(s=>[s.id,s]));
    let saved=localStorage.getItem(key), changes=JSON.parse(saved||'{}');
    const batteries={pylontech:source.pylontech,...source.foxess,goodwe:source.goodwe,sigenergy:source.sigenergy};
    const sections=[
      ['pv','PV Only',[['commercial','Commercial PV'],['residential','Residential PV']]],
      ['battery','Battery Only',[
        ['pylontech','Pylontech'],['eq4800','FoxESS EQ4800'],['cq7','FoxESS CQ7'],
        ['powercube','FoxESS Power Cube'],['goodwe','GoodWe ESA'],['sigenergy','Sigenergy']
      ].filter(([id])=>batteries[id])],
      ['combos','Combo - Residential',[['combo-pylontech','Pylontech'],['combo-eq4800','FoxESS EQ4800'],['combo-cq7','FoxESS CQ7'],['combo-powercube','FoxESS Cube'],['combo-goodwe','GoodWe ESA'],['combo-sigenergy','Sigen']]],
      ['commercial-combos','Combo - Commercial',[['business-cq7','FoxESS CQ7'],['business-lynx','GoodWe Lynx C'],['business-kstar','KSTAR']]],
      ['ci','C&I',[['ci-cq7','FoxESS CQ7'],['ci-lynx','GoodWe Lynx C'],['ci-kstar','KSTAR']]]
    ];
    const options=sections.flatMap(([, ,items])=>items);
    const storage='yeg.pv.category';
    const previous=section=>section[2].find(([id])=>id===sessionStorage.getItem(storage+'.'+section[0]))?.[0]||section[2][0]?.[0];
    let kind=sessionStorage.getItem(storage);
    if(kind==='combo-biz')kind='combo-pylontech';
    let section=sections.find(([, ,items])=>items.some(([id])=>id===kind))||sections[0];
    if(!section[2].some(([id])=>id===kind))kind=previous(section);
    function render(){
      const battery=batteries[kind];
      const res=kind==='residential';
      const [group,heading,items]=section;
      const tabs='<div class="price-nav"><nav class="price-groups" aria-label="Pricing categories">'+
        sections.map(([id,title])=>'<button type="button" data-price-group="'+id+'" aria-pressed="'+(id===group)+'">'+safe(title)+'</button>').join('')+
        '</nav><nav class="pv-tabs" aria-label="'+safe(heading)+' types">'+items.map(item=>
          '<button type="button" data-kind="'+options.indexOf(item)+'" aria-pressed="'+(kind===item[0])+'">'+safe(item[1])+'</button>').join('')+'</nav></div>';
      root.onclick=event=>{
        const b=event.target.closest('[data-price-group],[data-kind]');
        if(!b)return;
        if(b.dataset.priceGroup){
          section=sections.find(([id])=>id===b.dataset.priceGroup);
          kind=previous(section);
        }else kind=options[Number(b.dataset.kind)][0];
        sessionStorage.setItem(storage,kind||'');
        if(kind)sessionStorage.setItem(storage+'.'+section[0],kind);
        render();
        root.querySelector(b.dataset.priceGroup?'[data-price-group][aria-pressed=true]':'[data-kind][aria-pressed=true]')?.focus({preventScroll:true});
      };
      if(group==='commercial-combos' && kind){
        try{
          comboPage({root,tabs,work,source,brand:kind.replace('business-','ci-'),commercial:true,title:items.find(([id])=>id===kind)[1],
            money,formatDate,safe,pvChanges:JSON.parse(localStorage.getItem(key)||'{}')});
        }catch{
          root.innerHTML=tabs+'<p>Check commercial PV and C&amp;I battery pricing.</p>';
        }
        return;
      }
      if(group==='combos' && kind){
        const brand=kind.slice(6);
        try{
          comboPage({root,tabs,work,source,brand,battery:batteries[brand],title:items.find(([id])=>id===kind)[1],
            money,formatDate,safe,pvChanges:JSON.parse(localStorage.getItem(key)||'{}')});
        }catch{
          root.innerHTML=tabs+'<p>Check the linked PV and battery prices for this range.</p>';
        }
        return;
      }
      if(group==='ci' && source.storage && kind){
        try{
          storagePage({root,tabs,source:source.storage,kind,title:items.find(([id])=>id===kind)[1],work,money,safe,formatDate});
        }catch{
          root.innerHTML=tabs+'<p>Check the C&amp;I battery pricing register.</p>';
        }
        return;
      }
      if(group==='ci'||!kind){
        const type=items.find(([id])=>id===kind)?.[1]||'';
        const title=group==='ci'?type+' · Commercial & industrial storage':heading;
        root.innerHTML='<div class="pv-line">'+tabs+'</div><section class="pv-card price-empty"><h2>'+safe(title)+'</h2><p>'+
          (work?'Pricing pending workbook checks. No calculations have been imported for this range.':'Pricing pending. No selling prices are available for this range.')+'</p></section>';
        return;
      }
      if(battery){
        try{batteryPage({root,source:battery,kind,work,tabs,formatDate,money,safe})}
        catch{root.innerHTML=tabs+'<p>Check the battery price register and saved rates.</p>'}
        return;
      }
      const rows=calculatePV(source,changes).filter(s=>s.res===res);
      const title=(res?'Residential':'Commercial')+' PV';
      root.innerHTML='<div class="pv-line">'+tabs+pricingBanner(rows,source,changes,baseline,work)+'</div>'+
        '<section class="pv-card"><div class="pv-line"><h2>'+title+(work?'':' prices')+'</h2>'+
        (work?'<div class="pv-terms"><span>Commission <b>'+source.commission+'%</b></span><span>Minimum GP <b>'+source.floor+'%</b></span></div>':'<span>Full / Rep / Low</span>')+
        '</div><div data-pv-edit></div>'+(work?working(rows,source):retail(rows,source.createdAt,changes,baseline))+'</section>'+
        (work?'<details class="pv-help"><summary>Pricing rules and checks</summary><p>PV - 27 snapshot · Changes apply to both boards in this browser only. Quotes round to the nearest $100. Break-even excludes overheads.</p>'+
          (res?'<p>Linked prices use the inverter difference for three-phase or the size upgrade from 10 to 13 kW. Check days for 30 and 35 kW. GP target flags the preferred profit on smaller packages.</p>':
          '<p>Confirm STC eligibility above 100 kW. '+safe(source.quoteNote)+'</p>')+'</details>':'');

      if(!work)return;
      const editor=root.querySelector('[data-pv-edit]');
      const approve=root.querySelector('[data-pv-approve]');
      if(approve)approve.onclick=()=>{
        const category=res?'residential':'commercial';
        const warnings=rows.filter(s=>s.flags.length).length;
        if(!confirm('Record approval of the '+source.year+' '+title+' pricelist today in this browser? '+warnings+' systems have review flags. This will not clear those flags.'))return;
        if(!confirm('Confirm approval for '+title+' only? Changing rates or equipment will return this pricelist to Pending.'))return;
        try{
          if(localStorage.getItem(key)!==saved)throw Error();
          const next={...changes,approvals:{...changes.approvals,[category]:Date.now()}};
          const value=JSON.stringify(next);
          localStorage.setItem(key,value);
          changes=next;saved=value;render();
        }catch{editor.textContent='Approval could not be recorded. Refresh and check the latest rates.'}
      };
      const scroller=root.querySelector('.pv-work');
      bindPricingTools(root,scroller);
      root.querySelectorAll('[data-rate]').forEach(b=>b.onclick=()=>openPVEditor({
        root,rows,selected:rows.find(s=>s.id===b.dataset.rate),source,changes,warehouse,label,safe,money,
        save(draft,changed){
          if(localStorage.getItem(key)!==saved)throw Error();
          const now=Date.now();
          draft.updatedAt={...changes.updatedAt};
          for(const row of changed)draft.updatedAt[row.id]=now;
          draft.approvals={...changes.approvals};
          delete draft.approvals[res?'residential':'commercial'];
          const value=JSON.stringify(draft);
          localStorage.setItem(key,value);saved=value;changes=draft;
          const {scrollLeft,scrollTop}=scroller;
          render();
          Object.assign(root.querySelector('.pv-work'),{scrollLeft,scrollTop});
        }
      }));
    }
    render();
  }catch{root.textContent='PV pricing unavailable. Check the private PV - 27 register and saved rates.'}
}
