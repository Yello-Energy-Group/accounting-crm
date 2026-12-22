import {accountNo} from './account-numbers.js';
import {accountClass,families,familyOf} from './account-structure.js';
import {gstDefault} from './gst-register.js';

export const directClass='Expense · Direct cost / COGS';
const operatingClass='Expense · Operating';
const heads={
 direct:[
  ['electricians','Electrician Contractors','Direct Electrician Cost'],
  ['technicians','Technician Contractors','Direct Technician Cost'],
  ['extras','Extras','Direct Electrician Extra Cost','Direct Technician Extra Cost'],
  ['warehouse','Warehouse','WAREHOUSE EXPENSE'],['wages','Wages','Employees / Wages'],
  ['stock','Suppliers & Stock','DIRECT COST','201 Suppliers'],['equipment-hire','Equipment Hire','Equipment Hire'],['cables','Cables','Cables (reserved range)'],['material','Material','Material (reserved range)']
 ],
 operating:[
  ['operating-contractors','Operating Contractors','Operating Cost','Yello Contractors'],
  ['professionals','Professionals','Professionals','Indirect Contractors'],
  ['commissions','Commissions','Rep Commissions'],['bank-fees','Bank Fees','BANK FEES'],
  ['insurance','Insurance','INSURANCE'],['marketing','Marketing','MARKETING'],
  ['software','Software','SOFTWARE'],['travel','Fuel & Travel','FUEL AND TRAVEL'],
  ['staff-amenities','Staff Amenities','STAFF AMENITIES'],
  ['training-and-courses','Training and Courses','TRAINING COURSE'],
  ['office-supplies','Office Supplies','OFFICE SUPPLIES'],['government','ASIC Fees','Taxation']
 ]
};
const previous={
 'warehouse':'direct/warehouse','bank-fees':'operating/bank-fees',
 'contractors':'direct/electricians','contractors/direct':'direct/electricians',
 'contractors/operating':'operating/operating-contractors','contractors/yello':'operating/operating-contractors',
 'contractors/indirect':'operating/professionals','contractors/professionals':'operating/professionals',
 [encodeURIComponent(directClass)]:'direct',[encodeURIComponent(operatingClass)]:'operating'
};
export const accountPath=detail=>Object.hasOwn(previous,detail)?previous[detail]:detail;
export function expenseGroup(r){
 if(familyOf(r)!=='expenses'||r[6]!=='Entry')return '';
 return r[2]===directClass?'direct':r[2]===operatingClass?'operating':'other-expenses';
}
const treatments={included:'Included',extra:'Added on top',none:'No GST',pending:'Pending'};
export function expenseDirectory(detail,rows,esc,metadata=[],history=[]){
 const [view,sub='all']=accountPath(detail).split('/');
 const all=rows.filter(r=>expenseGroup(r)===view);
 const options=heads[view]||[];
 const match=r=>options.find(h=>h.slice(2).includes(r[5]));
 const byClass=sub==='account-class';
 const active=options.find(h=>h[0]===sub);
 const selected=all.filter(r=>!active||match(r)===active).sort((a,b)=>Number(accountNo(a[1]))-Number(accountNo(b[1])));
 const names={direct:'Direct Cost',operating:'Operating Cost','other-expenses':'Superannuation & other expenses'};
 const tabs=options.length?'<nav class="cost-heads" aria-label="Expense heads">'+[['all','All heads'],['account-class','Account Class'],...options].map(([id,name])=>
   '<a href="#accounts/'+view+'/'+id+'" '+(id===(byClass?'account-class':active?.[0]||'all')?'aria-current="page"':'')+'>'+name+'</a>').join('')+'</nav>':'';
 const target=view==='other-expenses'?'wages':view+'/'+(active?.[0]||'all');
 const columns=['No.','Status',sub.includes('contractors')||['electricians','technicians','extras'].includes(sub)?'Contractor Name':sub==='wages'?'Employee Name':'Account Name','Account Class','Cost Category','Cost Behaviour','GST','Account Head'];
 const byId=new Map(metadata.filter(m=>m.code&&!String(m.code).includes(',')).map(m=>[String(m.code),m]));
 const body=selected.map(r=>{
   const linked=byId.get(String(r[1]));
   const section=match(r);
   const scoped=['electricians','technicians','extras'].includes(section?.[0]);
   const type=scoped?'Variable':r[12]?.type||linked?.costType||r[3]?.match(/^(Fixed|Variable)\b/)?.[1]||'Pending';
   const parent=section?.[0]==='extras'?r[5]:section?.[1]||r[5].split(' / ').at(-1);
   const values=[accountNo(r[1]),'Active',r[0],accountClass(r),view==='other-expenses'?r[2]:names[view],type,treatments[gstDefault(r,history)],parent];
   return '<tr>'+values.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>';
 }).join('');
 if(byClass){
   const sections=families.map(([id,label])=>{
     const members=all.filter(r=>familyOf(r)===id);
     const grouped=new Map();
     for(const row of members){
       const head=match(row);
       const name=head?.[1]||row[5];
       if(!grouped.has(name))grouped.set(name,{head,items:[]});
       grouped.get(name).items.push(row);
     }
     const list=[...grouped].map(([name,{head,items}])=>{
       const link=head?'<a href="#accounts/'+view+'/'+head[0]+'">'+esc(name)+'</a>':esc(name);
       return '<tr><td>'+link+'</td><td>'+items.map(r=>'<span>'+esc(accountNo(r[1]))+' · '+esc(r[0])+'</span>').join('')+'</td></tr>';
     }).join('');
     return '<details class="coa-class" '+(members.length?'open':'')+'><summary>'+label+'<small>'+(members.length?names[view]:'No entries in this category')+'</small></summary>'+
       (list?'<table><thead><tr><th>Account Head</th><th>Account Number &amp; Name</th></tr></thead><tbody>'+list+'</tbody></table>':'')+
       '<a href="#accounts/'+id+'">Open '+label+' →</a></details>';
   }).join('');
   return '<section class="panel cost-board coa-directory">'+tabs+'<div class="cost-heading"><h2>'+names[view]+' by account class</h2></div>'+sections+'</section>';
 }
 return '<section class="panel cost-board coa-directory">'+tabs+
   '<div class="cost-heading"><h2><a href="#accounts/expenses">Expenses</a> › '+esc(names[view])+(active?' › '+esc(active[1]):'')+'</h2><a href="#running/'+target+'">View in Running Cost →</a></div>'+
   (body?'<div class="cost-grid"><table><thead><tr>'+columns.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>':'<p>No active accounts in this head yet.</p>')+'</section>';
}

export function expenseOverview(rows){
 const panels=['direct','operating'].map(view=>{
   const entries=rows.filter(r=>expenseGroup(r)===view);
   const items=heads[view].map(([slug,title,...parents])=>{
     const linked=entries.some(r=>parents.includes(r[5]));
     return '<a href="#accounts/'+view+'/'+slug+'">'+title+(linked?'':' <small>Unassigned</small>')+'<span aria-hidden="true">›</span></a>';
   }).join('');
   return '<section class="panel"><h2><a href="#accounts/'+view+'">'+(view==='direct'?'Direct Cost':'Operating Cost')+'<span>All heads →</span></a></h2>'+items+'</section>';
 }).join('');
 return '<div class="expense-map">'+panels+'</div>';
}
