import {FILES} from './shell-routes.js';

// This renderer deliberately receives no business state and does not write storage.
export function createStructureShell({icon,escape:esc,render}) {
  const sections=[['business','Business Overview','grid'],['workfiles','Work Files','briefcase'],['profitmargin','Profit Margin','trend'],['targets','Targets & Projections','target'],['inventory','Inventory Control','box'],['review','Review & Month End','check']];
  const selection={};
  const boards={
    business:[['dashboard','Dashboard'],['reports','Reports'],['notifications','Notifications'],['tasks','Tasks'],['activity','Activity Logs'],['redlines','Red Line Tags']],
    workfiles:[['clients','Client Job Files'],['upcoming','Upcoming Clients'],['payments','Client Payments'],['payments/chase','Chase Payments'],['running','Running Cost'],['operating','Operating Cost'],['income','Income'],['expenses','Expense'],['equity','Owner Equity'],['cash','Cash & Allocation']],
    profitmargin:[['gross','Gross Profit'],['final','Final Margin']],
    targets:[['targets','Monthly Target'],['targets/calculation','Calculation Method'],['targets/projections','Projections']],
    inventory:[['stock','Stock & Demand'],['products','Products & Suppliers'],['cataloguereview','Catalogue Review'],['reservations','Stock Reservations'],['supplieraccounts','Supplier Accounts'],['pricelists','Supplier Price Lists'],['supplierdocs','Supplier Documents'],['purchasing','Purchasing'],['receiving','Receiving'],['buying','Buying Planner'],['dispatch','Picking & Dispatch'],['quickissues','Quick Material Issues'],['returns','Returns & Adjustments'],['stocktakes','Stocktakes'],['valuation','Stock Valuation'],['evidence','Evidence & History']],
    review:[['review/week','Weekly Review'],['review/month','Month End'],['review/history','Close History']]
  };
  const sheet=(title,columns)=>`<section class="structure-sheet"><h2>${title}</h2><div class="table-wrap"><table><thead><tr>${columns.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody><tr><td colspan="${columns.length}" class="structure-empty">Structure only — no records displayed</td></tr></tbody></table></div></section>`;
  const rowList=(title,ids)=>`<section class="structure-files"><h2>${title}</h2>${ids.map(id=>`<a class="structure-file" href="#${id}"><span class="structure-icon">${icon(FILES[id][3])}</span><strong>${FILES[id][0]}</strong><span>${FILES[id][2]}</span><b aria-hidden="true">→</b></a>`).join('')}</section>`;
  const compare=()=>`<div class="structure-comparison" aria-label="Comparison layout"><span>Estimated</span><span>Actual</span><span>Difference</span></div>`;
  function tabs(file,labels){const selected=selection[file]||labels[0];return `<div class="structure-tabs" role="tablist" aria-label="${FILES[file][0]} views">${labels.map(label=>`<button type="button" role="tab" aria-selected="${selected===label}" class="${selected===label?'active':''}" data-structure-file="${file}" data-structure-tab="${label}">${label}</button>`).join('')}</div>`;}
  function navigation(file,detail=''){const group=FILES[file][1],route=file+(detail?'/'+detail:'');return sections.map(([id,label,symbol])=>`<details class="structure-nav-group" name="sidebar-boards" ${group===label?'open':''}><summary class="nav-item ${group===label?'active':''}">${icon(symbol)}<span>${label}</span><span class="structure-chevron" aria-hidden="true">⌄</span></summary><div class="structure-nav-links"><a class="structure-board-index" href="#${id}">All ${label==='Business Overview'?'overview':label==='Work Files'?'work':label==='Inventory Control'?'inventory':label==='Profit Margin'?'profit':label==='Targets & Projections'?'target':'review'} boards →</a>${boards[id].map(([target,title])=>{const active=target===route||(target===file&&!['targets','review','payments'].includes(file));return `<a class="structure-board-link ${active?'active':''}" href="#${target}" ${active?'aria-current="page"':''}>${title}</a>`;}).join('')}</div></details>`).join('');}
  function body(file){
    if(file==='business')return rowList('Business Overview',['dashboard','reports','notifications','tasks']);
    if(file==='workfiles')return rowList('Client Work',['clients','upcoming','payments'])+rowList('Cost Work',['running','operating'])+rowList('Money Records',['income','expenses','equity','cash']);
    if(file==='profitmargin')return rowList('Profit Reports',['gross','final']);
    if(file==='inventory')return rowList('Stock Control',['stock','products','reservations'])+rowList('Suppliers & Buying',['supplieraccounts','pricelists','supplierdocs','purchasing','receiving','buying'])+rowList('Warehouse Operations',['dispatch','quickissues','returns','stocktakes','valuation','evidence']);
    if(file==='dashboard')return sheet('Dashboard Areas',['Sales & Income','Gross Profit','Final Margin','Cash Position','Stock Alerts','Tasks Due']);
    if(file==='reports')return rowList('Reports',['gross','final','running','operating','cash','stock','activity']);
    if(file==='notifications')return sheet('Notifications',['Date','Type','Related File','Message','Status'])+rowList('Exception Monitoring',['redlines']);
    if(file==='tasks')return sheet('Tasks',['Task','Related Client / File','Owner','Due Date','Status']);
    if(file==='clients')return `<p class="structure-intro">Open a client worksheet to enter income and costs. Its totals feed Gross Profit.</p><a class="button primary" href="#clientworksheet">View Client Worksheet</a>`+sheet('Client Job Files',['Client','Order Reference','Installation Status','Payment Status','Estimated GP','Actual GP','Difference','Open File']);
    if(file==='clientworksheet'||file==='clients-detail')return compare()+sheet('Client Details',['Client Name','Order Reference','Installation Status','Installation Date','Payment Method'])+sheet('Client Income',['Source: OFP / STC / Extras','Estimated Income','Actual Income','Expected Date','Received','Outstanding'])+sheet('Direct Cost Breakdown',['Supplier','Wages','Comms','Electrician','Material','Total Direct Cost'])+sheet('Client Profit',['Total Income','Total Direct Cost','Estimated GP','Actual GP','Difference'])+`<p class="structure-flow">Client Worksheet → Gross Profit → Final Margin</p>`;
    if(file==='upcoming')return sheet('Upcoming Clients',['Client','Order Reference','Planned Installation','Readiness','Installation Status','Responsible Person']);
    if(file==='payments'){const labels=['Payment Register','Chase Payments'];return tabs(file,labels)+`<div class="structure-fields"><span>Search Client / Order</span><span>Filter Installation Status</span><span>Filter Payment Status</span><span>Filter Collection Status</span></div>`+sheet(selection[file]==='Chase Payments'?'Chase Payments':'Payment Register',selection[file]==='Chase Payments'?['Client','Outstanding','Due Date','Days Overdue','Owner','Last Contact','Next Follow-up','Promised Date','Collection Status']:['Client','Payment Method','Installation Status','Income','Received','Outstanding','Payment Status','Collection Status'])+`<details class="structure-options"><summary>Status Options</summary><p>Installation: Upcoming · Partially Installed · Installed</p><p>Payment: Awaiting · Partially Paid · Paid</p><p>Collection: Normal · Chase Payment · Debt Collection</p></details>`;}
    if(file==='running'||file==='operating')return compare()+tabs(file,['Actual','Projected'])+sheet(`${selection[file]||'Actual'} ${FILES[file][0]}`,file==='running'?['Cost Head','Cost Item','Weekly / Fortnightly / Monthly / Prepaid','Amount','Coverage Start','Coverage End']:['Expense Head','Period','Recurring Cost Link','Allocated Period Cost','Prepaid Balance'])+(file==='operating'?sheet('Prepaid Expense Schedule',['Expense','Total Paid','Coverage Start','Coverage End','Consumed This Period','Remaining Coverage']):'');
    if(file==='income')return sheet('Income',['Client / Order','OFP','STC','Extras','Total Income','Expected Date','Earned Date','Received','Outstanding']);
    if(file==='expenses')return sheet('Expense',['Reference','Client / Overhead','Cost Head','Estimated','Actual','Frequency','Coverage Start','Coverage End','Recurring Cost Link']);
    if(file==='equity')return sheet('Owner Equity',['Date','Owner','Contribution / Drawing','Reference','Amount']);
    if(file==='cash')return sheet('Cash & Allocation',['Date','Cash Source','Allocation Head','Commitment','Due Date','Owner','Status']);
    if(file==='gross')return compare()+sheet('Customer Gross Profit',['Client','Total Income','Supplier','Wages','Comms','Electrician','Material','Total Direct Cost','GP','GP %'])+`<p class="structure-flow">Income and direct costs come from the Client Worksheet.</p>`;
    if(file==='final')return compare()+sheet('Final Margin',['Period','Earned Income','Direct Costs','Gross Profit','Operating Costs','Final Margin','Margin %']);
    if(file==='targets')return tabs(file,['Monthly Target','Calculation Method','Projections'])+sheet(selection[file]||'Monthly Target',selection[file]==='Calculation Method'?['Method','Sales Volume','Average Sale','Running Cost Basis','Desired Profit','Calculated Target']:['Month','Sales Target','Projected Sales','Actual Sales','Difference']);
    if(file==='review')return tabs(file,['Weekly Review','Month End','Close History'])+sheet(selection[file]||'Weekly Review',['Period','Income Checked','Costs Checked','Inventory Checked','Review Notes','Approval','Close Status']);
    const specs={
      stock:['Product / SKU','On Hand','Blocked','Sold','Reserved','Available','Incoming','Minimum','Shortage'],
      products:['Category','Brand','Model','SKU','Barcode','Unit','Supplier'],
      reservations:['Client / Opportunity','Product','Quantity','Rep','Expiry','Hold / Confirmed','FIFO Allocation'],
      supplieraccounts:['Supplier','Bill Reference','Due Date','Approved Amount','Payments','Credits','Outstanding','Reconciliation'],
      pricelists:['Supplier','Price List Reference','Version','Effective Date','Expiry','Latest / Superseded','Attachment'],
      supplierdocs:['Supplier','Document Type','Reference','Version','Effective Date','Expiry','Attachment'],
      purchasing:['Our PO','Supplier Quote','Review Differences','Our Confirmation','Supplier Sales Order','Packing Slip','Status'],
      receiving:['Supplier','Packing Slip','Product','Quantity Accepted','Damaged','Serial / Barcode','Receiver','Evidence'],
      buying:['Product','Historical Demand','Confirmed Sales','Rep Holds','Incoming','Shortage','Supplier Offer','Suggested Purchase'],
      dispatch:['Order','Warehouse Packing Slip','Prepared','Ready for Dispatch','Dispatch Slip','Collector','Delivery Confirmation'],
      quickissues:['Taker','Releaser','Product','Quantity','Job / Pending Allocation','Time','Evidence'],
      returns:['Reference','Product','Return / Damage / Loss','Quantity','Reason','Evidence','Approval'],
      stocktakes:['Count Reference','Product','Recorded Quantity','Physical Count','Difference','Evidence','Approval'],
      valuation:['Product','Receipt Batch','Stock Quantity','Reference Cost','Accounting Reconciliation'],
      evidence:['Date','Document Reference','Product / Job','Movement','Actor','Reason','Evidence'],
      activity:['Date','Actor','Action','Related File','Details'],
      redlines:['Rule','Related File','Threshold','Severity','Responsible Person','Status']
    };
    return sheet(FILES[file][0],specs[file]||['File','Owner','Status']);
  }
  function content(file,detail){
    const deepViews={targets:{calculation:'Calculation Method',projections:'Projections'},review:{week:'Weekly Review',month:'Month End',history:'Close History'},payments:{chase:'Chase Payments'}};
    if(deepViews[file])selection[file]=deepViews[file][detail]||({targets:'Monthly Target',review:'Weekly Review',payments:'Payment Register'})[file];
    const group=FILES[file][1],parent=sections.find(s=>s[1]===group)?.[0];return `<div class="structure-only">${parent!==file?`<a class="structure-back" href="#${parent}">← ${group}</a>`:''}${body(file==='clients'&&detail?'clients-detail':file)}</div>`;
  }
  document.addEventListener('click',e=>{const b=e.target.closest('[data-structure-tab]');if(!b)return;const file=b.dataset.structureFile,label=b.dataset.structureTab;const routes={targets:{'Monthly Target':'targets','Calculation Method':'targets/calculation',Projections:'targets/projections'},review:{'Weekly Review':'review/week','Month End':'review/month','Close History':'review/history'},payments:{'Payment Register':'payments','Chase Payments':'payments/chase'}};if(routes[file]){const hash='#'+routes[file][label];if(location.hash===hash)render();else location.hash=hash;}else{selection[file]=label;render();}});
  return {navigation,render:content};
}
