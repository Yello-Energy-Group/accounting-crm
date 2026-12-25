// Routes are files. Related views may use tabs inside a file.
export const FILES = {
 business:['Business Overview','Business Overview','Dashboard, financial reports and red line tags.','grid','overview'],
 clientworksheet:['Client Worksheet','Work Files','Client income and direct-cost breakdown in one working file.','people','overview'],
 stock:['Stock & Demand','Inventory Control','On-hand, sold, reserved, available and incoming stock.','box','inventory'],
 products:['Products & Suppliers','Inventory Control','Product catalogue, SKU details and supplier directory.','box','inventory'],
 cataloguereview:['Catalogue Review','Inventory Control','Review product details, units, suppliers and price references before creating SKUs.','file','inventory'],
 reservations:['Stock Reservations','Inventory Control','Rep holds, confirmed sales and FIFO allocations.','check','inventory'],
 purchasing:['Purchasing','Inventory Control','Purchase orders, supplier quotes and confirmations.','file','inventory'],
 receiving:['Receiving','Inventory Control','Packing slips, delivery checks and accepted quantities.','box','inventory'],
 incoming:['Incoming & In Transit','Inventory Management','Supplier shipments, pickup and warehouse arrival tracking.','box','inventory'],
 dispatch:['Picking & Dispatch','Inventory Control','Prepare orders, issue slips and record collection.','box','inventory'],
 quickissues:['Quick Material Issues','Inventory Control','Fast material pickups and later job allocation.','file','inventory'],
 returns:['Returns & Adjustments','Inventory Control','Returns, damage, losses and approved write-offs.','file','inventory'],
 stocktakes:['Stocktake','Inventory Management','Month-end physical count and variance explanations.','check','inventory'],
 buying:['Buying Planner','Inventory Control','Demand, shortages, supplier offers and replenishment.','target','inventory'],
 valuation:['Stock Valuation','Inventory Control','Stock cost reference and accounting reconciliation.','pie','inventory'],
 evidence:['Evidence & History','Inventory Control','Movement references, attachments and recorded actions.','activity','inventory'],
 dashboard:['Dashboard','Business Overview','Your business performance and priorities at a glance.','grid','overview'],
 salesperformance:['Sales & Installation Performance','Forecast Control','Legacy link to sales forecasting and installed profit reporting.','trend','overview'],
 management:['Forecast Control','Forecast Control','Forecast profit, review installed results and set profitable sales targets.','trend','overview'],
 weeklycost:['Weekly Cost Performance','Forecast Control','Compare the plan with approved transactions by work week.','activity','overview'],
 salesforecast:['Sales Profit Forecast','Forecast Control','Expected GP and net profit from confirmed sales against budgeted operating costs.','trend','overview'],
 profitloss:['Installed Job Performance','Forecast Control','Installed work: original estimate, latest forecast and final actual GP and net profit.','pie','overview'],
 sources:['Source Control','Source Control','Chart of Accounts, Running Cost, bank reconciliation and cash register.','file','overview'],
 accounts:['Chart of Accounts','Source Control','Review locked account heads and their approved reporting classification.','file','overview'],
 cashregister:['Cash Register','Source Control','Cash receipts, payments and balance checks.','wallet','overview'],
 bankreview:['Bank Reconciliation','Source Control','Tally statement lines against supporting records; review unmatched items.','wallet','overview'],
 sourcedocs:['Source Documents','Documents','Register supporting source files, coverage and review status.','file','overview'],
 documentlibrary:['Document Library','Documents','SKU rules and approved product lists.','file','overview'],
 'balance-sheet':['Balance Sheet','Business Overview','Assets, liabilities and equity at period end.','file','overview'],
 'profit-and-loss':['Profit & Loss','Business Overview','Income, expenses and profit for the period.','trend','overview'],
 'cash-flow':['Cash Flow','Business Overview','Operating, investing and financing cash flows.','wallet','overview'],
 'financial-statements':['Financial Statements','Business Overview','Combined statements, equity and review notes.','file','overview'],
 reports:['Reports','Business Overview','Internal financial reports and Gimbla comparisons.','file','control'],
 notifications:['Notifications','Activity Centre','Review alerts and updates that need attention.','bell','control'],
 tasks:['Tasks','Activity Centre','Actions, owners and due dates for the team.','check','overview'],
 activity:['Activity Logs','Activity Centre','Review recorded changes across the workspace.','activity','control'],
 redlines:['Red Line Tags','Business Overview','Review profit, cost and stock exceptions.','alert','control'],
 workfiles:['Work Files','Work Files','Open a working file to enter and review your numbers.','briefcase','overview'],
 clients:['Client Job Files','Work Files','One working file per customer / order, with income and the full cost breakdown.','people','overview'],
 upcoming:['Upcoming Clients','Work Files','Plan upcoming installations and update readiness.','calendar','overview'],
 payments:['Client Payments','Work Files','Search clients, track payment methods and follow up outstanding amounts.','wallet','overview'],
 running:['Running Cost','Source Control','Compare recurring cost commitments with recorded actuals.','briefcase','running'],
 salestools:['Upgrades & Extras','Sales Matrix','Compare battery prices, review PV and inverter upgrades and set customer charges.','file','overview'],
 stccalculator:['STC Calculator','Sales Matrix','Estimate solar and battery certificates for internal pricing.','file','overview'],
 pricelist:['Pricelist','Sales Matrix','View Full, Rep and Low prices by category, brand and system size.','file','running'],
 'gp-report':['GP Calculation','Business Overview','Gross profit from verified income and direct costs.','file','overview'],
 pricelistworking:['Pricelist Working','Sales Matrix','Review PV and battery costs, rates, commissions and gross profit.','pie','overview'],
 salestargets:['Sales Targets','Sales Matrix','Review monthly sales targets for reps.','target','targets'],
 commissions:['Commissions','Sales Matrix','Review rep commission rules.','wallet','overview'],
 operating:['Operating Cost','Work Files','Compare actual and projected overheads, including prepaid coverage.','pie','overview'],
 income:['Income','Work Files','OFP, STC and Extras, linked to the client worksheet.','revenue','overview'],
 expenses:['Expense','Work Files','The source for direct costs, overheads and prepaid schedules.','file','overview'],
 equity:['Owner Equity','Work Files','Owner contributions and drawings, kept outside profit.','wallet','overview'],
 cash:['Cash & Allocation','Work Files','Plan cash commitments and reserves.','wallet','cash'],
 profitmargin:['Profit Margin','Forecast Control','Read the totals from your working files.','trend','overview'],
 gross:['Gross Profit','Forecast Control','Customer income less Supplier, Wages, Comms, Electrician and Material.','trend','overview'],
 final:['Final Margin','Forecast Control','Earned income less direct and operating costs, before income tax.','pie','overview'],
 targets:['Break-even & Sales Targets','Forecast Control','Set weekly and monthly sales goals from costs, margins and desired net profit.','target','targets'],
 inventoryfunding:['Prepaid & Credit Inventory','Prepaid & Credit Inventory','Stock by purchase terms and payments.','file','inventory'],
 fundingsuppliers:['Supplier Accounts','Prepaid & Credit Inventory','Review supplier accounts used for purchasing and funding.','people','inventory'],
 supplierdirectory:['Supplier Directory','Inventory Management','Supplier categories, contacts, terms and lead times.','people','inventory'],
 activeinventory:['Active Inventory','Inventory Management','Items received against purchases and their current stock.','box','inventory'],
 inventoryitems:['Inventory Items','Inventory Management','Product register, product details and calculated quantity on hand.','box','inventory'],
 stockoverview:['Stock Overview & Stocktake','Inventory Management','Stock visibility and month-end stocktakes.','grid','inventory'],
 purchaseandreceive:['Purchasing & Receiving','Inventory Management','Supplier orders and actual receipts.','file','inventory'],
 allocateanddispatch:['Job Allocation & Dispatch','Inventory Management','Reserve, pick, issue and dispatch.','box','inventory'],
 inventory:['Inventory Management','Inventory Control','Stock, purchasing, receiving, picking, dispatch and monthly stocktakes.','inventoryControl','inventory'],
 supplieraccounts:['Supplier Accounts','Inventory Control','Supplier contacts, purchasing commitments and account reconciliation.','people','inventory'],
 pricelists:['Supplier Price Lists','Inventory Control','Find the latest valid price list for each supplier.','file','inventory'],
 supplierdocs:['Supplier Documents','Inventory Control','Price lists, quotes, packing slips, statements and supplier files.','file','inventory'],
 review:['Review & Month End','Review & Month End','Review the week, close the month and retain approved snapshots.','check','review']
};
export const GROUPS = [
 ['Business Overview','grid',['dashboard','reports','redlines']],
 ['Activity Centre','activity',['notifications','tasks','activity']],
 ['Work Files','briefcase',['workfiles','clients','upcoming','payments','operating','income','expenses','equity','cash']],
 ['Forecast Control','trend',['management','weeklycost','salesforecast','profitloss','targets']],
 ['Source Control','file',['sources','accounts','running','bankreview','cashregister']],
 ['Documents','file',['sourcedocs','documentlibrary']],
 ['Inventory Management','inventoryControl',['inventoryitems','purchaseandreceive','stockoverview','allocateanddispatch','supplierdirectory']],
 ['Sales Matrix','trend',['pricelist','pricelistworking','salestools','stccalculator','salestargets','commissions']],
 ['Inventory Control','inventoryControl',['inventory','supplieraccounts','pricelists','supplierdocs']],
 ['Review & Month End','check',['review']]
];
const boardIds={'Business Overview':'overviewguide','Activity Centre':'activityguide','Forecast Control':'forecastguide','Source Control':'sources','Documents':'documentsguide','Inventory Management':'stockguide','Sales Matrix':'salesguide','Prepaid & Credit Inventory':'fundingguide'};
export const sectionGroups=[...GROUPS,['Prepaid & Credit Inventory','file',['inventoryfunding','fundingsuppliers','valuation']]]
 .filter(([label])=>Object.hasOwn(boardIds,label)).map(([label,symbol,ids])=>{
   const guide=boardIds[label],files=ids.filter(id=>id!==guide&&(FILES[id][0]!==label||id==='inventoryfunding'));
   if(!FILES[guide])FILES[guide]=['All Sections',label,'Team guide and section links.',symbol,'overview'];
   return {label,symbol,guide,files};
 });
