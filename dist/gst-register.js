import {accountNo} from './account-numbers.js';
const key='accounting.crm.gst.v1';
const labels={pending:'Pending',included:'Included in price',extra:'Added on top',none:'No GST'};
const yesNo=v=>v==='included'?'Yes':v==='pending'?'Pending':'No';
export function gstDefault(row,history){
 const event=history.filter(e=>(e.account===row[0]||row[12]?.aliases?.includes(e.account)||row[9]&&e.account===row[9])&&(e.code===String(row[1])||
   (row[3]==='Roofer technician'&&Number(e.code)+1===Number(row[1])))).at(-1);
 if(!event&&row[8]&&row[7]==='No')return 'none';
 if(!event&&row[5]==='Operating Cost'&&row[7])return row[7]==='Yes'?'included':'none';
 if(!event&&row[5]==='WAREHOUSE EXPENSE'&&/^4(1[5-9]|2[1-3])$/.test(row[1])&&row[3]?.includes('Run Table'))return 'included';
 if(!event&&row[5]==='BANK FEES'&&row[3]?.includes('Run Table'))return 'included';
 if(!event&&['Direct Electrician Cost','Direct Electrician Extra Cost'].includes(row[5]))return 'extra';
 if(!event&&row[3]==='Shared electrician extras'&&row[1]==='253')return 'extra';
 if(!event&&history.some(e=>e.code===String(row[1])))return 'pending';
 if(event)return Object.hasOwn(labels,event.value)?event.value:'pending';
 return /^25[012]$/.test(row[1])&&row[5]==='Electricians and Technicians'&&row[3]==='Electrician'?'extra':'pending';
}
export function gstRegister(rows,esc,edit=false){
 const entries=rows.filter(r=>r[6]==='Entry');
 const original=localStorage.getItem(key);
 const history=JSON.parse(original||'[]');
 const values=entries.map(r=>gstDefault(r,history));
 let stage=0,selected,filter='all',search='';
 const button=(action,label)=>'<button class="button secondary" type="button" data-gst="'+action+'">'+label+'</button>';
 const link=edit?'<a href="#accounts/gst">Back to GST register</a>':'<a href="#running/editing/gst">Edit GST defaults →</a>';
 const table=()=>'<div class="wage-scroll"><table><thead><tr><th>Account no.</th><th>Account</th><th>Classification</th><th>GST inclusive?</th><th>GST treatment</th>'+(edit?'<th>Action</th>':'')+'</tr></thead><tbody>'+
 entries.map((r,i)=>{
   const v=values[i];
   if(filter!=='all'&&v!==filter&&!(filter==='no'&&yesNo(v)==='No'))return '';
   if(![r[0],accountNo(r[1]),r[2]].join(' ').toLowerCase().includes(search))return '';
   return '<tr><td>'+esc(accountNo(r[1]))+'</td><td>'+esc(r[0])+'</td><td>'+esc(r[5]?.startsWith('Direct ')?r[5]:r[2])+'</td><td>'+yesNo(v)+'</td><td>'+labels[v]+(r[5]==='BANK FEES'&&v==='included'?' · Verify statement':'')+'</td>'+(edit?'<td>'+button(i,'Edit')+'</td>':'')+'</tr>';
 }).join('')+'</tbody></table></div>';
 const counts=v=>values.filter(x=>yesNo(x)===v).length;
 const body='<section class="panel wage-panel" id="gst-register"><h2>GST · Account defaults</h2><p>Check the invoice before recording GST. Defaults do not change historical transactions or create GST credits.</p>'+
 '<p>'+link+'</p><div class="cost-fields"><label>Search accounts<input type="search" placeholder="Number or name"></label><label>GST inclusive?<select data-filter><option value="all">All ('+entries.length+')</option><option value="included">Yes ('+counts('Yes')+')</option><option value="no">No ('+counts('No')+')</option><option value="pending">Pending ('+counts('Pending')+')</option></select></label></div><div data-controls></div><p role="alert"></p><div data-results>'+table()+'</div></section>';
 queueMicrotask(()=>{
  const el=document.getElementById('gst-register');
  if(!el)return;
  const controls=el.querySelector('[data-controls]');
  const update=()=>{el.querySelector('[data-results]').innerHTML=table()};
  el.querySelector('input').oninput=e=>{search=e.target.value.trim().toLowerCase();update()};
  el.querySelector('[data-filter]').onchange=e=>{filter=e.target.value;update()};
  if(!edit)return;
  const cancel=button('cancel','Cancel');
  const title=()=>'<h3>'+esc(accountNo(entries[selected][1]))+' · '+esc(entries[selected][0])+'</h3>';
  let value;
  el.onclick=e=>{
   const a=e.target.closest('[data-gst]')?.dataset.gst;
   if(a===undefined)return;
   if(a==='cancel'){stage=0;controls.innerHTML='';return}
   if(/^\d+$/.test(a)){
    selected=Number(a);stage=1;
    controls.innerHTML=title()+button('unlock','Unlock editing')+cancel;
    controls.scrollIntoView({block:'center'});return;
   }
   if(stage===1&&a==='unlock'){
    stage=2;controls.innerHTML=title()+'<p>Change this default in this browser?</p>'+button('confirm','Confirm unlock')+cancel;return;
   }
   if(stage===2&&a==='confirm'){
    stage=3;controls.innerHTML=title()+'<p>GST inclusive?</p>'+button('included','Yes')+button('no','No')+button('pending','Reset to pending')+cancel;return;
   }
   if(stage===3&&a==='no'){
    stage=4;controls.innerHTML=title()+'<p>How is GST treated?</p>'+button('extra','Added on top')+button('none','No GST applies')+cancel;return;
   }
   if((stage===3&&['included','pending'].includes(a))||(stage===4&&['extra','none'].includes(a))){
    stage=5;value=a;controls.innerHTML=title()+'<p>'+labels[values[selected]]+' → '+labels[value]+'</p>'+button('save','Confirm save')+cancel;return;
   }
   if(stage===5&&a==='save'){
    try{
     if(localStorage.getItem(key)!==original)throw Error('GST settings changed. Refresh before saving.');
     const row=entries[selected];
     localStorage.setItem(key,JSON.stringify([...history,{code:String(row[1]),account:row[0],value,previous:values[selected],saved:new Date().toISOString()}]));
     location.hash='accounts/gst';
    }catch(error){el.querySelector('[role="alert"]').textContent=error.message}
   }
  };
 });
 return body;
}
