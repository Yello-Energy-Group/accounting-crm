import {FILES,GROUPS} from './shell-routes.js';
import {reportIds} from './business-reports.js';
export function createShell({getState,icon,escape:esc,panel,performance,legacy}) {
  const cards=ids=>`<div class="file-grid">${ids.map(id=>{const f=FILES[id];return `<a class="file-card" href="#${id}"><span class="file-icon">${icon(f[3])}</span><span><strong>${f[0]}</strong><small>${f[2]}</small></span><span class="file-arrow">→</span></a>`;}).join('')}</div>`;
  function navigation(file){
    if(reportIds.includes(file))file='reports';
const current=FILES[file];return GROUPS.map(([group,symbol,ids])=>ids.length===1?`<a href="#${ids[0]}" class="nav-item ${ids.includes(file)?'active':''}" ${ids.includes(file)?'aria-current="page"':''}>${icon(symbol)}<span>${group}</span></a>`:`<details class="nav-group" ${current[1]===group?'open':''}><summary>${icon(symbol)}<span>${group}</span><span class="nav-caret">⌄</span></summary><div>${ids.map(id=>`<a href="#${id}" class="nav-file ${file===id?'active':''}" ${file===id?'aria-current="page"':''}>${FILES[id][0]}</a>`).join('')}</div></details>`).join('');}
  function supplierAccounts(){const w=getState().warehouse;return panel('Supplier Accounts','Purchasing commitments are operational records; account balances require accounting reconciliation.',`<div class="table-wrap"><table class="perf-table"><thead><tr><th>Supplier</th><th>Open purchase orders</th><th>Supplier bills</th><th>Payments / credits</th><th>Outstanding account balance</th><th>Action</th></tr></thead><tbody>${w.suppliers.map(s=>`<tr><td>${esc(s.name)}</td><td>${w.purchases.filter(p=>p.supplier===s.id&&!['Received','Cancelled'].includes(p.status)).length}</td><td>Pending source</td><td>Pending source</td><td>Not reconciled</td><td><a class="text-button" href="#inventory">Open purchasing →</a></td></tr>`).join('')}</tbody></table></div>`)+`<div class="shell-roadmap"><strong>Supplier account file</strong><p>Planned fields: supplier bill reference, due date, approved amount, payments, credits, account statement and reconciliation status. No payable balance is calculated from a purchase order.</p></div>`;}
  function render(file,detail){
    if(file==='workfiles')return cards(GROUPS.find(g=>g[0]==='Work Files')[2].filter(id=>id!=='workfiles'));
    if(file==='profitmargin')return cards(['gross','final']);
    if(file==='supplieraccounts')return supplierAccounts();
    if(['clients','upcoming','payments','running','operating','income','expenses','equity','gross','final','tasks','pricelists','supplierdocs'].includes(file))return performance.file(file,detail);
    if(file==='dashboard')return `<div class="dashboard-links">${cards(['clients','payments','gross','reports'])}</div>`+legacy.dashboard();
    if(file==='reports')return cards(['gross','final','running','operating'])+legacy.reports();
    return legacy[file]?.()||'';
  }
  return {navigation,render};
}
