import {estimate,batteryOutlook,sydneyToday} from './stc-domain.js';
const aud=cents=>cents==null?'—':(cents/100).toLocaleString('en-AU',{style:'currency',currency:'AUD'});
const sources='<a target="_blank" rel="noopener" href="https://www.rec-registry.gov.au/rec-registry/app/calculators/sgu-stc-calculator">REC Registry</a> · <a target="_blank" rel="noopener" href="https://cer.gov.au/document/postcode-zone-ratings-and-zones-solar-panel-systems">Postcode zones</a> · <a target="_blank" rel="noopener" href="https://cer.gov.au/schemes/renewable-energy-target/small-scale-renewable-energy-scheme/small-scale-renewable-energy-systems/solar-batteries/solar-battery-stc-calculator">CER battery proposals</a>';
const modes=[['both','PV + Battery'],['pv','Solar PV'],['battery','Battery Only']];
const pad=n=>String(n).padStart(2,'0');
const field=(name,title,hint)=>'<label>'+title+'<input name="'+name+'" placeholder="'+hint+'" '+(name==='postcode'?'type="text" maxlength="4" inputmode="numeric"':'type="number" inputmode="decimal" min="0" step="'+(name==='price'?'0.01':'0.001')+'"')+'></label>';
export function stcView(root){
 const today=sydneyToday(),year=Number(today.slice(0,4));
 const auDate=iso=>iso.split('-').reverse().join('/');
 const when=(name,title)=>'<div class="stc-date"><label>'+title+'<input data-au="'+name+'" placeholder="DD/MM/YYYY" maxlength="10" aria-label="'+title+' DD/MM/YYYY" value="'+auDate(today)+'"></label>'+
   '<input type="date" tabindex="-1" aria-label="'+title+' calendar" required name="'+name+'" value="'+today+'">'+
   '<button type="button" data-picker="'+name+'" aria-label="Choose '+title.toLowerCase()+'"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M7 2v6M17 2v6"/></svg></button></div>';
 let mode='both',sync=true;
 root.innerHTML=`
 <nav aria-label="System type">${modes.map(([key,title])=>'<button type="button" data-mode="'+key+'">'+title+'</button>').join('')}</nav>
 <form autocomplete="off" novalidate>
 <div class="stc-controls">
 <label>Current year · locked<select name="year" disabled><option>${year}</option></select></label>
 <label>Calculation year<select name="preview"><option value="">Current year (${year})</option>${[2026,2027,2028,2029,2030].filter(y=>y!==year).map(y=>'<option value="'+y+'">Preview '+y+'</option>').join('')}</select></label>
 ${field('price','Value per STC (AUD)','Enter your rate')}
 <button type="reset">Clear</button></div>
 <div class="stc-pair">
 <section data-pv><h2>Solar PV <span data-year></span></h2>${when('date','Installation date')}${field('postcode','Site postcode','4 digits')}${field('kw','Panel capacity (kW)','Total DC rating')}</section>
 <section data-bat><h2>Battery <span data-year></span></h2>${when('certified','Compliance certification date')}${field('nominal','Nominal capacity (kWh)','5 to 100')}${field('usable','Usable capacity (kWh)','Approved usable capacity')}</section>
 </div></form>
 <section class="stc-results" aria-live="polite" data-output></section>
 <aside><h2>Battery rebate changes <span>Proposed · 2027</span></h2>
 <div class="stc-changes"><p><strong>1 March</strong>Support on the portion above 14 through 28 kWh drops from 60% to 30%. The first 14 kWh stays at 100%, then capacity above 28 through 50 kWh receives 15%.</p>
 <p><strong>1 April</strong>The usable capacity limit falls to 25 kWh. The first 14 kWh stays at 100% and the next 11 kWh receives 30%. The factor drops to 5.0 and changes quarterly.</p></div>
 <div data-outlook></div>
 <small>Subject to regulations. <a href="https://www.dcceew.gov.au/energy/programs/cheaper-home-batteries" target="_blank" rel="noopener">Government announcement</a></small></aside>
 <details><summary>Calculation rules and checks</summary>
 <p>For new eligible solar systems up to 100 kW and first battery claims. Check site eligibility, prior claims, approved products and the installation address before quoting. The postcode determines the zone only.</p>
 <p>PV uses the full remaining deeming period. Battery support uses usable capacity and the certification date. Fractions are dropped separately for PV and battery after adding the battery tiers.</p>
 <p>Dollar estimates multiply whole certificates by your rate. No extra GST, fees or adjustments are applied. Check the rate against Excel and confirm the rules before use.</p></details>
 <footer>Cross-check with ${sources}</footer>`;

 const form=root.querySelector('form'),controls=form.elements,out=root.querySelector('[data-output]');
 const outlook=root.querySelector('[data-outlook]');
 function setYear(input,y){
   input.min=y+'-01-01';
   input.max=y+'-12-31';
   const [,month,day]=(input.value||today).split('-');
   const last=new Date(y,Number(month),0).getDate();
   input.value=y+'-'+month+'-'+pad(Math.min(last,Number(day)));
 }
 function render(reset=false,typing=null){
   const y=Number(controls.preview.value)||year;
   root.querySelectorAll('[data-mode]').forEach(btn=>btn.setAttribute('aria-pressed',String(mode===btn.dataset.mode)));
   root.querySelectorAll('[data-year]').forEach(el=>el.textContent=(y===year?'':'Preview · ')+y);
   root.querySelector('[data-pv]').hidden=mode==='battery';
   root.querySelector('[data-bat]').hidden=root.querySelector('aside').hidden=mode==='pv';
   if(reset||controls.date.min!==y+'-01-01'){
     setYear(controls.date,y);
     setYear(controls.certified,y);
   }
   const date=controls.date.value;
   if(sync&&mode==='both')controls.certified.value=date;
   const certified=controls.certified.value;
   for(const field of form.querySelectorAll('[data-au]')){
     const picker=controls[field.dataset.au];
     if(field!==typing)field.value=auDate(picker.value);
     field.setAttribute('aria-invalid',String(!picker.validity.valid));
   }
   const input={...Object.fromEntries(new FormData(form)),mode,date,certified};
   outlook.textContent='';
   if(mode!=='pv'&&input.nominal&&input.usable){
     try{
       const list=batteryOutlook(input.nominal,input.usable);
       const rate=/^\d{1,6}(\.\d{1,2})?$/.test(input.price)?Math.round(Number(input.price)*100):null;
       outlook.innerHTML='<strong>Battery only · '+Number(input.usable)+' usable kWh</strong><div class="stc-timeline">'+list.map(({period,count})=>'<div>'+period+'<b>'+count+' STCs</b>'+(rate===null?'':aud(rate*count))+'</div>').join('')+'</div>';
     }catch{/* The calculator explains invalid capacities below the inputs. */}
   }
   try{
     if((mode!=='battery'&&!controls.date.validity.valid)||(mode!=='pv'&&!controls.certified.validity.valid))
       throw Error('Choose a valid date in '+y+' or change the calculation year.');
     if(controls.price.validity.badInput)throw Error('Check the value per STC.');
     const {pv,storage,alternate,cents}=estimate(input);
     const value=n=>cents==null?'—':aud(n*cents);
     const total=(pv?.count||0)+(storage?.count||0);
     const formula=b=>'('+b.tiers.map(([size,p])=>size+' kWh × '+p+'%').join(' + ')+') × '+b.factor+(b.excluded?' · '+b.excluded+' kWh above cap':'');
     const row=(name,math,n)=>'<tr><td>'+name+'</td><td>'+math+'</td><td>'+n+'</td><td>'+value(n)+'</td></tr>';
     const delta=alternate?alternate.count-storage.count:0;
     out.innerHTML='<h2>Estimated certificates <span>'+y+' · Internal only</span></h2><div class="stc-scroll"><table><thead><tr><th>System</th><th>Calculation</th><th>STCs</th><th>Value (AUD)</th></tr></thead><tbody>'+
       row('Current rules',cents==null?'Rate pending':aud(cents)+' per STC',total)+
       (pv?row('Solar PV',Number(input.kw)+' kW × '+pv.rating+' (zone '+pv.zone+') × '+pv.years+' yr',pv.count):'')+
       (storage?row('Battery',formula(storage),storage.count):'')+
       (alternate?row('Proposed battery',formula(alternate),alternate.count)+row('Proposed total',delta+' STCs compared with current rules'+(cents==null?'':' · '+value(delta)),total+delta):'')+'</tbody></table></div>'+
       (cents==null?'<p>Enter a value per STC for dollar estimates.</p>':'');
   }catch(error){out.textContent=error.message}
 }
 root.querySelectorAll('[data-mode]').forEach(btn=>btn.onclick=()=>{mode=btn.dataset.mode;render()});
 form.onclick=e=>{
   const button=e.target.closest('[data-picker]');
   if(!button)return;
   const picker=controls[button.dataset.picker];
   if(picker.showPicker)picker.showPicker();
   else picker.click();
 };
 form.oninput=e=>{
   const field=e.target,key=field.dataset.au;
   if((key||field.name)==='certified')sync=false;
   if(key){
     const match=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(field.value);
     controls[key].value=match?match[3]+'-'+pad(match[2])+'-'+pad(match[1]):'';
   }
   render(false,key?field:null);
 };
 form.onchange=e=>{
   const key=e.target.dataset.au;
   if(key&&controls[key].value)e.target.value=auDate(controls[key].value);
 };
 form.onreset=()=>{sync=true;queueMicrotask(()=>render(true))};
 form.onsubmit=e=>{e.preventDefault();render()};
 render(true);
}
