import {accountNo,accountNote} from './account-numbers.js';
import {families,familyOf} from './account-structure.js';
export const directClass='Expense · Direct cost / COGS';
export function accountNav(detail,overview=false){
 const links=[['','Account register'],[encodeURIComponent(directClass),'Direct costs'],['contractors/direct','Contractors'],['warehouse','Warehouse'],['bank-fees','Bank Fees'],['gst','GST'],['guide','Account guide']];
 const active=detail.startsWith('contractors')?'contractors/direct':links.some(([id])=>id===detail)?detail:'';
 return '<nav class="section-buttons" aria-label="Chart of Accounts">'+links.map(([id,name])=>'<a href="#accounts'+(id?'/'+id:'')+'" '+(!overview&&id===active?'aria-current="page"':'')+'>'+name+'</a>').join('')+'</nav>';
}
export function accountTree(rows){
 const roots=[],groups=new Map(),entries=new Map();
 for(const row of rows){
   const [name,code,,,,parent,type]=row;
   const node={row,children:[]};
   const owner=type==='Receipt method'?entries.get(parent):groups.get(parent)||entries.get(parent)||groups.get(parent?.split(' / ').at(-1));
   (owner?owner.children:roots).push(node);
   if(type==='Group')groups.set(name,node);
   if(type==='Entry'){entries.set(name,node);entries.set(code+' '+name,node)}
 }
 return roots;
}
const names={'Business Loans':'Non-current Liabilities · Business Loans','Loan Payback':'Current Liabilities · Loan Payback','DIRECT COST':'Direct Cost','CONTRACTOR':'Contractors · Operating and Professionals','WAREHOUSE EXPENSE':'Warehouse Expense'};
const label=name=>names[name]||(/^[A-Z &]+$/.test(name)&&name.length>5?name.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()):name);
export function registerList(rows,selected,esc,detail=''){
 const shortcut=detail==='receivables'?'010':detail==='payables'?'700':'';
 const active=shortcut?(shortcut==='010'?'assets':'liabilities'):detail;
 const sections=[...families,['other','Other','Review classification']].map(([id,name,hint])=>{
   const members=rows.filter(r=>familyOf(r)===id);
   return {id,name,hint,tree:accountTree(members),count:members.filter(r=>r[6]==='Entry').length};
 }).filter(s=>s.id!=='other'||s.tree.length);
 const current=sections.find(s=>s.id===active);
 const cards='<nav class="coa-families" aria-label="Account groups">'+sections.map(s=>
   '<a href="#accounts/'+s.id+'" '+(current===s?'aria-current="page"':'')+'><b>'+s.name+'</b><small>'+s.hint+'</small><strong>'+s.count+'</strong></a>').join('')+'</nav>';
 const quick='<nav class="coa-quick" aria-label="Account shortcuts"><a href="#accounts">All accounts</a>'+
   [['010','receivables'],['700','payables']].map(([code,id])=>{
      const row=rows.find(r=>r[1]===code&&r[6]==='Entry');
      return row?'<a href="#accounts/'+id+'" '+(shortcut===code?'aria-current="page"':'')+'>'+accountNo(code)+' · '+esc(row[0])+'</a>':'';
   }).join('')+'</nav>';
 const classes=[...new Set(rows.map(r=>r[2]).filter(Boolean))];
 const count=rows.filter(r=>r[6]==='Entry'&&(!current||current.id===familyOf(r))&&(!selected||r[2]===selected)&&(!shortcut||r[1]===shortcut)).length;
 function show(query){
   const match=query.toLowerCase().trim();
   function render({row:r,children},depth=0,all=false){
     const [name,code,cls,description,examples,parent,type]=r;
     const group=type==='Group',number=accountNo(code),owner=accountNote(parent);
     const found=(!shortcut||shortcut===code)&&(all||!match||(/^\d+$/.test(match)?number===match:match.startsWith('old ')?String(code)===match.slice(4):[name,number,owner,r[8],r[9]].join(' ').toLowerCase().includes(match)))&&(!selected||cls===selected||(!cls&&selected==='Revenue'&&type==='Receipt method'));
     const nested=children.slice().sort((a,b)=>(parseInt(accountNo(a.row[1]))||Infinity)-(parseInt(accountNo(b.row[1]))||Infinity)).map(n=>render(n,depth+1,!!match&&found&&!/^\d+$|^old /.test(match))).join('');
     if(!found&&!nested)return '';
     const url=({'Electricians and Technicians':'contractors/direct','WAREHOUSE EXPENSE':'warehouse','BANK FEES':'bank-fees','Operating Cost':'contractors/operating','Professionals':'contractors/professionals','Yello Contractors':'contractors/yello','Indirect Contractors':'contractors/indirect'})[name];
     const more=[['Previous number',code],['Previous name',r[9]],['Source',r[8]],['Classification',cls],['Parent',owner],['Description',accountNote(description)],['Bank examples',accountNote(examples)]].filter(([,v])=>v).map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v)+'</dd>').join('');
     const details=(url?'<a class="coa-jump" href="#accounts/'+url+'">Open '+esc(label(name))+' →</a>':'')+(more?'<dl>'+more+'</dl>':'');
     const info=group&&nested?'<details class="coa-info"><summary>Group details</summary>'+details+'</details>':details;
     const open=shortcut||nested&&(match||current&&depth===0||selected&&(depth===0||name==='Electricians and Technicians'));
     return '<details class="coa-item '+(group?(depth?'coa-sub':'coa-head'):'coa-account')+'" '+(open?'open':'')+'><summary class="coa-row" style="--level:'+Math.min(depth,4)+'"><span>'+esc(number||'—')+'</span><strong>'+esc(group?label(name):name)+'</strong><span>'+esc(group?cls:owner||cls)+'</span><small>'+esc(group?children.length?'Group':'Empty group':type==='Entry'?'Account':type)+'</small></summary>'+nested+info+'</details>';
   }
   return (current?[current]:sections).map(s=>{
     const body=s.tree.slice().sort((a,b)=>parseInt(accountNo(a.row[1]))-parseInt(accountNo(b.row[1]))).map(n=>render(n)).join('');
     return body?'<h3 class="coa-band">'+s.name+'</h3>'+body:'';
   }).join('')||'<p class="panel-body">No matching accounts.</p>';
 }
 if(typeof document!=='undefined')queueMicrotask(()=>{
   const root=document.getElementById('coa-register');
   if(!root)return;
   const search=root.querySelector('input'),select=root.querySelector('select'),list=root.querySelector('[data-list]'),toggle=root.querySelector('button');
   search.oninput=()=>{list.innerHTML=show(search.value);toggle.textContent='Expand all'};
   select.onchange=()=>{location.hash='accounts'+(select.value?'/'+encodeURIComponent(select.value):'')};
   if(shortcut)toggle.hidden=true;
   toggle.onclick=()=>{
     const expand=toggle.textContent==='Expand all';
     list.querySelectorAll('.coa-item').forEach(el=>{if(!expand||el.querySelector('.coa-item'))el.open=expand});
     toggle.textContent=expand?'Collapse all':'Expand all';
   };
 });
 return cards+quick+'<section class="panel" id="coa-register"><div class="coa-tools"><h2>Account register <small>'+count+(count===1?' account':' accounts')+'</small></h2><input type="search" aria-label="Search accounts" placeholder="Name, number or old 250"><select aria-label="Filter by classification"><option value="">All classifications</option>'+classes.map(c=>'<option '+(selected===c?'selected':'')+'>'+esc(c)+'</option>').join('')+'</select><button class="button secondary">Expand all</button></div><div class="coa-row coa-labels"><span>Number</span><span>Account head</span><span>Classification or parent</span><span>Type</span></div><div data-list>'+show('')+'</div></section>';
}
