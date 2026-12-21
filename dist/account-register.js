export const directClass='Expense · Direct cost / COGS';
export function accountNav(detail){
 const links=[['','Account register'],[encodeURIComponent(directClass),'Direct costs'],['contractors/direct','Contractors'],['warehouse','Warehouse'],['bank-fees','Bank Fees'],['gst','GST'],['guide','Account guide']];
 const active=detail.startsWith('contractors')?'contractors/direct':links.some(([id])=>id===detail)?detail:'';
 return '<nav class="stock-board-tabs coa-tabs" aria-label="Chart of Accounts">'+links.map(([id,name])=>'<a href="#accounts'+(id?'/'+id:'')+'" '+(id===active?'aria-current="page"':'')+'>'+name+'</a>').join('')+'</nav>';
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
const names={'DIRECT COST':'Direct Cost','CONTRACTOR':'Operating Contractors','WAREHOUSE EXPENSE':'Warehouse Expense'};
const label=name=>names[name]||(/^[A-Z &]+$/.test(name)&&name.length>5?name.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()):name);
export function registerList(rows,selected,esc){
 const tree=accountTree(rows);
 const classes=[...new Set(rows.map(r=>r[2]).filter(Boolean))];
 const count=rows.filter(r=>r[6]==='Entry').length;
 function show(query){
   const match=query.toLowerCase().trim();
   function render({row:r,children},depth=0,all=false){
     const [name,code,cls,description,examples,parent,type]=r;
     const group=type==='Group';
     const found=(all||!match||[name,code,parent].join(' ').toLowerCase().includes(match))&&(!selected||cls===selected||(!cls&&selected==='Revenue'&&type==='Receipt method'));
     const nested=children.map(n=>render(n,depth+1,!!match&&found)).join('');
     if(!found&&!nested)return '';
     const url=({'Electricians and Technicians':'contractors/direct','WAREHOUSE EXPENSE':'warehouse','BANK FEES':'bank-fees','Yello Contractors':'contractors/yello','Indirect Contractors':'contractors/indirect'})[name];
     const more=[['Classification',cls],['Parent',parent],['Description',description],['Bank examples',examples]].filter(([,v])=>v).map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v)+'</dd>').join('');
     const details=(url?'<a class="coa-jump" href="#accounts/'+url+'">Open '+esc(label(name))+' →</a>':'')+(more?'<dl>'+more+'</dl>':'');
     const info=group&&nested?'<details class="coa-info"><summary>Group details</summary>'+details+'</details>':details;
     const open=nested&&(match||selected&&(depth===0||name==='Electricians and Technicians'));
     return '<details class="coa-item '+(group?(depth?'coa-sub':'coa-head'):'coa-account')+'" '+(open?'open':'')+'><summary class="coa-row" style="--level:'+Math.min(depth,4)+'"><span>'+esc(code||'—')+'</span><strong>'+esc(group?label(name):name)+'</strong><span>'+esc(group?cls:parent||cls)+'</span><small>'+esc(group?children.length?'Group':'Empty group':type==='Entry'?'Account':type)+'</small></summary>'+nested+info+'</details>';
   }
   return tree.map(n=>render(n)).join('')||'<p class="panel-body">No matching accounts.</p>';
 }
 if(typeof document!=='undefined')queueMicrotask(()=>{
   const root=document.getElementById('coa-register');
   if(!root)return;
   const search=root.querySelector('input'),select=root.querySelector('select'),list=root.querySelector('[data-list]'),toggle=root.querySelector('button');
   search.oninput=()=>{list.innerHTML=show(search.value);toggle.textContent='Expand all'};
   select.onchange=()=>{location.hash='accounts'+(select.value?'/'+encodeURIComponent(select.value):'')};
   toggle.onclick=()=>{
     const expand=toggle.textContent==='Expand all';
     list.querySelectorAll('.coa-item').forEach(el=>{if(!expand||el.querySelector('.coa-item'))el.open=expand});
     toggle.textContent=expand?'Collapse all':'Expand all';
   };
 });
 return '<section class="panel" id="coa-register"><div class="coa-tools"><h2>Account register <small>'+count+' accounts</small></h2><input type="search" aria-label="Search accounts" placeholder="Search name or number"><select aria-label="Filter by classification"><option value="">All classifications</option>'+classes.map(c=>'<option '+(selected===c?'selected':'')+'>'+esc(c)+'</option>').join('')+'</select><button class="button secondary">Expand all</button></div><div class="coa-row coa-labels"><span>Number</span><span>Account head</span><span>Classification or parent</span><span>Type</span></div><div data-list>'+show('')+'</div></section>';
}
