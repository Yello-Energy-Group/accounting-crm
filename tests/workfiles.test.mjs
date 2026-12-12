import test from 'node:test';
import assert from 'node:assert/strict';
import {command,workbook,range} from '../dist/performance-domain.js';
import {clientComparison,costComparison,paymentStatus,periodComparison,documentStatus} from '../dist/workfile-domain.js';
import {resolveRoute,FILES} from '../dist/shell-routes.js';
const now='2026-11-06T00:00:00Z';
let n=0;const act=(w,t,p,id='id-'+ ++n)=>command(w,t,p,id,now);
function client(){return act(workbook({}),'deal',{client:'Example',ref:'S-1'},'d');}
function income(w){return act(w,'income',{dealId:'d',source:'OFP',ref:'I-1',payer:'Example',total:9000,due:'2026-11-10',earned:''},'i');}
const exp={ref:'E-1',kind:'Direct',head:'Supplier',dealId:'d',basis:'Estimated',total:5000,paid:0,start:'2026-11-01',end:'2026-11-01',frequency:'One-off / custom'};
test('estimate baselines survive actual updates; actuals remain Pending until recorded',()=>{
 let w=act(income(client()),'expense',exp,'e');let c=clientComparison(w,'d');assert.equal(c.estimated,4000);assert.equal(c.actual,null);
 w=act(w,'updateExpense',{recordId:'e',basis:'Recorded',total:5500});w=act(w,'updateIncome',{recordId:'i',total:10000,earned:'2026-11-01'});
 assert.equal(clientComparison(w,'d').actual,null);w=act(w,'review',{dealId:'d'});
 c=clientComparison(w,'d');assert.equal(c.estimated,4000);assert.equal(c.actual,4500);assert.equal(c.difference,500);assert.equal(w.expenses.length,1);
});
test('unentered costs and historical missing estimates do not look like zero savings',()=>{
 let w=income(client());assert.equal(clientComparison(w,'d').actualDirect,null);assert.equal(clientComparison(w,'d').estimatedDirect,null);
 w=act(w,'expense',{...exp,basis:'Recorded'},'e');assert.equal(clientComparison(w,'d').estimated,null);
});
test('installation and debt collection statuses do not change payment balances',()=>{
 let w=income(client());w=act(w,'profile',{dealId:'d',installation:'Partially Installed',collection:'Debt Collection',paymode:'Split',installDate:'2026-11-10'});
 w=act(w,'receipt',{incomeId:'i',ref:'R-1',total:1000,date:'2026-11-06'});
 assert.equal(w.deals[0].installation,'Partially Installed');assert.equal(w.deals[0].collection,'Debt Collection');assert.equal(paymentStatus(w,'d').status,'Partially Paid');assert.equal(paymentStatus(w,'d').outstanding,8000);
});
test('running costs include only linked actuals and Operating Cost includes them once',()=>{
 const root={runningCosts:[{id:'rent',amount:3000,frequency:'Monthly'}]};let w=client();const r=range('2026-11-06','month');
 assert.equal(costComparison(root,w,r).actual,null);
 w=act(w,'expense',{...exp,ref:'RENT',kind:'Operating',head:'Rent',dealId:'',basis:'Recorded',total:3000,runningCostId:'rent',start:'2026-11-01',end:'2026-11-30'});
 w=act(w,'expense',{...exp,ref:'EXTRA',kind:'Operating',head:'Cleaning',dealId:'',basis:'Estimated',total:300,start:'2026-11-01',end:'2026-11-30'});
 assert.equal(costComparison(root,w,r,true).actual,3000);assert.equal(costComparison(root,w,r).actual,3000);assert.equal(costComparison(root,w,r).estimated,3300);
});
test('period margin uses expense coverage, not whole-job costs outside the selected month',()=>{
 const root={runningCosts:[]};let w=act(income(client()),'earn',{incomeId:'i',earned:'2026-11-01'});
 w=act(w,'expense',{...exp,basis:'Recorded',estimateTotal:4000,total:5000,start:'2026-11-01',end:'2026-12-31'});
 w=act(w,'expense',{...exp,ref:'O',kind:'Operating',head:'Admin',dealId:'',basis:'Recorded',estimateTotal:0,total:10,start:'2026-11-01',end:'2026-11-01'});
 w=act(w,'review',{dealId:'d'});
 const c=periodComparison(root,w,range('2026-11-01','month'));assert.equal(c.estimated,7032.79);assert.equal(c.actual,6530.98);
});
test('legacy links and separate file routes keep targets and month end accessible',()=>{
 assert.equal(resolveRoute('#overview/profit').file,'gross');assert.equal(resolveRoute('#overview/money').file,'income');assert.equal(resolveRoute('#control').file,'reports');
 assert.equal(resolveRoute('#clients/abc').detail,'abc');assert.equal(resolveRoute('#targets').legacy,'targets');assert.equal(resolveRoute('#review').legacy,'review');assert.ok(FILES.supplieraccounts);
 assert.equal(resolveRoute('#purchaseandreceive/PO-00123/receipts').detail,'PO-00123/receipts');
});
test('latest valid supplier price list excludes future and expired versions',()=>{
 const docs=[{id:'old',supplierId:'s',kind:'Price List',effective:'2026-09-01',expiry:'',at:now},{id:'current',supplierId:'s',kind:'Price List',effective:'2026-11-01',expiry:'2026-12-31',at:now},{id:'future',supplierId:'s',kind:'Price List',effective:'2027-01-01',expiry:'',at:now},{id:'expired',supplierId:'s',kind:'Price List',effective:'2026-11-02',expiry:'2026-11-04',at:now}];
 assert.deepEqual(docs.map(d=>documentStatus(d,docs,'2026-11-06')),['Superseded','Latest valid','Upcoming','Expired']);
});
test('supplier document references reject duplicate versions and unsupported attachments',()=>{
 const p={supplierId:'s',kind:'Price List',ref:'P-1',version:'Nov',effective:'2026-11-01',expiry:''};
 const w=act(client(),'supplierDocument',p);assert.throws(()=>act(w,'supplierDocument',p),/already/);
 assert.throws(()=>act(client(),'supplierDocument',{...p,file:{name:'code.html',size:1,data:'data:text/html;base64,YQ=='}}),/supported/);
});
