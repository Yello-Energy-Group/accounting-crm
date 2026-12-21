import {FILES, GROUPS} from './shell-routes.js';

// This renderer deliberately receives no business state and does not write storage.
export function createStructureShell({icon,escape:esc,render}) {
  const sections=[['business','Business Overview','grid'],['workfiles','Work Files','briefcase'],['management','Forecast Control','trend'],['sources','Source Control','file'],['inventory','Inventory Control','box'],['review','Review & Month End','check']];
  const selection={};
  const visibleSections = ['Business Overview', 'Forecast Control', 'Source Control', 'Inventory Management', 'Sales Matrix'];
  const sheet=(title,columns)=>`<section class="structure-sheet"><h2>${title}</h2><div class="table-wrap"><table><thead><tr>${columns.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody><tr><td colspan="${columns.length}" class="structure-empty">Structure only — no records displayed</td></tr></tbody></table></div></section>`;
  const rowList=(title,ids)=>`<section class="structure-files"><h2>${title}</h2>${ids.map(id=>`<a class="structure-file" href="#${id}"><span class="structure-icon">${icon(FILES[id][3])}</span><strong>${FILES[id][0]}</strong><span>${FILES[id][2]}</span><b aria-hidden="true">→</b></a>`).join('')}</section>`;
  const compare=()=>`<div class="structure-comparison" aria-label="Comparison layout"><span>Estimated</span><span>Actual</span><span>Difference</span></div>`;
  function tabs(file,labels){const selected=selection[file]||labels[0];return `<div class="structure-tabs" role="tablist" aria-label="${FILES[file][0]} views">${labels.map(label=>`<button type="button" role="tab" aria-selected="${selected===label}" class="${selected===label?'active':''}" data-structure-file="${file}" data-structure-tab="${label}">${label}</button>`).join('')}</div>`;}
  function navigation(file) {
    const dropdowns = GROUPS.filter(([label]) => visibleSections.includes(label)).map(([label, symbol, files]) => {
      const active = FILES[file][1] === label;
      const links = files.filter(id => id==='sources'||FILES[id][0] !== label).map(id => {
        const current = id === file ? 'class="structure-board-link active" aria-current="page"' : 'class="structure-board-link"';
        return `<a ${current} href="#${id}">${id==='sources'?'All sections':FILES[id][0]}</a>`;
      }).join('');
      return `<details class="structure-nav-group" name="sidebar-sections" ${active ? 'open' : ''}><summary class="nav-item section-link ${active ? 'active' : ''}">${icon(symbol)}<span>${label}</span><span class="structure-chevron" aria-hidden="true">⌄</span></summary><div class="structure-nav-links">${links}</div></details>`;
    }).join('');
    const [funding,,,symbol] = FILES.inventoryfunding;
    const current = file === 'inventoryfunding';
    return dropdowns + `<a href="#inventoryfunding" class="nav-item section-link ${current ? 'active' : ''}" ${current ? 'aria-current="page"' : ''}>${icon(symbol)}<span>${funding}</span></a>`;
  }
  function body(file){
    if(file==='workfiles')return rowList('Client Work',['clients','upcoming','payments'])+rowList('Cost Work',['operating'])+rowList('Money Records',['income','expenses','equity','cash']);
    if(file==='profitmargin')return rowList('Profit Reports',['gross','final']);
    if(file==='inventory')return rowList('Stock Control',['stock','products','reservations'])+rowList('Suppliers & Buying',['supplieraccounts','pricelists','supplierdocs','purchasing','receiving','buying'])+rowList('Warehouse Operations',['dispatch','quickissues','returns','stocktakes','valuation','evidence']);
    if(file==='dashboard')return sheet('Dashboard Areas',['Sales & Income','Gross Profit','Final Margin','Cash Position','Stock Alerts','Tasks Due']);
    if(file==='salesforecast'||file==='profitloss'){
      const installed=file==='profitloss';
      return `<p class="structure-intro">${installed?'Installed work stays provisional until revenue and costs are complete and the month is reviewed.':'Booked sales show expected profitability against budgeted operating costs; this is not the actual profit earned in the sale month.'} Shell only — no figures, calculations or connections.</p>`+
        tabs(file,['Weekly','Monthly'])+`<div class="structure-fields" aria-label="Planned filters"><span>Reporting ${selection[file]==='Monthly'?'Month':'Week'}</span><span>Sales Rep</span><span>Product / Job Type</span><span>Data Completeness</span></div>`+
        `<div class="structure-comparison" aria-label="Planned comparison columns"><span>Original Estimate</span><span>Latest Forecast</span><span>Actual — Pending</span><span>Difference — Pending</span></div>`+
        sheet(installed?'Installed Profit & Loss':'Booked Sales Profit Forecast',['Measure', 'Original Estimate','Latest Forecast','Actual','Difference','Completeness'])+
        sheet('Profit Measures',['Total Sales Price / Revenue','Direct Cost','Gross Profit','GP %','Operating Cost','Net Profit before Tax','Net Margin %'])+
        sheet('Price, Volume & Target Tracking',['Sales / Install Count','Median Sales Price','Average Sales Price','GP per Order / Install','Net Profit Target','Target Difference','Operating Cost Coverage','Break-even Gap'])+
        sheet(installed?'Installed Job Detail':'Confirmed Sales Detail',installed?['Client','Shared Order Reference','Sale Date','Completion Date','Installation Status','Revenue','Estimated Direct Cost','Actual Direct Cost','Estimated GP','Actual GP','Cost Review Status']:['Client','Shared Order Reference','Sales Rep','Confirmed Sale Date','Sales Price','Estimated Direct Cost','Estimated GP','GP %','Planned Installation'])+
        sheet('Cost Review',['Cost Head','Estimated Cost','Actual Cost','Difference','Coverage Dates','Evidence / Source','Pending Review'])+
        sheet('Outstanding Installations',['Opening Uninstalled','New Orders','Cancelled Orders','Completed Orders','Closing Uninstalled','Partially Installed'])+
        `<p class="structure-flow">Total Sales Price − Direct Cost = Gross Profit. Gross Profit − Operating Cost = Net Profit before Tax.</p><p class="structure-intro">Planned source: Work Management → ${installed?'Job Management':'Sales Management'}. Source Control supplies cost assumptions and reviewed records. Original estimates stay unchanged; latest forecasts replace outstanding estimates with actuals once only. Sales and installations are not added together as income. Operating costs apply once per reporting period, not once per job.</p>`+
        rowList('Related Boards',['sources','clients','payments','targets']);
    }
    if(file==='accounts')return tabs(file,['Approved Heads','New Entry Review'])+(selection[file]==='New Entry Review'?sheet('New Expense / Account Review',['Source Reference','Party / Description','Amount','New Expense / New Head','Proposed Existing Head','Direct / Operating / Other','Fixed / Variable / Mixed','Job / Coverage','Evidence','Reason','Reviewer','Status','Mapping Version'])+`<p class="structure-intro">Planned statuses: Needs Review · Awaiting Evidence · Awaiting Approval · Approved · Rejected · Applied. New expenses do not automatically create new account heads. Vick approves new heads and changes to locked codes. Unknown entries remain visible; no silent zero or duplicate cost. Notifications and approval processing are not active in this shell.</p>`:sheet('Approved Chart of Accounts',['Account Code','Parent Head','Account Name','Reporting Classification','Fixed / Variable / Mixed','Effective Date','Approval Status'])+`<p class="structure-intro">Existing approved codes remain locked. Running Cost classifications have been reviewed against Heads; identified conflicts and unmatched items still need owner review. This shell does not change source data or approve mappings.</p>`);
    if(file==='bankreview')return sheet('Statement Coverage',['Account Reference','Statement Reference','Period Start','Period End','Opening Balance','Closing Balance','Coverage Check','Review Status'])+sheet('Statement Tally Working Layout',['Date','Statement Line Reference','Description','Money In','Money Out','Matched Source Record','Account Head','Job / Period','Difference','Evidence','Reviewer','Status'])+`<p class="structure-intro">Review only. A bank payment is not automatically an expense, and a receipt is not automatically revenue. No bank feed, ledger posting or bank reconciliation is implemented.</p>`;
    if(file==='sourcedocs')return sheet('Source Documents',['Document Reference','Type','Coverage Start','Coverage End','Version','Source Location','Received Date','Review Status','Responsible Person']);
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
    if(file==='targets')return tabs(file,['Monthly Target','Calculation Method','Projections'])+sheet('Weekly & Monthly Targets',['Period','Sales Value Target','GP Target','Net Profit Target','Sales Count Target','Install Count Target','Achievement','Difference','Approval Status'])+sheet(selection[file]||'Monthly Target',selection[file]==='Calculation Method'?['Operating Cost Budget','Fixed / Variable Review','Expected Contribution %','Median Sales Price','Average Sales Price','GP per Job','Break-even Sales','Break-even Installs','Desired Net Profit','Required Sales']:['Period','Original Target','Latest Forecast','Actual','Difference','Forecast Assumptions'])+sheet('Sales CRM Target Handover',['Target Period','Team / Rep','Approved Sales Target','GP / Margin Guardrail','Version','Approved By','Handover Status'])+`<p class="structure-intro">Shell only. Cost classification and product mix must be reviewed before calculating targets. Median is the middle order price; average is total price divided by order count. Break-even counts require a reviewed representative margin and must be rounded up. Sales targets and installation targets account for scheduling lead times. No target has been sent to Sales CRM.</p>`;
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
    const deepViews={salesperformance:{installed:'Installed This Month'},targets:{calculation:'Calculation Method',projections:'Projections'},review:{week:'Weekly Review',month:'Month End',history:'Close History'},payments:{chase:'Chase Payments'}};
    if(deepViews[file])selection[file]=deepViews[file][detail]||({salesperformance:'Sales This Month',targets:'Monthly Target',review:'Weekly Review',payments:'Payment Register'})[file];
    const group=FILES[file][1],parent=sections.find(s=>s[1]===group)?.[0];return `<div class="structure-only">${parent!==file&&!visibleSections.includes(group)?`<a class="structure-back" href="#${parent}">← ${group}</a>`:''}${body(file==='clients'&&detail?'clients-detail':file)}</div>`;
  }
  document.addEventListener('click',e=>{const b=e.target.closest('[data-structure-tab]');if(!b)return;const file=b.dataset.structureFile,label=b.dataset.structureTab;const routes={salesperformance:{'Sales This Month':'salesperformance','Installed This Month':'salesperformance/installed'},targets:{'Monthly Target':'targets','Calculation Method':'targets/calculation',Projections:'targets/projections'},review:{'Weekly Review':'review/week','Month End':'review/month','Close History':'review/history'},payments:{'Payment Register':'payments','Chase Payments':'payments/chase'}};if(routes[file]){const hash='#'+routes[file][label];if(location.hash===hash)render();else location.hash=hash;}else{selection[file]=label;render();}});
  return {navigation,render:content};
}
