import {accountNo} from './account-numbers.js';
import {contractorCosts} from './contractor-costs.js';
import {loadBudget} from './cost-domain.js';
import {directGroups} from './contractor-accounts.js';
import {contractorPlan,roofBudget,electricianItem} from './contractor-domain.js';

const cash=n=>n.toLocaleString('en-AU',{style:'currency',currency:'AUD',minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2});
const grid=(heads,body)=>`<div class="wage-scroll"><table><thead><tr>${heads.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
const cells=values=>values.map(v=>`<td>${v}</td>`).join('');
export function rateView(source,esc){
 const p=contractorPlan(source);
 const {roofers,comparison}=source;
 const same=roofers.every(r=>r.daily===roofers[0].daily);
 const stats=[['Battery only',cash(p.battery)],['DC coupled',cash(p.dc)],['Average per job',cash(p.weighted)],['Roofer per day',same?cash(roofers[0].daily):'By technician']];
 const current=source.card.some(x=>x.ref==='T3');
 const rates=source.card.map(x=>{
   const item=electricianItem(x);
   return '<tr class="'+(item.standard?'rate-base':'rate-extra')+'">'+cells([(x.group?esc(x.group)+' · ':'')+esc(item.name),x.unit,item.standard?cash(item.rate):'—',item.standard?'—':cash(item.rate)])+'</tr>';
 }).join('');
 const extras=p.plannedExtras;
 const breakdown=[['Battery only',p.battery-extras,p.battery],['DC coupled',p.dc-extras,p.dc],['80/20 average',p.weighted-extras,p.weighted]]
   .map(([name,base,total])=>'<tr>'+cells([name,cash(base),cash(extras),cash(total)])+'</tr>').join('');
 const rows=p.weeks.map(w=>`<tr class="${w.jobs===comparison.jobs?'reference-week':''}">${cells([w.jobs,cash(w.dcCost),cash(w.batteryCost),cash(w.jobs*extras),cash(w.weekly),cash(w.monthly),cash(w.annual)])}</tr>`).join('');
 const roof=roofBudget(roofers);
 const old=comparison.rate*comparison.jobs;
 return `<div class="front-register"><div class="front-metrics">${stats.map(([k,v])=>`<div><span>${k}</span><strong>${v}</strong></div>`).join('')}</div></div>
 <section class="panel wage-panel">
 <h2>Electricians · Weekly direct costs ex GST</h2>
 <p>All electrician rates and estimates exclude GST. Add 10% once to the taxable invoice subtotal. <a href="#accounts/gst">GST settings by account →</a></p>
 <p>Seven battery modules per job (about 35 kWh). Battery labour costs ${cash(p.first)} + 4 × ${cash(p.extra)}. Both job types include <strong>${p.cableMetres} extra metres of AC cable × ${cash(p.cableRate)}/m = ${cash(p.cable)}</strong> beyond the first 5 m. DC-coupled jobs add one ${cash(p.connection)} connection.</p>
 ${grid(['Planned job','Standard charges','Extras','Total per job'],breakdown)}
 <p>${current?'The four additional modules are base charges. The only planned extra is 10 m of cable.':'Extras include four additional modules and 10 m of extra cable.'} For invoices, use the actual quantities once.</p>
 ${grid(['Jobs / week','DC coupled · 80%','Battery only · 20%','Of which extras','Weekly total','Monthly average','Annual total'],rows)}
 <p><strong>Electrician extras · 1201–1203</strong> at ${comparison.jobs} jobs per week · ${cash(extras*comparison.jobs)} weekly · ${cash(extras*comparison.jobs*52/12)} monthly · ${cash(extras*comparison.jobs*52)} annually. Already included in job totals.</p>
 <p>At ${comparison.jobs} jobs per week, the rate card gives <strong>${cash(p.baseline.weekly)}</strong>. The workbook budget is ${cash(old)}. That is ${cash(Math.abs(p.difference))} ${p.difference>0?'above':p.difference<0?'below':'different from'} budget per week if the workbook amount also excludes GST.</p>
 <p>Planning averages use the exact 80/20 mix and 52 weeks per year. No scenario changes the budget. Roofer labour and any further extras are separate.</p>
 <details class="prior-years"><summary>Electrician rates ex GST · ${current?'Run Table':esc(source.electricDate)} · ${source.card.filter(x=>electricianItem(x).standard).length} base rates · ${source.card.filter(x=>!electricianItem(x).standard).length} extras</summary>
 ${grid(['Description','Units','Flat / base ex GST','Extras ex GST'],rates)}</details>
 </section>
 <section class="panel wage-panel">
 <h2>Roofer technicians · Running cost budget</h2>
 <p>Rates effective ${esc(source.roofDate)}. ${roof.count} technicians × ${roof.days} days = ${roof.count*roof.days} technician-days per week. Rates exclude GST.</p>
 ${grid(['Technicians','Days / week','Team per day','Weekly total','Monthly average','Annual total'],
 '<tr class="reference-week">'+cells([roof.count,roof.days,cash(roof.daily),cash(roof.weekly),cash(roof.monthly),cash(roof.annual)])+'</tr>')}
 <p>Budgeted for 52 weeks. This is variable labour. Only days worked are paid. No work means $0.</p></section>`;
}
export function directContractors(accounts,esc){
 const groups=directGroups(accounts);
 if(groups.some(g=>g.entries.length)){
   if(groups.some(g=>g.entries.length!==3)||[0,2].some(i=>groups[i].entries.some((r,j)=>r[0]!==groups[i+1].entries[j][0])))throw Error('Review the contractor base and extras account pairs.');
   return '<section class="panel wage-panel"><h2>Direct Contractors</h2><p>Use one supplier invoice. Select the same person under the cost head for base work and the extra cost head for extras. Record GST once.</p>'+
    '<div class="direct-heads">'+groups.map(({head,entries})=>'<div><h3>'+esc(head)+'</h3>'+grid(['Account','Contractor'],entries.map(row=>'<tr>'+cells([esc(accountNo(row[1])),esc(row[0])])+'</tr>').join(''))+'</div>').join('')+'</div></section>';
 }
 const entries=accounts.filter(row=>row[5]==='Electricians and Technicians'&&row[6]==='Entry'&&/^25[0-6]$/.test(row[1]))
   .sort((a,b)=>Number(a[1])-Number(b[1]));
 if(entries.length!==(entries.some(r=>r[3]==='Shared electrician extras')?7:6)||entries.some((row,i)=>Number(row[1])!==250+i))throw Error('Review the direct contractor accounts in the Chart of Accounts.');
 return `<section class="panel wage-panel"><h2>Direct Contractors</h2>
 <p>Chart of Accounts · Direct Cost / Electricians and Technicians</p>
 ${grid(['Account number','Contractor','Role'],entries.map(row=>'<tr>'+cells([esc(row[1]),esc(row[0]),esc(row[3]==='Electrician'?'Electrician · Base charges':row[3])])+'</tr>').join(''))}
 <p><a href="#accounts">Open Chart of Accounts →</a></p></section>`;
}
const folders=[['direct','Direct Cost'],['operating','Operating Cost'],['professionals','Professionals']];
const alias=id=>({yello:'operating',indirect:'professionals'})[id]||id;
function buttons(folder,chart){
 return '<nav class="contractor-folders" aria-label="Contractor categories">'+folders.map(([id,label])=>{
   const href=chart?'#accounts/contractors/'+id:'#running/contractors'+(id==='direct'?'':'/'+id);
   return '<a href="'+href+'" '+(folder===id?'aria-current="page"':'')+'>'+label+'</a>';
 }).join('')+'</nav>';
}
export function contractorFolder(id,accounts,esc){
 if(id==='direct')return directContractors(accounts,esc);
 const folder=alias(id),title=folders.find(([key])=>key===folder)[1];
 const old=folder==='operating'?'Yello Contractors':'Indirect Contractors';
 const rows=accounts.filter(r=>[title,old].includes(r[5])&&['Entry','Reserved'].includes(r[6])).sort((a,b)=>Number(accountNo(a[1]))-Number(accountNo(b[1])));
 const body=rows.map(r=>'<tr>'+cells([esc(r[5]===old?r[1]:accountNo(r[1])),esc(r[0]),esc(r[3]||'—'),r[6]==='Reserved'?'Awaiting name':folder==='professionals'?'Service category':'Active'])+'</tr>').join('');
 return '<section class="panel wage-panel"><h2>Contractors · '+title+'</h2>'+
   (body?grid(['Account number',folder==='operating'?'Contractor':'Service','Description','Status'],body):'<p>No contractors assigned yet.</p>')+
   '<p><a href="#running/contractors/'+folder+'">View budget →</a></p></section>';
}
export function chartContractors(detail,accounts,esc){
 const folder=alias(detail.split('/')[1]||'direct');
 return '<div class="wage-board contractor-board">'+buttons(folder,true)+contractorFolder(folder,accounts,esc)+'</div>';
}
export function contractors(esc,folder='direct'){
 const root=document.createElement('div');
 root.className='wage-board contractor-board';
 root.textContent='Loading contractor rates…';
 queueMicrotask(async()=>{
   document.getElementById('contractor-mount')?.replaceWith(root);
   try{
     if(folder!=='direct'){
       root.innerHTML=contractorCosts(await loadBudget(),folder==='operating'?'Operating Cost':'Professionals',esc);
       return;
     }
     const source=await loadRates();
     root.innerHTML=rateView(source,esc);

   }catch(e){root.textContent=e.message}
 });
 return buttons(folder,false)+'<div id="contractor-mount"></div>';
}
export async function loadRates(){
     if(location.origin!=='http://127.0.0.1:4173')throw Error('Open the local preview to see the private rate card.');
     const response=await fetch('/local-contractors',{method:'POST',headers:{'X-Register':'contractors'},cache:'no-store'});
     if(!response.ok)throw Error('Private contractor rates unavailable. Check the local preview setup.');
     return response.json();
}

export function electricianNotes(source,esc){
 const p=contractorPlan(source), w=p.baseline;
 const section=(title,items)=>'<section><h4>'+title+'</h4><ul>'+items.map(item=>'<li>'+item+'</li>').join('')+'</ul></section>';
 const variance=p.difference===0?'equal to':cash(Math.abs(p.difference))+(p.difference>0?' above':' below');
 return section('Electrician cost per job',[
   'Allow seven battery modules (about 35 kWh) per job.',
   'First three modules '+cash(p.first)+' + four more at '+cash(p.extra)+' each = '+cash(p.first+4*p.extra)+'.',
   'Every job includes '+p.cableMetres+' extra metres of AC cable beyond the first 5 m. '+p.cableMetres+' m × '+cash(p.cableRate)+'/m = '+cash(p.cable)+'.',
   '<strong>Battery only</strong> = '+cash(p.first+4*p.extra)+' + '+cash(p.cable)+' = '+cash(p.battery)+'.',
   '<strong>DC coupled</strong> (solar PV + battery) adds the PV connection and certificate (CCEW) rate. '+cash(p.battery)+' + '+cash(p.connection)+' = '+cash(p.dc)+'.'
 ])+section('Standard charges and extras',[
   'Use 1101–1103 for the individual electrician’s base charges and 1201–1203 for the same electrician’s extras. Use 1301–1303 for technician base charges and 1401–1403 for their extras. Keep the supplier, invoice and job reference on each line. Include each charge once.',
   'Run Table uses pink for flat or base rates and yellow for extras. Add new extras as separate rate lines. Only include them in the budget when agreed.',
   'Additional batteries above three are base charges. A second day and a cancellation are also base items when applicable.',
   'The average job includes '+cash(4*p.extra)+' for additional batteries in the base and '+cash(p.cable)+' for additional cable in extras. Record actual quantities once.'
 ])+section('GST',['Rates for accounts 1101–1103 and 1201–1203 are ex GST. Add 10% once at the bottom of the invoice on taxable charges. The planning average is '+cash(p.weighted)+' ex GST + '+cash(Math.round(p.weighted*10)/100)+' GST = '+cash((Math.round(p.weighted*100)+Math.round(p.weighted*10))/100)+' including GST.'])+section('Weekly budget',[
   '80% × '+cash(p.dc)+' + 20% × '+cash(p.battery)+' = <strong>'+cash(p.weighted)+' per job</strong>. Use the exact mix without rounding job counts.',
   'For 6–15 jobs per week, multiply total jobs across all electricians by the average cost once. Keep roofers and other rate card extras separate.',
   'Example at '+w.jobs+' jobs × '+cash(p.weighted)+' = <strong>'+cash(w.weekly)+' per week</strong>. This is '+variance+' the workbook budget of '+cash(source.comparison.rate*w.jobs)+' ('+cash(source.comparison.rate)+' per job), assuming the same GST basis.',
   'Weekly × 52 = '+cash(w.annual)+' per year. Annual ÷ 12 = '+cash(w.monthly)+' per month on average.'
 ]);
}
export function mountElectricianNotes(esc){
 queueMicrotask(async()=>{
   const target=document.getElementById('electrician-notes');
   if(!target)return;
   try{target.innerHTML=electricianNotes(await loadRates(),esc)}
   catch(e){target.textContent=e.message}
 });
}
