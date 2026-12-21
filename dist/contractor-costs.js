import {accountNo} from './account-numbers.js';
import {budgetAt,loadBudget,localDay} from './cost-domain.js';
import {gstDefault} from './gst-register.js';
const dollars=n=>Number.isFinite(n)?n.toLocaleString('en-AU',{style:'currency',currency:'AUD'}):'Pending';
const amounts=r=>[r.weekly,r.monthly,r.annual].map(n=>'<td>'+dollars(n)+'</td>').join('');
export function contractorCosts(data,head,esc,day=localDay()){
 const operating=head==='Operating Cost';
 const rows=budgetAt(data,day).filter(r=>r.head==='Contractors'&&r.contractorGroup===head);
 const annual=rows.reduce((total,r)=>total+(r.annual??0),0);
 const history=JSON.parse(localStorage.getItem('accounting.crm.gst.v1')||'[]');
 const accounts=data.accounts.filter(a=>a[5]===head&&a[6]==='Entry');
 const list=rows.map(r=>{
   const account=accounts.find(a=>a[1]===r.code);
   const gst=account?({included:'Yes',none:'No',extra:'Added on top',pending:'Pending'})[gstDefault(account,history)]:'Pending';
   return '<tr><td>'+esc(accountNo(r.code)||'—')+'</td><td>'+esc(r.name)+'</td><td>'+esc(r.role||'Unallocated')+'</td><td>'+esc(r.costType||'—')+'</td><td>'+gst+'</td>'+amounts(r)+'</tr>';
 }).join('');
 const heading='<h2>Contractors · '+head+'</h2><p><a href="#accounts/contractors/'+(operating?'operating':'professionals')+'">View accounts →</a> · <a href="#running/editing">Editing →</a></p>';
 const total='<tfoot><tr><th colspan="5">Total budget</th>'+amounts({annual,weekly:annual/52,monthly:annual/12})+'</tr></tfoot>';
 const table='<div class="wage-scroll"><table><thead><tr><th>Account</th><th>Name</th><th>Role</th><th>Type</th><th>GST incl.</th><th>Weekly</th><th>Monthly</th><th>Annual</th></tr></thead><tbody>'+list+'</tbody>'+total+'</table></div>';
 const info=operating?'<p>Run Table · Rows 39–45. Sales commissions are separate. The new position has no budget allocation yet.</p>':
   '<p>Accountants, trades, lawyers, engineers and scissor lift hire. Individual supplier names and rates are pending.</p>';
 const details=operating?'<details class="prior-years"><summary>Start dates, starting rates and agreements</summary><div class="wage-scroll"><table><thead><tr><th>Contractor</th><th>Start</th><th>Starting annual rate</th><th>Agreement</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+esc(r.startDate||'Pending')+'</td><td>'+dollars(r.startingAnnual)+'</td><td>'+esc(r.agreement||'Pending')+'</td></tr>').join('')+'</tbody></table></div></details>':'';
 return '<section class="panel wage-panel">'+heading+info+(rows.length?table:'<p>No individual amounts entered.</p>')+details+'</section>';
}
