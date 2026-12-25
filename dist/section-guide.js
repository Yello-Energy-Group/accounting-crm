import {reportIds} from './business-reports.js';
import {FILES,sectionGroups} from './shell-routes.js';

// These are team instructions. Links open existing pages and never post a transaction.
const guides={
 overviewguide:{
  purpose:'Check how Yello is performing, what it owns and owes, and where cash moved.',
  definition:'Profit & Loss covers income and expenses over a period. The Balance Sheet shows assets, liabilities and equity at one date. Cash Flow explains the change in cash.',
  flow:[['reports','Choose the reporting period.'],['profit-and-loss','Review profit for that period.'],['balance-sheet','Check closing balances.'],['cash-flow','Trace the movement in cash.']],
  training:'A customer pays an earlier invoice. Look for more cash and a smaller receivable. Check whether the sale was already recorded before counting any new income.',
  notes:'These reports are previews. Compare with Gimbla for the same dates and basis. A blank figure means the supporting data still needs checking.',
  next:['bankreview','Trace differences to bank records'],
 },
 activityguide:{
  purpose:'Give the team one place to find outstanding work and see who followed it up.',
  definition:'A notification flags an issue. A task gives someone responsibility and a due date. An activity log records what changed.',
  flow:[['notifications','Identify the issue.'],['tasks','Agree on an owner and due date.'],['activity','Check the outcome and the reference.']],
  training:'A supplier invoice is missing. Agree who will request it, set a follow-up date and keep the invoice reference with the original request.',
  notes:'These pages show the planned workflow. Keep using the team’s current follow-up process until alerts, task updates and logs are live.',
  next:['sourcedocs','Check the supporting document register'],
 },
 forecastguide:{
  purpose:'Estimate whether confirmed sales will cover running costs and compare the plan with completed installations.',
  definition:'A forecast is an estimate. An actual is a verified result. Break-even is the point where total income covers total costs.',
  flow:[['weeklycost','Review completed work and approve matched costs.'],['salesforecast','Estimate profit on confirmed sales.'],['profitloss','Compare installed jobs with the original estimate.'],['targets','Review the sales needed to cover costs.']],
  training:'Preview eight jobs, then ten in Running Cost. Compare weekly electrician costs. Keep the technician days unchanged unless the work schedule also changes.',
  notes:'Weekly Cost Performance opens Monday for the previous week. Aim to approve by Friday and close by Sunday. Match costs using work dates. Enter completed installs and technician days. Other forecasts remain previews.',
  next:['running/variable/all','Review variable costs'],
 },
 sources:{
  purpose:'Give each transaction a consistent account and keep the cost assumptions behind our prices easy to check.',
  definition:'The Chart of Accounts lists where transactions belong. Running Cost holds budget amounts. Direct and operating describe the purpose of a cost. Fixed and variable describe how it changes with work.',
  flow:[['accounts','Find the account and check its classification.'],['running','Check the budget date and amount.'],['bankreview','Compare payment evidence with the bank line.']],
  training:'For an electrician invoice, identify the contractor’s base and extras accounts. Check the cable charge once, then compare the invoice before GST with the rate card on the same basis.',
  notes:'Use Editing for changes. Keep unconfirmed amounts pending. Match transactions in Bank Reconciliation. Only approved amounts enter the weekly actuals. The Cash Register is planned. Complete official reconciliation in Gimbla.',
  next:['running/notes/contractors','Read the contractor calculation notes'],
 },
 documentsguide:{
  purpose:'Help the team find evidence for a transaction and use the same product and process references.',
  definition:'Source Documents tracks evidence such as invoices and delivery slips. Document Library points to shared guides, product lists and SKU rules.',
  flow:[['documentlibrary','Find the relevant guide or list.'],['sourcedocs','Check the source, date and version.'],['inventoryitems','Compare the product record with the evidence.']],
  training:'Before adding a battery, open the SKU guide. Compare the exact model and capacity against the supplier paperwork and check whether the product already exists.',
  notes:'Source Documents is a preview. Keep originals in the approved storage location. Check the edition date before relying on a downloaded product list.',
  next:['supplierdirectory','Look up the supplier'],
 },
 stockguide:{
  purpose:'Track each product from supplier order through delivery, allocation and dispatch.',
  definition:'A SKU identifies a product. On hand means physically held. Available stock excludes units already committed. Incoming units are still awaiting receipt.',
  flow:[['inventoryitems','Match the SKU.'],['purchaseandreceive','Check the order and delivery.'],['stockoverview','Verify available stock.'],['allocateanddispatch','Allocate and issue against the job.']],
  training:'Ten batteries were ordered and eight arrived. Match the eight to the delivery slip. Keep the other two outstanding and check the available quantity before promising a job.',
  notes:'Check for an existing product before creating one. Review quantities before confirming a receipt. Investigate stocktake differences using movement history.',
  next:['inventoryfunding','Check how the delivery was funded'],
 },
 salesguide:{
  purpose:'Check how product costs, installer rates and commission assumptions affect the price offered to a customer.',
  definition:'Gross profit is income less direct costs. The pricing calculator uses the customer’s out-of-pocket price as the denominator for its GP percentage.',
  flow:[['running/direct/all','Check the cost assumptions.'],['stccalculator','Check PV and battery certificates against Excel before applying a rate.'],['pricelistworking','Check rates, costs and margins.'],['pricelist','Review selling prices.'],['commissions','Review the applicable rep rate.']],
  training:'Compare a battery-only job with a PV and battery installation. Check which work needs PV sign-off and whether extra cable is already included before adding charges.',
  notes:'Choose PV Only, Battery Only, Combos or C&I, then select a type or brand. Pricelist shows selling prices. Pricelist Working shows costs and margins for the same selection. Check approval, the rebate period and inventory costs before quoting. Pending ranges have no selling prices. Use Sales Targets to allocate and approve monthly goals. Use Commissions to manage reps, rates and payment timing. Sales CRM handles performance.',
  next:['salesforecast','Review the sales forecast'],
 },
 fundingguide:{
  purpose:'Separate stock received from money paid, supplier credit and advances awaiting delivery.',
  definition:'Prepaid stock is paid for in advance. Supplier credit allows payment later. A receipt batch groups the units accepted in one delivery.',
  flow:[['fundingsuppliers','Match the supplier and terms.'],['receiving','Check the delivery evidence.'],['inventoryfunding','Review stock and payments.'],['valuation','Compare batch values with the records.']],
  training:'A supplier has been paid for ten units but delivered six. Match six to the receipt. Trace the advance for the remaining four and keep those units out of available stock.',
  notes:'Keep the original funding terms and payment evidence. Check supplier balances against statements and Gimbla before treating a difference as settled.',
  next:['stockoverview','Check stock on hand'],
 }
};
const preview=new Set(['dashboard','reports','balance-sheet','profit-and-loss','cash-flow','financial-statements','redlines','notifications','tasks','activity','salesforecast','profitloss','targets','sourcedocs']);
async function mountPVNotes(){
 const panel=document.querySelector('[data-commercial-pv-notes]');
 if(!panel||location.origin!=='http://127.0.0.1:4173')return;
 try{
   const res=await fetch('/local-accounts',{method:'POST',headers:{'X-Register':'accounts'},cache:'no-store'});
   if(!res.ok)return;
   const rules=(await res.json()).commercialPVNotes;
   if(!Array.isArray(rules)||!rules.length)return;
   const list=document.createElement('ul');
   for(const rule of rules){
     const item=document.createElement('li');
     item.textContent=rule;
     list.append(item);
   }
   panel.querySelector('p').replaceWith(list);
 }catch{/* Keep the workbook reference available when offline. */}
}
export function sectionGuide(id,icon,esc){
 if(id==='salesguide'&&typeof document!=='undefined')queueMicrotask(mountPVNotes);
 const g=guides[id],group=sectionGroups.find(s=>s.guide===id);
 const link=([route,label])=>'<a href="#'+route+'">'+esc(label)+'</a>';
 const cards=group.files.flatMap(id=>id==='reports'?[id,...reportIds]:[id]).map(route=>{
   const [name,,description,symbol]=FILES[route];
   const status=preview.has(route)?'Preview':route==='cashregister'?'Planned':'';
   return '<a href="#'+route+'"><span>'+(reportIds.includes(route)?'':icon(symbol))+(status?'<small>'+status+'</small>':'')+'</span><strong>'+esc(route==='inventoryfunding'?'Stock and payments':name)+'</strong><span>'+esc(description)+'</span></a>';
 }).join('');
 return '<div class="team-guide"><p class="guide-purpose"><strong>Purpose</strong> '+esc(g.purpose)+'</p>'+
  '<nav class="source-cards" aria-label="All Sections">'+cards+'</nav>'+
  '<section class="guide-flow"><h2>Flow</h2><ol>'+g.flow.map(step=>'<li>'+link(step)+'</li>').join('')+'</ol></section>'+
  '<div class="guide-details">'+[['Definition',g.definition],['Training',g.training],['Important Notes',g.notes]].map(([title,body])=>'<section><h2>'+title+'</h2><p>'+esc(body)+'</p></section>').join('')+'</div>'+
  (id==='salesguide'?`<section class="guide-flow"><h2>Commission rules &amp; payment timing</h2>
  <p>Use Commissions → Editing to add reps and set rates. In Sales Targets → Set Targets, enter monthly orders and GP, allocate them across reps and review the difference. Enter either estimated or actual running cost. Leaving both blank uses the running cost budget including ATO payments and excluding unpriced items.</p>
  <p>At month-end, approve the saved targets locally. Sales CRM publishing is pending. Changes to approved targets or rates require fresh approval. Dashboard totals include approved months only. The projected result uses target GP less running cost. Record actual GP and cost in Sales Targets → Set Targets to see the month-end result.</p>
  <p>Every sale counts towards the monthly order target. At month-end, exclude the lowest-value eligible sales first. Australian base and overseas reps normally have two exclusions. Where configured, target-specific exclusions override the usual count. Apply the rate to customer payments after rebates, excluding STCs and PRCs.</p>
  <p>Australian base + commission pays 4% below target and 5% at or above target. Overseas pays 2% and 3%. Commission-only pays 8% at both levels without cuts. Target-only reps receive no commission. GP is tracked separately.</p>
  <p>The standard payout delay is two months. January pays in March and February in April. Check the rep’s saved bracket, cuts and timing in the <a href="#commissions">Commissions</a> monthly register for any exceptions.</p>
  <p>Choose a rep and target month in Editing. Apply a standard tier or a custom bracket, then review the change. Settings are saved in this browser.</p></section>`+'<section class="guide-flow" data-commercial-pv-notes><h2>Important Notes · Commercial PV</h2><p>See PV 27 Commercial Review, rows 32–36, for approved stock and materials rules.</p></section>':'')+
  '<p class="guide-next"><strong>Related work</strong> '+link(g.next)+' →</p></div>';
}
