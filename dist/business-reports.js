import {FILES} from './shell-routes.js';
export const statementIds=['balance-sheet','profit-and-loss','cash-flow','financial-statements'];
export const reportIds=[...statementIds,'gp-report'];
const layouts={
 'gp-report':[
  ['Income',['Customer revenue','STC and PRC income','Extras','Total income']],
  ['Direct costs',['Stock and materials','Technicians and electricians','Commission','Other direct costs','Total direct costs']],
  ['Gross profit',['Gross profit','Gross margin (%)']]
 ],
 'balance-sheet':[
   ['Assets',['Cash and bank accounts','Accounts receivable','Inventory','Prepayments and other current assets','Total current assets','Non-current assets less accumulated depreciation','Total assets']],
   ['Liabilities',['Accounts payable','Payroll, superannuation and taxes payable','Current loans and other current liabilities','Total current liabilities','Non-current liabilities','Total liabilities']],
   ['Owner’s Equity',['Share capital','Retained earnings and current result','Other equity movements','Total equity']],
   ['Balance check',['Assets less liabilities and equity']]
 ],
 'profit-and-loss':[
   ['Trading result',['Sales revenue','Sales refunds and adjustments','Net revenue','Direct costs','Gross profit']],
   ['Operating result',['Operating expenses','Operating profit']],
   ['Net result',['Other income','Finance costs and other expenses','Profit before income tax','Income tax expense','Net profit or loss']]
 ],
 'cash-flow':[
   ['Operating activities',['Customer receipts','Supplier and contractor payments','Employee payments','Tax and other operating cash flows','Net operating cash flow']],
   ['Investing activities',['Asset purchases','Proceeds from asset sales','Net investing cash flow']],
   ['Financing activities',['Borrowings and principal repayments','Capital contributions and distributions','Net financing cash flow']],
   ['Cash reconciliation',['Opening cash and cash equivalents','Net change in cash','Closing cash and cash equivalents','Difference from Balance Sheet cash']]
 ]
};
let month=new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()).slice(0,7);
let interval='month';
export function reportingDates(value,period){
 const [year,m]=value.split('-').map(Number);
 const start=period==='year'?new Date(Date.UTC(m<7?year-1:year,6,1)):new Date(Date.UTC(year,period==='quarter'?Math.floor((m-1)/3)*3:m-1,1));
 const end=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+({month:1,quarter:3,year:12})[period],0));
 const format=d=>d.toLocaleDateString('en-AU',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
 return [format(start),format(end)];
}
function cards(file){
 return '<nav class="statement-links report-tabs" aria-label="Financial reports">'+reportIds.map(id=>
   '<a href="#'+id+'" '+(id===file?'aria-current="page"':'')+'>'+FILES[id][0]+'</a>').join('')+'</nav>';
}
function comparison(id){
 const budget=id==='profit-and-loss';
 const headings=['Account group',...(budget?['Budget']:[]),'CRM actual','Gimbla actual','Difference'];
 return '<div class="statement-table"><table><thead><tr>'+headings.map((h,i)=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead>'+
   layouts[id].map(([group,lines])=>'<tbody><tr><th colspan="'+headings.length+'">'+group+'</th></tr>'+lines.map((line,i)=>
     '<tr class="'+(i===lines.length-1?'statement-result':'')+'"><th scope="row">'+line+'</th>'+headings.slice(1).map(()=>'<td aria-label="Pending">—</td>').join('')+'</tr>').join('')+'</tbody>').join('')+'</table></div>';
}
function pack(){
 return '<div class="statement-pack">'+statementIds.slice(0,3).map(id=>'<a href="#'+id+'"><strong>'+FILES[id][0]+'</strong><span>Awaiting figures</span></a>').join('')+
 '<details><summary>Changes in equity</summary><p>Opening equity, owner contributions, distributions, profit or loss and closing equity. Awaiting verified balances.</p></details>'+
 '<details><summary>Notes and reconciliation</summary><p>Review the reporting basis, missing evidence, differences and adjustments before approval.</p></details>'+
 '<details><summary>Review and approval</summary><p>Daniel prepares the records. Vinita reviews them with supervision during training. Vick approves exceptions and the final internal review. No approvals have been recorded.</p></details></div>';
}
function periodText(file){
 const [start,end]=reportingDates(month,interval);
 return file==='balance-sheet'?'As at '+end:start+' – '+end;
}
export function reportShell(file){
 const links='<nav class="statement-links" aria-label="Review sources"><a href="#accounts">Chart of Accounts</a><a href="#bankreview">Bank Reconciliation</a><a href="#sourcedocs">Source Documents</a><a href="#running">Running Cost</a></nav>';
 if(file==='dashboard'||file==='reports')return '<section class="statement-shell"><h2>Financial reports</h2>'+cards(file)+
 '<section class="panel"><h2>Internal financial review</h2><p>Compare the CRM’s independently verified records with the official Gimbla reports for the same period. The comparison is waiting for source data.</p>'+links+'</section>'+
 '<section class="panel"><h2>Forecast Control</h2><p>Review expected sales and installed jobs separately from the business accounts.</p><nav class="statement-links"><a href="#salesforecast">Sales Profit Forecast</a><a href="#profitloss">Installed Job Performance</a></nav></section></section>';
 const combined=file==='financial-statements';
 return '<section class="statement-shell">'+cards(file)+'<section class="panel"><div class="statement-toolbar"><div><h2>'+FILES[file][0]+'</h2><strong data-statement-date>'+periodText(file)+'</strong></div>'+
 '<label>Period<select data-statement-period>'+[['month','Month'],['quarter','Quarter'],['year','Financial year']].map(([v,n])=>'<option value="'+v+'" '+(interval===v?'selected':'')+'>'+n+'</option>').join('')+'</select></label><label>Month in period<input type="month" min="1900-01" max="9998-12" data-statement-month value="'+month+'"></label></div>'+
 '<p class="statement-info">'+(combined?'Internal review pack. Gimbla remains the official reporting system.':'Awaiting verified CRM records and Gimbla figures. Dashes indicate missing data. Difference compares CRM actual with Gimbla actual.')+'</p>'+
 (combined?pack():comparison(file))+links+'</section></section>';
}
export function bindReportPeriod(root,file){
 const input=root.querySelector('[data-statement-month]'),select=root.querySelector('[data-statement-period]');
 if(!input||!select)return;
 select.onchange=input.onchange=()=>{
   if(!input.value||!input.checkValidity())input.value=month;
   month=input.value;interval=select.value;
   root.querySelector('[data-statement-date]').textContent=periodText(file);
 };
}
