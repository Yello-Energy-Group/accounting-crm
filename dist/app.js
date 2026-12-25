import {commissions} from './commissions.js';
import {salesTargets} from './sales-targets.js';
import {mountPV} from './pv-view.js';
import {accountNav} from './account-register.js';
import {runningNavigation} from './running-notes.js';
import {runningView} from './wages.js';
import { seed, VERSION, money, preciseMoney, round, monthlyCost, calculateSalesTarget, metrics, forecast, availableCash, validateAllocation, closePeriod, redLines, csv } from './domain.js';
import { createInventoryWorkspace } from './inventory-ui.js';
import { legacyProjection } from './inventory-domain.js';
import { createPerformanceWorkspace } from './performance-ui.js';
import {reportShell,reportIds,bindReportPeriod} from './business-reports.js';
import {sectionGuide} from './section-guide.js';
import {salesTools} from './sales-tools.js';
import {stcView} from './stc-view.js';
import {weeklyView} from './weekly-view.js';
import { FILES, resolveRoute, sectionGroups } from './shell-routes.js';
import { createShell } from './shell-ui.js';
import { createStructureShell } from './structure-ui.js';
import {loadPrivateInventory,bindFront,renderFront,renderAccounts} from './front-register.js';
import {withApprovedSuppliers,INVENTORY_KEY,inventoryWorkspace} from './inventory-workspace.js';