export function resolveRoute(hash) {
  const [raw,sub,section]=hash.replace(/^#/,'').split('/');
  let file=raw||'business';
  if(raw==='salesperformance')file=sub==='installed'?'profitloss':'salesforecast';
  if(raw==='profitmargin')file='management';
  if(raw==='overview')file=({profit:'gross',money:'income',chasing:'payments',income:'dashboard',sources:'reports'})[sub]||'business';
  if(raw==='control')file=({activity:'activity',notifications:'notifications',redlines:'redlines'})[sub]||'reports';
  if(raw==='gpcalculation')file='pricelistworking';
  if(raw==='salesmatrix')file='pricelist';
  if(raw==='pricelist'&&sub==='sales-targets')file='salestargets';
  if(raw==='pricelist'&&sub==='commissions')file='commissions';
  if(!FILES[file])file='business';
  if((file==='running'&&['fixed','variable','review','direct','operating'].includes(sub))||(file==='accounts'&&['direct','operating'].includes(sub)))
    return {file,detail:[sub,section].filter(Boolean).join('/'),legacy:FILES[file][4]};
  if(file==='running'&&sub==='contractors'&&['operating','professionals'].includes(section))
    return {file,detail:'contractors/'+section,legacy:FILES.running[4]};
  if(file==='accounts'&&sub==='contractors'&&['operating','professionals'].includes(section))
    return {file,detail:'contractors/'+section,legacy:FILES.accounts[4]};
  if(['running','accounts'].includes(file)&&sub==='contractors'&&['direct','yello','indirect'].includes(section))
    return {file:'accounts',detail:'contractors/'+section,legacy:FILES.accounts[4]};
  const detail=file==='running'&&sub==='notes'?'notes/'+(section||'wages'):
    file==='running'&&['wages','contractors','warehouse','bank-fees','editing'].includes(sub)?sub:file==='purchaseandreceive'&&sub?[sub,section].filter(Boolean).join('/'):
    ['clients','targets','review','payments','accounts'].includes(file)?sub||'':'';
  return {file,detail,legacy:FILES[file][4]};
}
