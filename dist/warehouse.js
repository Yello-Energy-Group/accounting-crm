import {accountNo} from './account-numbers.js';
import {budgetAt,loadBudget,localDay} from './cost-domain.js';
const money=n=>Number.isFinite(n)?n.toLocaleString('en-AU',{style:'currency',currency:'AUD'}):'Pending';
export function warehouseSummary(data,day,head='Warehouse'){
 const rows=budgetAt(data,day).filter(r=>r.head===head).sort((a,b)=>Number(a.code||Infinity)-Number(b.code||Infinity));
 const keys=['weekly','monthly','annual'];
 const totals=keys.map(key=>rows.reduce((n,r)=>n+(Number.isFinite(r[key])?Math.round(r[key]*100):0),0)/100);
 return {rows,keys,totals,pending:rows.filter(r=>!Number.isFinite(r.annual)).length};
}
export function warehouseView(esc,head='Warehouse'){
 queueMicrotask(async()=>{
   const target=document.getElementById('warehouse-view');
   if(!target)return;
   try{
    const data=await loadBudget();
    const show=day=>{
     const {rows,keys,totals,pending}=warehouseSummary(data,day,head);
     const cells=values=>values.map(n=>'<td>'+money(n)+'</td>').join('');
     const bank=head==='Bank Fees';
     target.innerHTML='<h2>'+head+' · '+esc(rows[0]?.category||'Budget')+'</h2><div class="budget-date"><label>Budget as at <input type="date" value="'+day+'"></label><a href="#running/editing">Edit expenses</a><a href="#accounts/gst">GST register</a></div>'+
     '<p>Totals add the displayed amounts for each period. '+(pending?pending+' pending amount excluded. ':'')+(bank?'Check GST on bank statements before claiming credits.':'')+'</p>'+
     '<div class="wage-scroll"><table><thead><tr><th>Account</th><th>Expense</th><th>Business</th><th>Weekly</th><th>Monthly</th><th>Annual</th></tr></thead><tbody>'+
     rows.map(r=>'<tr><td>'+esc(accountNo(r.code)||'—')+'</td><td>'+esc(r.name)+'</td><td>'+esc(r.business||'—')+'</td>'+cells(keys.map(k=>r[k]))+'</tr>').join('')+
     '</tbody><tfoot><tr class="reference-week"><th colspan="3">'+head+(pending?' · known total':' total')+'</th>'+cells(totals)+'</tr></tfoot></table></div>'+
     '<details class="prior-years"><summary>Account details · '+head+'</summary><div class="wage-scroll"><table><thead><tr><th>Expense</th><th>Type</th><th>Start</th><th>Contract</th><th>GST incl. in sheet</th><th>Source</th></tr></thead><tbody>'+
     rows.map(r=>'<tr>'+[r.name,r.costType,r.startDate,r.contracts,r.gstIncluded,r.ref].map(v=>'<td>'+esc(v||'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details>';
     target.querySelector('input').onchange=e=>show(e.target.value||localDay());
    };
    show(localDay());
   }catch(error){target.textContent=error.message}
 });
 return '<section id="warehouse-view" class="panel wage-panel">Loading expenses…</section>';
}