const $ = selector => document.querySelector(selector);
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icons = {
  inventoryControl: '<use href="./inventory-control.svg#shelf"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  box: '<path d="m3 7 9-5 9 5v10l-9 5-9-5V7Zm0 0 9 5 9-5M12 12v10M7.5 4.5l9 5"/>',
  wallet: '<path d="M20 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h15V8H5a3 3 0 0 1 0-5m15 9h-5v5h5m-3-2.5h.01"/>',
  check: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M7 2v4m10-4v4M3 10h18m-14 5 3 3 6-6"/>',
  activity: '<path d="M3 3v18h18M6 15l4-5 4 3 6-8"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-9 12a3 3 0 0 0 6 0"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18m4 4h2m4 0h2m-8 3h2"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  trend: '<path d="m3 17 6-6 4 4 8-10m-7 0h7v7"/>',
  revenue: '<path d="M12 2v20m5-16H9a4 4 0 0 0 0 8h6a4 4 0 0 1 0 8H6"/>',
  pie: '<path d="M21 12h-9V3a9 9 0 1 0 9 9Z"/><path d="M15 2v7h7a9 9 0 0 0-7-7Z"/>',
  alert: '<path d="m10.3 3.7-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.3l-8-14a2 2 0 0 0-3.4 0Z"/><path d="M12 8v5m0 4h.01"/>',
  briefcase: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M3 12a20 20 0 0 0 18 0m-9 0v4"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  file: '<path d="M14 2H5v20h14V7l-5-5Zm0 0v5h5M8 11h8m-8 4h8m-8 4h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="m16 3 5 5-12 12-6 1 1-6L16 3Zm-2 2 5 5"/>',
  lock: '<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 5v3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  people: '<circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3m1-17a3 3 0 0 1 0 6m2 5a5 5 0 0 1 3 5"/>'
};
const icon = (name, cls = '') => `<svg class="${cls}" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.grid}</svg>`;
const pages = [
  ['overview', 'Business Overview', 'Your numbers, connected. A clearer picture of how the business is tracking.', 'grid', 'Export report', 'download'],
  ['targets', 'Targets & Projections', 'Set the target, choose how it is calculated and plan the month ahead.', 'target', 'Edit sales target', 'edit'],
  ['running', 'Running Costs', 'Build your cost heads and understand what it takes to run the business.', 'briefcase', 'Add running cost', 'plus'],
  ['inventory', 'Inventory', 'A clear view of your products, available stock and inventory movements.', 'box', 'Add product', 'plus'],
  ['cash', 'Cash & Allocation', 'See what is available, what is committed and where cash is allocated.', 'wallet', 'Allocate cash', 'plus'],
  ['review', 'Review & Close', 'Review the week, update your outlook and close the month with confidence.', 'check', 'Edit forecast', 'edit'],
  ['control', 'Control Performance', 'Your reports, activity, notifications and red line tags in one place.', 'activity', 'Export report', 'download']
];
let storageAvailable = true;
let state;
try { const stored = JSON.parse(localStorage.getItem('accounting-crm-demo-v1')); state = stored?.version === VERSION && Array.isArray(stored.periods) && Array.isArray(stored.inventory) ? stored : seed(); } catch { state = seed(); }
let page = 'overview', controlTab = 'reports', expenseView = 'monthly', reviewView = 'month', inventoryView = 'products', inventorySearch = '', inventoryFilter = 'all', toastTimer, submitDialog;
let runningTab = 'register', targetTab = 'target', overviewTab = 'summary';
let shellFile='dashboard',shellDetail='';
let savedInventory;try{savedInventory=JSON.parse(localStorage.getItem(INVENTORY_KEY));}catch{}
const inventoryRoot={warehouse:withApprovedSuppliers(inventoryWorkspace(savedInventory,state.warehouse))};
const calculationDrafts = {};
const initialHeads = ['People', 'Premises', 'Sales & Marketing', 'Vehicles & Travel', 'Systems & Administration', 'Finance & Insurance'];
state.costHeads ??= [...initialHeads];
const defaultHead = { wages: 'People', rent: 'Premises', marketing: 'Sales & Marketing', vehicles: 'Vehicles & Travel', software: 'Systems & Administration', general: 'Systems & Administration', utilities: 'Premises', insurance: 'Finance & Insurance' };
state.runningCosts.forEach(c => { c.head ??= defaultHead[c.id] || 'Systems & Administration'; c.costType ??= 'Fixed'; });
state.runningCosts.forEach(c => { if (!state.costHeads.includes(c.head)) state.costHeads.push(c.head); });
const runningTotal = () => round(state.runningCosts.reduce((s, c) => s + monthlyCost(c.amount, c.frequency), 0));
const period = () => state.periods.find(p => p.id === state.selected) || state.periods[0];
const mobileMedia = window.matchMedia('(max-width:700px)');
function syncNavigation() { $('#sidebar').inert = mobileMedia.matches && !$('#sidebar').classList.contains('open'); }
const percent = n => n === null ? '—' : n.toFixed(1) + '%';
const button = (action, label, name = '', variant = 'secondary', extra = '') => `<button type="button" class="button ${variant}" data-action="${action}" ${extra}>${name ? icon(name) : ''}${label}</button>`;
function persist() {
  try { localStorage.setItem('accounting-crm-demo-v1', JSON.stringify(state)); } catch { storageAvailable = false; toast('Browser storage is unavailable. Changes last for this session only.'); }
}
function log(action, detail) { state.logs.unshift({ at: new Date().toISOString(), action, detail, actor: 'Local demo user' }); persist(); }
function toast(message) { clearTimeout(toastTimer); $('#toast').textContent = message; $('#toast').classList.add('visible'); toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 4200); }
function guardedOpen() { if (period().status === 'closed') throw new Error('Reopen this month in Review & Close before changing its plan.'); }
function kpi(title, value, note, name, featured = false) { return `<article class="stat-card ${featured ? 'featured' : ''}"><div class="stat-top"><span>${title}</span>${icon(name)}</div><div class="stat-value">${value}</div><div class="stat-bottom">${note}</div></article>`; }
function context() { const p = period(); return `<div class="context-strip"><div class="context-left"><span class="pill ${p.status === 'closed' ? 'teal' : 'amber'}">${icon(p.status === 'closed' ? 'lock' : 'clock')} ${p.status === 'closed' ? 'Month closed' : 'Month in progress'}</span><span>Actuals: ${escape(p.through)}</span><span class="dot-divider">•</span><span>Accrual basis</span></div><span>Illustrative figures · Gimbla / Xero not connected</span></div>`; }
function panel(title, subtitle, body, extra = '', cls = '') { return `<section class="panel ${cls}"><div class="panel-header"><div><h2>${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ''}</div>${extra}</div>${body}</section>`; }
function empty(title, detail) { return `<div class="empty-state"><h3>${title}</h3>${detail}</div>`; }
const inventoryBoards = [
  {id:'supplierdirectory', views:[['supplierdirectory','Supplier Directory','supplieraccounts']]},
  {id:'inventoryitems', views:[['inventoryitems','Inventory Items','products'],['activeinventory','Active Inventory','activeinventory']]},
  {id:'cataloguereview', views:[['cataloguereview','Catalogue Review','cataloguereview']]},
  {id:'stockoverview', views:[['stockoverview','Stock Overview','stock'],['stocktakes','Stocktake','stocktakes']]},
  {id:'purchaseandreceive', views:[['purchaseandreceive','Purchase Orders','purchasing'],['incoming','Incoming & In Transit','incoming'],['receiving','Receiving','receiving'],['buying','Buying Planner','buying']]},
  {id:'inventoryfunding', views:[['inventoryfunding','Stock and payments','inventoryfunding'],['fundingsuppliers','Supplier Accounts','fundingsuppliers'],['valuation','Valuation','valuation']]},
  {id:'allocateanddispatch', views:[['allocateanddispatch','Jobs & Dispatch','dispatch'],['reservations','Rep Holds','reservations'],['quickissues','Quick Issues','quickissues'],['returns','Returns & Damage','returns'],['evidence','Movement History','evidence']]}
];
function navigate() {
  const route=resolveRoute(location.hash);
  const firstBoard = {products:'inventoryitems',stock:'stockoverview',purchasing:'purchaseandreceive',dispatch:'allocateanddispatch',business:'dashboard', management:'salesforecast', inventory:'inventoryitems'};
  shellFile=firstBoard[route.file] || route.file;shellDetail=route.detail;page=FILES[shellFile][4];
  $('#sidebar').classList.remove('open'); $('#menu-toggle').setAttribute('aria-expanded', 'false');
  syncNavigation(); window.scrollTo({ top: 0 });
  render();
}
function sourceSections(){
  return     '<section class="section-group"><h2>Running Cost</h2>'+runningNavigation('',true)+'</section>'+
    '<section class="section-group"><h2>Chart of Accounts</h2>'+accountNav('',true)+'</section>';
}
function renderLibrary() {
  return `<section class="structure-files"><h2>Team reference</h2>
    <a class="structure-file" href="https://docs.google.com/document/d/1HOsXokQZNPGd-U-V0AAqWy6r4H8T6p7uoyIVDzOdjQk/edit" target="_blank" rel="noopener">Library index</a>
    <a class="structure-file" href="https://docs.google.com/document/d/1XRnCU8hkd9MylueCh6Ol7iEknTkYhAIHlHlPgYmyb5g/edit" target="_blank" rel="noopener">SKU models and adding a product</a>
    <a class="structure-file" href="https://docs.google.com/spreadsheets/d/1Sy3fvPywsgzDAr2Og-ZrCSCeu3j3oV7qCYBDQ43WGA4/edit#gid=0" target="_blank" rel="noopener">Locked SKU codes</a>
    <a class="structure-file" href="https://docs.google.com/spreadsheets/d/1Sy3fvPywsgzDAr2Og-ZrCSCeu3j3oV7qCYBDQ43WGA4/edit#gid=951466396" target="_blank" rel="noopener">Products register</a>
    <a class="structure-file" href="https://drive.google.com/drive/folders/1zQyfrv2LvXMCnsyUCwJIkeJNtEbbzESw" target="_blank" rel="noopener">CRM Library Data folder</a>
  </section>
  <section class="structure-files"><h2>CEC approved product lists</h2>
    <a class="structure-file" href="https://docs.google.com/spreadsheets/d/1EJdJwlZYVePrXhev_C16AN5QnJiui3nb/edit" target="_blank" rel="noopener">Solar panels (Excel)</a>
    <a class="structure-file" href="https://docs.google.com/spreadsheets/d/13rKrSNUlwakk_3qgb-oKOiDqtLQ16B-H/edit" target="_blank" rel="noopener">Inverters (Excel)</a>
    <a class="structure-file" href="https://docs.google.com/spreadsheets/d/12foNaNxaQlzXGrWYM-BJ1aBoENlpBFYJ/edit" target="_blank" rel="noopener">Solar batteries (Excel)</a>
    <a class="structure-file" href="https://cer.gov.au/schemes/renewable-energy-target/small-scale-renewable-energy-scheme/small-scale-technology-certificates/create-small-scale-technology-certificates" target="_blank" rel="noopener">Regulator download page</a>
  </section>`;
}
function renderSalesMatrixBoard(file) {
  switch (file) {
    case 'salestools':return '<div class="pv-board qt" data-tools></div>';
    case 'stccalculator':return '<div class="stc" data-stc></div>';
    case 'pricelist': return '<div class="pv-board" data-pv>Loading prices...</div>';
    case 'pricelistworking': return '<div class="pv-board" data-pv>Loading calculations...</div>'+
      '<details class="pv-install"><summary>Direct Cost - install</summary>'+renderFront('install-costs')+'</details>';
    case 'salestargets':
      return '<div class="pv-board" data-sales-targets>Loading sales targets…</div>';
    case 'commissions':
      return '<div class="pv-board" data-commissions></div>';
    default:
      return renderFront('install-costs');
  }
}
function render() {
  const file=FILES[shellFile];
  const board = inventoryBoards.find(group => group.views.some(([route]) => route === shellFile));
  const view = board?.views.find(([route]) => route === shellFile);
  $('#navigation').innerHTML = structureUI.navigation(board?.id || shellFile, shellDetail);
  const tabs = board ? board.views.map(([route, label]) =>
    `<a href="#${route}" ${route === shellFile ? 'aria-current="page"' : ''}>${label}</a>`).join('') : '';
  const running = shellFile==='running';
  const salesMatrix = file[1]==='Sales Matrix';
  const section=sectionGroups.find(s=>s.guide===shellFile||s.files.includes(board?.id||shellFile)) ||
    sectionGroups.find(s=>s.label===FILES[board?.id||shellFile][1]);
  const isGuide=section?.guide===shellFile;
  const hero = title => '<header class="register-hero"><h1>'+escape(title)+'</h1>'+
    (section&&!isGuide?'<a class="all-sections" href="#'+section.guide+'">'+icon('grid')+'All Sections</a>':'')+'</header>';
  const purchaseDetail=shellFile==='purchaseandreceive'&&shellDetail;
  const purchaseTitle=purchaseDetail?inventoryUI.purchaseTitle(purchaseDetail):'';
  $('#content').innerHTML = isGuide ? hero(section.label+' · All Sections')+sectionGuide(shellFile,icon,escape)+(shellFile==='sources'?sourceSections():'')
    : board
    ? hero(purchaseTitle||FILES[board.id][0]) + (board.views.length > 1&&!purchaseDetail ? `<nav class="stock-board-tabs" aria-label="Inventory views">${tabs}</nav>` : '') + inventoryUI.render(view[2],purchaseDetail||'')
    : ['dashboard','reports',...reportIds].includes(shellFile) ? hero(file[0])+reportShell(shellFile)
    : shellFile==='cashregister' ? hero(file[0])+'<section class="panel wage-panel"><h2>Cash Register · Planned</h2><p>Cash entry is not enabled. The planned register will track receipts, payments, supporting documents and the counted balance.</p><a href="#sources">Back to Source Control</a></section>'
    : ['weeklycost','bankreview'].includes(shellFile) ? hero(file[0])+'<section class="weekly" data-weekly>Loading weekly costs…</section>'+(shellFile==='bankreview'?structureUI.render(shellFile,shellDetail):'')
    : shellFile==='sourcedocs' ? hero(file[0])+structureUI.render(shellFile,shellDetail)
    : running ? hero('Running Cost')+runningView(shellDetail,renderFront,escape,renderAccounts)
    : salesMatrix ? hero(file[0])+renderSalesMatrixBoard(shellFile)
    : shellFile==='accounts' ? hero('Chart of Accounts')+renderAccounts(shellDetail)
    : shellFile==='documentlibrary' ? hero('Document Library')+renderLibrary() : hero(file[0])+structureUI.render(shellFile,shellDetail);
  if($('[data-pv]'))mountPV($('[data-pv]'),shellFile==='pricelistworking',inventoryRoot.warehouse);
  if(shellFile==='commissions')commissions($('[data-commissions]'),escape);
  if(shellFile==='salestargets')salesTargets($('[data-sales-targets]'),escape);
  if(shellFile==='salestools')salesTools($('[data-tools]'),inventoryRoot.warehouse,escape);
  if(shellFile==='stccalculator'&&$('[data-stc]'))stcView($('[data-stc]'));
  if(['weeklycost','bankreview'].includes(shellFile))weeklyView($('[data-weekly]'),shellFile);
  if(reportIds.includes(shellFile))bindReportPeriod($('#content'),shellFile);
  $('#breadcrumb-title').textContent = shellFile==='gp-report' ? 'Business Overview / Reports / GP Calculation' : isGuide ? section.label+' / All Sections' : board ? (board.id==='inventoryfunding' ? FILES[board.id][0]+' / '+view[1] : 'Inventory Management / '+FILES[board.id][0]) : file[1] === file[0] ? file[0] : file[1] + ' / ' + file[0];
  document.title = (isGuide?section.label+' · All Sections':purchaseTitle||file[0]) + ' · Accounting CRM';
  $('.demo-badge').textContent = isGuide ? 'TEAM GUIDE' : ['weeklycost','bankreview'].includes(shellFile) ? 'LOCAL REVIEW' : board || running || shellFile==='sources' || salesMatrix || shellFile==='accounts' || shellFile==='documentlibrary' ? 'BROWSER WORKSPACE' : 'STRUCTURE ONLY';
}
// Retained working renderer; business data is not rendered during structure review.
function renderWorkspace() {
  const current = [...pages.find(p => p[0] === page)], p = period(),file=FILES[shellFile];
  current[1]=file[0];current[2]=file[2];
  if(shellFile==='clients'&&shellDetail){const d=state.performance?.deals.find(d=>d.id===shellDetail);if(d)current[1]=d.client+' · Client Job File';}
  $('#navigation').innerHTML = shellUI.navigation(shellFile);
  $('#breadcrumb-title').textContent = current[1]; $('#page-title').textContent = current[1]; $('#page-description').textContent = current[2]; document.title = current[1] + ' · Accounting CRM';
  $('#period').innerHTML = state.periods.map(p => `<option value="${p.id}" ${p.id === state.selected ? 'selected' : ''}>${p.label}</option>`).join('');
  $('#period-icon').innerHTML = icon('calendar'); $('#notification-button').innerHTML = icon('bell');
  $('#page-action').innerHTML = icon(current[5]) + current[4];
  const topActions={clients:['New client file','deal'],upcoming:['New client file','deal'],tasks:['Add task','task']};
  if(topActions[shellFile])$('#page-action').textContent=topActions[shellFile][0];
  if(shellFile==='running')$('#page-action').textContent='Add running cost';
  $('#page-action').hidden=['workfiles','profitmargin','notifications','activity','redlines','supplieraccounts'].includes(shellFile);
  $('.period-picker').hidden=!['dashboard','reports','targets','review','cash'].includes(shellFile);
  $('#content').innerHTML = (!storageAvailable ? '<div class="notice">Changes are held in this session only. Browser storage is unavailable.</div>' : '') + shellUI.render(shellFile,shellDetail);
  const extras = shellFile==='cash'?['cashrecord','cashheads']:shellFile==='review'?['variances']:[];
  if(extras.length)$('#content').insertAdjacentHTML('beforeend',`<section class="shell-workspaces"><div class="shell-section-heading"><h2>${page==='inventory'?'Inventory workspaces':page==='control'?'Additional report layouts':'Planned workspaces'}</h2><span class="pill neutral">Shell preview · workflows to follow</span></div>${plannedGrid(extras)}</section>`);
}
function sectionTabs(group, choices, selected) {
  return `<div class="subtabs" role="tablist" aria-label="${group} sections">${choices.map(([id,label])=>`<button type="button" role="tab" id="${group}-tab-${id}" aria-controls="${group}-panel" aria-selected="${id===selected}" class="${id===selected?'active':''}" data-action="section-tab" data-group="${group}" data-value="${id}">${label}</button>`).join('')}</div>`;
}
const shellFeatures = {
  purchasing: ['Purchasing & Receipts', 'Plan how stock arrives from suppliers.', ['Supplier and purchase reference', 'Expected delivery and received quantities', 'Partial receipts, returns and unit costs']],
  transfers: ['Locations & Transfers', 'Track stock between your locations.', ['Warehouse and storage locations', 'Transfer out, in transit and received', 'Source, destination and movement reference']],
  stocktakes: ['Stocktakes & Adjustments', 'Compare physical stock with the stock record.', ['Count date, location and counted quantity', 'Variance and adjustment reason', 'Review and approval before adjustment']],
  reservations: ['Reservations & Orders', 'Link stock commitments to sales orders.', ['Sales CRM order reference', 'Reserved, fulfilled and released quantities', 'Availability and duplicate-event checks']],
  valuation: ['Costing & Valuation', 'Define how stock cost supports management reporting.', ['Opening and closing stock value', 'Costing method and landed costs', 'Cost of sales mapping to the accounting source']],
  sharing: ['CRM Data Sharing', 'Control the limited inventory data shared across the three CRMs.', ['Product and SKU identifiers', 'Available quantity and reservation status', 'Field ownership, sync history and allowed destinations']],
  cashrecord: ['Cash Record', 'Understand cash coming in and going out.', ['Date, source and destination', 'Income, expense, inventory, finance or owner allocation head', 'Actual movements versus planned commitments']],
  cashheads: ['Cash Allocation Heads', 'Group cash commitments into meaningful purposes.', ['Suppliers and operating costs', 'Inventory, loan repayments and owner drawings', 'Reserves, due dates and responsible person']],
  variances: ['Variances & Decisions', 'Turn weekly and month-end reviews into actions.', ['Actual versus target, budget and prior period', 'Reason for the difference and management commentary', 'Action, owner and follow-up date']],
  connections: ['Data Sources & Connections', 'Choose where each figure will come from.', ['Gimbla or Xero: accounting income and expense actuals', 'Sales CRM: sales results and target progress', 'Inventory: stock operations, quantities and agreed sharing fields']],
  incomeheads: ['Income Heads', 'Group income into the categories relevant to your business.', ['Trading revenue by agreed income head', 'Other income shown separately', 'Source account mapping and period totals']],
  monthlyprofit: ['Monthly Sales Profit', 'Compare the sales result with the cost of running the business.', ['Revenue and direct costs for the selected month', 'Running-cost budget versus actual overheads', 'GP, operating profit and net profit before tax']],
  reportshell: ['Management Report Pack', 'Choose the report layout before connecting real business data.', ['Income and expense heads by reporting period', 'Running costs, targets, GP and net profit', 'Cash allocations, stock position and monthly review commentary']],
  runningreport: ['Running Cost & Expense Heads Report', 'Compare the cost of operating the business across periods.', ['Cost heads and recurring cost items', 'Weekly, monthly and yearly budget totals', 'Actual expenses versus the agreed cost budget']],
  cashreport: ['Cash Allocation Report', 'Summarise how cash has been used and committed.', ['Opening cash, receipts and outgoings', 'Allocations by head and outstanding commitments', 'Closing cash and unallocated balance']],
  closereport: ['Monthly Review & Profit Report', 'Bring the monthly result and decisions together.', ['Sales target, actual sales and variance', 'Direct costs, GP, overheads and net profit', 'Review notes, close status and approved revision history']]
};
function plannedFeature(key) {
  const [title, description, fields] = shellFeatures[key];
  return `<article class="panel shell-feature"><div class="shell-feature-top"><span class="report-symbol">${icon(key==='connections'||key==='sharing'?'activity':'file')}</span><span class="pill neutral">Shell ready</span></div><h2>${title}</h2><p>${description}</p><ul>${fields.map(f=>`<li>${f}</li>`).join('')}</ul><p class="shell-status">Layout reserved · detailed workflow to be built later</p></article>`;
}
function plannedGrid(keys) { return `<div class="shell-grid">${keys.map(plannedFeature).join('')}</div>`; }
function expenseTable() {
  const p = period(), m = metrics(p), divisor = expenseView === 'weekly' ? 52 / 12 : expenseView === 'yearly' ? 1 / 12 : 1;
  const projected = expenseView !== 'monthly';
  const rows = p.expenses.map(e => {
    const actual = round(e.actual / divisor), budget = round(e.budget / divisor);
    return `<tr><td><div class="account-cell"><span class="account-icon">${icon(e.id === 'wages' ? 'people' : 'briefcase')}</span>${escape(e.name)}</div></td><td class="num">${money(actual)}</td><td class="num">${money(budget)}</td><td class="num"><span>${p.revenue ? percent(e.actual / p.revenue * 100) : '—'}</span><div class="expense-progress"><span style="width:${Math.min(100, e.actual / Math.max(m.expenses, 1) * 300)}%"></span></div></td><td class="num ${e.actual > e.budget ? 'negative' : ''}">${e.actual > e.budget ? '+' : ''}${money(actual - budget)}</td></tr>`;
  }).join('');
  return `<div class="panel-body" style="padding-top:14px;padding-bottom:12px"><div class="help-text">${projected ? (expenseView === 'weekly' ? 'Weekly equivalent' : 'Annualised equivalent') + ' of the selected month, not recorded ' + (expenseView === 'weekly' ? 'weekly' : 'yearly') + ' actuals.' : 'Actual expense totals compared with the full-month budget.'}</div></div><div class="table-wrap"><table><thead><tr><th>Expense head</th><th class="num">${projected ? 'Equivalent' : 'Actual'}</th><th class="num">Budget</th><th class="num">% of sales</th><th class="num">Variance</th></tr></thead><tbody>${rows}<tr class="total-row"><td>Total operating expenses</td><td class="num">${money(m.expenses / divisor)}</td><td class="num">${money(p.expenses.reduce((s, e) => s + e.budget, 0) / divisor)}</td><td class="num">${p.revenue ? percent(m.expenses / p.revenue * 100) : '—'}</td><td></td></tr></tbody></table></div>`;
}
function chart() {
  const p = period(), m = metrics(p);
  const points = [{ month: 'May', r: 142000, g: 61000, n: 25200 }, { month: 'Jun', r: 156000, g: 67400, n: 28300 }, { month: 'Jul', r: 151000, g: 64900, n: 27100 }, ...[...state.periods].reverse().map(x => { const a = metrics(x); return { month: x.label.slice(0, 3), r: a.revenue, g: a.gross, n: a.net }; })];
  const max = Math.ceil(Math.max(...points.map(x => x.r)) / 50000) * 50000;
  let svg = '';
  for (let i = 0; i <= 4; i++) { const y = 178 - i * 39; svg += `<line x1="49" y1="${y}" x2="595" y2="${y}" stroke="#edf1f5"/><text x="39" y="${y + 3}" text-anchor="end">${max * i / 4 / 1000}k</text>`; }
  points.forEach((d, i) => { const x = 78 + i * 91; [['r', '#142D4E'], ['g', '#2ca3a5'], ['n', '#a5d5d4']].forEach(([key, fill], j) => { const h = Math.max(0, d[key]) / max * 156; svg += `<rect x="${x + j * 14}" y="${178 - h}" width="10" height="${h}" rx="2" fill="${fill}"><title>${d.month}: ${key === 'r' ? 'Revenue' : key === 'g' ? 'Gross profit' : 'Net profit before tax'} ${money(d[key])}</title></rect>`; }); svg += `<text x="${x + 18}" y="201" text-anchor="middle">${d.month}${i === 5 ? '*' : ''}</text>`; });
  return `<div class="chart-legend"><span><i class="legend-dot"></i>Revenue</span><span><i class="legend-dot teal"></i>Gross profit</span><span><i class="legend-dot pale"></i>Net profit before tax</span></div><div class="chart-area"><svg viewBox="0 0 620 215" role="img" aria-label="Sample monthly performance from May to October 2026. October is partial. Selected ${escape(p.label)} revenue ${money(m.revenue)}.">${svg}</svg></div><p class="chart-caption">Illustrative history · * October actuals through 23 Oct, not a full-month comparison</p>`;
}
function targetCard() {
  const p = period(), f = forecast(p), progress = p.target > 0 ? p.revenue / p.target * 100 : 0;
  return `<div class="panel-body"><div class="target-number"><strong>${money(p.revenue)}</strong><span>/ ${money(p.target)}</span></div><div class="progress" role="progressbar" aria-label="Monthly sales target progress" aria-valuenow="${Math.min(100, progress).toFixed(1)}" aria-valuemin="0" aria-valuemax="100"><div class="progress-fill" style="width:${Math.min(100, progress)}%"></div></div><div class="target-labels"><span>${percent(progress)} of target achieved</span><span>${p.status === 'closed' ? 'Final actual' : 'Actual to date'}</span></div><div class="target-lines"><div class="target-line"><span>Monthly target</span><strong>${money(p.target)}</strong></div><div class="target-line"><span>${p.revenue > p.target ? 'Above target' : 'Remaining to target'}</span><strong>${money(Math.abs(p.target - p.revenue))}</strong></div><div class="target-line total"><span>${p.status === 'closed' ? 'Final revenue' : 'Expected month-end sales'}</span><strong>${money(f.revenue)}</strong></div></div><div class="target-note">${icon('target')}<span>${p.status === 'closed' ? 'Month closed. Revenue shown is final sample actual.' : f.revenue >= p.target ? 'Your current forecast meets the monthly sales target.' : 'Your current forecast is below target. Review the remaining sales plan.'} Sales CRM is not connected.</span></div></div>`;
}
function overview() {
  const tabs=sectionTabs('overview',[['summary','Summary'],['profit','Profit Margin'],['money','Money Data'],['chasing','Payment Chasing'],['income','Illustrative Actuals'],['sources','Data Sources']],overviewTab);
  let body;
  if(overviewTab==='summary')body=overviewDashboard();
  else if(overviewTab==='income')body=context()+plannedGrid(['incomeheads'])+panel('Expense heads','Actuals compared with the monthly expense budget',expenseTable(),'','full-panel');
  else if(overviewTab==='profit')body=performanceUI.profit();
  else if(overviewTab==='money')body=performanceUI.data();
  else if(overviewTab==='chasing')body=performanceUI.chasing();
  else body=plannedGrid(['connections']);
  return tabs+`<div id="overview-panel" role="tabpanel" aria-labelledby="overview-tab-${overviewTab}">${body}</div>`;
}
function overviewDashboard() {
  const p = period(), m = metrics(p), flags = redLines(state, p);
  return context() + `<div class="stat-grid">${kpi('Total revenue', money(m.revenue), `<span>Target ${money(p.target)}</span>`, 'revenue')}${kpi('Gross profit', money(m.gross), `<span class="trend">${percent(m.gpMargin)} margin</span><span>after direct costs</span>`, 'trend')}${kpi('Operating expenses', money(m.expenses), '<span>Across 8 expense heads</span>', 'wallet')}${kpi('Net profit', money(m.net), `<span class="trend">${percent(m.netMargin)} margin</span><span>before income tax</span>`, 'pie', true)}</div>` +
  `<div class="two-column">${panel('Performance at a glance', 'Revenue and profitability over time', chart(), '<span class="pill neutral">May – Oct 2026</span>')}${panel('Monthly sales target', 'A clear view of progress against your plan', targetCard(), '<a href="#targets" class="text-button">View plan '+icon('arrow')+'</a>')}</div>` +
  `<div class="two-column">${panel('Income & expense overview', 'Know where the money goes', expenseTable(), `<div class="segmented" aria-label="Expense view">${['weekly', 'monthly', 'yearly'].map(v => `<button type="button" data-action="expense-view" data-value="${v}" aria-pressed="${expenseView === v}" class="${expenseView === v ? 'active' : ''}">${v[0].toUpperCase()+v.slice(1)}</button>`).join('')}</div>`)}${panel('Needs your attention', 'Stay ahead of the things that matter', `<div class="alert-list">${flags.slice(0,3).map(f => `<div class="alert-row"><span class="alert-icon">${icon('alert')}</span><div><h3>${escape(f.title)}</h3><p>${escape(f.detail)}</p><button class="text-button" data-action="flag-link" data-page="${f.page}">Review ${icon('arrow')}</button></div></div>`).join('') || empty('All clear', 'No red line tags are active.')}</div><div class="panel-footer"><span>${flags.length} active red line tags</span><button class="text-button" data-action="open-redlines">View all ${icon('arrow')}</button></div>`, `<span class="attention-summary">${icon('alert')}${flags.length} items</span>`)}</div>` +
  panel('Profit bridge', 'How income becomes profit · selected month actuals', profitTable(), '', 'full-panel');
}
function profitTable() {
  const p = period(), m = metrics(p);
  return `<div class="table-wrap"><table><thead><tr><th>Measure</th><th class="num">Actual · ${escape(p.label)}</th><th>Basis</th></tr></thead><tbody><tr><td>Revenue</td><td class="num">${money(m.revenue)}</td><td>Sample accounting income</td></tr><tr><td>Less direct costs</td><td class="num">${money(m.direct)}</td><td>Costs attributable to sales delivered</td></tr><tr class="highlight-row"><td>Gross profit</td><td class="num">${money(m.gross)}</td><td>${percent(m.gpMargin)} GP margin</td></tr><tr><td>Less operating expenses</td><td class="num">${money(m.expenses)}</td><td>Expense heads shown above</td></tr><tr class="total-row"><td>Operating profit</td><td class="num">${money(m.operating)}</td><td>Before other income and finance costs</td></tr><tr><td>Other income</td><td class="num">${money(p.otherIncome)}</td><td>Outside normal trading income</td></tr><tr><td>Less interest / finance costs</td><td class="num">${money(p.interest)}</td><td>Finance expenses</td></tr><tr class="highlight-row"><td>Net profit before income tax</td><td class="num">${money(m.net)}</td><td>Income tax not included in this prototype</td></tr></tbody></table></div>`;
}
function targets() {
  const p=period(), f=forecast(p);
  const tabs=sectionTabs('targets',[['target','Monthly Sales Target'],['method','Calculation Method'],['projection','Projections'],['crm','Sales CRM Link']],targetTab);
  let body;
  if(targetTab==='method')body=calculationMethod();
  else if(targetTab==='projection')body=panel('Month-end projection','Actuals plus the remaining forecast',forecastTable(),button('edit-forecast','Edit forecast','edit'),'full-panel')+plannedGrid(['monthlyprofit']);
  else if(targetTab==='crm')body=plannedGrid(['connections'])+`<div class="summary-strip"><p><strong>Target owner: this workspace. Sales result source: Sales CRM.</strong><br>Field mapping, sync frequency and the definition of a completed sale will be agreed when we build the connection.</p></div>`;
  else body=`<div class="two-column">${panel('Monthly sales target','Your agreed goal for the selected month',targetCard(),button('edit-target','Edit target','edit'))}${panel('How this target is set','Keep the calculation visible behind the number',`<div class="panel-body"><div class="target-lines"><div class="target-line"><span>Saved calculation method</span><strong>${methodLabel(p.targetPlan?.method||'manual')}</strong></div><div class="target-line"><span>Monthly running-cost budget</span><strong>${money(runningTotal())}</strong></div><div class="target-line total"><span>Monthly target</span><strong>${money(p.target)}</strong></div></div><div class="target-note">${icon('target')}<span>Choose a calculation method to preview a target. Applying it updates the selected month's sales goal; it does not sync to Sales CRM yet.</span></div><div style="margin-top:16px">${button('open-calculation','Choose calculation method','target','primary')} <a class="text-button" href="#running">View running costs ${icon('arrow')}</a></div></div>`)}</div>`;
  return context()+`<div class="stat-grid">${kpi('Monthly sales target',money(p.target),'Selected month goal','target')}${kpi('Forecast revenue',money(f.revenue),'Actuals + remaining forecast','trend')}${kpi('Running-cost budget',money(runningTotal()),'<a href="#running">View the separate cost register →</a>','wallet')}${kpi('Forecast net profit',money(f.net),`${percent(f.netMargin)} margin · before income tax`,'pie',true)}</div>`+tabs+`<div id="targets-panel" role="tabpanel" aria-labelledby="targets-tab-${targetTab}">${body}</div>`;
}
function methodLabel(key) { return {manual:'Manual monthly target',volume:'Sales volume × average sale',daily:'Daily sales × trading days',profit:'Running costs + desired profit'}[key]||'Manual monthly target'; }
function targetPlan() {
  const p=period();
  return calculationDrafts[p.id]??=structuredClone({method:'manual',manual:p.target,units:60,averageSale:3000,dailySales:9000,tradingDays:20,desiredProfit:30000,gpMargin:40,...p.targetPlan});
}
function calculationMethod() {
  const plan=targetPlan();
  const input=(key,label,step='0.01',max='1000000000')=>`<label class="calc-field"><span>${label}</span><input type="number" min="0" max="${max}" step="${step}" data-target-input="${key}" value="${escape(plan[key])}" ${period().status==='closed'?'disabled':''}></label>`;
  let fields,formula;
  if(plan.method==='volume'){fields=input('units','Expected sales / orders','1')+input('averageSale','Average sale value (AUD)');formula='Expected sales / orders × average sale value';}
  else if(plan.method==='daily'){fields=input('dailySales','Daily sales target (AUD)')+input('tradingDays','Trading days in month','1','31');formula='Daily sales target × trading days';}
  else if(plan.method==='profit'){fields=input('desiredProfit','Desired operating profit (AUD)')+input('gpMargin','Expected GP margin (%)','0.1','100');formula='(Monthly running costs + desired operating profit) ÷ GP margin';}
  else{fields=input('manual','Monthly sales target (AUD)');formula='Set the monthly target directly';}
  let value,error='';try{value=money(calculateSalesTarget(plan,runningTotal()));}catch(e){value='Check inputs';error=e.message;}
  return `<div class="two-column">${panel('Calculation method','Choose how to build the monthly sales target',`<div class="panel-body"><label class="calc-field"><span>Method</span><select id="target-method" ${period().status==='closed'?'disabled':''}>${['manual','volume','daily','profit'].map(key=>`<option value="${key}" ${plan.method===key?'selected':''}>${methodLabel(key)}</option>`).join('')}</select></label><div class="calculation-fields">${fields}</div><div class="calculation-formula">${formula}</div><p class="help-text">${plan.method==='profit'?'Uses the cost register in Running Costs. This is an operating-profit planning estimate before finance costs and income tax. Assumes a stable sales mix and GP margin.':'Inputs are planning assumptions. They do not alter actual sales or accounting expenses.'}</p></div>`)}${panel('Target preview','Preview first, then apply to the selected month',`<div class="panel-body"><p class="field-label">Calculated monthly sales target</p><div class="calculation-result" id="calculation-result" aria-live="polite">${value}</div><p id="calculation-error" class="form-error" role="alert">${error}</p><div class="target-lines"><div class="target-line"><span>Monthly running-cost budget</span><strong>${money(runningTotal())}</strong></div><div class="target-line"><span>Current saved target</span><strong>${money(period().target)}</strong></div></div><div style="margin-top:24px">${button('apply-calculation','Apply to monthly target','check','primary',period().status==='closed'?'disabled':'')}</div><p class="help-text">Applying saves the method and assumptions with the target in this browser demo. CRM sync will be built later.</p></div>`)}</div>`;
}
function runningCosts() {
  const total=runningTotal();
  const tabs=sectionTabs('running',[['register','Cost Register'],['heads','Cost Heads'],['summary','Weekly / Monthly / Yearly'],['sources','Source & Assumptions']],runningTab);
  let body;
  if(runningTab==='heads')body=`<div class="cost-head-grid">${state.costHeads.map(head=>{const costs=state.runningCosts.filter(c=>c.head===head),sum=costs.reduce((s,c)=>s+monthlyCost(c.amount,c.frequency),0);return `<article class="panel cost-head-card"><span class="account-icon">${icon('briefcase')}</span><h2>${escape(head)}</h2><p>${costs.length} cost items</p><strong>${money(sum)}<small> / month</small></strong><ul>${costs.map(c=>`<li>${escape(c.name)}</li>`).join('')||'<li>No cost items assigned yet</li>'}</ul></article>`;}).join('')}</div><div class="review-actions">${button('add-cost-head','Add cost head','plus','primary')}</div>`;
  else if(runningTab==='summary')body=panel('Cost head budget summary','Equivalent planning totals · not actual expense entries',`<div class="table-wrap" style="margin-top:20px"><table><thead><tr><th>Cost head</th><th class="num">Weekly</th><th class="num">Monthly</th><th class="num">Yearly</th></tr></thead><tbody>${state.costHeads.map(head=>{const sum=state.runningCosts.filter(c=>c.head===head).reduce((s,c)=>s+monthlyCost(c.amount,c.frequency),0);return `<tr><td>${escape(head)}</td><td class="num">${money(sum*12/52)}</td><td class="num">${money(sum)}</td><td class="num">${money(sum*12)}</td></tr>`;}).join('')}<tr class="highlight-row"><td>Total running costs</td><td class="num">${money(total*12/52)}</td><td class="num">${money(total)}</td><td class="num">${money(total*12)}</td></tr></tbody></table></div><div class="panel-footer">Equivalents use 52 weeks and 12 months. Yearly figures are planned annual costs, not actual results.</div>`,'','full-panel');
  else if(runningTab==='sources')body=`<div class="shell-grid">${[['Planned running costs','Set here, by you',['Create cost heads and add recurring cost items','Set fixed / variable type, amount and frequency','Review the budget when assumptions change']],['Actual expenses','Gimbla or Xero · not connected',['Import or sync approved accounting figures later','Map each accounting account to an expense head','Compare actuals with the running-cost budget']],['Target & forecast use','A shared planning input',['Cost-based sales targets read the monthly cost register','Remaining-month forecasts stay separately editable','No automatic replacement of actuals or closed-month figures']]].map(([title,subtitle,items])=>`<article class="panel shell-feature"><span class="pill teal">${subtitle}</span><h2 style="margin-top:16px">${title}</h2><ul>${items.map(i=>`<li>${i}</li>`).join('')}</ul></article>`).join('')}</div>`;
  else body=panel('Running-cost register','Recurring business costs, organised under cost heads',`<div class="table-wrap" style="margin-top:20px"><table><thead><tr><th>Cost item</th><th>Cost head</th><th>Type</th><th class="num">Amount</th><th>Frequency</th><th class="num">Monthly</th><th>Action</th></tr></thead><tbody>${state.runningCosts.map(c=>`<tr><td>${escape(c.name)}</td><td>${escape(c.head)}</td><td><span class="pill neutral">${escape(c.costType)}</span></td><td class="num">${money(c.amount)}</td><td>${escape(c.frequency)}</td><td class="num">${money(monthlyCost(c.amount,c.frequency))}</td><td><button class="text-button" data-action="edit-cost" data-id="${c.id}">Edit</button></td></tr>`).join('')}<tr class="total-row"><td colspan="5">Total monthly running costs</td><td class="num">${money(total)}</td><td></td></tr></tbody></table></div><div class="panel-footer"><span>Weekly × 52 ÷ 12 · Quarterly ÷ 3 · Yearly ÷ 12</span><button class="text-button" data-action="open-cost-heads">Manage cost heads ${icon('arrow')}</button></div>`,'','full-panel');
  return `<div class="summary-strip"><p><strong>Your business running-cost plan.</strong> Enter recurring cost assumptions here. Actual expenses will come from Gimbla or Xero; this register is not expense bookkeeping.</p></div><div class="stat-grid">${kpi('Weekly running cost',money(total*12/52),'Equivalent weekly planning amount','clock')}${kpi('Monthly running cost',money(total),'Used by cost-based target calculations','wallet',true)}${kpi('Yearly running cost',money(total*12),'Annual planning equivalent','calendar')}${kpi('Cost heads',state.costHeads.length,`${state.runningCosts.length} recurring cost items`,'briefcase')}</div>`+tabs+`<div id="running-panel" role="tabpanel" aria-labelledby="running-tab-${runningTab}">${body}</div>`;
}
function forecastTable() {
  const p = period(), m = metrics(p), f = forecast(p);
  const rows = [['Revenue', m.revenue,p.forecast.revenue,f.revenue],['Direct costs',m.direct,p.forecast.directCosts,m.direct+p.forecast.directCosts],['Gross profit',m.gross,p.forecast.revenue-p.forecast.directCosts,f.gross],['Operating expenses',m.expenses,p.forecast.expenses,f.expenses],['Other income',p.otherIncome,p.forecast.otherIncome,p.otherIncome+p.forecast.otherIncome],['Interest / finance costs',p.interest,p.forecast.interest,p.interest+p.forecast.interest],['Net profit before tax',m.net,f.net-m.net,f.net]];
  return `<div class="table-wrap" style="margin-top:20px"><table><thead><tr><th>Measure</th><th class="num">Actual to date</th><th class="num">Remaining forecast</th><th class="num">Month-end</th></tr></thead><tbody>${rows.map((r,i)=>`<tr class="${i===2||i===6?'highlight-row':''}"><td>${r[0]}</td>${r.slice(1).map((v,j)=>`<td class="num ${j===2?'forecast-total':''}">${money(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="panel-footer"><span>${p.status === 'closed' ? 'Closed month · no remaining forecast' : 'Forecast is additional to actuals, never a replacement'}</span></div>`;
}
function inventory() { return inventoryUI.render(); }
function cash() {
  const allocated = state.allocations.reduce((s,a)=>s+a.amount,0), free=availableCash(state);
  return `<div class="context-strip"><span class="pill neutral">${icon('wallet')} Current sample cash position</span><span>Not filtered by reporting month · allocations are commitments, not payments</span></div><div class="stat-grid">${kpi('Cash balance',money(state.cashBalance),'Sample balance · not a bank feed','wallet')}${kpi('Allocated cash',money(allocated),'Reserved for commitments','briefcase')}${kpi('Unallocated cash',money(free),'Available for further planning','pie',true)}${kpi('Active allocations',state.allocations.length,'Planned commitments in this workspace','file')}</div><div class="two-column">${panel('Cash allocations','Where your available cash is committed',`<div class="panel-body"><div class="cash-list">${state.allocations.map(a=>`<div class="allocation-row"><span class="account-icon">${icon(a.category==='Inventory'?'box':'wallet')}</span><div class="allocation-info"><strong>${escape(a.name)}</strong><small>${escape(a.category)} · planned allocation</small></div><span class="allocation-value">${money(a.amount)}</span><button class="icon-button" data-action="release-allocation" data-id="${a.id}" aria-label="Release ${escape(a.name)}">×</button></div>`).join('')||empty('No allocations','Allocate cash to plan your commitments.')}</div><div class="allocation-bar" role="img" aria-label="${money(allocated)} allocated from ${money(state.cashBalance)}">${state.allocations.map(a=>`<span style="width:${a.amount/state.cashBalance*100}%"></span>`).join('')}</div><p class="help-text">${money(free)} remains unallocated. Releasing an allocation does not record a cash receipt.</p></div>`,button('allocate','Allocate cash','plus'))}${panel('Cash is different from profit','Keep commitments separate from accounting expenses',`<div class="panel-body"><div class="target-lines"><div class="target-line"><span>Cash available</span><strong>${money(state.cashBalance)}</strong></div><div class="target-line"><span>Less planned allocations</span><strong>${money(allocated)}</strong></div><div class="target-line total"><span>Unallocated balance</span><strong>${money(free)}</strong></div></div><div class="target-note">${icon('wallet')}<span>This page reserves sample cash for planning. It does not send payments, reconcile accounts or create entries in Gimbla / Xero.</span></div></div>`)}</div>`;
}
function review() {
  const p=period(), f=forecast(p), m=metrics(p), closed=p.status==='closed';
  const checks=[['source','Source totals checked','Confirm income and expense totals agree with the sample source figures.'],['categories','Expense heads reviewed','Check direct costs and overheads have been classified consistently.'],['inventory','Inventory reviewed','Review stock issues, adjustments and the separate accounting cost of sales.'],['review','Management review completed','Review differences, add commentary and approve the monthly actuals.']];
  return context()+ (closed?`<div class="notice success">${icon('lock')} This sample month is closed. Planning and review changes are locked until the month is reopened.${p.snapshots.length?' An approved snapshot is saved.':' This is a seeded historical demo month.'}</div>`:'')+
  `<div class="stat-grid">${kpi('Actual sales',money(m.revenue),escape(p.through),'revenue')}${kpi('Expected month-end',money(f.revenue),'Actuals + remaining sales forecast','trend')}${kpi('Expected net profit',money(f.net),'Before income tax','pie',true)}${kpi('Review progress',Object.values(p.checks).filter(Boolean).length+'<small>/ 4 checks</small>',closed?'Closed management period':'Complete before closing','check')}</div><div class="subtabs" role="tablist" aria-label="Review view">${[['month','Monthly review'],['week','Weekly detail']].map(([id,label])=>`<button role="tab" id="review-tab-${id}" aria-selected="${reviewView===id}" aria-controls="review-panel" data-action="review-view" data-value="${id}" class="${reviewView===id?'active':''}">${label}</button>`).join('')}</div><div id="review-panel" role="tabpanel" aria-labelledby="review-tab-${reviewView}">`+
  (reviewView==='week' ? weeklyTable() : `<div class="two-column">${panel('Month-end projection','Separate actual results from the remaining forecast',forecastTable(),closed?'':button('edit-forecast','Edit forecast','edit'))}${panel('Close checklist','A management review · does not close your accounting ledger',`<div class="panel-body"><div class="check-list">${checks.map(([key,title,desc])=>`<label class="check-row"><input type="checkbox" data-check="${key}" ${p.checks[key]?'checked':''} ${closed?'disabled':''}><span><strong>${title}</strong><small>${desc}</small></span></label>`).join('')}</div></div>`)}</div>`)+
  panel('Review notes & close','Capture the decisions behind the numbers',`<div class="panel-body"><p class="review-note">Closing saves an immutable snapshot of the actual totals and sales target. Forecasts are not final actuals. Reopening requires a reason and preserves earlier snapshots.</p><label class="field-label" for="review-note">Management commentary</label><textarea id="review-note" class="review-textarea" placeholder="What changed this month? What should we act on next?" ${closed?'disabled':''}>${escape(p.note)}</textarea><div class="review-actions">${closed?button('reopen','Reopen month','lock'):button('save-note','Save review note','file')+' '+button('close-month','Close month','lock','primary')}</div>${p.snapshots.map(s=>`<div class="month-snapshot"><strong>Approved snapshot · Revision ${s.revision}</strong><br>${date(s.at)} · Revenue ${money(s.actual.revenue)} · GP ${money(s.actual.gross)} · Net profit before tax ${money(s.actual.net)}<br>${escape(s.note)}</div>`).join('')}</div>`,'','full-panel')+'</div>';
}
function weeklyTable() {
  if(period().id!=='2026-10')return panel('Weekly detail','',empty('Weekly detail is available for October in this demo','Monthly historical totals remain available under Monthly review.'),'','full-panel');
  const rows=[['1–7 Oct',35400,19800,9400],['8–14 Oct',42400,23600,9800],['15–21 Oct',46000,25600,10000],['22–23 Oct · partial week',24600,13700,7380]];
  return panel('Weekly actuals','Illustrative weekly detail · reconciles to the October sample totals',`<div class="table-wrap" style="margin-top:20px"><table><thead><tr><th>Week</th><th class="num">Sales</th><th class="num">Direct costs</th><th class="num">Gross profit</th><th class="num">Expenses</th><th class="num">Net profit before tax</th></tr></thead><tbody>${rows.map(([label,r,d,e])=>`<tr><td>${label}</td><td class="num">${money(r)}</td><td class="num">${money(d)}</td><td class="num">${money(r-d)}</td><td class="num">${money(e)}</td><td class="num">${money(r-d-e)}</td></tr>`).join('')}<tr class="forecast-total"><td>24–31 Oct · forecast only</td><td class="num">${money(period().forecast.revenue)}</td><td class="num">${money(period().forecast.directCosts)}</td><td class="num">${money(period().forecast.revenue-period().forecast.directCosts)}</td><td class="num">${money(period().forecast.expenses)}</td><td class="num">${money(forecast(period()).net-metrics(period()).net)}</td></tr></tbody></table></div><div class="panel-footer">Weekly totals are sample fixtures; forecast changes update only the remaining period.</div>`,'','full-panel');
}
function control() {
  const tabs=[['reports','Reports'],['activity','Activity Logs'],['notifications','Notifications'],['redlines','Red Line Tags']];
  return `<div class="subtabs" role="tablist" aria-label="Control performance">${tabs.map(([id,label])=>`<button type="button" role="tab" id="control-tab-${id}" aria-selected="${controlTab===id}" aria-controls="control-panel" data-action="control-tab" data-value="${id}" class="${controlTab===id?'active':''}">${label}${id==='redlines'?' · '+redLines(state,period()).length:''}</button>`).join('')}</div><div id="control-panel" role="tabpanel" aria-labelledby="control-tab-${controlTab}">${({reports:reports,activity:activity,notifications:notifications,redlines:redlines}[controlTab])()}</div>`;
}
function reports() {
  return `<div class="summary-strip"><p><strong>Reports for decisions, not statutory reporting.</strong><br>Exports contain sample management data for ${escape(period().label)}. No BAS, payroll, reconciliation or statutory financial statements.</p></div><div class="report-grid">${[['profit','Monthly performance','Income, direct costs, expense heads, GP and net profit before tax.'],['projection','Target & projection','Actual results, remaining forecast and expected month-end performance.'],['inventory','Inventory position','Product quantities, reserved units, available stock and sample stock value.']].map(([type,title,desc])=>`<article class="panel report-card"><div class="report-symbol">${icon(type==='inventory'?'box':'file')}</div><h2>${title}</h2><p>${desc}</p>${button('export-'+type,'Download CSV','download')}</article>`).join('')}</div><div class="help-text" style="margin-top:20px">Reports download immediately. Inventory is a current workspace snapshot; financial exports follow the selected month.</div>`;
}
function activity() {
  return panel('Workspace activity','Local demo history · not a secure multi-user audit trail',`<div class="table-wrap" style="margin-top:20px"><table><thead><tr><th>When</th><th>Activity</th><th>Who</th></tr></thead><tbody>${state.logs.map(l=>`<tr><td style="white-space:nowrap">${date(l.at)}</td><td><span class="log-action">${escape(l.action)}</span><span class="log-detail">${escape(l.detail)}</span></td><td>${escape(l.actor)}</td></tr>`).join('')}</tbody></table></div>`,'','full-panel');
}
function allNotifications() { return [{id:'source',title:'Your accounting source is not connected',detail:'This workspace is using sample data. Gimbla, Xero and Sales CRM integrations will be added after the workflows are confirmed.',page:'overview'},...redLines(state,period()).map(f=>({...f,id:period().id+'-'+f.id}))]; }
function notifications() {
  const list=allNotifications();
  return panel('Notifications','In-app demo notifications · no email or push messages are sent',`<div style="margin-top:20px">${list.map(n=>`<div class="notification-row ${state.readNotifications.includes(n.id)?'read':''}"><span class="alert-icon">${icon(n.id==='source'?'file':'bell')}</span><div class="notification-body"><h3>${escape(n.title)}</h3><p>${escape(n.detail)}</p><small>${state.readNotifications.includes(n.id)?'Read':'Unread'} · ${n.id==='source'?'Connection status':escape(period().label)}</small></div>${button('read-notification',state.readNotifications.includes(n.id)?'Mark unread':'Mark read','','secondary',`data-id="${escape(n.id)}"`)}</div>`).join('')}</div>`,button('read-all','Mark all read','check'),'full-panel');
}
function redlines() {
  const flags=redLines(state,period());
  return `<div class="two-column">${panel('Active red line tags','Calculated from the sample figures and current thresholds',flags.length?`<div class="alert-list" style="margin-top:8px">${flags.map(f=>`<div class="alert-row"><span class="alert-icon">${icon('alert')}</span><div><h3>${escape(f.title)}</h3><p>${escape(f.detail)}</p><button class="text-button" data-action="flag-link" data-page="${f.page}">Review ${icon('arrow')}</button></div><span class="pill ${f.severity==='Critical'?'red':'amber'}">${f.severity}</span></div>`).join('')}</div>`:empty('All clear','No red line thresholds are currently breached.'))}${panel('Monitoring rules','Simple, transparent thresholds',`<div class="panel-body"><div class="settings-line"><span>Minimum actual GP margin</span><strong>${state.thresholds.gp}%</strong></div><div class="settings-line"><span>Sales forecast</span><strong>Below monthly target</strong></div><div class="settings-line"><span>Expense head</span><strong>Above monthly budget</strong></div><div class="settings-line"><span>Available stock</span><strong>At / below reorder point</strong></div><p class="help-text">Tags clear automatically when the underlying issue is resolved. Expense tags compare partial actuals with the full-month budget.</p></div>`,button('edit-threshold','Edit GP rule','edit'))}</div>`;
}
function date(value) { return new Intl.DateTimeFormat('en-AU',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Australia/Sydney'}).format(new Date(value)); }
function field(name,label,value='',type='text',hint='',attributes='') { return `<div class="form-field"><label for="field-${name}">${label}</label><input id="field-${name}" name="${name}" type="${type}" value="${escape(value)}" ${attributes}>${hint?`<small>${hint}</small>`:''}</div>`; }
function selectField(name,label,options,selected) { return `<div class="form-field"><label for="field-${name}">${label}</label><select id="field-${name}" name="${name}">${options.map(o=>{ const [v,l]=Array.isArray(o)?o:[o,o];return `<option value="${escape(v)}" ${v===selected?'selected':''}>${escape(l)}</option>`;}).join('')}</select></div>`; }
function modal(title,fields,callback,label='Save changes') { $('#dialog-title').textContent=title;$('#dialog-fields').innerHTML=fields;$('#dialog-save').textContent=label;$('#form-error').textContent='';submitDialog=callback;$('#dialog').showModal(); }
function editTarget() { guardedOpen();const p=period();modal('Monthly sales target',`<p class="dialog-copy">Set a manual sales goal for ${p.label}. This prototype saves locally; Sales CRM sync is not connected.</p>`+field('target','Sales target (AUD)',p.target,'number','','min="1" max="1000000000" step="0.01" required'),data=>{const value=Number(data.get('target'));if(!Number.isFinite(value)||value<=0)throw new Error('Enter a sales target above zero.');const old=p.target;p.target=round(value);p.targetPlan={method:'manual',manual:p.target};delete calculationDrafts[p.id];log('Sales target updated',`${p.label}: ${money(old)} → ${money(p.target)}. Manual calculation method.`);}); }
function editForecast() { guardedOpen();const p=period();modal('Remaining month forecast',`<p class="dialog-copy">Enter only the amounts expected after the current actuals for ${p.label}. These values are added to actuals.</p>`+[['revenue','Remaining revenue'],['directCosts','Remaining direct costs'],['expenses','Remaining operating expenses'],['otherIncome','Remaining other income'],['interest','Remaining interest / finance costs']].map(([key,label])=>field(key,label+' (AUD)',p.forecast[key],'number','','min="0" max="1000000000" step="0.01" required')).join(''),data=>{const next={};for(const key of ['revenue','directCosts','expenses','otherIncome','interest']){const n=Number(data.get(key));if(!Number.isFinite(n)||n<0)throw new Error('Forecast amounts must be zero or greater.');next[key]=round(n);}p.forecast=next;log('Forecast updated',`${p.label}: expected sales ${money(forecast(p).revenue)}, net profit before tax ${money(forecast(p).net)}.`);}); }
function editCost(id) {
  guardedOpen();const c=state.runningCosts.find(c=>c.id===id);
  modal(c?'Edit running cost':'Add running cost',`<p class="dialog-copy">A recurring planning assumption under a cost head. Actual expenses will come from Gimbla or Xero.</p>`+field('name','Cost item',c?.name||'','text','','maxlength="80" required')+selectField('head','Cost head',state.costHeads,c?.head||state.costHeads[0])+selectField('costType','Cost type',['Fixed','Variable'],c?.costType||'Fixed')+field('amount','Recurring amount (AUD)',c?.amount||'','number','','min="0" max="1000000000" step="0.01" required')+selectField('frequency','Frequency',['Weekly','Monthly','Quarterly','Yearly'],c?.frequency||'Monthly'),data=>{
    const name=String(data.get('name')).trim(),amount=Number(data.get('amount')),frequency=data.get('frequency'),head=data.get('head'),costType=data.get('costType');
    if(!name||!Number.isFinite(amount)||amount<0||!state.costHeads.includes(head))throw new Error('Enter a name, cost head and valid cost amount.');
    const row={id:c?.id||crypto.randomUUID(),name,amount:round(amount),frequency,head,costType};
    if(c)Object.assign(c,row);else state.runningCosts.push(row);
    const mapped=period().expenses.find(e=>e.id===row.id);if(mapped)mapped.budget=monthlyCost(row.amount,row.frequency);
    log('Running-cost budget updated',`${head} / ${name}: ${money(row.amount)} ${frequency.toLowerCase()}. Selected month budget updated where mapped. Forecast remains separately editable.`);
  });
}
function addCostHead() {
  modal('Add running-cost head',field('name','Cost head name','','text','For example: People, Premises or Vehicles.','maxlength="80" required'),data=>{
    const name=String(data.get('name')).trim();if(!name)throw new Error('Enter a cost head name.');
    if(state.costHeads.some(h=>h.toLowerCase()===name.toLowerCase()))throw new Error('That cost head already exists.');
    state.costHeads.push(name);log('Running-cost head added',name);
  },'Add cost head');
}
function allocate() { modal('Allocate cash',`<p class="dialog-copy">${money(availableCash(state))} is unallocated. This reserves sample cash for planning; it does not make a payment.</p>`+field('name','Allocation name','','text','','maxlength="80" required')+selectField('category','Category',['Suppliers','Operating costs','Inventory','Loan repayments','Owner withdrawals','Reserve'],'Suppliers')+field('amount','Amount (AUD)','','number','','min="0.01" max="1000000000" step="0.01" required'),data=>{const amount=round(Number(data.get('amount'))),name=String(data.get('name')).trim();validateAllocation(state,amount);if(!name)throw new Error('Enter an allocation name.');state.allocations.push({id:crypto.randomUUID(),name,category:data.get('category'),amount});log('Cash allocated',`${money(amount)} reserved for ${name}. No payment recorded.`);},'Allocate cash'); }
function exportReport(kind='profit') {
  if(['clients','upcoming','payments','running','operating','income','expenses','equity','gross','final','tasks'].includes(shellFile)){performanceUI.export();return;}
  if(kind==='inventory'){inventoryUI.export();return;}
  const p=period(),m=metrics(p),f=forecast(p);let rows;
  if(kind==='inventory')rows=[['DEMO INVENTORY SNAPSHOT - not accounting valuation'],['SKU','Product','Location','On hand','Reserved','Available','Unit cost AUD','Sample stock value AUD'],...state.inventory.map(i=>[i.id,i.name,i.location,i.onHand,i.reserved,i.onHand-i.reserved,i.cost,round(i.onHand*i.cost)])];
  else if(kind==='projection')rows=[['DEMO MANAGEMENT PROJECTION'],['Period',p.label],['Basis',p.basis],['Status',p.status],['Actuals through',p.through],['Measure','Actual AUD','Remaining forecast AUD','Expected month-end AUD'],['Revenue',m.revenue,p.forecast.revenue,f.revenue],['Gross profit',m.gross,f.gross-m.gross,f.gross],['Operating expenses',m.expenses,p.forecast.expenses,f.expenses],['Net profit before income tax',m.net,f.net-m.net,f.net],['Sales target',p.target]];
  else rows=[['DEMO MANAGEMENT PERFORMANCE - not statutory financial statements'],['Period',p.label],['Basis',p.basis],['Status',p.status],['Actuals through',p.through],['Measure','Actual AUD'],['Revenue',m.revenue],['Direct costs',m.direct],['Gross profit',m.gross],['Gross profit margin %',m.gpMargin===null?'':round(m.gpMargin)],...p.expenses.map(e=>[e.name,e.actual]),['Total operating expenses',m.expenses],['Operating profit',m.operating],['Other income',p.otherIncome],['Interest / finance costs',p.interest],['Net profit before income tax',m.net],['Net margin %',m.netMargin===null?'':round(m.netMargin)]];
  const blob=new Blob(['\ufeff'+csv(rows)],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`demo-${kind}-${p.id}.csv`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);log('Report exported',`${kind} CSV · ${kind==='inventory'?'current stock snapshot':p.label}. Sample data only.`);toast('Sample report downloaded.');if(page==='control')render();
}
const actions={
  'section-tab':el=>{const {group,value}=el.dataset;if(group==='running')runningTab=value;if(group==='targets')targetTab=value;if(group==='overview')overviewTab=value;render();},
  'open-calculation':()=>{targetTab='method';render();},
  'open-cost-heads':()=>{runningTab='heads';render();},
  'add-cost-head':addCostHead,
  'apply-calculation':()=>{guardedOpen();const p=period(),plan=targetPlan(),result=calculateSalesTarget(plan,runningTotal());if(result<=0)throw new Error('The calculated sales target must be above zero.');p.target=result;p.targetPlan=structuredClone({...plan,runningCostBasis:runningTotal()});log('Calculated sales target applied',`${p.label}: ${money(result)} using ${methodLabel(plan.method)}. Monthly running-cost basis ${money(runningTotal())}.`);render();toast('Calculation method and monthly target saved.');},
  'edit-target':editTarget,'edit-forecast':editForecast,'edit-cost':el=>editCost(el.dataset.id),'add-cost':()=>editCost(), 'add-product':()=>inventoryUI.addProduct(),'allocate':allocate,
  'expense-view':el=>{expenseView=el.dataset.value;render();},'review-view':el=>{reviewView=el.dataset.value;render();},'inventory-view':el=>{inventoryView=el.dataset.value;render();},'control-tab':el=>{controlTab=el.dataset.value;render();},
  'open-redlines':()=>{location.hash='redlines';},'flag-link':el=>{location.hash=el.dataset.page;},
  'export-profit':()=>exportReport('profit'),'export-projection':()=>exportReport('projection'),'export-inventory':()=>exportReport('inventory'),
  'save-note':()=>{guardedOpen();period().note=$('#review-note').value.trim();log('Review note saved',period().label+': '+(period().note||'Note cleared.'));toast('Review note saved in this browser.');},
  'close-month':()=>{guardedOpen();const p=period(),note=$('#review-note').value;closePeriod(p,note,new Date().toISOString());modal('Close '+p.label,`<p class="dialog-copy">Save the approved actual results for this sample month? Planning edits will be locked. This does not close Gimbla or Xero.</p><p class="dialog-copy"><strong>Revenue ${money(metrics(p).revenue)} · Net profit before tax ${money(metrics(p).net)}</strong></p><p class="dialog-copy">${escape(note)}</p>`,()=>{const s=closePeriod(p,note,new Date().toISOString());p.note=note.trim();p.snapshots.push(s);p.status='closed';p.forecast={revenue:0,directCosts:0,expenses:0,otherIncome:0,interest:0};log('Month closed',`${p.label} · revision ${s.revision}. Approved actual snapshot saved.`);},'Close month');},
  'reopen':()=>{const p=period();modal('Reopen '+p.label,`<p class="dialog-copy">Earlier approved snapshots will be preserved. Explain why this month needs another review.</p>`+field('reason','Reason for reopening','','text','','maxlength="240" required'),data=>{const reason=String(data.get('reason')).trim();if(!reason)throw new Error('Add a reason for reopening.');p.status='open';p.checks.review=false;log('Month reopened',`${p.label}: ${reason}`);},'Reopen month');},
  'release-allocation':el=>{const a=state.allocations.find(a=>a.id===el.dataset.id);modal('Release cash allocation',`<p class="dialog-copy">Release ${money(a.amount)} reserved for ${escape(a.name)}? This only changes the local plan and does not move money.</p>`,()=>{state.allocations=state.allocations.filter(x=>x.id!==a.id);log('Cash allocation released',`${a.name}: ${money(a.amount)} returned to unallocated planning cash.`);},'Release allocation');},
  'read-notification':el=>{const id=el.dataset.id;state.readNotifications=state.readNotifications.includes(id)?state.readNotifications.filter(x=>x!==id):[...state.readNotifications,id];persist();render();},
  'read-all':()=>{state.readNotifications=[...new Set([...state.readNotifications,...allNotifications().map(n=>n.id)])];persist();render();toast('All current notifications marked as read.');},
  'edit-threshold':()=>modal('GP red line threshold',field('gp','Minimum actual GP margin (%)',state.thresholds.gp,'number','','min="0" max="100" step="0.1" required'),data=>{const gp=Number(data.get('gp'));if(!Number.isFinite(gp)||gp<0||gp>100)throw new Error('Enter a threshold between 0 and 100.');state.thresholds.gp=gp;log('Red line rule updated',`Minimum actual GP margin set to ${gp}%.`);})
};
document.addEventListener('click',event=>{const el=event.target.closest('[data-action]');if(!el)return;try{actions[el.dataset.action]?.(el);}catch(error){toast(error.message);}});
$('#dialog-form').addEventListener('submit',event=>{event.preventDefault();try{if(submitDialog?.(new FormData(event.currentTarget))===false)return;$('#dialog').close();render();toast('Saved in this browser demo.');}catch(error){$('#form-error').textContent=error.message;}});
$('#dialog-close').addEventListener('click',()=>$('#dialog').close());$('#dialog-cancel').addEventListener('click',()=>$('#dialog').close());
$('#period').addEventListener('change',event=>{state.selected=event.target.value;persist();render();});
$('#page-action').addEventListener('click',()=>{try{if(['clients','upcoming'].includes(shellFile)){performanceUI.action('deal');return;}if(shellFile==='tasks'){performanceUI.action('task');return;}if(shellFile==='running'){editCost();return;}if(!['dashboard','reports','targets','inventory','cash','review'].includes(shellFile)){performanceUI.export();return;}({overview:()=>exportReport('profit'),targets:editTarget,running:()=>editCost(),inventory:()=>inventoryUI.addProduct(),cash:allocate,review:editForecast,control:()=>exportReport('profit')}[page])();}catch(error){toast(error.message);}});
$('#menu-toggle').addEventListener('click',()=>{const open=$('#sidebar').classList.toggle('open');$('#menu-toggle').setAttribute('aria-expanded',String(open));syncNavigation();});
mobileMedia.addEventListener('change', syncNavigation);
document.addEventListener('keydown',event=>{if(event.key==='Escape' && !$('#dialog').open){$('#sidebar').classList.remove('open');$('#menu-toggle').setAttribute('aria-expanded','false');syncNavigation();}});
$('.skip').addEventListener('click',event=>{event.preventDefault();$('#main').focus();});
$('#notification-button').addEventListener('click',()=>{location.hash='notifications';});
$('#demo-info').addEventListener('click',()=>{modal('About this sample workspace','<p class="dialog-copy">This is a working prototype with illustrative business data. Changes are stored in this browser only. No Gimbla, Xero or CRM connection is active.</p><p class="dialog-copy">Inventory uses sample fixed unit costs. Financial results are management figures before income tax. This is not a production ledger, statutory reporting system or secure multi-user audit trail.</p>',()=>{},'Got it');});
document.addEventListener('change',event=>{if(event.target.matches('[data-check]')){const p=period();if(p.status==='closed')return;p.checks[event.target.dataset.check]=event.target.checked;log('Month review check updated',`${p.label}: ${event.target.dataset.check} ${event.target.checked?'completed':'cleared'}.`);const note=$('#review-note')?.value;if(note!==undefined)p.note=note;persist();render();}if(event.target.id==='inventory-filter'){inventoryFilter=event.target.value;render();}});
document.addEventListener('input',event=>{if(event.target.id==='inventory-search'){inventorySearch=event.target.value;const position=event.target.selectionStart;render();const input=$('#inventory-search');input.focus();input.setSelectionRange(position,position);}});
document.addEventListener('change',event=>{if(event.target.id==='target-method'){targetPlan().method=event.target.value;render();}});
document.addEventListener('input',event=>{if(event.target.matches('[data-target-input]')){targetPlan()[event.target.dataset.targetInput]=event.target.value===''?NaN:Number(event.target.value);try{$('#calculation-result').textContent=money(calculateSalesTarget(targetPlan(),runningTotal()));$('#calculation-error').textContent='';}catch(error){$('#calculation-result').textContent='Check inputs';$('#calculation-error').textContent=error.message;}}});
window.addEventListener('hashchange',navigate);
function commitInventory(warehouse) {
  let latest;try{latest=JSON.parse(localStorage.getItem('accounting-crm-demo-v1'));}catch{throw new Error('Browser storage is unavailable. The inventory operation was not saved.');}
  if((latest?.warehouse?.revision||0)!==(state.warehouse?.revision||0))throw new Error('Inventory changed in another tab. Refresh before saving to avoid overwriting it.');
  warehouse.revision=(state.warehouse?.revision||0)+1;
  const event=warehouse.audit[0];
  const base=latest||state;const updated={...base,warehouse,inventory:legacyProjection(warehouse),logs:[{at:event.at,actor:event.actor,action:'Inventory: '+event.action,detail:event.detail},...base.logs]};
  try{localStorage.setItem('accounting-crm-demo-v1',JSON.stringify(updated));}catch{throw new Error('Could not save inventory / evidence in this browser. Storage may be full. No stock change was saved; use a smaller attachment or an evidence reference.');}
  state=updated;
}
function commitWorkingInventory(warehouse){
  let latest;try{latest=JSON.parse(localStorage.getItem(INVENTORY_KEY));}catch{throw new Error('Cannot read warehouse storage. Nothing was saved.');}
  if(latest&&(latest.revision||0)!==(inventoryRoot.warehouse.revision||0))throw new Error('Inventory changed in another tab. Refresh before saving.');
  warehouse.revision=(inventoryRoot.warehouse.revision||0)+1;
  try{localStorage.setItem(INVENTORY_KEY,JSON.stringify(warehouse));}catch{throw new Error('Browser storage is full or unavailable. Nothing was saved; use smaller evidence or a reference.');}
  inventoryRoot.warehouse=warehouse;
}
const inventoryUI=createInventoryWorkspace({getState:()=>inventoryRoot,commit:commitWorkingInventory,render,toast,startEmpty:true});
function commitPerformance(performance,action) {
  let latest;
  try { latest=JSON.parse(localStorage.getItem('accounting-crm-demo-v1')); }
  catch { throw new Error('Could not read browser storage. No workbook change was saved.'); }
  if((latest?.performance?.revision||0)!==(state.performance?.revision||0))throw new Error('Workbook changed in another tab. Refresh before saving.');
  const base=latest||state;
  const updated={...base,performance,logs:[{at:new Date().toISOString(),actor:'Local demo user',action:'Money workbook: '+action,detail:'Management capture only; no accounting posting.'},...base.logs]};
  try {localStorage.setItem('accounting-crm-demo-v1',JSON.stringify(updated));}
  catch {throw new Error('Browser storage is full or unavailable. No workbook change was saved.');}
  state=updated;
}
const performanceUI=createPerformanceWorkspace({getState:()=>({...state,warehouse:inventoryRoot.warehouse}),commit:commitPerformance,render,toast,modal,field,selectField,panel});
const shellUI=createShell({getState:()=>state,icon,escape,panel,performance:performanceUI,legacy:{dashboard:overviewDashboard,reports,notifications,activity,redlines,targets,inventory,cash,review}});
const structureUI=createStructureShell({icon,escape,render});
bindFront(render,toast,modal);
await loadPrivateInventory(inventoryRoot.warehouse);
navigate();


